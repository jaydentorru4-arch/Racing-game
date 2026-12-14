import React from 'react';
import { ArrowLeft, Globe, Monitor, Shield, Trophy, User, Users } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getCharacterById } from '../data/characters';
import { CharacterPreview } from './CharacterPreview';

interface ModeSelectScreenProps {
  onBack: () => void;
  onSelectSolo: () => void;
  onSelectLocalMultiplayer: () => void;
  onSelectOnlineMultiplayer: () => void;
  onSelectTeamMode: () => void;
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  onBack,
  onSelectSolo,
  onSelectLocalMultiplayer,
  onSelectOnlineMultiplayer,
  onSelectTeamMode,
}) => {
  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6 flex flex-col">
      <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col">
        <header className="flex items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-400/60 text-slate-200 text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-black text-white">
                Select Game Mode
              </h1>
              <p className="text-sm text-slate-400">
                Choose how you want to race across 8 vibrant tracks
              </p>
            </div>
          </div>
        </header>

        {/* Three Large Interactive Mode Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 items-stretch">
          {/* 1. SOLO RACE */}
          <div className="rounded-3xl bg-slate-900/85 border border-slate-800 hover:border-cyan-400/60 p-7 flex flex-col justify-between transition-all shadow-lg">
            <div>
              <div className="h-32 rounded-2xl bg-gradient-to-br from-cyan-500/20 via-sky-950/60 to-slate-950 border border-cyan-400/25 flex items-center justify-center gap-4 mb-6">
                <CharacterPreview character={getCharacterById('taco')} size={68} boosting />
                <User className="w-10 h-10 text-cyan-300" />
              </div>

              <h2 className="font-display text-2xl font-black text-white mb-2">
                SOLO RACE
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                Battle 3 to 5 computer-controlled rivals with adjustable Easy, Medium, or Hard difficulty. Pick any track or spin Random Track!
              </p>

              <ul className="space-y-1.5 text-xs text-slate-400 mb-6">
                <li>· 3–5 AI rivals & difficulty settings</li>
                <li>· Personal best records & coin rewards</li>
                <li>· Supports Random Track rotation</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSelectSolo();
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-base cursor-pointer"
            >
              PLAY SOLO RACE
            </button>
          </div>

          {/* 2. MULTIPLAYER (Local Split-Screen + Real-Time Online) */}
          <div className="rounded-3xl bg-slate-900/85 border border-slate-800 hover:border-amber-400/60 p-7 flex flex-col justify-between transition-all shadow-lg">
            <div>
              <div className="h-32 rounded-2xl bg-gradient-to-br from-amber-500/20 via-purple-950/60 to-slate-950 border border-amber-400/25 flex items-center justify-center gap-3 mb-6">
                <CharacterPreview character={getCharacterById('burger')} size={60} boosting />
                <Users className="w-9 h-9 text-amber-300" />
                <CharacterPreview character={getCharacterById('pizza')} size={60} boosting />
              </div>

              <h2 className="font-display text-2xl font-black text-white mb-2">
                MULTIPLAYER
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                Challenge a friend side-by-side in 2-player Split-Screen on one device, or create an Online Room with a shareable invite code for 2–8 players!
              </p>

              <ul className="space-y-1.5 text-xs text-slate-400 mb-6">
                <li>· Local 2P Split-Screen (WASD vs Arrows)</li>
                <li>· Real-Time Online Rooms & Quick Chat</li>
                <li>· Works across desktop, tablet & mobile</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectLocalMultiplayer();
                }}
                className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Monitor className="w-4 h-4" />
                <span>LOCAL 2P SPLIT-SCREEN</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectOnlineMultiplayer();
                }}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 hover:brightness-110 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>ONLINE MULTIPLAYER ROOMS</span>
              </button>
            </div>
          </div>

          {/* 3. TEAM RACE */}
          <div className="rounded-3xl bg-slate-900/85 border border-slate-800 hover:border-rose-400/60 p-7 flex flex-col justify-between transition-all shadow-lg">
            <div>
              <div className="h-32 rounded-2xl bg-gradient-to-r from-rose-500/20 via-slate-950 to-blue-500/20 border border-rose-400/25 flex items-center justify-center gap-4 mb-6">
                <CharacterPreview character={getCharacterById('chili')} size={60} team="red" />
                <Trophy className="w-8 h-8 text-amber-300" />
                <CharacterPreview character={getCharacterById('sushi')} size={60} team="blue" />
              </div>

              <h2 className="font-display text-2xl font-black text-white mb-2">
                TEAM RACE
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                Join Red Team or Blue Team in 2v2, 3v3, or 4v4 squad racing! Earn points for every teammate&apos;s finish to claim the Team Cup.
              </p>

              <ul className="space-y-1.5 text-xs text-slate-400 mb-6">
                <li>· Red Team vs Blue Team squad colors</li>
                <li>· Live team scoreboard & AI teammates</li>
                <li>· Team victory celebration & bonus coins</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSelectTeamMode();
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-rose-500 to-blue-500 hover:brightness-110 text-white font-display font-black text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shield className="w-5 h-5" />
              <span>PLAY TEAM RACE</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
