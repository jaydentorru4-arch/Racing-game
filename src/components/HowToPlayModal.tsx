import React from 'react';
import { X, Zap, Coins, ShieldAlert, ArrowUpRight, Users, Globe } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-700 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-800">
          <h2 className="font-display text-2xl font-black text-white">
            How to Play FOOD RUSH!
          </h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 text-sm text-slate-300">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
              <h3 className="font-display font-bold text-white mb-2">
                Solo, Team & Online Controls
              </h3>
              <ul className="space-y-1.5 text-slate-300 text-xs">
                <li>
                  <span className="font-bold text-cyan-300">WASD / Arrow Keys</span> — Steer your food racer
                </li>
                <li>
                  <span className="font-bold text-amber-300">Spacebar</span> — Activate turbo boost
                </li>
                <li>
                  <span className="font-bold text-slate-200">Mobile / Tablet</span> — Use the on-screen joystick & BOOST button
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
              <h3 className="font-display font-bold text-white mb-2">
                Local 2-Player Split-Screen
              </h3>
              <ul className="space-y-1.5 text-slate-300 text-xs">
                <li>
                  <span className="font-bold text-cyan-300">Player 1:</span> W, A, S, D + Spacebar boost
                </li>
                <li>
                  <span className="font-bold text-amber-300">Player 2:</span> Arrow Keys + Enter or / boost
                </li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Team Mode (Red vs Blue)</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Squad up in 2v2, 3v3, or 4v4 races. Every teammate&apos;s position earns team points!
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Real-Time Online Rooms</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Create a room, share your 6-letter code or link, chat in the lobby, and race 2–8 friends live.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Zap className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Boost Pads & Ramps</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Hit cyan pads for speed surges and yellow ramps to leap right over moving obstacles.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Coins className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">8 Tracks & Food Shop</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Use Random Track rotation for fresh tracks every race and spend coins on 10 food racers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 sm:col-span-2">
              <ArrowUpRight className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Random Track Rotation</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Random mode rotates fairly across all 8 tracks without repeating the same track twice in a row.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 sm:col-span-2">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Dynamic Track Variety</div>
                <p className="text-slate-400 text-xs mt-0.5">
                  Obstacle timings, coin lines, boost lanes, scenery props, and weather shift each race!
                </p>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="mt-7 w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-sm cursor-pointer"
        >
          Got It, Let&apos;s Race
        </button>
      </div>
    </div>
  );
};
