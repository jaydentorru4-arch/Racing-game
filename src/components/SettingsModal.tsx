import React, { useState } from 'react';
import { Volume2, VolumeX, X, Trash2 } from 'lucide-react';
import { AudioSettings } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface SettingsModalProps {
  settings: AudioSettings;
  onUpdateSettings: (next: AudioSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-800">
          <h2 className="font-display text-2xl font-black text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Mute All */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-white">Audio Output</div>
              <div className="text-xs text-slate-400">
                Mute or unmute all music and racing SFX
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextMuted = !settings.muted;
                onUpdateSettings({ ...settings, muted: nextMuted });
                if (!nextMuted) soundEngine.playClick();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                settings.muted
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              }`}
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{settings.muted ? 'Muted' : 'Active'}</span>
            </button>
          </div>

          {/* Music Volume */}
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <label htmlFor="music-vol" className="font-semibold text-slate-200">
                Music Volume
              </label>
              <span className="font-mono-num text-cyan-300 font-bold">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              id="music-vol"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  musicVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <label htmlFor="sfx-vol" className="font-semibold text-slate-200">
                Sound Effects Volume
              </label>
              <span className="font-mono-num text-amber-300 font-bold">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              id="sfx-vol"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => {
                onUpdateSettings({
                  ...settings,
                  sfxVolume: Number(e.target.value) / 100,
                });
              }}
              onMouseUp={() => soundEngine.playClick()}
              onTouchEnd={() => soundEngine.playClick()}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* Touch Controls Mode */}
          <div>
            <div className="text-sm font-semibold text-slate-200 mb-2">
              On-Screen Touch Controls
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateSettings({ ...settings, touchControlsMode: mode });
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    settings.touchControlsMode === mode
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {mode === 'auto' ? 'Auto' : mode === 'always' ? 'Always' : 'Hide'}
                </button>
              ))}
            </div>
          </div>

          {/* Reset Saved Progress */}
          <div className="pt-4 border-t border-slate-800">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmReset(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500/50 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Reset Saved Progress</span>
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/40 text-center space-y-2.5">
                <p className="text-xs text-rose-200">
                  Reset all coins, unlocked food racers, wins, and track records?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="flex-1 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="mt-6 w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-sm cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
