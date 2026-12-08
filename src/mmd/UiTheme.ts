import { UiHudSettings, UiThemePresetId } from '../types';

export const DEFAULT_UI_HUD_SETTINGS: UiHudSettings = {
  presetId: 'obsidian_metallic',
  textColor: '#f4f4f5',
  accentColor: '#ffffff',
  secondaryColor: '#d4d4d8',
  textGlow: 1.0,
  textShadowDepth: 1.0,
  neonStrength: 1.0,
  panelBgOpacity: 0.72,
  panelBgColor: '#07080b',
  panelBlur: 0,
  borderOpacity: 0.85,
  panelRadius: 12,
  hudScale: 1.0,
  floatingPauseOpacity: 0.95,
  neonPulseEnabled: true,
  neonPulseSpeed: 0.8,
  showTopStats: true,
};

export interface UiThemePresetOption {
  id: UiThemePresetId;
  label: string;
  swatch: string;
  patch: Partial<UiHudSettings>;
}

export const UI_THEME_PRESETS: readonly UiThemePresetOption[] = [
  {
    id: 'obsidian_metallic',
    label: 'Obsidian Chrome',
    swatch: '#ffffff',
    patch: {
      ...DEFAULT_UI_HUD_SETTINGS,
      presetId: 'obsidian_metallic',
    },
  },
  {
    id: 'titanium_chrome',
    label: 'Titanium 0%',
    swatch: '#e4e4e7',
    patch: {
      presetId: 'titanium_chrome',
      textColor: '#ffffff',
      accentColor: '#ffffff',
      secondaryColor: '#d4d4d8',
      textGlow: 1.25,
      textShadowDepth: 1.25,
      neonStrength: 1.25,
      panelBgOpacity: 0,
      panelBgColor: '#050608',
      panelBlur: 0,
      borderOpacity: 0.82,
      neonPulseEnabled: true,
      neonPulseSpeed: 0.8,
    },
  },
  {
    id: 'stealth_graphite',
    label: 'Dark Graphite',
    swatch: '#a1a1aa',
    patch: {
      presetId: 'stealth_graphite',
      textColor: '#f4f4f5',
      accentColor: '#e4e4e7',
      secondaryColor: '#a1a1aa',
      textGlow: 0.8,
      textShadowDepth: 1.0,
      neonStrength: 0.9,
      panelBgOpacity: 0.82,
      panelBgColor: '#0b0d12',
      panelBlur: 0,
      borderOpacity: 0.65,
      panelRadius: 12,
      neonPulseEnabled: true,
      neonPulseSpeed: 0.75,
    },
  },
  {
    id: 'platinum_ice',
    label: 'Platinum Glow',
    swatch: '#fafafa',
    patch: {
      presetId: 'platinum_ice',
      textColor: '#ffffff',
      accentColor: '#fafafa',
      secondaryColor: '#e4e4e7',
      textGlow: 1.5,
      textShadowDepth: 1.15,
      neonStrength: 1.45,
      panelBgOpacity: 0.56,
      panelBgColor: '#101218',
      panelBlur: 0,
      borderOpacity: 0.92,
      panelRadius: 14,
      neonPulseEnabled: true,
      neonPulseSpeed: 0.9,
    },
  },
  {
    id: 'carbon_matte',
    label: 'Carbon Matte',
    swatch: '#71717a',
    patch: {
      presetId: 'carbon_matte',
      textColor: '#e4e4e7',
      accentColor: '#d4d4d8',
      secondaryColor: '#71717a',
      textGlow: 0.25,
      textShadowDepth: 1.0,
      neonStrength: 0.45,
      panelBgOpacity: 0.88,
      panelBgColor: '#040507',
      panelBlur: 0,
      borderOpacity: 0.45,
      panelRadius: 8,
      neonPulseEnabled: false,
    },
  },
];

export const UI_TEXT_COLOR_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Pure', hex: '#ffffff' },
  { label: 'Platinum', hex: '#f4f4f5' },
  { label: 'Silver', hex: '#e4e4e7' },
  { label: 'Chrome', hex: '#d4d4d8' },
  { label: 'Steel', hex: '#a1a1aa' },
  { label: 'Smoke', hex: '#71717a' },
];

export const UI_ACCENT_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'White', hex: '#ffffff' },
  { label: 'Chrome', hex: '#e4e4e7' },
  { label: 'Silver', hex: '#d4d4d8' },
  { label: 'Titanium', hex: '#a1a1aa' },
  { label: 'Gunmetal', hex: '#71717a' },
];

export const UI_PANEL_BG_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Obsidian', hex: '#07080b' },
  { label: 'Pitch', hex: '#000000' },
  { label: 'Carbon', hex: '#0d0f14' },
  { label: 'Graphite', hex: '#14171f' },
  { label: 'Slate', hex: '#1c202a' },
];

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
}

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function parseHexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return fallback;
  return [r, g, b];
}

const LEGACY_PRESET_MAP: Record<string, UiThemePresetId> = {
  cyber_neon: 'obsidian_metallic',
  crystal_clear: 'titanium_chrome',
  obsidian_glass: 'stealth_graphite',
  sakura_glow: 'platinum_ice',
  stealth_minimal: 'carbon_matte',
};

export function sanitizeUiHudSettings(
  raw: Partial<UiHudSettings> | undefined,
  fallback: UiHudSettings = DEFAULT_UI_HUD_SETTINGS
): UiHudSettings {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const validPresets = new Set<UiThemePresetId>([
    'obsidian_metallic',
    'titanium_chrome',
    'stealth_graphite',
    'platinum_ice',
    'carbon_matte',
  ]);
  const rawPreset = typeof raw.presetId === 'string' ? raw.presetId : '';
  const mappedPreset = LEGACY_PRESET_MAP[rawPreset] ?? (rawPreset as UiThemePresetId);
  const presetId = validPresets.has(mappedPreset) ? mappedPreset : fallback.presetId;

  return {
    presetId,
    textColor: sanitizeHex(raw.textColor, fallback.textColor),
    accentColor: sanitizeHex(raw.accentColor, fallback.accentColor),
    secondaryColor: sanitizeHex(raw.secondaryColor, fallback.secondaryColor),
    textGlow: clampNum(raw.textGlow, 0, 2.5, fallback.textGlow),
    textShadowDepth: clampNum(raw.textShadowDepth, 0, 1.5, fallback.textShadowDepth),
    neonStrength: clampNum(raw.neonStrength, 0, 2.5, fallback.neonStrength),
    panelBgOpacity: clampNum(raw.panelBgOpacity, 0, 0.92, fallback.panelBgOpacity),
    panelBgColor: sanitizeHex(raw.panelBgColor, fallback.panelBgColor),
    panelBlur: 0,
    borderOpacity: clampNum(raw.borderOpacity, 0.1, 1.0, fallback.borderOpacity),
    panelRadius: clampNum(raw.panelRadius, 4, 22, fallback.panelRadius),
    hudScale: clampNum(raw.hudScale, 0.75, 1.25, fallback.hudScale),
    floatingPauseOpacity: clampNum(raw.floatingPauseOpacity, 0.25, 1.0, fallback.floatingPauseOpacity),
    neonPulseEnabled:
      typeof raw.neonPulseEnabled === 'boolean' ? raw.neonPulseEnabled : fallback.neonPulseEnabled,
    neonPulseSpeed: clampNum(raw.neonPulseSpeed, 0.3, 2.0, fallback.neonPulseSpeed),
    showTopStats: typeof raw.showTopStats === 'boolean' ? raw.showTopStats : fallback.showTopStats,
  };
}

const appliedRootVars = new Map<string, string>();
let lastPulseAttr = '';

function setRootVar(root: HTMLElement, name: string, value: string): void {
  if (appliedRootVars.get(name) === value) return;
  appliedRootVars.set(name, value);
  root.style.setProperty(name, value);
}

export function setUiSliderDragging(_dragging: boolean): void {
  // Static GPU-only CSS theme variables require no JS frame loop pause.
}

export function applyUiHudCssVars(s: UiHudSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const [ar, ag, ab] = parseHexToRgb(s.accentColor, [255, 255, 255]);
  const [sr, sg, sb] = parseHexToRgb(s.secondaryColor, [212, 212, 216]);
  const [pr, pg, pb] = parseHexToRgb(s.panelBgColor, [7, 8, 11]);
  const hudAlpha = Math.max(s.panelBgOpacity, 0.72);
  const pulseDuration = (3.2 / Math.max(0.25, s.neonPulseSpeed)).toFixed(2);

  setRootVar(root, '--ui-text-color', s.textColor);
  setRootVar(root, '--ui-accent-color', s.accentColor);
  setRootVar(root, '--ui-accent-rgb', `${ar}, ${ag}, ${ab}`);
  setRootVar(root, '--ui-secondary-color', s.secondaryColor);
  setRootVar(root, '--ui-secondary-rgb', `${sr}, ${sg}, ${sb}`);
  setRootVar(root, '--ui-text-glow', String(s.textGlow));
  setRootVar(root, '--ui-text-shadow', String(s.textShadowDepth));
  setRootVar(root, '--ui-neon-strong', String(s.neonStrength));
  setRootVar(root, '--ui-panel-bg', `rgba(${pr}, ${pg}, ${pb}, ${s.panelBgOpacity})`);
  setRootVar(root, '--ui-hud-bg', `rgba(${pr}, ${pg}, ${pb}, ${hudAlpha})`);
  setRootVar(root, '--ui-border-opacity', String(s.borderOpacity));
  setRootVar(root, '--ui-panel-radius', `${s.panelRadius}px`);
  setRootVar(root, '--ui-hud-scale', String(s.hudScale));
  setRootVar(root, '--ui-pulse-duration', `${pulseDuration}s`);

  const nextPulse = s.neonPulseEnabled ? 'on' : 'off';
  if (lastPulseAttr !== nextPulse) {
    lastPulseAttr = nextPulse;
    root.setAttribute('data-neon-pulse', nextPulse);
  }
}

export function syncUiThemeEffects(s: UiHudSettings): void {
  applyUiHudCssVars(s);
}
