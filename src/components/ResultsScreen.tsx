import React, { useEffect, useRef } from 'react';
import {
  Award,
  Coins,
  FastForward,
  Home,
  RotateCcw,
  Shield,
  ShoppingBag,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { RaceResult } from '../types/game';
import { CharacterPreview } from './CharacterPreview';
import { formatRaceTime } from './TrackSelect';

interface ResultsScreenProps {
  result: RaceResult;
  totalCoins: number;
  onPlayAgain: () => void;
  onNextRandomRace: () => void;
  onBackToOnlineLobby?: () => void;
  onMainMenu: () => void;
  onOpenShop: () => void;
}

const WinConfettiCanvas: React.FC<{ teamMode?: 'red' | 'blue' | 'none' }> = ({
  teamMode = 'none',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors =
      teamMode === 'red'
        ? ['#EF4444', '#FCA5A5', '#FACC15', '#FFFFFF']
        : teamMode === 'blue'
        ? ['#3B82F6', '#93C5FD', '#00F0FF', '#FFFFFF']
        : ['#00F0FF', '#FFD166', '#FF5E3A', '#10B981', '#EC4899', '#A855F7'];

    const pieces = Array.from({ length: 120 }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: -Math.random() * window.innerHeight,
      w: 7 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.2 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.14,
      color: colors[i % colors.length],
    }));

    let raf = 0;
    const frame = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > canvas.height + 20) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [teamMode]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
};

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  totalCoins,
  onPlayAgain,
  onNextRandomRace,
  onBackToOnlineLobby,
  onMainMenu,
  onOpenShop,
}) => {
  const isWin = result.playerPosition === 1;
  const playerTeam = result.standings.find((s) => s.playerSlot === 1)?.team ?? 'none';
  const didTeamWin = result.isTeamRace && playerTeam === result.winningTeam;
  const showCelebration = isWin || didTeamWin;

  const positionLabel = (pos: number) => {
    if (pos === 1) return '1st Place';
    if (pos === 2) return '2nd Place';
    if (pos === 3) return '3rd Place';
    return `${pos}th Place`;
  };

  let headline = isWin ? 'VICTORY!' : `Finished ${positionLabel(result.playerPosition)}`;
  if (result.isTeamRace) {
    headline =
      result.winningTeam === 'red' ? 'RED TEAM WINS!' : 'BLUE TEAM WINS!';
  } else if (result.mode === 'local' && result.player2Position !== undefined) {
    if (result.playerPosition < result.player2Position) headline = 'PLAYER 1 WINS!';
    else if (result.player2Position < result.playerPosition) headline = 'PLAYER 2 WINS!';
    else headline = 'TIE RACE!';
  }

  return (
    <div className="relative min-h-screen bg-[#070B19] text-slate-100 flex items-center justify-center px-4 py-8 overflow-y-auto">
      {showCelebration && <WinConfettiCanvas teamMode={result.isTeamRace ? result.winningTeam : 'none'} />}

      <div className="relative z-10 w-full max-w-4xl">
        {/* Hero Result Banner */}
        <div
          className={`rounded-3xl p-6 sm:p-8 mb-6 border text-center ${
            result.isTeamRace
              ? result.winningTeam === 'red'
                ? 'bg-gradient-to-b from-rose-500/20 via-slate-900/95 to-slate-900/95 border-rose-400/50'
                : 'bg-gradient-to-b from-blue-500/20 via-slate-900/95 to-slate-900/95 border-blue-400/50'
              : showCelebration
              ? 'bg-gradient-to-b from-amber-500/15 via-slate-900/95 to-slate-900/95 border-amber-400/50 shadow-[0_0_50px_rgba(251,191,36,0.18)]'
              : 'bg-slate-900/90 border-slate-800'
          }`}
        >
          <div className="flex justify-center mb-3">
            {result.isTeamRace ? (
              <div className="w-16 h-16 rounded-2xl bg-slate-950 border border-white/20 flex items-center justify-center animate-bounce">
                <Shield
                  className={`w-9 h-9 ${
                    result.winningTeam === 'red' ? 'text-rose-400' : 'text-blue-400'
                  }`}
                />
              </div>
            ) : showCelebration ? (
              <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center animate-bounce">
                <Trophy className="w-9 h-9 text-amber-300" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
                <Award className="w-8 h-8 text-cyan-300" />
              </div>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-black text-white">
            {headline}
          </h1>
          <p className="text-slate-300 mt-1.5 text-sm sm:text-base">
            {result.trackName} · Winner: <span className="font-bold text-white">{result.winnerName}</span>
          </p>

          {/* Team Score Comparison */}
          {result.isTeamRace && (
            <div className="mt-5 flex items-center justify-center gap-6 max-w-md mx-auto rounded-2xl bg-slate-950/75 border border-slate-800 p-4">
              <div>
                <div className="text-xs font-bold text-rose-400">RED TEAM</div>
                <div className="font-mono-num text-3xl font-black text-white">
                  {result.redScore} <span className="text-xs text-slate-400">pts</span>
                </div>
              </div>
              <div className="h-10 w-px bg-slate-800" />
              <div>
                <div className="text-xs font-bold text-blue-400">BLUE TEAM</div>
                <div className="font-mono-num text-3xl font-black text-white">
                  {result.blueScore} <span className="text-xs text-slate-400">pts</span>
                </div>
              </div>
            </div>
          )}

          {/* Local 2P Comparison */}
          {result.mode === 'local' && result.player2Position !== undefined && (
            <div className="mt-5 grid grid-cols-2 gap-3 max-w-lg mx-auto">
              <div className="rounded-2xl bg-slate-950/75 border border-cyan-500/40 p-3.5">
                <div className="text-xs font-bold text-cyan-300">Player 1</div>
                <div className="font-display text-2xl font-black text-white">
                  {positionLabel(result.playerPosition)}
                </div>
                <div className="font-mono-num text-xs text-slate-400">
                  {formatRaceTime(result.playerTimeMs)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950/75 border border-amber-500/40 p-3.5">
                <div className="text-xs font-bold text-amber-300">Player 2</div>
                <div className="font-display text-2xl font-black text-white">
                  {positionLabel(result.player2Position)}
                </div>
                <div className="font-mono-num text-xs text-slate-400">
                  {formatRaceTime(result.player2TimeMs ?? result.playerTimeMs)}
                </div>
              </div>
            </div>
          )}

          {/* Standard Metrics */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
              <div className="text-xs text-slate-400 mb-1">Your Position</div>
              <div className="font-display text-2xl font-black text-cyan-300">
                {positionLabel(result.playerPosition)}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
              <div className="text-xs text-slate-400 mb-1 flex items-center justify-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                <span>Finish Time</span>
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">
                {formatRaceTime(result.playerTimeMs)}
              </div>
              {result.isNewBest && (
                <div className="text-xs font-bold text-emerald-400 mt-0.5">
                  New Personal Best
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
              <div className="text-xs text-slate-400 mb-1 flex items-center justify-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Coins Earned</span>
              </div>
              <div className="font-mono-num text-2xl font-black text-amber-400">
                +{result.totalCoinsEarned}
              </div>
              <div className="text-xs text-slate-400 mt-0.5 font-mono-num">
                Balance: {totalCoins}
              </div>
            </div>
          </div>
        </div>

        {/* Two-column Details */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
          <div className="lg:col-span-3 rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
            <h2 className="font-display text-lg font-bold text-white mb-4">
              Final Race Standings
            </h2>
            <div className="space-y-2">
              {result.standings.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                    s.isPlayer
                      ? 'bg-cyan-500/15 border-cyan-400/50'
                      : 'bg-slate-950/60 border-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono-num text-sm font-bold w-6 ${
                        s.position === 1 ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      #{s.position}
                    </span>
                    <CharacterPreview
                      character={s.character}
                      size={32}
                      animate={false}
                      team={s.team}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {s.name}
                        {result.isTeamRace && (
                          <span
                            className={`ml-2 text-[11px] font-semibold ${
                              s.team === 'red' ? 'text-rose-400' : 'text-blue-400'
                            }`}
                          >
                            ({s.team === 'red' ? 'Red' : 'Blue'})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {s.character.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-sm font-semibold text-slate-200">
                    <div>{formatRaceTime(s.finishTimeMs)}</div>
                    {result.isTeamRace && (
                      <div className="text-[11px] text-amber-300">+{s.points} pts</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-2xl bg-slate-900/90 border border-slate-800 p-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white mb-4">
                Rewards Breakdown
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between text-slate-300">
                  <span>Placement Reward</span>
                  <span className="font-mono-num font-bold text-white">
                    +{result.placementReward}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Track Coins Collected</span>
                  <span className="font-mono-num font-bold text-white">
                    +{result.trackCoinsEarned}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>{result.isTeamRace ? 'Victory / Team Bonus' : '1st Place Bonus'}</span>
                  <span
                    className={`font-mono-num font-bold ${
                      result.firstPlaceBonus > 0 ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    +{result.firstPlaceBonus}
                  </span>
                </div>
                {result.firstClearBonus > 0 && (
                  <div className="flex items-center justify-between text-emerald-300">
                    <span>First Track Clear Bonus</span>
                    <span className="font-mono-num font-bold">
                      +{result.firstClearBonus}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-white">Total Earned</span>
                  <span className="font-mono-num text-lg font-black text-amber-400">
                    +{result.totalCoinsEarned} Coins
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenShop();
              }}
              className="mt-6 w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Visit Food Shop</span>
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {result.mode === 'online' && onBackToOnlineLobby ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBackToOnlineLobby();
              }}
              className="w-full sm:w-auto min-w-[210px] py-3.5 px-8 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-5 h-5" />
              <span>RETURN TO LOBBY</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNextRandomRace();
                }}
                className="w-full sm:w-auto min-w-[210px] py-3.5 px-8 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 text-slate-950 font-display font-black text-base flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(251,191,36,0.35)] cursor-pointer"
              >
                <FastForward className="w-5 h-5" />
                <span>NEXT TRACK</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onPlayAgain();
                }}
                className="w-full sm:w-auto min-w-[180px] py-3.5 px-7 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>PLAY AGAIN</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onMainMenu();
            }}
            className="w-full sm:w-auto min-w-[180px] py-3.5 px-7 rounded-2xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-5 h-5" />
            <span>MAIN MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
};
