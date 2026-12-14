import React from 'react';
import { ArrowLeft, CheckCircle2, Play, Shuffle, Timer } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TRACKS } from '../data/tracks';
import { PlayerProgress, TrackConfig, TrackId } from '../types/game';

interface TrackSelectProps {
  progress: PlayerProgress;
  onBack: () => void;
  onSelectTrack: (id: TrackId) => void;
  onToggleRandomTrack: () => void;
  onPlayTrack: (id: TrackId | 'random') => void;
}

export function formatRaceTime(ms: number): string {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

const TrackRouteSvg: React.FC<{ track: TrackConfig }> = ({ track }) => {
  const pts = track.samples.filter((_, idx) => idx % 4 === 0);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const pad = 220;
  const vbW = Math.max(1, maxX - minX + pad * 2);
  const vbH = Math.max(1, maxY - minY + pad * 2);
  const d = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(0)} ${p.y.toFixed(0)}`)
    .join(' ');

  const startPt = pts[0];
  const endPt = pts[pts.length - 1];

  return (
    <svg
      viewBox={`${minX - pad} ${minY - pad} ${vbW} ${vbH}`}
      className="w-full h-36 rounded-xl"
      style={{ backgroundColor: track.theme.bgPrimary }}
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke={track.theme.borderGlow}
        strokeOpacity="0.28"
        strokeWidth="190"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={track.theme.wallColor}
        strokeWidth="75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {startPt && <circle cx={startPt.x} cy={startPt.y} r="95" fill="#38BDF8" />}
      {endPt && <circle cx={endPt.x} cy={endPt.y} r="105" fill="#FFD166" />}
    </svg>
  );
};

export const TrackSelect: React.FC<TrackSelectProps> = ({
  progress,
  onBack,
  onSelectTrack,
  onToggleRandomTrack,
  onPlayTrack,
}) => {
  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
                Track Select
              </h1>
              <p className="text-sm text-slate-400">
                8 unique themed tracks · {progress.completedTracks.length} / {TRACKS.length} completed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleRandomTrack();
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                progress.useRandomTrack
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400/60'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span>Random Rotation: {progress.useRandomTrack ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onPlayTrack('random');
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 font-display font-black text-xs cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>RACE RANDOM TRACK</span>
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TRACKS.map((track) => {
            const isSelected = !progress.useRandomTrack && progress.selectedTrack === track.id;
            const isCompleted = progress.completedTracks.includes(track.id);
            const bestMs = progress.bestTimesMs[track.id];

            return (
              <div
                key={track.id}
                className={`rounded-2xl p-6 flex flex-col justify-between transition-all border ${
                  isSelected
                    ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_28px_rgba(0,240,255,0.18)]'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white">
                        {track.name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                        <span style={{ color: track.theme.accentColor }} className="font-semibold">
                          {track.difficulty}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{track.subtitle}</span>
                        {isCompleted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Cleared
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right font-mono-num">
                      <div className="text-xs text-slate-400 flex items-center justify-end gap-1">
                        <Timer className="w-3.5 h-3.5" />
                        <span>Best</span>
                      </div>
                      <div className="text-sm font-bold text-white">
                        {bestMs ? formatRaceTime(bestMs) : '--:--.--'}
                      </div>
                    </div>
                  </div>

                  <div className="my-4 border border-slate-800 rounded-xl overflow-hidden">
                    <TrackRouteSvg track={track} />
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed mb-4">
                    {track.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mb-6 font-mono-num">
                    <span>{track.boostPads.length} Boost Pads</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.ramps.length} Ramps</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.movingObstacles.length} Hazards</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.coins.length} Coins</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onPlayTrack(track.id);
                    }}
                    className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>RACE NOW</span>
                  </button>

                  {!isSelected && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectTrack(track.id);
                      }}
                      className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Select
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
