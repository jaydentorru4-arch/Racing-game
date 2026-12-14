import React from 'react';
import {
  Play,
  ShoppingBag,
  Map as MapIcon,
  HelpCircle,
  Settings,
  Trophy,
  Coins,
  Volume2,
  VolumeX,
  Globe,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getCharacterById } from '../data/characters';
import { getTrackById } from '../data/tracks';
import { AudioSettings, PlayerProgress } from '../types/game';
import { CharacterPreview } from './CharacterPreview';
import { MenuBackgroundCanvas } from './MenuBackgroundCanvas';

interface MainMenuProps {
  progress: PlayerProgress;
  settings: AudioSettings;
  onPlayModes: () => void;
  onOpenOnline: () => void;
  onOpenShop: () => void;
  onOpenTracks: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  settings,
  onPlayModes,
  onOpenOnline,
  onOpenShop,
  onOpenTracks,
  onOpenHowToPlay,
  onOpenSettings,
  onToggleMute,
}) => {
  const selectedChar = getCharacterById(progress.selectedCharacter);
  const selectedTrack = getTrackById(progress.selectedTrack);

  const handleAction = (fn: () => void) => {
    soundEngine.unlock();
    soundEngine.playClick();
    fn();
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden">
      <MenuBackgroundCanvas />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 text-sm font-medium text-slate-300">
          <div className="flex items-center gap-2 font-mono-num">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-white font-bold">{progress.coins}</span>
            <span className="text-slate-400">Coins</span>
          </div>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <div className="flex items-center gap-2 font-mono-num">
            <Trophy className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-white font-bold">{progress.wins}</span>
            <span className="text-slate-400">Wins</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleAction(onToggleMute)}
            className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 text-slate-200 hover:text-cyan-300 hover:border-cyan-400/50 transition-colors cursor-pointer"
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => handleAction(onOpenSettings)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 text-slate-200 hover:text-white hover:border-slate-500 transition-colors text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Center Hero Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-4xl mx-auto w-full text-center">
        <div className="mb-8 flex flex-col items-center">
          <h1 className="font-display text-5xl sm:text-7xl font-black tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,240,255,0.25)]">
            FOOD <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400">RUSH!</span>
          </h1>
          <p className="mt-3 text-slate-300 text-base sm:text-lg max-w-xl text-balance">
            Race 10 unlockable food characters across 8 vibrant tracks in Solo, Local Split-Screen, Team Mode, and Real-Time Online Multiplayer.
          </p>
        </div>

        {/* Active Loadout Strip */}
        <div className="w-full max-w-xl mb-7 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/75 backdrop-blur-md border border-slate-700/60 rounded-2xl p-4">
          <button
            type="button"
            onClick={() => handleAction(onOpenShop)}
            className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
          >
            <CharacterPreview character={selectedChar} size={52} boosting />
            <div className="min-w-0">
              <div className="text-xs text-slate-400">Active Racer</div>
              <div className="text-sm font-bold text-white truncate">{selectedChar.name}</div>
              <div className="text-xs text-cyan-400">Change in Shop</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleAction(onOpenTracks)}
            className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border border-white/15"
              style={{
                background: `linear-gradient(135deg, ${selectedTrack.theme.bgSecondary}, ${selectedTrack.theme.surfaceColor})`,
                boxShadow: `0 0 14px ${selectedTrack.theme.borderGlow}44`,
              }}
            >
              <MapIcon className="w-6 h-6" style={{ color: selectedTrack.theme.accentColor }} />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-slate-400">
                {progress.useRandomTrack ? 'Random Rotation' : `Track · ${selectedTrack.difficulty}`}
              </div>
              <div className="text-sm font-bold text-white truncate">
                {progress.useRandomTrack ? 'Random Track Mode' : selectedTrack.name}
              </div>
              <div className="text-xs text-amber-300">8 Tracks Available</div>
            </div>
          </button>
        </div>

        {/* Primary & Secondary Menu Actions */}
        <div className="w-full max-w-md flex flex-col gap-3">
          <button
            type="button"
            onClick={() => handleAction(onPlayModes)}
            className="w-full py-4 px-8 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 text-slate-950 font-display font-black text-xl tracking-wide shadow-[0_0_32px_rgba(0,240,255,0.4)] hover:shadow-[0_0_44px_rgba(0,240,255,0.65)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <Play className="w-6 h-6 fill-slate-950" />
            <span>PLAY</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(onOpenOnline)}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-violet-600/90 to-indigo-600/90 hover:brightness-110 border border-violet-400/50 text-white font-display font-bold text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer"
          >
            <Globe className="w-5 h-5 text-cyan-300" />
            <span>ONLINE MULTIPLAYER</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleAction(onOpenTracks)}
              className="py-3.5 px-4 rounded-xl bg-slate-900/85 border border-slate-700/80 hover:border-cyan-400/60 hover:bg-slate-800/90 text-white font-semibold text-sm sm:text-base transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>TRACK SELECT</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenShop)}
              className="py-3.5 px-4 rounded-xl bg-slate-900/85 border border-slate-700/80 hover:border-amber-400/60 hover:bg-slate-800/90 text-white font-semibold text-sm sm:text-base transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
              <span>FOOD SHOP</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleAction(onOpenHowToPlay)}
              className="py-3 px-4 rounded-xl bg-slate-900/75 border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200 font-medium text-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
              <span>HOW TO PLAY</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenSettings)}
              className="py-3 px-4 rounded-xl bg-slate-900/75 border border-slate-800 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200 font-medium text-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Settings className="w-4 h-4 text-purple-400 shrink-0" />
              <span>SETTINGS</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center text-xs text-slate-500">
        Solo Mode · Local Split-Screen · Team Mode · Online Rooms
      </footer>
    </div>
  );
};
