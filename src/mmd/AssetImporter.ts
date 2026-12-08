import * as THREE from 'three';
import JSZip from 'jszip';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { saveCachedAsset } from './AssetCache';

export interface ImportedBundleResult {
  modelFile?: { name: string; buffer: ArrayBuffer; textures: Map<string, THREE.Texture>; cacheId: string };
  modelFiles: { name: string; buffer: ArrayBuffer; textures: Map<string, THREE.Texture>; cacheId: string }[];
  vmdFiles: { name: string; buffer: ArrayBuffer; cacheId: string }[];
  audioFiles: {
    name: string;
    file?: Blob;
    buffer?: ArrayBuffer;
    mimeType: string;
    cacheId: string;
    skippedCache?: boolean;
  }[];
  summary: string;
}

export interface ImportedStageAsset {
  name: string;
  kind: 'glb' | 'obj' | 'pmx' | 'x';
  buffer: ArrayBuffer;
  textures: Map<string, THREE.Texture>;
  stageVmd?: { name: string; buffer: ArrayBuffer };
}

const yieldFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tga', 'spa', 'sph']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm', 'opus']);
const MAX_AUDIO_CACHE_BYTES = 80 * 1024 * 1024;

function extOf(name: string): string {
  return name.split('.').pop()?.toLowerCase() || '';
}

function guessAudioMime(ext: string): string {
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'ogg' || ext === 'opus') return 'audio/ogg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'flac') return 'audio/flac';
  if (ext === 'webm') return 'audio/webm';
  return 'audio/mpeg';
}

function guessImageMime(ext: string): string {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'bmp') return 'image/bmp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function isMobileRuntime(): boolean {
  return typeof window !== 'undefined' && (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent));
}

function getMaxTextureDim(): number {
  // 1024px on mobile GPUs (Helio G96 / Mali-G57) keeps 3 simultaneous models inside L2 texture cache
  return isMobileRuntime() ? 1024 : 2048;
}

function detectImageHasTransparentAlpha(source: HTMLImageElement | HTMLCanvasElement): boolean {
  try {
    const sampleSize = 64;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    // Disable bilinear smoothing so opaque UV islands touching a transparent margin don't bleed <248 alpha
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sampleSize, sampleSize);
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
    const totalPixels = sampleSize * sampleSize;
    const minTransparentPixels = Math.max(4, Math.floor(totalPixels * 0.002));
    let transparentCount = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 240) {
        transparentCount++;
        if (transparentCount >= minTransparentPixels) return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

function detectRgbaBufferHasAlpha(data: Uint8Array | Uint8ClampedArray): boolean {
  const step = Math.max(4, Math.floor(data.length / (64 * 64 * 4)) * 4);
  const sampleCount = Math.max(1, Math.floor(data.length / step));
  const minTransparentPixels = Math.max(4, Math.floor(sampleCount * 0.002));
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += step) {
    if (data[i] < 240) {
      transparentCount++;
      if (transparentCount >= minTransparentPixels) return true;
    }
  }
  return false;
}

function downscaleImageIfNeeded(img: HTMLImageElement, maxDim: number): HTMLImageElement | HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= maxDim && h <= maxDim) return img;
  const scale = maxDim / Math.max(w, h);
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, nw, nh);
  return canvas;
}

async function decodeTexture(name: string, buffer: ArrayBuffer): Promise<THREE.Texture | null> {
  const ext = extOf(name);
  const mobile = isMobileRuntime();
  const maxDim = getMaxTextureDim();

  if (ext === 'tga') {
    try {
      const loader = new TGALoader();
      const parsed = loader.parse(buffer);
      if (!parsed.data || !parsed.width || !parsed.height) return null;
      const tgaWidth = parsed.width;
      const tgaHeight = parsed.height;
      const tgaData =
        parsed.data instanceof Uint8Array
          ? parsed.data
          : new Uint8Array(parsed.data.buffer, parsed.data.byteOffset, parsed.data.byteLength);
      const hasAlpha = detectRgbaBufferHasAlpha(tgaData);

      // Downscale oversized TGA textures on mobile so 3 models never overflow texture cache
      if (tgaWidth > maxDim || tgaHeight > maxDim) {
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = tgaWidth;
        srcCanvas.height = tgaHeight;
        const sCtx = srcCanvas.getContext('2d');
        if (sCtx) {
          const imgData = sCtx.createImageData(tgaWidth, tgaHeight);
          imgData.data.set(tgaData);
          sCtx.putImageData(imgData, 0, 0);
          const scale = maxDim / Math.max(tgaWidth, tgaHeight);
          const dstCanvas = document.createElement('canvas');
          dstCanvas.width = Math.max(1, Math.round(tgaWidth * scale));
          dstCanvas.height = Math.max(1, Math.round(tgaHeight * scale));
          const dCtx = dstCanvas.getContext('2d');
          if (dCtx) {
            dCtx.imageSmoothingEnabled = true;
            dCtx.imageSmoothingQuality = 'high';
            // TGALoader stores bottom-up rows when flipY=true
            dCtx.translate(0, dstCanvas.height);
            dCtx.scale(1, -1);
            dCtx.drawImage(srcCanvas, 0, 0, dstCanvas.width, dstCanvas.height);
            const tex = new THREE.Texture(dstCanvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = mobile ? 1 : 2;
            tex.userData.hasAlpha = hasAlpha;
            tex.needsUpdate = true;
            return tex;
          }
        }
      }

      const tex = new THREE.DataTexture(
        tgaData,
        tgaWidth,
        tgaHeight,
        THREE.RGBAFormat
      );
      tex.flipY = true;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = mobile ? 1 : 2;
      tex.userData.hasAlpha = hasAlpha;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }

  return new Promise((resolve) => {
    const blob = new Blob([buffer], { type: guessImageMime(ext) });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const source = downscaleImageIfNeeded(img, maxDim);
      // PNG/WebP/TGA/GIF can carry alpha cutouts; JPEG/BMP are always 100% opaque
      const canHaveAlpha = ext === 'png' || ext === 'webp' || ext === 'gif' || ext === 'tga';
      const hasAlpha = canHaveAlpha ? detectImageHasTransparentAlpha(source) : false;
      const tex = new THREE.Texture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      // Mobile TBDR GPUs (Mali-G57) lose up to 4x texture fetch throughput with anisotropy > 1
      tex.anisotropy = mobile ? 1 : 4;
      tex.userData.hasAlpha = hasAlpha;
      tex.needsUpdate = true;
      URL.revokeObjectURL(url);
      resolve(tex);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function decodeTexturesBatched(
  rawImages: { path: string; buffer: ArrayBuffer }[],
  batchSize = 4
): Promise<Map<string, THREE.Texture>> {
  const textures = new Map<string, THREE.Texture>();
  for (let i = 0; i < rawImages.length; i += batchSize) {
    const batch = rawImages.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (img) => {
        const tex = await decodeTexture(img.path, img.buffer);
        if (tex) {
          textures.set(img.path, tex);
          const base = img.path.split('/').pop();
          if (base && !textures.has(base)) textures.set(base, tex);
        }
      })
    );
    await yieldFrame();
  }
  return textures;
}

export async function processImportedFiles(fileList: FileList | File[]): Promise<ImportedBundleResult> {
  const files = Array.from(fileList);
  const rawImages: { path: string; buffer: ArrayBuffer; mimeType: string }[] = [];
  const rawModels: { name: string; buffer: ArrayBuffer }[] = [];
  const rawVmds: { name: string; buffer: ArrayBuffer }[] = [];
  const rawAudios: { name: string; buffer?: ArrayBuffer; file?: File; sizeBytes: number; mimeType: string }[] = [];

  for (const file of files) {
    const ext = extOf(file.name);

    if (ext === 'zip') {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      for (const entry of entries) {
        const eExt = extOf(entry.name);
        if (eExt === 'pmx' || eExt === 'pmd') {
          rawModels.push({ name: entry.name.split('/').pop() || entry.name, buffer: await entry.async('arraybuffer') });
        } else if (eExt === 'vmd') {
          rawVmds.push({ name: entry.name.split('/').pop() || entry.name, buffer: await entry.async('arraybuffer') });
        } else if (IMAGE_EXTS.has(eExt)) {
          rawImages.push({
            path: entry.name.replace(/\\/g, '/').toLowerCase(),
            buffer: await entry.async('arraybuffer'),
            mimeType: guessImageMime(eExt),
          });
        } else if (AUDIO_EXTS.has(eExt)) {
          const buf = await entry.async('arraybuffer');
          rawAudios.push({
            name: entry.name.split('/').pop() || entry.name,
            buffer: buf,
            sizeBytes: buf.byteLength,
            mimeType: guessAudioMime(eExt),
          });
        }
      }
    } else if (ext === 'pmx' || ext === 'pmd') {
      rawModels.push({ name: file.name, buffer: await file.arrayBuffer() });
    } else if (ext === 'vmd') {
      rawVmds.push({ name: file.name, buffer: await file.arrayBuffer() });
    } else if (IMAGE_EXTS.has(ext)) {
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      rawImages.push({
        path: relPath.replace(/\\/g, '/').toLowerCase(),
        buffer: await file.arrayBuffer(),
        mimeType: guessImageMime(ext),
      });
    } else if (AUDIO_EXTS.has(ext)) {
      // Stream standalone audio files directly from File/Blob (zero upfront ArrayBuffer duplication)
      rawAudios.push({
        name: file.name,
        file,
        sizeBytes: file.size,
        mimeType: file.type || guessAudioMime(ext),
      });
    }
  }

  // Batched texture decode + mobile VRAM size cap to prevent OOM reloads on low-RAM phones
  const textures = await decodeTexturesBatched(rawImages, 4);

  // Cache imported assets in IndexedDB for offline library
  const modelFiles: ImportedBundleResult['modelFiles'] = [];
  for (const mod of rawModels) {
    const cacheId = `model_${mod.name}_${mod.buffer.byteLength}`;
    modelFiles.push({ name: mod.name, buffer: mod.buffer, textures, cacheId });
    await saveCachedAsset({
      id: cacheId,
      name: mod.name,
      kind: 'model',
      mimeType: 'application/octet-stream',
      buffer: mod.buffer,
      textures: rawImages,
      createdAt: Date.now(),
    });
  }

  const vmdFiles: ImportedBundleResult['vmdFiles'] = [];
  for (const vmd of rawVmds) {
    const cacheId = `vmd_${vmd.name}_${vmd.buffer.byteLength}`;
    vmdFiles.push({ name: vmd.name, buffer: vmd.buffer, cacheId });
    await saveCachedAsset({
      id: cacheId,
      name: vmd.name,
      kind: 'motion',
      mimeType: 'application/octet-stream',
      buffer: vmd.buffer,
      createdAt: Date.now(),
    });
  }

  const audioFiles: ImportedBundleResult['audioFiles'] = [];
  for (const audio of rawAudios) {
    const cacheId = `audio_${audio.name}_${audio.sizeBytes}`;
    const canCache = audio.sizeBytes > 0 && audio.sizeBytes <= MAX_AUDIO_CACHE_BYTES;

    if (audio.file) {
      audioFiles.push({
        name: audio.name,
        file: audio.file,
        mimeType: audio.mimeType,
        cacheId,
        skippedCache: !canCache,
      });
      if (canCache) {
        try {
          // Store Blob/File directly in IndexedDB so large MP3/WAV songs save without extra RAM buffer copies
          await saveCachedAsset({
            id: cacheId,
            name: audio.name,
            kind: 'audio',
            mimeType: audio.mimeType,
            blob: audio.file,
            sizeBytes: audio.sizeBytes,
            createdAt: Date.now(),
          });
        } catch {
          // Ignore cache write errors so playback still continues cleanly
        }
      }
    } else if (audio.buffer) {
      audioFiles.push({
        name: audio.name,
        buffer: audio.buffer,
        mimeType: audio.mimeType,
        cacheId,
        skippedCache: !canCache,
      });
      if (canCache) {
        await saveCachedAsset({
          id: cacheId,
          name: audio.name,
          kind: 'audio',
          mimeType: audio.mimeType,
          buffer: audio.buffer,
          sizeBytes: audio.sizeBytes,
          createdAt: Date.now(),
        });
      }
    }
  }

  const modelFile = modelFiles[0];
  const summaryParts: string[] = [];
  if (modelFiles.length > 0) {
    summaryParts.push(`Model: ${modelFiles.map((m) => m.name).join(', ')} (${textures.size} tex)`);
  }
  if (vmdFiles.length > 0) summaryParts.push(`Motion: ${vmdFiles.map((v) => v.name).join(', ')}`);
  if (audioFiles.length > 0) {
    const hasUncached = audioFiles.some((a) => a.skippedCache);
    summaryParts.push(
      `Audio: ${audioFiles.map((a) => a.name).join(', ')}${hasUncached ? ' (streamed)' : ''}`
    );
  }

  return {
    modelFile,
    modelFiles,
    vmdFiles,
    audioFiles,
    summary: summaryParts.length > 0 ? summaryParts.join(' · ') : 'No supported PMX/PMD, VMD, or audio files detected.',
  };
}

export async function decodeTexturesFromCache(
  rawImages: { path: string; buffer: ArrayBuffer }[]
): Promise<Map<string, THREE.Texture>> {
  return decodeTexturesBatched(rawImages, 4);
}

export async function processStageImportFiles(
  fileList: FileList | File[]
): Promise<ImportedStageAsset | null> {
  const files = Array.from(fileList);
  const rawImages: { path: string; buffer: ArrayBuffer }[] = [];
  let stageMesh: { name: string; kind: 'glb' | 'obj' | 'pmx' | 'x'; buffer: ArrayBuffer } | null = null;
  let stageVmd: { name: string; buffer: ArrayBuffer } | undefined;

  for (const file of files) {
    const ext = extOf(file.name);
    if (ext === 'zip') {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter((e) => !e.dir);
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const eExt = extOf(entry.name);
        if (!stageMesh && (eExt === 'glb' || eExt === 'gltf' || eExt === 'obj' || eExt === 'pmx' || eExt === 'pmd' || eExt === 'x')) {
          const kind = eExt === 'glb' || eExt === 'gltf' ? 'glb' : eExt === 'obj' ? 'obj' : eExt === 'x' ? 'x' : 'pmx';
          stageMesh = {
            name: entry.name.split('/').pop() || entry.name,
            kind,
            buffer: await entry.async('arraybuffer'),
          };
        } else if (!stageVmd && eExt === 'vmd') {
          stageVmd = {
            name: entry.name.split('/').pop() || entry.name,
            buffer: await entry.async('arraybuffer'),
          };
        } else if (IMAGE_EXTS.has(eExt)) {
          rawImages.push({
            path: entry.name.replace(/\\/g, '/').toLowerCase(),
            buffer: await entry.async('arraybuffer'),
          });
        }
        if (i % 6 === 5) await yieldFrame();
      }
    } else if (!stageMesh && (ext === 'glb' || ext === 'gltf' || ext === 'obj' || ext === 'pmx' || ext === 'pmd' || ext === 'x')) {
      const kind = ext === 'glb' || ext === 'gltf' ? 'glb' : ext === 'obj' ? 'obj' : ext === 'x' ? 'x' : 'pmx';
      stageMesh = { name: file.name, kind, buffer: await file.arrayBuffer() };
    } else if (!stageVmd && ext === 'vmd') {
      stageVmd = { name: file.name, buffer: await file.arrayBuffer() };
    } else if (IMAGE_EXTS.has(ext)) {
      rawImages.push({
        path: file.name.replace(/\\/g, '/').toLowerCase(),
        buffer: await file.arrayBuffer(),
      });
    }
  }

  if (!stageMesh) return null;
  const textures = await decodeTexturesBatched(rawImages, 4);
  return {
    name: stageMesh.name,
    kind: stageMesh.kind,
    buffer: stageMesh.buffer,
    textures,
    stageVmd,
  };
}
