import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Zap,
  Coins,
  Settings,
  WifiOff,
  Shuffle,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getTrackById } from '../data/tracks';
import { DualPlayerInputState, RaceEngine } from '../engine/raceEngine';
import {
  finalizeOnlineRoom,
  leaveOnlineRoom,
  publishRaceTelemetry,
  recordOnlineCoinCollected,
  subscribeToOnlineRoom,
} from '../services/onlineMultiplayer';
import {
  AudioSettings,
  PlayerProgress,
  RaceHudSnapshot,
  RaceLaunchConfig,
  RaceResult,
} from '../types/game';
import { formatRaceTime } from './TrackSelect';

interface RaceScreenProps {
  launchConfig: RaceLaunchConfig;
  progress: PlayerProgress;
  settings: AudioSettings;
  raceRunId: number;
  onFinishRace: (result: RaceResult) => void;
  onRestartRace: () => void;
  onExitToMenu: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

function ordinalSuffix(pos: number): string {
  if (pos === 1) return 'st';
  if (pos === 2) return 'nd';
  if (pos === 3) return 'rd';
  return 'th';
}

export const RaceScreen: React.FC<RaceScreenProps> = ({
  launchConfig,
  progress,
  settings,
  raceRunId,
  onFinishRace,
  onRestartRace,
  onExitToMenu,
  onToggleMute,
  onOpenSettings,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);
  const pausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const inputRef = useRef<DualPlayerInputState>({
    p1: { up: false, down: false, left: false, right: false, boost: false, joyX: 0, joyY: 0 },
    p2: { up: false, down: false, left: false, right: false, boost: false },
  });

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const track = useMemo(
    () => getTrackById(launchConfig.trackId, launchConfig.raceSeed),
    [launchConfig.trackId, launchConfig.raceSeed]
  );

  const [hud, setHud] = useState<RaceHudSnapshot>({
    countdown: 3,
    elapsedMs: 0,
    totalRacers: 6,
    isTeamRace: launchConfig.isTeamRace,
    redScore: 0,
    blueScore: 0,
    p1: {
      position: 1,
      boostEnergy: 100,
      isBoosting: false,
      coins: 0,
      progressPct: 0,
      speedKmh: 0,
      finished: false,
    },
    standings: [],
    minimapRacers: [],
  });

  const minimapData = useMemo(() => {
    const pts = track.samples.filter((_, idx) => idx % 5 === 0);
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
    const pad = 240;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: Math.max(1, maxX - minX + pad * 2),
      height: Math.max(1, maxY - minY + pad * 2),
      path: pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(0)} ${p.y.toFixed(0)}`).join(' '),
    };
  }, [track]);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    const onOffline = () => setReconnecting(true);
    const onOnline = () => setReconnecting(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const showTouchControls =
    launchConfig.mode !== 'local' &&
    (settings.touchControlsMode === 'always' ||
      (settings.touchControlsMode === 'auto' && isTouchDevice));

  const togglePause = useCallback(() => {
    // Online races do not pause simulation globally; pause opens menu overlay only
    setIsPaused((prev) => {
      const next = !prev;
      pausedRef.current = launchConfig.mode === 'online' ? false : next;
      return next;
    });
  }, [launchConfig.mode]);

  // Initialize RaceEngine & Game Loop
  useEffect(() => {
    pausedRef.current = false;
    setIsPaused(false);
    inputRef.current = {
      p1: { up: false, down: false, left: false, right: false, boost: false, joyX: 0, joyY: 0 },
      p2: { up: false, down: false, left: false, right: false, boost: false },
    };

    const previousBest = progress.bestTimesMs[track.id] ?? null;
    const isFirstClear = !progress.completedTracks.includes(track.id);

    const engine = new RaceEngine(launchConfig, previousBest, isFirstClear, {
      onFinish: onFinishRace,
      onLocalCoinCollected: (coinId) => {
        if (launchConfig.mode === 'online' && launchConfig.onlineRoomCode && launchConfig.localUid) {
          recordOnlineCoinCollected(
            launchConfig.onlineRoomCode,
            launchConfig.raceSeed,
            coinId,
            launchConfig.localUid
          );
        }
      },
      onLocalTelemetry: (racer) => {
        if (launchConfig.mode === 'online' && launchConfig.onlineRoomCode && launchConfig.localUid) {
          publishRaceTelemetry(launchConfig.onlineRoomCode, launchConfig.localUid, racer);
        }
      },
      onLocalPlayerFinished: (racer, allDone) => {
        if (launchConfig.mode === 'online' && launchConfig.onlineRoomCode && launchConfig.localUid) {
          publishRaceTelemetry(launchConfig.onlineRoomCode, launchConfig.localUid, racer);
          if (allDone) {
            const hudNow = engine.getHudSnapshot();
            const winner = hudNow.standings[0]?.name || racer.name;
            const winTeam = launchConfig.isTeamRace
              ? hudNow.redScore >= hudNow.blueScore
                ? 'red'
                : 'blue'
              : 'none';
            finalizeOnlineRoom(launchConfig.onlineRoomCode, winner, winTeam);
          }
        }
      },
    });
    engineRef.current = engine;

    soundEngine.setRaceMusicMode(true, track.theme.musicPreset);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current) {
        engine.update(dt, inputRef.current);
      }

      engine.render(ctx, window.innerWidth, window.innerHeight);

      hudTimer += dt;
      if (hudTimer >= 0.05) {
        hudTimer = 0;
        setHud(engine.getHudSnapshot());
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      soundEngine.setRaceMusicMode(false, 0);
    };
  }, [launchConfig, track, raceRunId, onFinishRace]);

  // Online Real-Time Firestore Subscription during Race
  useEffect(() => {
    if (launchConfig.mode !== 'online' || !launchConfig.onlineRoomCode) return;

    const unsub = subscribeToOnlineRoom(launchConfig.onlineRoomCode, {
      onRoom: (room) => {
        setReconnecting(false);
        if (room && room.status === 'finished') {
          engineRef.current?.forceOnlineComplete();
        }
      },
      onPlayers: (players) => {
        engineRef.current?.syncRemotePlayers(players);
      },
      onMessages: () => {},
      onCoins: (coinDocIds) => {
        const prefix = `${launchConfig.raceSeed}_`;
        const matching = coinDocIds
          .filter((id) => id.startsWith(prefix))
          .map((id) => id.slice(prefix.length));
        engineRef.current?.syncCollectedCoins(matching);
      },
      onError: () => {
        setReconnecting(true);
      },
    });

    return unsub;
  }, [launchConfig.mode, launchConfig.onlineRoomCode, launchConfig.raceSeed]);

  // Keyboard Controls (Separated for Local 2P Split-Screen vs Single/Online/Team!)
  useEffect(() => {
    const isLocal2P = launchConfig.mode === 'local';

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      const key = e.key.toLowerCase();

      if (key === 'w') {
        e.preventDefault();
        inputRef.current.p1.up = true;
      } else if (key === 's') {
        e.preventDefault();
        inputRef.current.p1.down = true;
      } else if (key === 'a') {
        e.preventDefault();
        inputRef.current.p1.left = true;
      } else if (key === 'd') {
        e.preventDefault();
        inputRef.current.p1.right = true;
      } else if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        inputRef.current.p1.boost = true;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isLocal2P) inputRef.current.p2.up = true;
        else inputRef.current.p1.up = true;
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (isLocal2P) inputRef.current.p2.down = true;
        else inputRef.current.p1.down = true;
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isLocal2P) inputRef.current.p2.left = true;
        else inputRef.current.p1.left = true;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLocal2P) inputRef.current.p2.right = true;
        else inputRef.current.p1.right = true;
      } else if (e.key === 'Enter' || e.key === '/' || e.code === 'ShiftRight') {
        if (isLocal2P) {
          e.preventDefault();
          inputRef.current.p2.boost = true;
        }
      } else if (e.key === 'Escape' || key === 'p') {
        togglePause();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w') inputRef.current.p1.up = false;
      else if (key === 's') inputRef.current.p1.down = false;
      else if (key === 'a') inputRef.current.p1.left = false;
      else if (key === 'd') inputRef.current.p1.right = false;
      else if (e.code === 'Space' || e.code === 'ShiftLeft') inputRef.current.p1.boost = false;
      else if (e.key === 'ArrowUp') {
        if (isLocal2P) inputRef.current.p2.up = false;
        else inputRef.current.p1.up = false;
      } else if (e.key === 'ArrowDown') {
        if (isLocal2P) inputRef.current.p2.down = false;
        else inputRef.current.p1.down = false;
      } else if (e.key === 'ArrowLeft') {
        if (isLocal2P) inputRef.current.p2.left = false;
        else inputRef.current.p1.left = false;
      } else if (e.key === 'ArrowRight') {
        if (isLocal2P) inputRef.current.p2.right = false;
        else inputRef.current.p1.right = false;
      } else if (e.key === 'Enter' || e.key === '/' || e.code === 'ShiftRight') {
        inputRef.current.p2.boost = false;
      }
    };

    const onBlur = () => {
      inputRef.current.p1 = {
        up: false,
        down: false,
        left: false,
        right: false,
        boost: false,
        joyX: 0,
        joyY: 0,
      };
      inputRef.current.p2 = {
        up: false,
        down: false,
        left: false,
        right: false,
        boost: false,
      };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [launchConfig.mode, togglePause]);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    setJoyKnob({ x: dx, y: dy });
    inputRef.current.p1.joyX = dx / maxR;
    inputRef.current.p1.joyY = dy / maxR;
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    inputRef.current.p1.joyX = 0;
    inputRef.current.p1.joyY = 0;
  };

  const handleExit = async () => {
    if (launchConfig.mode === 'online' && launchConfig.onlineRoomCode && launchConfig.localUid) {
      await leaveOnlineRoom(launchConfig.onlineRoomCode, launchConfig.localUid, 'Racer');
    }
    onExitToMenu();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070B19] select-none">
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Top HUD */}
      <div className="absolute top-0 inset-x-0 z-20 p-3 sm:p-4 flex items-start justify-between gap-3 pointer-events-none">
        {/* Left HUD: P1 Status */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 pointer-events-auto">
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/70 rounded-2xl px-4 py-2.5 flex items-center gap-4">
            <div>
              <div className="text-[11px] text-cyan-300 font-semibold">
                {launchConfig.mode === 'local' ? 'P1 (WASD)' : 'Position'}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-black text-white leading-none font-mono-num">
                {hud.p1.position}
                <span className="text-sm font-bold text-cyan-400">
                  {ordinalSuffix(hud.p1.position)}
                </span>
                <span className="text-xs text-slate-500 font-normal"> / {hud.totalRacers}</span>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div>
              <div className="text-[11px] text-slate-400 font-medium">Time</div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-white leading-tight">
                {formatRaceTime(hud.elapsedMs)}
              </div>
            </div>

            {launchConfig.mode !== 'local' && (
              <>
                <div className="h-8 w-px bg-slate-800 hidden sm:block" />
                <div className="hidden sm:block">
                  <div className="text-[11px] text-slate-400 font-medium">Coins</div>
                  <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400 flex items-center gap-1 leading-tight">
                    <Coins className="w-4 h-4" />
                    <span>{hud.p1.coins}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* P1 Boost Meter */}
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/70 rounded-2xl px-3.5 py-2.5 min-w-[140px] sm:min-w-[175px]">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-cyan-300 font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                {launchConfig.mode === 'local' ? 'P1 Boost' : 'Boost'}
              </span>
              <span className="font-mono-num text-slate-300">{hud.p1.speedKmh} km/h</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.p1.isBoosting
                    ? 'bg-gradient-to-r from-amber-300 to-cyan-300'
                    : 'bg-gradient-to-r from-cyan-500 to-sky-400'
                }`}
                style={{ width: `${Math.round(hud.p1.boostEnergy)}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
              <span className="truncate max-w-[95px]">{track.name}</span>
              <span>{Math.round(hud.p1.progressPct)}%</span>
            </div>
          </div>
        </div>

        {/* Center Team Scoreboard (in Team Mode / Online Team Mode) */}
        {hud.isTeamRace && (
          <div className="bg-slate-950/90 backdrop-blur-md border border-slate-700 rounded-2xl px-4 py-2 flex items-center gap-4 pointer-events-auto">
            <div className="text-center">
              <div className="text-[10px] font-bold text-rose-400">RED TEAM</div>
              <div className="font-mono-num text-xl font-black text-white">{hud.redScore}</div>
            </div>
            <span className="text-xs text-slate-500 font-bold">VS</span>
            <div className="text-center">
              <div className="text-[10px] font-bold text-blue-400">BLUE TEAM</div>
              <div className="font-mono-num text-xl font-black text-white">{hud.blueScore}</div>
            </div>
          </div>
        )}

        {/* Right HUD: P2 Status (Split-Screen) OR Live Leaderboard + Quick Controls */}
        <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-2">
            {hud.p2 && (
              <div className="bg-slate-950/85 backdrop-blur-md border border-amber-400/50 rounded-2xl px-3.5 py-2 flex items-center gap-3">
                <div>
                  <div className="text-[11px] text-amber-300 font-semibold">P2 (Arrows)</div>
                  <div className="font-display text-xl font-black text-white font-mono-num leading-none">
                    {hud.p2.position}
                    <span className="text-xs text-amber-400">{ordinalSuffix(hud.p2.position)}</span>
                  </div>
                </div>
                <div className="w-20">
                  <div className="text-[10px] text-slate-400 font-mono-num text-right mb-1">
                    {Math.round(hud.p2.progressPct)}%
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round(hud.p2.boostEnergy)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleMute();
              }}
              className="p-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/70 text-slate-200 hover:text-cyan-300 cursor-pointer"
              aria-label={settings.muted ? 'Unmute' : 'Mute'}
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {launchConfig.mode !== 'online' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onRestartRace();
                }}
                className="p-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/70 text-slate-200 hover:text-amber-300 cursor-pointer"
                aria-label="Restart race"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                togglePause();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/70 text-white hover:border-cyan-400/60 text-xs font-bold cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>

          {/* Live Leaderboard */}
          {launchConfig.mode !== 'local' && (
            <div className="hidden md:block w-56 bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-2xl p-3">
              <div className="text-[11px] font-semibold text-slate-400 mb-2">
                {hud.isTeamRace ? 'Team Standings' : 'Live Standings'}
              </div>
              <div className="space-y-1.5">
                {hud.standings.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between text-xs px-2 py-1 rounded-lg ${
                      r.isPlayer
                        ? 'bg-cyan-500/20 border border-cyan-400/40 text-white font-bold'
                        : 'text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num w-3 text-slate-400">{r.position}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            r.team === 'red'
                              ? '#EF4444'
                              : r.team === 'blue'
                              ? '#3B82F6'
                              : r.color,
                        }}
                      />
                      <span className="truncate">{r.name}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {!r.connected ? 'OFF' : r.finished ? 'FIN' : `${Math.round(r.progressPct)}%`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reconnecting Banner */}
      {reconnecting && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-amber-500/90 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg">
          <WifiOff className="w-4 h-4" />
          <span>Connection unstable — reconnecting to race server...</span>
        </div>
      )}

      {/* Minimap */}
      {launchConfig.mode !== 'local' && (
        <div
          className={`absolute z-20 pointer-events-none ${
            showTouchControls ? 'bottom-36 right-4 hidden sm:block' : 'bottom-4 right-4'
          }`}
        >
          <div className="bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-2xl p-2 w-36 h-28 sm:w-44 sm:h-32">
            <svg
              viewBox={`${minimapData.minX} ${minimapData.minY} ${minimapData.width} ${minimapData.height}`}
              className="w-full h-full"
              aria-label="Track minimap"
            >
              <path
                d={minimapData.path}
                fill="none"
                stroke={track.theme.wallColor}
                strokeOpacity="0.45"
                strokeWidth="170"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {hud.minimapRacers.map((r) => (
                <circle
                  key={r.id}
                  cx={r.x}
                  cy={r.y}
                  r={r.isPlayer ? 130 : 85}
                  fill={
                    r.team === 'red'
                      ? '#EF4444'
                      : r.team === 'blue'
                      ? '#3B82F6'
                      : r.isPlayer
                      ? '#00F0FF'
                      : r.color
                  }
                  stroke={r.isPlayer ? '#FFFFFF' : 'none'}
                  strokeWidth={r.isPlayer ? 45 : 0}
                />
              ))}
            </svg>
          </div>
        </div>
      )}

      {/* Controls Hint */}
      {!showTouchControls && (
        <div className="absolute bottom-4 left-4 z-20 pointer-events-none hidden sm:block">
          <div className="bg-slate-950/75 backdrop-blur-sm border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-400">
            {launchConfig.mode === 'local' ? (
              <>
                <span className="text-cyan-300 font-bold">P1:</span> WASD + Space
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="text-amber-300 font-bold">P2:</span> Arrows + Enter
              </>
            ) : (
              <>
                Steer: <span className="text-slate-200 font-semibold">WASD / Arrows</span>
                <span className="mx-2" aria-hidden="true">·</span>
                Boost: <span className="text-cyan-300 font-semibold">Space</span>
                <span className="mx-2" aria-hidden="true">·</span>
                Pause: <span className="text-slate-200 font-semibold">Esc</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Countdown + Selected Track Reveal Banner */}
      {hud.countdown !== null && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-none px-4">
          <div className="mb-4 px-5 py-2.5 rounded-2xl bg-slate-950/85 border border-slate-700 text-center">
            <div className="text-xs text-cyan-300 font-semibold flex items-center justify-center gap-1.5">
              {launchConfig.wasRandomTrack && <Shuffle className="w-3.5 h-3.5 text-amber-300" />}
              <span>
                {launchConfig.wasRandomTrack ? 'Random Track Selected' : 'Now Racing'}
              </span>
            </div>
            <div className="font-display text-xl sm:text-2xl font-black text-white">
              {track.name}
            </div>
            <div className="text-xs text-slate-400">
              {track.subtitle} · {track.difficulty}
            </div>
          </div>

          <div
            key={String(hud.countdown)}
            className="font-display text-7xl sm:text-9xl font-black tracking-tight drop-shadow-[0_0_40px_rgba(0,240,255,0.65)] animate-bounce"
            style={{
              color: hud.countdown === 'GO' ? '#34D399' : '#FFFFFF',
            }}
          >
            {hud.countdown === 'GO' ? 'GO!' : hud.countdown}
          </div>
        </div>
      )}

      {/* Mobile Touch Controls (Single Player / Team / Online) */}
      {showTouchControls && !isPaused && (
        <div className="absolute inset-x-0 bottom-0 z-20 p-5 flex items-end justify-between pointer-events-none">
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              joyPointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerIdRef.current === e.pointerId) resetJoystick();
            }}
            onPointerCancel={(e) => {
              if (joyPointerIdRef.current === e.pointerId) resetJoystick();
            }}
            className="pointer-events-auto relative w-32 h-32 rounded-full bg-slate-950/65 border-2 border-cyan-400/45 backdrop-blur-sm touch-none flex items-center justify-center"
            aria-label="Steering joystick"
          >
            <div
              className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-300 to-sky-500 shadow-[0_0_18px_rgba(0,240,255,0.6)] border-2 border-white/70"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              inputRef.current.p1.boost = true;
            }}
            onPointerUp={() => {
              inputRef.current.p1.boost = false;
            }}
            onPointerLeave={() => {
              inputRef.current.p1.boost = false;
            }}
            onPointerCancel={() => {
              inputRef.current.p1.boost = false;
            }}
            className="pointer-events-auto w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 active:scale-95 border-2 border-amber-200/80 shadow-[0_0_24px_rgba(251,191,36,0.5)] flex flex-col items-center justify-center text-slate-950 font-display font-black touch-none cursor-pointer"
          >
            <Zap className="w-7 h-7 fill-slate-950" />
            <span className="text-xs tracking-wide mt-0.5">BOOST</span>
          </button>
        </div>
      )}

      {/* Pause / In-Race Menu Modal */}
      {isPaused && (
        <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-black text-white text-center mb-1">
              {launchConfig.mode === 'online' ? 'Race Options' : 'Race Paused'}
            </h2>
            <p className="text-sm text-slate-400 text-center mb-6">
              {track.name} · Position {hud.p1.position}/{hud.totalRacers}
            </p>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  togglePause();
                }}
                className="w-full py-3 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Resume Race</span>
              </button>

              {launchConfig.mode !== 'online' && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onRestartRace();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Race</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenSettings();
                }}
                className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  handleExit();
                }}
                className="w-full py-3 px-4 rounded-xl bg-slate-950 border border-slate-700 hover:border-slate-500 text-slate-300 font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>{launchConfig.mode === 'online' ? 'Leave Online Room' : 'Main Menu'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
