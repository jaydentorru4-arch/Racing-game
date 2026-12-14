export type GameScreen =
  | 'MENU'
  | 'MODES'
  | 'SOLO_SETUP'
  | 'LOCAL_SETUP'
  | 'TEAM_SETUP'
  | 'ONLINE_HUB'
  | 'ONLINE_LOBBY'
  | 'RACE'
  | 'RESULTS'
  | 'SHOP'
  | 'TRACKS';

export type GameMode = 'solo' | 'local' | 'team' | 'online';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type TeamId = 'none' | 'red' | 'blue';

export type TrackId =
  | 'candy-kingdom'
  | 'fast-food-city'
  | 'dessert-desert'
  | 'kitchen-speedway'
  | 'ice-cream-island'
  | 'pizza-volcano'
  | 'chocolate-mountain'
  | 'neon-food-city';

export type FoodCharacterId =
  | 'taco'
  | 'burger'
  | 'pizza'
  | 'donut'
  | 'sushi'
  | 'chili'
  | 'fries'
  | 'cupcake'
  | 'sundae'
  | 'croissant';

export interface FoodCharacter {
  id: FoodCharacterId;
  name: string;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  highlightColor: string;
  trailColor: string;
  glowColor: string;
  tagline: string;
}

export interface SplineSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  s: number;
  halfWidth: number;
}

export interface BoostPadDef {
  s: number;
  lateralOffset: number;
  length: number;
  width: number;
  power: number;
}

export interface RampDef {
  s: number;
  lateralOffset: number;
  length: number;
  width: number;
  launchZVel: number;
  speedBoost: number;
}

export interface CoinDef {
  id: string;
  s: number;
  lateralOffset: number;
}

export interface BumperDef {
  s: number;
  lateralOffset: number;
  radius: number;
  bounceForce: number;
  label?: string;
}

export interface MovingObstacleDef {
  s: number;
  radius: number;
  amplitudeFraction: number;
  speed: number;
  phase: number;
  kind: 'gummy' | 'crate' | 'donut-boulder' | 'whisk' | 'ice-pillar' | 'meatball' | 'truffle' | 'laser-drone';
}

export interface SceneryPropDef {
  x: number;
  y: number;
  size: number;
  rotation: number;
  variant: number;
}

export type WeatherKind =
  | 'sprinkles'
  | 'city-lights'
  | 'sand-dust'
  | 'steam'
  | 'snow'
  | 'embers'
  | 'cocoa-mist'
  | 'neon-rain';

export interface TrackTheme {
  bgPrimary: string;
  bgSecondary: string;
  surfaceColor: string;
  surfaceStripe: string;
  curbColorA: string;
  curbColorB: string;
  borderGlow: string;
  wallColor: string;
  accentColor: string;
  gridColor: string;
  weather: WeatherKind;
  musicPreset: number; // distinct chord/tempo feel per track
}

export interface TrackConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Extreme';
  description: string;
  friction: number;
  grip: number;
  baseHalfWidth: number;
  theme: TrackTheme;
  waypoints: Array<{ x: number; y: number; width?: number }>;
  boostPads: BoostPadDef[];
  ramps: RampDef[];
  bumpers: BumperDef[];
  movingObstacles: MovingObstacleDef[];
  coins: CoinDef[];
  scenery: SceneryPropDef[];
  samples: SplineSample[];
  totalLength: number;
  startS: number;
  finishS: number;
}

export interface RacerEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  playerSlot: 0 | 1 | 2; // 1 = P1, 2 = P2, 0 = AI or remote
  isRemote: boolean;
  team: TeamId;
  character: FoodCharacter;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  progressS: number;
  lateralD: number;
  finished: boolean;
  finishTimeMs: number | null;
  position: number;
  boostEnergy: number;
  isBoosting: boolean;
  padCooldownMs: number;
  coinsCollected: number;
  spinAngle: number;
  connected: boolean;
  trail: Array<{ x: number; y: number; z: number; color: string; life: number }>;
  // Remote interpolation targets
  remoteTargetX?: number;
  remoteTargetY?: number;
  remoteTargetZ?: number;
  remoteTargetVx?: number;
  remoteTargetVy?: number;
  remoteTargetS?: number;
  // AI properties
  aiBaseSpeedFactor: number;
  aiTargetOffset: number;
  aiOffsetTimer: number;
}

export interface RacerStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  playerSlot: 0 | 1 | 2;
  team: TeamId;
  character: FoodCharacter;
  position: number;
  finishTimeMs: number;
  coinsCollected: number;
  points: number;
}

export interface RaceResult {
  mode: GameMode;
  trackId: TrackId;
  trackName: string;
  difficulty: DifficultyLevel;
  isTeamRace: boolean;
  playerPosition: number;
  player2Position?: number;
  playerTimeMs: number;
  player2TimeMs?: number;
  winnerName: string;
  winnerCharacter: FoodCharacter;
  winningTeam: TeamId;
  redScore: number;
  blueScore: number;
  standings: RacerStanding[];
  trackCoinsEarned: number;
  placementReward: number;
  firstPlaceBonus: number;
  firstClearBonus: number;
  totalCoinsEarned: number;
  isNewBest: boolean;
  previousBestMs: number | null;
  wasRandomTrack: boolean;
}

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  touchControlsMode: 'auto' | 'always' | 'off';
}

export interface PlayerProgress {
  coins: number;
  wins: number;
  racesCompleted: number;
  unlockedCharacters: FoodCharacterId[];
  selectedCharacter: FoodCharacterId;
  player2Character: FoodCharacterId;
  selectedTrack: TrackId;
  useRandomTrack: boolean;
  recentTracks: TrackId[];
  difficulty: DifficultyLevel;
  soloAiCount: number; // 3..5
  localAiCount: number; // 0..4
  teamSize: number; // 2..4 per team
  selectedTeam: 'red' | 'blue';
  completedTracks: TrackId[];
  bestTimesMs: Partial<Record<TrackId, number>>;
}

export interface PlayerHudInfo {
  position: number;
  boostEnergy: number;
  isBoosting: boolean;
  coins: number;
  progressPct: number;
  speedKmh: number;
  finished: boolean;
}

export interface RaceHudSnapshot {
  countdown: number | 'GO' | null;
  elapsedMs: number;
  totalRacers: number;
  isTeamRace: boolean;
  redScore: number;
  blueScore: number;
  p1: PlayerHudInfo;
  p2?: PlayerHudInfo;
  standings: Array<{
    id: string;
    name: string;
    isPlayer: boolean;
    playerSlot: 0 | 1 | 2;
    team: TeamId;
    position: number;
    color: string;
    progressPct: number;
    finished: boolean;
    connected: boolean;
  }>;
  minimapRacers: Array<{
    id: string;
    x: number;
    y: number;
    isPlayer: boolean;
    playerSlot: 0 | 1 | 2;
    team: TeamId;
    color: string;
  }>;
}

export interface OnlineRoomDoc {
  roomCode: string;
  hostId: string;
  hostName: string;
  status: 'lobby' | 'countdown' | 'racing' | 'finished';
  mode: 'ffa' | 'team';
  trackId: TrackId;
  randomTrack: boolean;
  aiCount: number;
  maxPlayers: number;
  playerCount: number;
  raceSeed: number;
  countdownStartMs: number;
  winnerName: string;
  winningTeam: TeamId;
}

export interface OnlinePlayerDoc {
  uid: string;
  name: string;
  characterId: FoodCharacterId;
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  progressS: number;
  spinAngle: number;
  isBoosting: boolean;
  coinsCollected: number;
  finished: boolean;
  finishTimeMs: number;
  lastSeenMs: number;
}

export interface OnlineChatMessage {
  id: string;
  uid: string;
  senderName: string;
  text: string;
  kind: 'chat' | 'quick' | 'system';
}

export interface RaceLaunchConfig {
  mode: GameMode;
  trackId: TrackId;
  wasRandomTrack: boolean;
  difficulty: DifficultyLevel;
  aiCount: number;
  isTeamRace: boolean;
  playerTeam: TeamId;
  teamSize: number;
  p1CharacterId: FoodCharacterId;
  p2CharacterId?: FoodCharacterId;
  raceSeed: number;
  // Online specific
  onlineRoomCode?: string;
  onlineCountdownStartMs?: number;
  onlinePlayers?: OnlinePlayerDoc[];
  localUid?: string;
  isHost?: boolean;
}
