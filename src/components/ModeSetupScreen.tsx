import React from 'react';
import { ArrowLeft, Play, Shield, Shuffle, Users } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { FOOD_CHARACTERS } from '../data/characters';
import { TRACKS } from '../data/tracks';
import {
  DifficultyLevel,
  FoodCharacterId,
  PlayerProgress,
  TrackId,
} from '../types/game';
import { CharacterPreview } from './CharacterPreview';

interface ModeSetupScreenProps {
  mode: 'solo' | 'local' | 'team';
  progress: PlayerProgress;
  onBack: () => void;
  onUpdateProgress: (patch: Partial<PlayerProgress>) => void;
  onStartRace: () => void;
}

export const ModeSetupScreen: React.FC<ModeSetupScreenProps> = ({
  mode,
  progress,
  onBack,
  onUpdateProgress,
  onStartRace,
}) => {
  const unlockedChars = FOOD_CHARACTERS.filter((c) =>
    progress.unlockedCharacters.includes(c.id)
  );

  const title =
    mode === 'solo'
      ? 'Solo Race Setup'
      : mode === 'local'
      ? 'Local 2-Player Split-Screen'
      : 'Team Race Setup';

  const subtitle =
    mode === 'solo'
      ? 'Pick your food racer, difficulty, rivals, and track.'
      : mode === 'local'
      ? 'Player 1 uses WASD + Space · Player 2 uses Arrow Keys + Enter'
      : 'Pick Red or Blue Team, squad size, and track.';

  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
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
              <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
                {title}
              </h1>
              <p className="text-sm text-slate-400">{subtitle}</p>
            </div>
          </div>
        </header>

        {/* Character Selection */}
        <div
          className={`grid grid-cols-1 ${
            mode === 'local' ? 'md:grid-cols-2' : ''
          } gap-5`}
        >
          {/* Player 1 */}
          <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
            <h2 className="font-display text-base font-bold text-white mb-3">
              {mode === 'local' ? 'Player 1 Character (WASD)' : 'Choose Your Food Character'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {unlockedChars.map((c) => {
                const active = progress.selectedCharacter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateProgress({ selectedCharacter: c.id });
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <CharacterPreview
                      character={c}
                      size={44}
                      animate={active}
                      team={mode === 'team' ? progress.selectedTeam : 'none'}
                    />
                    <span className="text-xs font-semibold text-white truncate max-w-full">
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player 2 in Local Split-Screen */}
          {mode === 'local' && (
            <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
              <h2 className="font-display text-base font-bold text-white mb-3">
                Player 2 Character (Arrow Keys)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {FOOD_CHARACTERS.slice(0, 10).map((c) => {
                  const isUnlocked =
                    progress.unlockedCharacters.includes(c.id) || c.price <= 110;
                  const active = progress.player2Character === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateProgress({ player2Character: c.id });
                      }}
                      className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                        !isUnlocked
                          ? 'bg-slate-950/30 border-slate-900 opacity-40 cursor-not-allowed'
                          : active
                          ? 'bg-amber-500/15 border-amber-400 cursor-pointer'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-600 cursor-pointer'
                      }`}
                    >
                      <CharacterPreview character={c} size={44} animate={active} />
                      <span className="text-xs font-semibold text-white truncate max-w-full">
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Mode-specific Rules: Difficulty, AI count, or Team selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {mode === 'team' ? (
            <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2 mb-3">
                <Shield className="w-4 h-4 text-rose-400" />
                <span>Select Your Team</span>
              </h2>
              <div className="grid grid-cols-2 gap-3 mb-5">
                {(['red', 'blue'] as const).map((tm) => {
                  const active = progress.selectedTeam === tm;
                  return (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateProgress({ selectedTeam: tm });
                      }}
                      className={`py-3.5 px-4 rounded-xl border font-display font-black text-sm transition-all cursor-pointer ${
                        active
                          ? tm === 'red'
                            ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                            : 'bg-blue-500/25 border-blue-400 text-blue-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {tm === 'red' ? 'RED TEAM' : 'BLUE TEAM'}
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-semibold text-slate-400 mb-2">
                Racers Per Team
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[2, 3, 4].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateProgress({ teamSize: sz });
                    }}
                    className={`py-2.5 rounded-xl font-mono-num text-sm font-bold border cursor-pointer ${
                      progress.teamSize === sz
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {sz} vs {sz}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>AI Opponents</span>
              </h2>
              <div className="grid grid-cols-3 gap-2 mb-5">
                {(mode === 'solo' ? [3, 4, 5] : [0, 2, 4]).map((cnt) => {
                  const current =
                    mode === 'solo' ? progress.soloAiCount : progress.localAiCount;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateProgress(
                          mode === 'solo' ? { soloAiCount: cnt } : { localAiCount: cnt }
                        );
                      }}
                      className={`py-2.5 rounded-xl font-mono-num text-sm font-bold border cursor-pointer ${
                        current === cnt
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      {cnt} {cnt === 1 ? 'Bot' : 'Bots'}
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-semibold text-slate-400 mb-2">
                Difficulty Level
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateProgress({ difficulty: d });
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                      progress.difficulty === d
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Difficulty in Team Mode OR Track Picker preview */}
          {mode === 'team' && (
            <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
              <h2 className="font-display text-base font-bold text-white mb-3">
                AI Difficulty
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateProgress({ difficulty: d });
                    }}
                    className={`py-3 rounded-xl text-sm font-bold capitalize border cursor-pointer ${
                      progress.difficulty === d
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-4 leading-relaxed">
                Team scores are calculated from every racer&apos;s finishing position. Higher difficulty awards bonus coins!
              </p>
            </div>
          )}
        </div>

        {/* Track Selector + Random Track */}
        <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-base font-bold text-white">
              Select Racing Track (8 Unique Worlds)
            </h2>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateProgress({ useRandomTrack: !progress.useRandomTrack });
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                progress.useRandomTrack
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span>RANDOM TRACK {progress.useRandomTrack ? '(Active)' : ''}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TRACKS.map((t) => {
              const selected = !progress.useRandomTrack && progress.selectedTrack === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateProgress({
                      selectedTrack: t.id as TrackId,
                      useRandomTrack: false,
                    });
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-cyan-500/15 border-cyan-400'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-bold" style={{ color: t.theme.accentColor }}>
                    {t.difficulty}
                  </div>
                  <div className="text-sm font-bold text-white truncate mt-0.5">
                    {t.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {t.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Launch Race */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onStartRace();
          }}
          className="w-full py-4 px-8 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xl tracking-wide shadow-[0_0_32px_rgba(0,240,255,0.35)] flex items-center justify-center gap-3 cursor-pointer"
        >
          <Play className="w-6 h-6 fill-slate-950" />
          <span>START RACE</span>
        </button>
      </div>
    </div>
  );
};
