import { User, onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CharacterShop } from './components/CharacterShop';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenu } from './components/MainMenu';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { ModeSetupScreen } from './components/ModeSetupScreen';
import { OnlineHub } from './components/OnlineHub';
import { OnlineLobby } from './components/OnlineLobby';
import { RaceScreen } from './components/RaceScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { SettingsModal } from './components/SettingsModal';
import { TrackSelect } from './components/TrackSelect';
import { pickRandomTrack } from './data/tracks';
import { auth } from './firebase';
import { resetLocalPlayerForLobby, resetRoomToLobby } from './services/onlineMultiplayer';
import {
  AudioSettings,
  FoodCharacterId,
  GameMode,
  GameScreen,
  OnlinePlayerDoc,
  OnlineRoomDoc,
  PlayerProgress,
  RaceLaunchConfig,
  RaceResult,
  TrackId,
} from './types/game';
import {
  loadProgress,
  loadSettings,
  resetProgressStorage,
  saveProgress,
  saveSettings,
} from './utils/storage';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('MENU');
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [settings, setSettings] = useState<AudioSettings>(() => loadSettings());
  const [lastResult, setLastResult] = useState<RaceResult | null>(null);
  const [launchConfig, setLaunchConfig] = useState<RaceLaunchConfig | null>(null);
  const [raceRunId, setRaceRunId] = useState(1);

  // Firebase Auth + Online Room State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [inviteRoomCode, setInviteRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
    });
    return unsub;
  }, []);

  // Automatically route to Online Hub if user opened an invite link (?room=CODE)
  useEffect(() => {
    if (inviteRoomCode && screen === 'MENU') {
      setScreen('ONLINE_HUB');
    }
  }, [inviteRoomCode, screen]);

  useEffect(() => {
    soundEngine.updateSettings(settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      soundEngine.startMusic(screen === 'RACE', 0);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [screen]);

  const updateProgress = useCallback((patch: Partial<PlayerProgress>) => {
    setProgress((prev) => ({ ...prev, ...patch }));
  }, []);

  const launchOfflineRace = useCallback(
    (
      mode: Exclude<GameMode, 'online'>,
      options?: { forceTrack?: TrackId; forceRandom?: boolean }
    ) => {
      soundEngine.unlock();

      let chosenTrackId = options?.forceTrack ?? progress.selectedTrack;
      let wasRandom = false;
      let nextRecent = progress.recentTracks;

      if (options?.forceRandom || (!options?.forceTrack && progress.useRandomTrack)) {
        const picked = pickRandomTrack(progress.selectedTrack, progress.recentTracks);
        chosenTrackId = picked.trackId;
        nextRecent = picked.nextRecent;
        wasRandom = true;
      } else {
        nextRecent = [
          ...progress.recentTracks.filter((id) => id !== chosenTrackId),
          chosenTrackId,
        ];
        if (nextRecent.length >= 8) nextRecent = [chosenTrackId];
      }

      setProgress((prev) => ({
        ...prev,
        selectedTrack: chosenTrackId,
        recentTracks: nextRecent,
      }));

      setLaunchConfig({
        mode,
        trackId: chosenTrackId,
        wasRandomTrack: wasRandom,
        difficulty: progress.difficulty,
        aiCount: mode === 'solo' ? progress.soloAiCount : progress.localAiCount,
        isTeamRace: mode === 'team',
        playerTeam: progress.selectedTeam,
        teamSize: progress.teamSize,
        p1CharacterId: progress.selectedCharacter,
        p2CharacterId: mode === 'local' ? progress.player2Character : undefined,
        raceSeed: Math.floor(Math.random() * 900000) + 10000,
      });

      setRaceRunId((id) => id + 1);
      setScreen('RACE');
    },
    [progress]
  );

  const handleOnlineRaceStart = useCallback(
    (room: OnlineRoomDoc, players: OnlinePlayerDoc[]) => {
      if (!authUser) return;
      soundEngine.unlock();
      setLaunchConfig({
        mode: 'online',
        trackId: room.trackId,
        wasRandomTrack: room.randomTrack,
        difficulty: 'medium',
        aiCount: room.aiCount,
        isTeamRace: room.mode === 'team',
        playerTeam:
          players.find((p) => p.uid === authUser.uid)?.team ?? 'none',
        teamSize: 4,
        p1CharacterId: progress.selectedCharacter,
        raceSeed: room.raceSeed,
        onlineRoomCode: room.roomCode,
        onlineCountdownStartMs: room.countdownStartMs,
        onlinePlayers: players,
        localUid: authUser.uid,
        isHost: room.hostId === authUser.uid,
      });
      setRaceRunId((id) => id + 1);
      setScreen('RACE');
    },
    [authUser, progress.selectedCharacter]
  );

  const handleFinishRace = useCallback((result: RaceResult) => {
    setLastResult(result);
    setProgress((prev) => {
      const prevBest = prev.bestTimesMs[result.trackId];
      const nextBest =
        prevBest === undefined || result.playerTimeMs < prevBest
          ? result.playerTimeMs
          : prevBest;

      const completedTracks = prev.completedTracks.includes(result.trackId)
        ? prev.completedTracks
        : [...prev.completedTracks, result.trackId];

      const playerTeam = result.standings.find((s) => s.playerSlot === 1)?.team ?? 'none';
      const wonRace =
        result.playerPosition === 1 ||
        (result.isTeamRace && playerTeam === result.winningTeam);

      return {
        ...prev,
        coins: prev.coins + result.totalCoinsEarned,
        wins: prev.wins + (wonRace ? 1 : 0),
        racesCompleted: prev.racesCompleted + 1,
        completedTracks,
        bestTimesMs: {
          ...prev.bestTimesMs,
          [result.trackId]: nextBest,
        },
      };
    });
    setScreen('RESULTS');
  }, []);

  const handleBackToOnlineLobby = useCallback(async () => {
    if (activeRoomCode && authUser) {
      if (launchConfig?.isHost) {
        await resetRoomToLobby(activeRoomCode, authUser.uid).catch(() => {});
      } else {
        await resetLocalPlayerForLobby(activeRoomCode, authUser.uid).catch(() => {});
      }
      setScreen('ONLINE_LOBBY');
    } else {
      setScreen('MENU');
    }
  }, [activeRoomCode, authUser, launchConfig?.isHost]);

  const handleBuyCharacter = useCallback((id: FoodCharacterId, price: number) => {
    setProgress((prev) => {
      if (prev.unlockedCharacters.includes(id) || prev.coins < price) return prev;
      return {
        ...prev,
        coins: prev.coins - price,
        unlockedCharacters: [...prev.unlockedCharacters, id],
        selectedCharacter: id,
      };
    });
  }, []);

  const handleSelectCharacter = useCallback((id: FoodCharacterId) => {
    setProgress((prev) => {
      if (!prev.unlockedCharacters.includes(id)) return prev;
      return { ...prev, selectedCharacter: id };
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = resetProgressStorage();
    setProgress(fresh);
  }, []);

  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100">
      {screen === 'MENU' && (
        <MainMenu
          progress={progress}
          settings={settings}
          onPlayModes={() => setScreen('MODES')}
          onOpenOnline={() => setScreen('ONLINE_HUB')}
          onOpenShop={() => setScreen('SHOP')}
          onOpenTracks={() => setScreen('TRACKS')}
          onOpenHowToPlay={() => setShowHowToPlay(true)}
          onOpenSettings={() => setShowSettings(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'MODES' && (
        <ModeSelectScreen
          onBack={() => setScreen('MENU')}
          onSelectSolo={() => setScreen('SOLO_SETUP')}
          onSelectLocalMultiplayer={() => setScreen('LOCAL_SETUP')}
          onSelectOnlineMultiplayer={() => setScreen('ONLINE_HUB')}
          onSelectTeamMode={() => setScreen('TEAM_SETUP')}
        />
      )}

      {(screen === 'SOLO_SETUP' || screen === 'LOCAL_SETUP' || screen === 'TEAM_SETUP') && (
        <ModeSetupScreen
          mode={
            screen === 'SOLO_SETUP'
              ? 'solo'
              : screen === 'LOCAL_SETUP'
              ? 'local'
              : 'team'
          }
          progress={progress}
          onBack={() => setScreen('MODES')}
          onUpdateProgress={updateProgress}
          onStartRace={() =>
            launchOfflineRace(
              screen === 'SOLO_SETUP'
                ? 'solo'
                : screen === 'LOCAL_SETUP'
                ? 'local'
                : 'team'
            )
          }
        />
      )}

      {screen === 'ONLINE_HUB' && (
        <OnlineHub
          user={authUser}
          progress={progress}
          initialRoomCode={inviteRoomCode}
          onBack={() => {
            setInviteRoomCode('');
            setScreen('MODES');
          }}
          onSelectCharacter={handleSelectCharacter}
          onEnteredRoom={(code) => {
            setInviteRoomCode('');
            setActiveRoomCode(code);
            setScreen('ONLINE_LOBBY');
          }}
        />
      )}

      {screen === 'ONLINE_LOBBY' && authUser && activeRoomCode && (
        <OnlineLobby
          roomCode={activeRoomCode}
          user={authUser}
          progress={progress}
          onSelectCharacter={handleSelectCharacter}
          onLeave={() => {
            setActiveRoomCode(null);
            setScreen('ONLINE_HUB');
          }}
          onRaceStart={handleOnlineRaceStart}
        />
      )}

      {screen === 'SHOP' && (
        <CharacterShop
          progress={progress}
          onBack={() => setScreen('MENU')}
          onBuyCharacter={handleBuyCharacter}
          onSelectCharacter={handleSelectCharacter}
        />
      )}

      {screen === 'TRACKS' && (
        <TrackSelect
          progress={progress}
          onBack={() => setScreen('MENU')}
          onSelectTrack={(id) =>
            updateProgress({ selectedTrack: id, useRandomTrack: false })
          }
          onToggleRandomTrack={() =>
            updateProgress({ useRandomTrack: !progress.useRandomTrack })
          }
          onPlayTrack={(choice) =>
            launchOfflineRace('solo', {
              forceTrack: choice === 'random' ? undefined : choice,
              forceRandom: choice === 'random',
            })
          }
        />
      )}

      {screen === 'RACE' && launchConfig && (
        <RaceScreen
          launchConfig={launchConfig}
          progress={progress}
          settings={settings}
          raceRunId={raceRunId}
          onFinishRace={handleFinishRace}
          onRestartRace={() => {
            if (launchConfig.mode !== 'online') {
              launchOfflineRace(launchConfig.mode, {
                forceTrack: launchConfig.trackId,
              });
            }
          }}
          onExitToMenu={() => {
            setActiveRoomCode(null);
            setScreen('MENU');
          }}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {screen === 'RESULTS' && lastResult && (
        <ResultsScreen
          result={lastResult}
          totalCoins={progress.coins}
          onPlayAgain={() => {
            if (lastResult.mode !== 'online') {
              launchOfflineRace(lastResult.mode, {
                forceTrack: lastResult.trackId,
              });
            }
          }}
          onNextRandomRace={() => {
            if (lastResult.mode !== 'online') {
              launchOfflineRace(lastResult.mode, { forceRandom: true });
            }
          }}
          onBackToOnlineLobby={
            lastResult.mode === 'online' ? handleBackToOnlineLobby : undefined
          }
          onMainMenu={() => {
            setActiveRoomCode(null);
            setScreen('MENU');
          }}
          onOpenShop={() => setScreen('SHOP')}
        />
      )}

      {showHowToPlay && <HowToPlayModal onClose={() => setShowHowToPlay(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={setSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
