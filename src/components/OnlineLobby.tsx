import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  MessageSquare,
  Play,
  Send,
  Shuffle,
  UserX,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { FOOD_CHARACTERS } from '../data/characters';
import { TRACKS, getTrackById, pickRandomTrack } from '../data/tracks';
import {
  kickDisconnectedPlayer,
  leaveOnlineRoom,
  sendRoomMessage,
  startOnlineRace,
  subscribeToOnlineRoom,
  updateLobbyPlayer,
  updateOnlineRoomConfig,
} from '../services/onlineMultiplayer';
import {
  FoodCharacterId,
  OnlineChatMessage,
  OnlinePlayerDoc,
  OnlineRoomDoc,
  PlayerProgress,
  TeamId,
  TrackId,
} from '../types/game';
import { CharacterPreview } from './CharacterPreview';

interface OnlineLobbyProps {
  roomCode: string;
  user: User;
  progress: PlayerProgress;
  onSelectCharacter: (id: FoodCharacterId) => void;
  onLeave: () => void;
  onRaceStart: (
    room: OnlineRoomDoc,
    players: OnlinePlayerDoc[]
  ) => void;
}

const QUICK_CHATS = [
  "Let's go!",
  'Good luck!',
  'Pick Random!',
  'Watch out!',
  'Rematch!',
  'GG!',
];

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  roomCode,
  user,
  progress,
  onSelectCharacter,
  onLeave,
  onRaceStart,
}) => {
  const [room, setRoom] = useState<OnlineRoomDoc | null>(null);
  const [players, setPlayers] = useState<OnlinePlayerDoc[]>([]);
  const [messages, setMessages] = useState<OnlineChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const launchedSeedRef = useRef<number>(0);

  useEffect(() => {
    const unsub = subscribeToOnlineRoom(roomCode, {
      onRoom: (nextRoom) => {
        setConnectionError(null);
        setRoom(nextRoom);
      },
      onPlayers: setPlayers,
      onMessages: setMessages,
      onCoins: () => {},
      onError: (err) => {
        setConnectionError(err.message || 'Connection lost. Reconnecting...');
      },
    });
    return unsub;
  }, [roomCode]);

  // Keep player's heartbeat alive in lobby
  useEffect(() => {
    const interval = window.setInterval(() => {
      updateLobbyPlayer(roomCode, user.uid, { connected: true }).catch(() => {});
    }, 6000);
    return () => clearInterval(interval);
  }, [roomCode, user.uid]);

  // Trigger synchronized transition to RaceScreen when room enters 'racing'
  useEffect(() => {
    if (
      room &&
      room.status === 'racing' &&
      players.length > 0 &&
      launchedSeedRef.current !== room.raceSeed
    ) {
      launchedSeedRef.current = room.raceSeed;
      onRaceStart(room, players);
    }
  }, [room, players, onRaceStart]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const localPlayer = useMemo(
    () => players.find((p) => p.uid === user.uid),
    [players, user.uid]
  );
  const isHost = room?.hostId === user.uid;
  const activeTrack = room ? getTrackById(room.trackId) : TRACKS[0];
  const unlockedChars = FOOD_CHARACTERS.filter((c) =>
    progress.unlockedCharacters.includes(c.id)
  );

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  }, [roomCode]);

  const handleCopyInvite = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleLeave = async () => {
    soundEngine.playClick();
    await leaveOnlineRoom(roomCode, user.uid, localPlayer?.name || 'Racer');
    onLeave();
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput('');
    await sendRoomMessage(roomCode, user.uid, localPlayer?.name || 'Racer', msg, 'chat');
  };

  const handleStartRace = async () => {
    if (!room || !isHost) return;
    setStarting(true);
    try {
      let chosenTrack: TrackId = room.trackId;
      if (room.randomTrack) {
        chosenTrack = pickRandomTrack(room.trackId, progress.recentTracks).trackId;
      }
      const nextSeed = Math.floor(Math.random() * 900000) + 10000;
      await startOnlineRace(roomCode, chosenTrack, nextSeed);
    } finally {
      setStarting(false);
    }
  };

  const totalRacers = players.length + (room?.aiCount ?? 0);
  const canHostStart = isHost && totalRacers >= 2 && !starting;

  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto">
        {/* Top Lobby Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLeave}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-rose-400/60 text-slate-200 hover:text-rose-200 text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Leave Room</span>
            </button>

            <div>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>Room Code</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  {connectionError ? (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">Reconnecting...</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="w-3.5 h-3.5" />
                      <span>Connected</span>
                    </>
                  )}
                </span>
              </div>
              <div className="font-mono-num text-2xl sm:text-3xl font-black tracking-widest text-cyan-300">
                {roomCode}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-500/40 hover:bg-cyan-500/10 text-cyan-300 text-sm font-semibold cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </header>

        {!room ? (
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-10 text-center">
            <p className="text-slate-300 mb-4">
              {connectionError || 'Loading room lobby...'}
            </p>
            <button
              type="button"
              onClick={onLeave}
              className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Back to Online Hub
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 cols: Players + Character + Host Controls */}
            <div className="lg:col-span-7 space-y-6">
              {/* Players Card */}
              <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-cyan-400" />
                    <span>
                      Connected Racers ({players.length} / {room.maxPlayers})
                    </span>
                  </h2>
                  <span className="text-xs text-slate-400">
                    {players.length < 2
                      ? 'Waiting for players...'
                      : `${players.filter((p) => p.ready).length}/${players.length} Ready`}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {players.map((p) => {
                    const char = FOOD_CHARACTERS.find((c) => c.id === p.characterId) ?? FOOD_CHARACTERS[0];
                    const isSelf = p.uid === user.uid;
                    const stale = Date.now() - p.lastSeenMs > 18000;

                    return (
                      <div
                        key={p.uid}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                          isSelf
                            ? 'bg-cyan-500/10 border-cyan-400/40'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CharacterPreview
                            character={char}
                            size={40}
                            team={room.mode === 'team' ? p.team : 'none'}
                            animate={p.ready}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-white truncate">
                                {p.name}
                              </span>
                              {p.isHost && (
                                <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              {isSelf && (
                                <span className="text-[11px] text-cyan-300">(You)</span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {char.name}
                              {room.mode === 'team' && (
                                <>
                                  <span className="mx-1.5" aria-hidden="true">·</span>
                                  <span
                                    className={
                                      p.team === 'red'
                                        ? 'text-rose-400 font-semibold'
                                        : 'text-blue-400 font-semibold'
                                    }
                                  >
                                    {p.team === 'red' ? 'Red Team' : 'Blue Team'}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-xs font-bold ${
                              !p.connected || stale
                                ? 'text-amber-400'
                                : p.ready
                                ? 'text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {!p.connected || stale
                              ? 'Reconnecting'
                              : p.ready
                              ? 'Ready'
                              : 'Not Ready'}
                          </span>

                          {isHost && !isSelf && (!p.connected || stale) && (
                            <button
                              type="button"
                              onClick={() => kickDisconnectedPlayer(roomCode, p.uid)}
                              className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              title="Remove disconnected player"
                            >
                              <UserX className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Local player actions: Character, Team, Ready */}
                <div className="mt-5 pt-5 border-t border-slate-800 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-2">
                      Your Food Character
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {unlockedChars.map((c) => {
                        const active = localPlayer?.characterId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onSelectCharacter(c.id);
                              updateLobbyPlayer(roomCode, user.uid, { characterId: c.id });
                            }}
                            className={`shrink-0 p-2 rounded-xl border transition-all flex flex-col items-center gap-1 min-w-[74px] cursor-pointer ${
                              active
                                ? 'bg-cyan-500/15 border-cyan-400'
                                : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <CharacterPreview character={c} size={36} animate={active} />
                            <span className="text-[11px] font-semibold text-slate-200 truncate max-w-[66px]">
                              {c.name.split(' ')[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {room.mode === 'team' && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">Your Team:</span>
                        {(['red', 'blue'] as TeamId[]).map((tm) => (
                          <button
                            key={tm}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              updateLobbyPlayer(roomCode, user.uid, { team: tm });
                            }}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                              localPlayer?.team === tm
                                ? tm === 'red'
                                  ? 'bg-rose-500 border-rose-300 text-white'
                                  : 'bg-blue-500 border-blue-300 text-white'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {tm === 'red' ? 'Red Team' : 'Blue Team'}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        updateLobbyPlayer(roomCode, user.uid, {
                          ready: !localPlayer?.ready,
                        });
                      }}
                      className={`ml-auto px-5 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
                        localPlayer?.ready
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600'
                      }`}
                    >
                      {localPlayer?.ready ? 'Ready!' : 'Mark Ready'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Track & Room Settings (Host editable, guests read-only) */}
              <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Race Configuration
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isHost
                        ? 'You are the host — choose the track, mode, and bots.'
                        : 'Waiting for host to start the race.'}
                    </p>
                  </div>
                  <div className="text-xs font-mono-num text-cyan-300">
                    {room.randomTrack ? 'Random Track' : activeTrack.name} · {room.aiCount} Bots
                  </div>
                </div>

                {isHost ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          updateOnlineRoomConfig(roomCode, { randomTrack: true });
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          room.randomTrack
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Random</span>
                      </button>

                      {TRACKS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            updateOnlineRoomConfig(roomCode, {
                              trackId: t.id,
                              randomTrack: false,
                            });
                          }}
                          className={`p-2.5 rounded-xl border text-xs font-semibold truncate cursor-pointer ${
                            !room.randomTrack && room.trackId === t.id
                              ? 'bg-cyan-500/20 border-cyan-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">Mode:</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateOnlineRoomConfig(roomCode, {
                              mode: room.mode === 'ffa' ? 'team' : 'ffa',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          {room.mode === 'team' ? 'Team (Red vs Blue)' : 'Free-For-All'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">AI Opponents:</span>
                        {[0, 1, 2, 3, 4].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              updateOnlineRoomConfig(roomCode, { aiCount: cnt })
                            }
                            className={`w-8 h-8 rounded-lg text-xs font-mono-num font-bold cursor-pointer ${
                              room.aiCount === cnt
                                ? 'bg-cyan-400 text-slate-950'
                                : 'bg-slate-950 border border-slate-800 text-slate-300'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canHostStart}
                      onClick={() => {
                        soundEngine.playClick();
                        handleStartRace();
                      }}
                      className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 text-slate-950 font-display font-black text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Play className="w-5 h-5 fill-slate-950" />
                      <span>
                        {starting
                          ? 'Starting Race...'
                          : totalRacers < 2
                          ? 'Need 2+ Racers (Invite Friends or Add Bots)'
                          : 'START RACE'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-center text-sm text-slate-300">
                    Waiting for <span className="font-bold text-white">{room.hostName}</span> to start the race on{' '}
                    <span className="font-bold text-cyan-300">
                      {room.randomTrack ? 'a Random Track' : activeTrack.name}
                    </span>
                    ...
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Lobby Quick Chat */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900/85 border border-slate-800 p-5 flex flex-col h-[500px]">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2 mb-3">
                <MessageSquare className="w-5 h-5 text-amber-400" />
                <span>Lobby Chat</span>
              </h2>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-3">
                {messages.length === 0 ? (
                  <div className="text-xs text-slate-500 text-center py-8">
                    No messages yet. Say hello to your friends!
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`text-xs px-3 py-2 rounded-xl ${
                        m.kind === 'system'
                          ? 'bg-slate-950/50 text-slate-400 italic'
                          : m.uid === user.uid
                          ? 'bg-cyan-500/15 border border-cyan-500/30 text-slate-100'
                          : 'bg-slate-950/90 border border-slate-800 text-slate-200'
                      }`}
                    >
                      {m.kind !== 'system' && (
                        <span className="font-bold text-cyan-300 mr-1.5">
                          {m.senderName}:
                        </span>
                      )}
                      <span>{m.text}</span>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick Chat Buttons */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {QUICK_CHATS.map((qc) => (
                  <button
                    key={qc}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      sendRoomMessage(
                        roomCode,
                        user.uid,
                        localPlayer?.name || 'Racer',
                        qc,
                        'quick'
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-400/50 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    {qc}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm text-white"
                />
                <button
                  type="submit"
                  className="p-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer"
                  aria-label="Send chat message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
