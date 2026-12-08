import React, { useCallback, useRef } from 'react';
import {
  Activity,
  Lock,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { UiHudSettings } from '../../types';
import {
  DEFAULT_UI_HUD_SETTINGS,
  UI_ACCENT_SWATCHES,
  UI_PANEL_BG_SWATCHES,
  UI_TEXT_COLOR_SWATCHES,
  UI_THEME_PRESETS,
} from '../../mmd/UiTheme';
import { SliderRow } from './SliderRow';

export interface UiTabProps {
  uiSettings: UiHudSettings;
  showFreeViewHud: boolean;
  showFloatingFps: boolean;
  locked: boolean;
  onToggleLock: () => void;
  onUiSettingsChange: (next: UiHudSettings) => void;
  onResetUiSettings: () => void;
  onToggleFreeViewHud: () => void;
  onToggleFloatingFps: () => void;
  onResetFloatingFpsPos: () => void;
}

export const UiTab: React.FC<UiTabProps> = React.memo((props) => {
  const {
    uiSettings,
    showFreeViewHud,
    showFloatingFps,
    locked,
    onToggleLock,
    onUiSettingsChange,
    onResetUiSettings,
    onToggleFreeViewHud,
    onToggleFloatingFps,
    onResetFloatingFpsPos,
  } = props;

  const settingsRef = useRef(uiSettings);
  settingsRef.current = uiSettings;

  const updateField = useCallback(
    <K extends keyof UiHudSettings>(key: K, val: UiHudSettings[K]) => {
      onUiSettingsChange({ ...settingsRef.current, [key]: val });
    },
    [onUiSettingsChange]
  );

  const onTextGlow = useCallback((v: number) => updateField('textGlow', v), [updateField]);
  const onTextShadow = useCallback((v: number) => updateField('textShadowDepth', v), [updateField]);
  const onNeonStrength = useCallback((v: number) => updateField('neonStrength', v), [updateField]);
  const onPulseSpeed = useCallback((v: number) => updateField('neonPulseSpeed', v), [updateField]);
  const onBorderOpacity = useCallback((v: number) => updateField('borderOpacity', v), [updateField]);
  const onBgOpacityPct = useCallback(
    (pct: number) => updateField('panelBgOpacity', Number((pct / 100).toFixed(2))),
    [updateField]
  );
  const onPanelRadius = useCallback((v: number) => updateField('panelRadius', v), [updateField]);
  const onHudScale = useCallback((v: number) => updateField('hudScale', v), [updateField]);

  return (
    <div className="space-y-2">
      {/* UI Theme Presets Strip */}
      <div className="flex items-center gap-1 overflow-x-auto studio-hscroll bg-[#080a0e] p-1 rounded-lg border border-white/25">
        {UI_THEME_PRESETS.map((preset) => {
          const active = uiSettings.presetId === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() =>
                onUiSettingsChange({
                  ...settingsRef.current,
                  ...preset.patch,
                  presetId: preset.id,
                })
              }
              className={`shrink-0 whitespace-nowrap min-h-[26px] px-2.5 rounded border flex items-center gap-1.5 text-[10.5px] font-semibold ${
                active ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui hover:border-white/55'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0 border border-white/40"
                style={{ backgroundColor: preset.swatch }}
              />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>

      {/* Zero-Lag Static Glow Pulse */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/30 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div>
            <span className="metallic-title-plate text-[10.5px] font-bold">Metallic Chrome Pulse</span>
            <p className="text-[9.5px] neon-ui/75 mt-1">
              GPU-composited monochrome borders &amp; animated neon slider dots.
            </p>
          </div>
          <button
            onClick={() => updateField('neonPulseEnabled', !uiSettings.neonPulseEnabled)}
            title="Smooth GPU-only glow breathing"
            className={`min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 ${
              uiSettings.neonPulseEnabled
                ? 'border-white bg-zinc-800/85 neon-cyan'
                : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
            }`}
          >
            <Sparkles className="w-2.5 h-2.5" />
            <span>Glow Pulse {uiSettings.neonPulseEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
          <SliderRow
            label="Glow Breathing Speed"
            description="Metaphor: Like calm silver shimmer breathing across dark brushed metal."
            value={uiSettings.neonPulseSpeed}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.neonPulseSpeed}
            min={0.3}
            max={2.0}
            step={0.05}
            unit="x"
            rose
            locked={locked}
            onChange={onPulseSpeed}
          />
        </div>
      </div>

      {/* Text & Monochrome Metallic Colours */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="metallic-title-plate text-[10.5px] font-bold">Monochrome Ink &amp; Trim</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onToggleLock}
              className={`min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 ${
                locked ? 'border-white/50 bg-[#0d1016] neon-cyan' : 'border-white bg-zinc-800/85 neon-cyan'
              }`}
            >
              {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
              <span>{locked ? 'Locked' : 'Unlocked'}</span>
            </button>
            <button
              onClick={onResetUiSettings}
              title="Reset all UI & HUD customisations to default"
              className="min-h-[24px] px-1.5 rounded bg-[#0d1016] border border-white/45 text-[10px] font-semibold neon-cyan flex items-center gap-1"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset All</span>
            </button>
          </div>
        </div>

        {/* Text Colour */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="neon-ui font-semibold">Text Colour</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span className="font-mono-tabular text-[10px] neon-cyan uppercase">
                {uiSettings.textColor}
              </span>
              <input
                type="color"
                value={uiSettings.textColor}
                onChange={(e) => updateField('textColor', e.target.value)}
                aria-label="Pick UI text colour"
                className="w-6 h-5 p-0 rounded border border-white/40 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
            {UI_TEXT_COLOR_SWATCHES.map((sw) => {
              const active = uiSettings.textColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  onClick={() => updateField('textColor', sw.hex)}
                  className={`shrink-0 min-h-[22px] px-2 rounded border flex items-center gap-1 text-[9.5px] font-semibold ${
                    active ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Metallic Trim */}
        <div className="space-y-1 pt-1 border-t border-white/15">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="neon-ui font-semibold">Primary Chrome Trim</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span className="font-mono-tabular text-[10px] neon-cyan uppercase">
                {uiSettings.accentColor}
              </span>
              <input
                type="color"
                value={uiSettings.accentColor}
                onChange={(e) => updateField('accentColor', e.target.value)}
                aria-label="Pick primary accent colour"
                className="w-6 h-5 p-0 rounded border border-white/40 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
            {UI_ACCENT_SWATCHES.map((sw) => {
              const active = uiSettings.accentColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={`pri-${sw.hex}`}
                  onClick={() => updateField('accentColor', sw.hex)}
                  className={`shrink-0 min-h-[22px] px-2 rounded border flex items-center gap-1 text-[9.5px] font-semibold ${
                    active ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Secondary Brushed Trim */}
        <div className="space-y-1 pt-1 border-t border-white/15">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="neon-ui font-semibold">Secondary Steel Trim</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span className="font-mono-tabular text-[10px] neon-pink uppercase">
                {uiSettings.secondaryColor}
              </span>
              <input
                type="color"
                value={uiSettings.secondaryColor}
                onChange={(e) => updateField('secondaryColor', e.target.value)}
                aria-label="Pick secondary accent colour"
                className="w-6 h-5 p-0 rounded border border-white/40 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
            {UI_ACCENT_SWATCHES.map((sw) => {
              const active = uiSettings.secondaryColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={`sec-${sw.hex}`}
                  onClick={() => updateField('secondaryColor', sw.hex)}
                  className={`shrink-0 min-h-[22px] px-2 rounded border flex items-center gap-1 text-[9.5px] font-semibold ${
                    active ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Glow, Neon Strong & Background Surface Sliders */}
      <div
        className={`bg-[#090b0f]/80 p-2 rounded-lg border ${
          locked ? 'border-white/25' : 'border-white/75'
        } space-y-2`}
      >
        <div className="metallic-title-plate text-[10.5px] font-bold">Glow, Border &amp; Backdrop</div>

        <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
          <SliderRow
            label="Text Glow"
            description="Metaphor: Like turning up white edge lighting behind brushed silver lettering."
            value={uiSettings.textGlow}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.textGlow}
            min={0}
            max={2.5}
            step={0.05}
            unit="x"
            locked={locked}
            onChange={onTextGlow}
          />
          <SliderRow
            label="Overall Metallic Trim"
            description="Metaphor: Controls frame chrome edge brightness around buttons and panels."
            value={uiSettings.neonStrength}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.neonStrength}
            min={0}
            max={2.5}
            step={0.05}
            unit="x"
            rose
            locked={locked}
            onChange={onNeonStrength}
          />
          <SliderRow
            label="Text Readability Shadow"
            description="Metaphor: Crisp dark backdrop contrast behind bright text over bright stages."
            value={uiSettings.textShadowDepth}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.textShadowDepth}
            min={0}
            max={1.5}
            step={0.05}
            unit="x"
            locked={locked}
            onChange={onTextShadow}
          />
          <SliderRow
            label="Panel Background Opacity"
            description="Metaphor: 0% shows transparent glass; higher shows obsidian black plates."
            value={Math.round(uiSettings.panelBgOpacity * 100)}
            defaultValue={Math.round(DEFAULT_UI_HUD_SETTINGS.panelBgOpacity * 100)}
            min={0}
            max={92}
            step={2}
            unit="%"
            locked={locked}
            onChange={onBgOpacityPct}
          />
          <SliderRow
            label="Border Line Opacity"
            description="Metaphor: Hairline titanium borders from subtle to bold chrome."
            value={uiSettings.borderOpacity}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.borderOpacity}
            min={0.1}
            max={1.0}
            step={0.05}
            locked={locked}
            onChange={onBorderOpacity}
          />
          <SliderRow
            label="Panel Corner Radius"
            description="Metaphor: Sharp industrial corners on left, smooth curved phone cards on right."
            value={uiSettings.panelRadius}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.panelRadius}
            min={4}
            max={22}
            step={1}
            unit="px"
            locked={locked}
            onChange={onPanelRadius}
          />
        </div>

        {/* Panel BG Tint */}
        <div className="space-y-1 pt-1 border-t border-white/15">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="neon-ui font-semibold">Backdrop Tint</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span className="font-mono-tabular text-[10px] neon-cyan uppercase">
                {uiSettings.panelBgColor}
              </span>
              <input
                type="color"
                value={uiSettings.panelBgColor}
                onChange={(e) => updateField('panelBgColor', e.target.value)}
                aria-label="Pick panel backdrop tint colour"
                className="w-6 h-5 p-0 rounded border border-white/40 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
            {UI_PANEL_BG_SWATCHES.map((sw) => {
              const active = uiSettings.panelBgColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  onClick={() => updateField('panelBgColor', sw.hex)}
                  className={`shrink-0 min-h-[22px] px-2 rounded border flex items-center gap-1 text-[9.5px] font-semibold ${
                    active ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* HUD Visibility & Scale Settings */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-2">
        <div className="metallic-title-plate text-[10.5px] font-bold">HUD Elements &amp; Scale</div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={onToggleFloatingFps}
            className={`min-h-[24px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 ${
              showFloatingFps ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-65'
            }`}
          >
            <Activity className="w-2.5 h-2.5" />
            <span>Floating FPS {showFloatingFps ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={onResetFloatingFpsPos}
            title="Move FPS number back to default corner"
            className="min-h-[24px] px-2 rounded text-[9.5px] font-semibold border border-white/40 bg-[#0d1016] neon-ui flex items-center gap-1"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset FPS Pos</span>
          </button>

          <button
            onClick={onToggleFreeViewHud}
            className={`min-h-[24px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 ${
              showFreeViewHud ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-65'
            }`}
          >
            <Activity className="w-2.5 h-2.5" />
            <span>Poly HUD {showFreeViewHud ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
          <SliderRow
            label="HUD Size Scale"
            description="Metaphor: Like magnifying glass zoom for HUD badges."
            value={uiSettings.hudScale}
            defaultValue={DEFAULT_UI_HUD_SETTINGS.hudScale}
            min={0.75}
            max={1.25}
            step={0.05}
            unit="x"
            locked={locked}
            onChange={onHudScale}
          />
        </div>
      </div>
    </div>
  );
});
