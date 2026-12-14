import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Globe,
  LogIn,
  LogOut,
  PlusCircle,
  Users,
  AlertCircle,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { FOOD_CHARACTERS, getCharacterById } from '../data/characters';
import {
  createOnlineRoom,
  joinOnlineRoom,
  signInWithGoogle,
  signOutGoogle,
} from '../services/onlineMultiplayer';
import { FoodCharacterId, PlayerProgress } from '../types/game';
import { CharacterPreview } from './CharacterPreview';

interface OnlineHubProps {
  user: User | null;
  progress: PlayerProgress;
  initialRoomCode?: string;
  onBack: () => void;
  onSelectCharacter: (id: FoodCharacterId) => void;
  onEnteredRoom: (roomCode: string) => void;
}

export const OnlineHub: React.FC<OnlineHubProps> = ({
  user,
  progress,
  initialRoomCode = '',
  onBack,
  onSelectCharacter,
  onEnteredRoom,
}) => {
  const [playerName, setPlayerName] = useState(
    () => user?.displayName?.split(' ')[0]?.slice(0, 20) || 'Racer'
  );
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [roomMode, setRoomMode] = useState<'ffa' | 'team'>('ffa');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.displayName && playerName === 'Racer') {
      setPlayerName(user.displayName.split(' ')[0].slice(0, 20));
    }
  }, [user, playerName]);

  useEffect(() => {
    if (initialRoomCode) setRoomCodeInput(initialRoomCode);
  }, [initialRoomCode]);

  const unlockedChars = FOOD_CHARACTERS.filter((c) =>
    progress.unlockedCharacters.includes(c.id)
  );
  const activeChar = getCharacterById(progress.selectedCharacter);

  const handleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const code = await createOnlineRoom({
        user,
        playerName,
        characterId: progress.selectedCharacter,
        trackId: progress.selectedTrack,
        randomTrack: progress.useRandomTrack,
        mode: roomMode,
      });
      onEnteredRoom(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const { roomCode } = await joinOnlineRoom({
        user,
        roomCodeRaw: roomCodeInput,
        playerName,
        characterId: progress.selectedCharacter,
      });
      onEnteredRoom(roomCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-800">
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
              <h1 className="font-display text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
                <Globe className="w-7 h-7 text-cyan-400" />
                <span>Online Multiplayer</span>
              </h1>
              <p className="text-sm text-slate-400">
                Real-time internet racing rooms for 2 to 8 players
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-400">Signed in</div>
                <div className="text-sm font-bold text-white truncate max-w-[160px]">
                  {user.displayName || user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  signOutGoogle();
                }}
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-rose-400/50 text-slate-300 hover:text-rose-300 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </header>

        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!user ? (
          <div className="max-w-lg mx-auto rounded-3xl bg-slate-900/90 border border-slate-700 p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center mx-auto mb-4">
              <Globe className="w-8 h-8 text-cyan-300" />
            </div>
            <h2 className="font-display text-2xl font-black text-white mb-2">
              Connect to Online Racing
            </h2>
            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              Sign in with Google to create live multiplayer rooms, invite friends with a code or link, and race in real time across devices.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                soundEngine.playClick();
                handleSignIn();
              }}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-5 h-5" />
              <span>{busy ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Racer Identity & Food Character Picker */}
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
                <div>
                  <label htmlFor="online-name" className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Your Racer Name
                  </label>
                  <input
                    id="online-name"
                    type="text"
                    maxLength={24}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-white font-semibold text-sm"
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-400">
                      Select Your Food Character ({activeChar.name})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {unlockedChars.map((c) => {
                      const active = c.id === progress.selectedCharacter;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onSelectCharacter(c.id);
                          }}
                          className={`shrink-0 p-2 rounded-xl border transition-all flex flex-col items-center gap-1 min-w-[78px] cursor-pointer ${
                            active
                              ? 'bg-cyan-500/15 border-cyan-400'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <CharacterPreview character={c} size={40} animate={active} />
                          <span className="text-[11px] font-semibold text-slate-200 truncate max-w-[70px]">
                            {c.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Create vs Join Panels */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* CREATE ROOM */}
              <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <PlusCircle className="w-6 h-6 text-cyan-400" />
                    <h2 className="font-display text-xl font-black text-white">
                      Create Room
                    </h2>
                  </div>
                  <p className="text-sm text-slate-400 mb-5">
                    Host a live race room, get a shareable 6-letter code, choose tracks, and start when everyone is ready.
                  </p>

                  <div className="mb-6">
                    <div className="text-xs font-semibold text-slate-400 mb-2">
                      Race Format
                    </div>
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setRoomMode('ffa');
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          roomMode === 'ffa'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Free-For-All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setRoomMode('team');
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          roomMode === 'team'
                            ? 'bg-gradient-to-r from-rose-500 to-blue-500 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Red vs Blue Team
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    soundEngine.playClick();
                    handleCreateRoom();
                  }}
                  className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 font-display font-black text-sm tracking-wide cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Creating Room...' : 'CREATE ROOM'}
                </button>
              </div>

              {/* JOIN ROOM */}
              <form
                onSubmit={handleJoinRoom}
                className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <Users className="w-6 h-6 text-amber-400" />
                    <h2 className="font-display text-xl font-black text-white">
                      Join Room
                    </h2>
                  </div>
                  <p className="text-sm text-slate-400 mb-5">
                    Enter your friend&apos;s room code or open their invite link to jump straight into their lobby.
                  </p>

                  <label htmlFor="room-code-input" className="block text-xs font-semibold text-slate-400 mb-2">
                    Room Code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={12}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. K7M4P9"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-white font-mono-num text-xl font-bold tracking-widest uppercase mb-6"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || roomCodeInput.trim().length < 4}
                  className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-sm tracking-wide cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy ? 'Joining...' : 'JOIN ROOM'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
