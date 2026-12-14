import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  FoodCharacterId,
  OnlineChatMessage,
  OnlinePlayerDoc,
  OnlineRoomDoc,
  RacerEntity,
  TeamId,
  TrackId,
} from '../types/game';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function createOnlineRoom(params: {
  user: User;
  playerName: string;
  characterId: FoodCharacterId;
  trackId: TrackId;
  randomTrack: boolean;
  mode: 'ffa' | 'team';
}): Promise<string> {
  const { user, playerName, characterId, trackId, randomTrack, mode } = params;
  const cleanName = playerName.trim().slice(0, 32) || 'Racer';

  // Pick unused room code
  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const existingSnap = await getDoc(doc(db, 'rooms', roomCode));
      if (!existingSnap.exists()) break;
      roomCode = generateRoomCode();
    } catch {
      break;
    }
  }

  const roomPath = `rooms/${roomCode}`;
  const batch = writeBatch(db);

  batch.set(doc(db, 'rooms', roomCode), {
    roomCode,
    hostId: user.uid,
    hostName: cleanName,
    status: 'lobby',
    mode,
    trackId,
    randomTrack,
    aiCount: 2,
    maxPlayers: 8,
    playerCount: 1,
    raceSeed: Math.floor(Math.random() * 1000000) + 1,
    countdownStartMs: 0,
    winnerName: '',
    winningTeam: 'none',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'rooms', roomCode, 'players', user.uid), {
    uid: user.uid,
    name: cleanName,
    characterId,
    team: mode === 'team' ? 'red' : 'none',
    ready: true,
    isHost: true,
    connected: true,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    progressS: 0,
    spinAngle: 0,
    isBoosting: false,
    coinsCollected: 0,
    finished: false,
    finishTimeMs: 0,
    lastSeenMs: Date.now(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await sendRoomMessage(roomCode, user.uid, cleanName, `${cleanName} created the room.`, 'system');
    return roomCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, roomPath);
  }
}

export async function joinOnlineRoom(params: {
  user: User;
  roomCodeRaw: string;
  playerName: string;
  characterId: FoodCharacterId;
}): Promise<{ roomCode: string; room: OnlineRoomDoc }> {
  const roomCode = params.roomCodeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (roomCode.length < 4 || roomCode.length > 12) {
    throw new Error('Please enter a valid room code (4-12 letters/numbers).');
  }

  const roomRef = doc(db, 'rooms', roomCode);
  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${roomCode}`);
  }

  if (!roomSnap.exists()) {
    throw new Error(`Room "${roomCode}" was not found. Check the code and try again.`);
  }

  const roomData = roomSnap.data() as OnlineRoomDoc;
  const playerRef = doc(db, 'rooms', roomCode, 'players', params.user.uid);

  // Check if player is already in this room (reconnecting!)
  let alreadyMember = false;
  try {
    const pSnap = await getDoc(playerRef);
    alreadyMember = pSnap.exists();
  } catch {
    alreadyMember = false;
  }

  const cleanName = params.playerName.trim().slice(0, 32) || 'Racer';

  if (alreadyMember) {
    try {
      await updateDoc(playerRef, {
        name: cleanName,
        characterId: params.characterId,
        connected: true,
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      return { roomCode, room: roomData };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}/players/${params.user.uid}`);
    }
  }

  if (roomData.status !== 'lobby') {
    throw new Error('This race is already in progress. Wait for the next round or create a new room.');
  }
  if (roomData.playerCount >= roomData.maxPlayers) {
    throw new Error('This room is full (maximum 8 players).');
  }

  const assignedTeam: TeamId =
    roomData.mode === 'team' ? (roomData.playerCount % 2 === 0 ? 'red' : 'blue') : 'none';

  const batch = writeBatch(db);
  batch.set(playerRef, {
    uid: params.user.uid,
    name: cleanName,
    characterId: params.characterId,
    team: assignedTeam,
    ready: false,
    isHost: false,
    connected: true,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    progressS: 0,
    spinAngle: 0,
    isBoosting: false,
    coinsCollected: 0,
    finished: false,
    finishTimeMs: 0,
    lastSeenMs: Date.now(),
    updatedAt: serverTimestamp(),
  });
  batch.update(roomRef, {
    playerCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await sendRoomMessage(roomCode, params.user.uid, cleanName, `${cleanName} joined the lobby!`, 'system');
    return { roomCode, room: roomData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }
}

export async function leaveOnlineRoom(
  roomCode: string,
  uid: string,
  playerName: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  const playerRef = doc(db, 'rooms', roomCode, 'players', uid);

  try {
    await sendRoomMessage(roomCode, uid, playerName, `${playerName} left the room.`, 'system').catch(() => {});
    const batch = writeBatch(db);
    batch.delete(playerRef);
    batch.update(roomRef, {
      playerCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Best-effort cleanup on leave
  }
}

export async function kickDisconnectedPlayer(roomCode: string, targetUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'rooms', roomCode, 'players', targetUid));
    batch.update(doc(db, 'rooms', roomCode), {
      playerCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomCode}/players/${targetUid}`);
  }
}

export async function updateLobbyPlayer(
  roomCode: string,
  uid: string,
  patch: Partial<{
    name: string;
    characterId: FoodCharacterId;
    team: TeamId;
    ready: boolean;
    connected: boolean;
  }>
): Promise<void> {
  const path = `rooms/${roomCode}/players/${uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', uid), {
      ...patch,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOnlineRoomConfig(
  roomCode: string,
  patch: Partial<{
    trackId: TrackId;
    randomTrack: boolean;
    aiCount: number;
    mode: 'ffa' | 'team';
  }>
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startOnlineRace(
  roomCode: string,
  resolvedTrackId: TrackId,
  raceSeed: number
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status: 'racing',
      trackId: resolvedTrackId,
      raceSeed,
      countdownStartMs: Date.now() + 700,
      winnerName: '',
      winningTeam: 'none',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetRoomToLobby(roomCode: string, uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms', roomCode), {
      status: 'lobby',
      winnerName: '',
      winningTeam: 'none',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'rooms', roomCode, 'players', uid), {
      finished: false,
      finishTimeMs: 0,
      coinsCollected: 0,
      progressS: 0,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function resetLocalPlayerForLobby(roomCode: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', uid), {
      finished: false,
      finishTimeMs: 0,
      coinsCollected: 0,
      progressS: 0,
      ready: false,
      connected: true,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if player left
  }
}

export async function sendRoomMessage(
  roomCode: string,
  uid: string,
  senderName: string,
  text: string,
  kind: 'chat' | 'quick' | 'system' = 'chat'
): Promise<void> {
  const cleanText = text.trim().slice(0, 140);
  if (!cleanText) return;
  const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `rooms/${roomCode}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'messages', msgId), {
      uid,
      senderName: senderName.trim().slice(0, 32) || 'Racer',
      text: cleanText,
      kind,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function publishRaceTelemetry(
  roomCode: string,
  uid: string,
  racer: RacerEntity
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', uid), {
      x: Math.round(racer.x * 10) / 10,
      y: Math.round(racer.y * 10) / 10,
      z: Math.round(racer.z * 10) / 10,
      vx: Math.round(racer.vx * 100) / 100,
      vy: Math.round(racer.vy * 100) / 100,
      progressS: Math.round(racer.progressS * 10) / 10,
      spinAngle: Math.round(racer.spinAngle * 100) / 100,
      isBoosting: racer.isBoosting,
      coinsCollected: racer.coinsCollected,
      finished: racer.finished,
      finishTimeMs: racer.finishTimeMs ?? 0,
      connected: true,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal during transient network hiccups
  }
}

export async function recordOnlineCoinCollected(
  roomCode: string,
  raceSeed: number,
  coinId: string,
  uid: string
): Promise<void> {
  const safeDocId = `${raceSeed}_${coinId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'coins', safeDocId), {
      coinId: safeDocId,
      collectedBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Coin may already have been claimed simultaneously
  }
}

export async function finalizeOnlineRoom(
  roomCode: string,
  winnerName: string,
  winningTeam: TeamId
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      status: 'finished',
      winnerName: winnerName.slice(0, 40),
      winningTeam,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Another client may have finalized first
  }
}

export async function deleteRoomHost(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomCode));
  } catch {
    // Ignore
  }
}

export function subscribeToOnlineRoom(
  roomCode: string,
  handlers: {
    onRoom: (room: OnlineRoomDoc | null) => void;
    onPlayers: (players: OnlinePlayerDoc[]) => void;
    onMessages: (messages: OnlineChatMessage[]) => void;
    onCoins: (coinIds: string[]) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const unsubRoom = onSnapshot(
    doc(db, 'rooms', roomCode),
    (snap) => {
      handlers.onRoom(snap.exists() ? (snap.data() as OnlineRoomDoc) : null);
    },
    (err) => handlers.onError(err)
  );

  const unsubPlayers = onSnapshot(
    query(collection(db, 'rooms', roomCode, 'players'), limit(12)),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as OnlinePlayerDoc);
      handlers.onPlayers(list);
    },
    (err) => handlers.onError(err)
  );

  const unsubMessages = onSnapshot(
    query(
      collection(db, 'rooms', roomCode, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(30)
    ),
    (snap) => {
      const msgs = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: String(data.uid ?? ''),
            senderName: String(data.senderName ?? 'Racer'),
            text: String(data.text ?? ''),
            kind: (data.kind as OnlineChatMessage['kind']) ?? 'chat',
          };
        })
        .reverse();
      handlers.onMessages(msgs);
    },
    (err) => handlers.onError(err)
  );

  const unsubCoins = onSnapshot(
    query(collection(db, 'rooms', roomCode, 'coins'), limit(60)),
    (snap) => {
      const ids = snap.docs.map((d) => d.id);
      handlers.onCoins(ids);
    },
    (err) => handlers.onError(err)
  );

  return () => {
    unsubRoom();
    unsubPlayers();
    unsubMessages();
    unsubCoins();
  };
}
