import { soundEngine } from '../audio/soundEngine';
import { AI_FOOD_RACER_NAMES, FOOD_CHARACTERS, getCharacterById } from '../data/characters';
import { getTrackById, mulberry32, sampleTrackAtS } from '../data/tracks';
import {
  OnlinePlayerDoc,
  PlayerHudInfo,
  RaceHudSnapshot,
  RaceLaunchConfig,
  RaceResult,
  RacerEntity,
  RacerStanding,
  TeamId,
  TrackConfig,
} from '../types/game';
import { drawFoodCharacter } from '../utils/characterRenderer';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  ring?: boolean;
}

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface BumperFlash {
  idx: number;
  timer: number;
}

export interface DualPlayerInputState {
  p1: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean; joyX: number; joyY: number };
  p2: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean };
}

export interface RaceEngineCallbacks {
  onFinish: (result: RaceResult) => void;
  onLocalCoinCollected?: (coinId: string) => void;
  onLocalTelemetry?: (racer: RacerEntity) => void;
  onLocalPlayerFinished?: (racer: RacerEntity, allDone: boolean) => void;
}

export class RaceEngine {
  public track: TrackConfig;
  public config: RaceLaunchConfig;
  public racers: RacerEntity[] = [];

  private collectedCoins = new Set<string>();
  private particles: Particle[] = [];
  private weatherParticles: WeatherParticle[] = [];
  private floatingTexts: FloatingText[] = [];
  private bumperFlashes: BumperFlash[] = [];

  private countdownTimer = 3.2;
  private lastCountdownStep: number | 'GO' | null = null;
  private raceStarted = false;
  private elapsedMs = 0;
  private postFinishTimer = 0;
  private raceCompleted = false;

  private cam1X = 0;
  private cam1Y = 0;
  private cam2X = 0;
  private cam2Y = 0;
  private screenShake = 0;
  private animTime = 0;
  private telemetryTimer = 0;

  private callbacks: RaceEngineCallbacks;
  private previousBestMs: number | null;
  private isFirstTrackClear: boolean;

  constructor(
    config: RaceLaunchConfig,
    previousBestMs: number | null,
    isFirstTrackClear: boolean,
    callbacks: RaceEngineCallbacks
  ) {
    this.config = config;
    this.track = getTrackById(config.trackId, config.raceSeed);
    this.previousBestMs = previousBestMs;
    this.isFirstTrackClear = isFirstTrackClear;
    this.callbacks = callbacks;
    this.initRacers();
    this.initWeather();
  }

  private initWeather(): void {
    const w = this.track.theme.weather;
    const count = 48;
    const rng = mulberry32(this.config.raceSeed + 77);
    const paletteMap: Record<string, string[]> = {
      sprinkles: ['#F472B6', '#FACC15', '#34D399', '#38BDF8'],
      'city-lights': ['#FACC15', '#EF4444', '#38BDF8'],
      'sand-dust': ['#FDE68A', '#F59E0B'],
      steam: ['#E2E8F0', '#CBD5E1'],
      snow: ['#FFFFFF', '#BAE6FD'],
      embers: ['#FF5E3A', '#FACC15', '#EF4444'],
      'cocoa-mist': ['#D97706', '#FDE68A'],
      'neon-rain': ['#00F0FF', '#A855F7', '#38BDF8'],
    };
    const colors = paletteMap[w] ?? ['#FFFFFF'];

    for (let i = 0; i < count; i++) {
      this.weatherParticles.push({
        x: (rng() - 0.5) * 1600,
        y: (rng() - 0.5) * 1000,
        vx: w === 'sand-dust' ? -90 - rng() * 60 : w === 'neon-rain' ? -30 : (rng() - 0.5) * 35,
        vy:
          w === 'embers' || w === 'steam'
            ? -45 - rng() * 50
            : w === 'neon-rain'
            ? 240 + rng() * 140
            : 35 + rng() * 55,
        size: w === 'neon-rain' ? 2 : 2 + rng() * 3.5,
        color: colors[i % colors.length],
        alpha: 0.25 + rng() * 0.45,
      });
    }
  }

  private getGridSlot(index: number, total: number): { sOff: number; lat: number } {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const colsInRow = Math.min(3, total - row * 3);
    const latOptions =
      colsInRow === 1 ? [0] : colsInRow === 2 ? [-0.38, 0.38] : [-0.52, 0, 0.52];
    return {
      sOff: -28 - row * 56,
      lat: latOptions[col] ?? 0,
    };
  }

  private initRacers(): void {
    const rng = mulberry32(this.config.raceSeed + 19);
    const diffMult =
      this.config.difficulty === 'easy'
        ? 0.85
        : this.config.difficulty === 'hard'
        ? 1.03
        : 0.94;

    if (this.config.mode === 'online' && this.config.onlinePlayers) {
      // Online mode: deterministic order sorted by uid so all clients place everyone in identical starting slots
      const humans = [...this.config.onlinePlayers].sort((a, b) => a.uid.localeCompare(b.uid));
      const totalRacers = humans.length + this.config.aiCount;

      humans.forEach((p, idx) => {
        const slot = this.getGridSlot(idx, totalRacers);
        const s = this.track.startS + slot.sOff;
        const sam = sampleTrackAtS(this.track, s);
        const latD = slot.lat * (sam.halfWidth * 0.72);
        const x = sam.x + sam.nx * latD;
        const y = sam.y + sam.ny * latD;
        const isLocal = p.uid === this.config.localUid;

        this.racers.push({
          id: p.uid,
          name: p.name,
          isPlayer: isLocal,
          playerSlot: isLocal ? 1 : 0,
          isRemote: !isLocal,
          team: this.config.isTeamRace ? p.team : 'none',
          character: getCharacterById(p.characterId),
          x,
          y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          radius: 17,
          progressS: s,
          lateralD: latD,
          finished: false,
          finishTimeMs: null,
          position: idx + 1,
          boostEnergy: 100,
          isBoosting: false,
          padCooldownMs: 0,
          coinsCollected: 0,
          spinAngle: 0,
          connected: p.connected,
          trail: [],
          remoteTargetX: x,
          remoteTargetY: y,
          remoteTargetZ: 0,
          remoteTargetVx: 0,
          remoteTargetVy: 0,
          remoteTargetS: s,
          aiBaseSpeedFactor: 1,
          aiTargetOffset: slot.lat * 0.45,
          aiOffsetTimer: 1,
        });

        if (isLocal) {
          this.cam1X = x;
          this.cam1Y = y;
        }
      });

      // Deterministic AI opponents in online mode
      const usedChars = new Set(humans.map((h) => h.characterId));
      const availChars = FOOD_CHARACTERS.filter((c) => !usedChars.has(c.id));
      for (let a = 0; a < this.config.aiCount; a++) {
        const idx = humans.length + a;
        const slot = this.getGridSlot(idx, totalRacers);
        const s = this.track.startS + slot.sOff;
        const sam = sampleTrackAtS(this.track, s);
        const latD = slot.lat * (sam.halfWidth * 0.72);
        const x = sam.x + sam.nx * latD;
        const y = sam.y + sam.ny * latD;
        const char = availChars[a % availChars.length] ?? FOOD_CHARACTERS[a % FOOD_CHARACTERS.length];
        const team: TeamId = this.config.isTeamRace ? (a % 2 === 0 ? 'red' : 'blue') : 'none';

        this.racers.push({
          id: `online-ai-${a}`,
          name: `${AI_FOOD_RACER_NAMES[a % AI_FOOD_RACER_NAMES.length]} (Bot)`,
          isPlayer: false,
          playerSlot: 0,
          isRemote: false,
          team,
          character: char,
          x,
          y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          radius: 17,
          progressS: s,
          lateralD: latD,
          finished: false,
          finishTimeMs: null,
          position: idx + 1,
          boostEnergy: 100,
          isBoosting: false,
          padCooldownMs: 0,
          coinsCollected: 0,
          spinAngle: 0,
          connected: true,
          trail: [],
          aiBaseSpeedFactor: 0.92 + (a % 3) * 0.04,
          aiTargetOffset: slot.lat * 0.45,
          aiOffsetTimer: 1 + a * 0.3,
        });
      }
      return;
    }

    // Offline modes: Solo, Local 2P Split-Screen, Team Mode
    const p1Char = getCharacterById(this.config.p1CharacterId);
    const p2Char = this.config.p2CharacterId ? getCharacterById(this.config.p2CharacterId) : null;

    interface SlotDescriptor {
      id: string;
      name: string;
      isPlayer: boolean;
      playerSlot: 0 | 1 | 2;
      team: TeamId;
      character: typeof p1Char;
      aiSkill: number;
    }

    const roster: SlotDescriptor[] = [];

    if (this.config.mode === 'team') {
      const perTeam = Math.max(2, Math.min(4, this.config.teamSize));
      const pTeam = this.config.playerTeam === 'blue' ? 'blue' : 'red';
      const oppTeam: TeamId = pTeam === 'red' ? 'blue' : 'red';
      const aiPool = FOOD_CHARACTERS.filter((c) => c.id !== p1Char.id);
      let aiCursor = 0;

      // Player on selected team
      roster.push({
        id: 'player-1',
        name: 'YOU',
        isPlayer: true,
        playerSlot: 1,
        team: pTeam,
        character: p1Char,
        aiSkill: 1,
      });

      // Teammates
      for (let i = 1; i < perTeam; i++) {
        roster.push({
          id: `ally-${i}`,
          name: AI_FOOD_RACER_NAMES[aiCursor % AI_FOOD_RACER_NAMES.length],
          isPlayer: false,
          playerSlot: 0,
          team: pTeam,
          character: aiPool[aiCursor % aiPool.length],
          aiSkill: diffMult * (0.94 + rng() * 0.08),
        });
        aiCursor++;
      }

      // Opponents
      for (let i = 0; i < perTeam; i++) {
        roster.push({
          id: `opp-${i}`,
          name: AI_FOOD_RACER_NAMES[(aiCursor + 3) % AI_FOOD_RACER_NAMES.length],
          isPlayer: false,
          playerSlot: 0,
          team: oppTeam,
          character: aiPool[aiCursor % aiPool.length],
          aiSkill: diffMult * (0.93 + rng() * 0.09),
        });
        aiCursor++;
      }
    } else if (this.config.mode === 'local' && p2Char) {
      roster.push({
        id: 'player-1',
        name: 'P1',
        isPlayer: true,
        playerSlot: 1,
        team: 'none',
        character: p1Char,
        aiSkill: 1,
      });
      roster.push({
        id: 'player-2',
        name: 'P2',
        isPlayer: true,
        playerSlot: 2,
        team: 'none',
        character: p2Char,
        aiSkill: 1,
      });
      const aiPool = FOOD_CHARACTERS.filter((c) => c.id !== p1Char.id && c.id !== p2Char.id);
      for (let i = 0; i < this.config.aiCount; i++) {
        roster.push({
          id: `ai-${i}`,
          name: AI_FOOD_RACER_NAMES[i % AI_FOOD_RACER_NAMES.length],
          isPlayer: false,
          playerSlot: 0,
          team: 'none',
          character: aiPool[i % aiPool.length],
          aiSkill: diffMult * (0.9 + (i % 3) * 0.05 + rng() * 0.04),
        });
      }
    } else {
      // Solo mode: 1 human + 3..5 AI
      const aiPool = FOOD_CHARACTERS.filter((c) => c.id !== p1Char.id);
      for (let i = 0; i < this.config.aiCount; i++) {
        roster.push({
          id: `ai-${i}`,
          name: AI_FOOD_RACER_NAMES[i % AI_FOOD_RACER_NAMES.length],
          isPlayer: false,
          playerSlot: 0,
          team: 'none',
          character: aiPool[i % aiPool.length],
          aiSkill: diffMult * (0.89 + (i % 3) * 0.055 + rng() * 0.045),
        });
      }
      // Insert player near middle/front-back of grid
      const insertAt = Math.min(roster.length, 3);
      roster.splice(insertAt, 0, {
        id: 'player-1',
        name: 'YOU',
        isPlayer: true,
        playerSlot: 1,
        team: 'none',
        character: p1Char,
        aiSkill: 1,
      });
    }

    roster.forEach((desc, idx) => {
      const slot = this.getGridSlot(idx, roster.length);
      const s = this.track.startS + slot.sOff;
      const sam = sampleTrackAtS(this.track, s);
      const latD = slot.lat * (sam.halfWidth * 0.72);
      const x = sam.x + sam.nx * latD;
      const y = sam.y + sam.ny * latD;

      this.racers.push({
        id: desc.id,
        name: desc.name,
        isPlayer: desc.isPlayer,
        playerSlot: desc.playerSlot,
        isRemote: false,
        team: desc.team,
        character: desc.character,
        x,
        y,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        radius: 17,
        progressS: s,
        lateralD: latD,
        finished: false,
        finishTimeMs: null,
        position: idx + 1,
        boostEnergy: 100,
        isBoosting: false,
        padCooldownMs: 0,
        coinsCollected: 0,
        spinAngle: 0,
        connected: true,
        trail: [],
        aiBaseSpeedFactor: desc.aiSkill,
        aiTargetOffset: slot.lat * 0.45,
        aiOffsetTimer: 1 + rng() * 1.4,
      });

      if (desc.playerSlot === 1) {
        this.cam1X = x;
        this.cam1Y = y;
      } else if (desc.playerSlot === 2) {
        this.cam2X = x;
        this.cam2Y = y;
      }
    });
  }

  public syncRemotePlayers(remotePlayers: OnlinePlayerDoc[]): void {
    for (const rp of remotePlayers) {
      const racer = this.racers.find((r) => r.id === rp.uid);
      if (!racer || !racer.isRemote) continue;

      racer.connected = rp.connected && Date.now() - rp.lastSeenMs < 12000;
      racer.remoteTargetX = rp.x;
      racer.remoteTargetY = rp.y;
      racer.remoteTargetZ = rp.z;
      racer.remoteTargetVx = rp.vx;
      racer.remoteTargetVy = rp.vy;
      racer.remoteTargetS = rp.progressS;
      racer.isBoosting = rp.isBoosting;
      racer.coinsCollected = rp.coinsCollected;
      if (rp.finished && !racer.finished) {
        racer.finished = true;
        racer.finishTimeMs = rp.finishTimeMs;
      }
    }
  }

  public syncCollectedCoins(coinIds: string[]): void {
    for (const id of coinIds) {
      this.collectedCoins.add(id);
    }
  }

  public forceOnlineComplete(): void {
    if (!this.raceCompleted) {
      this.finalizeRace();
    }
  }

  public update(dtSec: number, input: DualPlayerInputState): void {
    const dt = Math.min(dtSec, 0.045);
    const frameScale = dt * 60;
    this.animTime += dt;

    // Synchronized countdown in online mode vs local countdown
    if (!this.raceStarted) {
      if (this.config.mode === 'online' && this.config.onlineCountdownStartMs) {
        const remainingSec = (this.config.onlineCountdownStartMs + 3200 - Date.now()) / 1000;
        this.countdownTimer = remainingSec;
      } else {
        this.countdownTimer -= dt;
      }

      let step: number | 'GO' | null = null;
      if (this.countdownTimer > 2.2) step = 3;
      else if (this.countdownTimer > 1.2) step = 2;
      else if (this.countdownTimer > 0.2) step = 1;
      else step = 'GO';

      if (step !== this.lastCountdownStep) {
        this.lastCountdownStep = step;
        soundEngine.playCountdownBeep(step === 'GO');
      }

      if (this.countdownTimer <= 0.2) {
        this.raceStarted = true;
      }
    } else {
      this.elapsedMs += dt * 1000;
    }

    this.bumperFlashes = this.bumperFlashes
      .map((f) => ({ ...f, timer: f.timer - dt }))
      .filter((f) => f.timer > 0);

    for (const racer of this.racers) {
      if (racer.padCooldownMs > 0) racer.padCooldownMs -= dt * 1000;

      if (racer.isRemote) {
        // Smooth dead-reckoning + interpolation for remote online racers
        if (this.raceStarted && racer.remoteTargetX !== undefined && racer.remoteTargetY !== undefined) {
          const lerpRate = 1 - Math.pow(0.002, dt);
          racer.vx = racer.remoteTargetVx ?? racer.vx;
          racer.vy = racer.remoteTargetVy ?? racer.vy;
          const predX = racer.remoteTargetX + racer.vx * frameScale * 0.4;
          const predY = racer.remoteTargetY + racer.vy * frameScale * 0.4;
          racer.x += (predX - racer.x) * lerpRate;
          racer.y += (predY - racer.y) * lerpRate;
          racer.z += ((racer.remoteTargetZ ?? 0) - racer.z) * lerpRate;
          if (racer.remoteTargetS !== undefined) {
            racer.progressS += (racer.remoteTargetS - racer.progressS) * lerpRate;
          }
          const spd = Math.hypot(racer.vx, racer.vy);
          racer.spinAngle += spd * 0.045 * frameScale;
          if (spd > 1.2) {
            racer.trail.push({
              x: racer.x,
              y: racer.y,
              z: racer.z,
              color: racer.isBoosting ? '#FFFFFF' : racer.character.trailColor,
              life: racer.isBoosting ? 0.42 : 0.28,
            });
            if (racer.trail.length > 24) racer.trail.shift();
          }
        }
        for (let i = racer.trail.length - 1; i >= 0; i--) {
          racer.trail[i].life -= dt;
          if (racer.trail[i].life <= 0) racer.trail.splice(i, 1);
        }
        continue;
      }

      if (this.raceStarted && !racer.finished) {
        if (racer.playerSlot === 1) {
          this.applyPlayerInput(racer, input.p1, frameScale, dt);
        } else if (racer.playerSlot === 2) {
          this.applyPlayerInput(racer, { ...input.p2, joyX: 0, joyY: 0 }, frameScale, dt);
        } else {
          this.applyAiInput(racer, frameScale, dt);
        }
      } else if (racer.finished) {
        racer.vx *= Math.pow(0.95, frameScale);
        racer.vy *= Math.pow(0.95, frameScale);
      }

      const frictionFactor = Math.pow(this.track.friction, frameScale);
      racer.vx *= frictionFactor;
      racer.vy *= frictionFactor;

      const maxSpeed = racer.isBoosting ? 13.8 : 9.8;
      const curSpeed = Math.hypot(racer.vx, racer.vy);
      if (curSpeed > maxSpeed && racer.padCooldownMs <= 0) {
        const damped = maxSpeed + (curSpeed - maxSpeed) * Math.pow(0.88, frameScale);
        const ratio = damped / curSpeed;
        racer.vx *= ratio;
        racer.vy *= ratio;
      }

      racer.x += racer.vx * frameScale;
      racer.y += racer.vy * frameScale;

      if (racer.z > 0 || racer.vz !== 0) {
        racer.z += racer.vz * frameScale;
        racer.vz -= 0.34 * frameScale;
        if (racer.z <= 0) {
          if (racer.vz < -2.2 && racer.isPlayer) soundEngine.playCollision(0.45);
          if (racer.vz < -2.2) this.spawnRing(racer.x, racer.y, '#E2E8F0', 18);
          racer.z = 0;
          racer.vz = 0;
        }
      }

      racer.spinAngle += curSpeed * 0.045 * frameScale;

      if (curSpeed > 1.2) {
        racer.trail.push({
          x: racer.x,
          y: racer.y,
          z: racer.z,
          color: racer.isBoosting ? '#FFFFFF' : racer.character.trailColor,
          life: racer.isBoosting ? 0.42 : 0.28,
        });
        if (racer.trail.length > 26) racer.trail.shift();
      }
      for (let i = racer.trail.length - 1; i >= 0; i--) {
        racer.trail[i].life -= dt;
        if (racer.trail[i].life <= 0) racer.trail.splice(i, 1);
      }

      this.projectAndContainRacer(racer);

      if (this.raceStarted) {
        this.handleTrackElements(racer);
      }

      if (this.raceStarted && !racer.finished && racer.progressS >= this.track.finishS) {
        racer.finished = true;
        racer.finishTimeMs = this.elapsedMs;
        if (racer.isPlayer) {
          this.spawnConfetti(racer.x, racer.y, 48);
          const rank = this.getRankBeforeSort(racer);
          if (rank === 1) soundEngine.playWinFanfare();
          else soundEngine.playFinishChime();

          if (this.config.mode === 'online') {
            const allHumansDone = this.racers
              .filter((r) => r.isPlayer || r.isRemote)
              .every((r) => r.finished || !r.connected);
            this.callbacks.onLocalPlayerFinished?.(racer, allHumansDone);
          }
        }
      }
    }

    this.resolveMarbleCollisions();

    // Update live rankings
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progressS - a.progressS;
    });
    sorted.forEach((r, idx) => {
      r.position = idx + 1;
    });

    this.updateParticles(dt, frameScale);
    this.updateWeather(dt);

    // Send local telemetry for Online Multiplayer (~8Hz)
    if (this.config.mode === 'online' && this.raceStarted) {
      this.telemetryTimer += dt;
      if (this.telemetryTimer >= 0.125) {
        this.telemetryTimer = 0;
        const p1 = this.racers.find((r) => r.playerSlot === 1);
        if (p1) this.callbacks.onLocalTelemetry?.(p1);
      }
    }

    // Update camera 1 (and camera 2 in local split-screen)
    const p1 = this.racers.find((r) => r.playerSlot === 1);
    const p2 = this.racers.find((r) => r.playerSlot === 2);
    const camLerp = 1 - Math.pow(0.08, dt);

    if (p1) {
      const tx1 = p1.x + p1.vx * 13;
      const ty1 = p1.y + p1.vy * 13;
      this.cam1X += (tx1 - this.cam1X) * camLerp;
      this.cam1Y += (ty1 - this.cam1Y) * camLerp;
    }
    if (p2) {
      const tx2 = p2.x + p2.vx * 13;
      const ty2 = p2.y + p2.vy * 13;
      this.cam2X += (tx2 - this.cam2X) * camLerp;
      this.cam2Y += (ty2 - this.cam2Y) * camLerp;
    }

    // Check race end condition
    if (!this.raceCompleted) {
      if (this.config.mode === 'local') {
        if (p1?.finished && p2?.finished) {
          this.postFinishTimer += dt;
          if (this.postFinishTimer >= 0.8) this.finalizeRace();
        }
      } else if (this.config.mode === 'online') {
        const activeHumans = this.racers.filter((r) => (r.isPlayer || r.isRemote) && r.connected);
        const allHumansDone = activeHumans.length > 0 && activeHumans.every((r) => r.finished);
        if (allHumansDone) {
          this.postFinishTimer += dt;
          if (this.postFinishTimer >= 1.0) this.finalizeRace();
        }
      } else if (p1?.finished) {
        this.postFinishTimer += dt;
        const allDone = this.racers.every((r) => r.finished);
        if (allDone || this.postFinishTimer >= 1.35) {
          this.finalizeRace();
        }
      }
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }
  }

  private getRankBeforeSort(target: RacerEntity): number {
    let rank = 1;
    for (const r of this.racers) {
      if (r.id !== target.id && (r.finished || r.progressS > target.progressS)) rank++;
    }
    return rank;
  }

  private applyPlayerInput(
    racer: RacerEntity,
    input: { up: boolean; down: boolean; left: boolean; right: boolean; boost: boolean; joyX: number; joyY: number },
    frameScale: number,
    dt: number
  ): void {
    let ix = input.joyX;
    let iy = input.joyY;
    if (input.left) ix -= 1;
    if (input.right) ix += 1;
    if (input.up) iy -= 1;
    if (input.down) iy += 1;

    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const wantsBoost = input.boost && racer.boostEnergy > 4;
    if (wantsBoost) {
      if (!racer.isBoosting) soundEngine.playBoost();
      racer.isBoosting = true;
      racer.boostEnergy = Math.max(0, racer.boostEnergy - 44 * dt);
    } else {
      racer.isBoosting = false;
      racer.boostEnergy = Math.min(100, racer.boostEnergy + 13.5 * dt);
    }

    const baseAccel = 0.29 * (this.track.grip / 0.15);
    const accel = racer.isBoosting ? baseAccel * 1.65 : baseAccel;

    if (mag > 0.05) {
      racer.vx += ix * accel * frameScale;
      racer.vy += iy * accel * frameScale;
    } else if (racer.isBoosting) {
      const spd = Math.hypot(racer.vx, racer.vy);
      if (spd > 0.4) {
        racer.vx += (racer.vx / spd) * accel * 0.9 * frameScale;
        racer.vy += (racer.vy / spd) * accel * 0.9 * frameScale;
      } else {
        const sam = sampleTrackAtS(this.track, racer.progressS);
        racer.vx += sam.tx * accel * frameScale;
        racer.vy += sam.ty * accel * frameScale;
      }
    }

    if (racer.isBoosting && Math.random() < 0.7) {
      this.spawnSpark(
        racer.x - racer.vx * 1.4,
        racer.y - racer.vy * 1.4,
        racer.character.trailColor,
        1
      );
    }
  }

  private applyAiInput(racer: RacerEntity, frameScale: number, dt: number): void {
    racer.aiOffsetTimer -= dt;
    if (racer.aiOffsetTimer <= 0) {
      racer.aiOffsetTimer = 1.1 + Math.random() * 1.5;
      racer.aiTargetOffset = (Math.random() * 2 - 1) * 0.58;
    }

    const lookAheadDist = 148;
    const targetSample = sampleTrackAtS(this.track, racer.progressS + lookAheadDist);

    let desiredOffset = racer.aiTargetOffset;
    for (const pad of this.track.boostPads) {
      if (pad.s > racer.progressS && pad.s - racer.progressS < 230) {
        desiredOffset = pad.lateralOffset;
        break;
      }
    }

    for (const ob of this.track.movingObstacles) {
      if (ob.s > racer.progressS - 20 && ob.s - racer.progressS < 210) {
        const obSample = sampleTrackAtS(this.track, ob.s);
        const obLat =
          Math.sin(this.animTime * ob.speed + ob.phase) *
          ob.amplitudeFraction *
          (obSample.halfWidth - ob.radius - 12);
        const obFrac = obLat / obSample.halfWidth;
        if (Math.abs(desiredOffset - obFrac) < 0.45) {
          desiredOffset = obFrac > 0 ? -0.55 : 0.55;
        }
      }
    }

    const tx = targetSample.x + targetSample.nx * (desiredOffset * targetSample.halfWidth * 0.78);
    const ty = targetSample.y + targetSample.ny * (desiredOffset * targetSample.halfWidth * 0.78);
    const dx = tx - racer.x;
    const dy = ty - racer.y;
    const dist = Math.hypot(dx, dy) || 1;

    const p1 = this.racers.find((r) => r.playerSlot === 1);
    let rubberBand = 1.0;
    if (p1 && !p1.finished && this.config.mode !== 'online') {
      const gap = p1.progressS - racer.progressS;
      if (gap > 420) rubberBand = 1.07;
      else if (gap < -440) rubberBand = 0.94;
    }

    if (racer.boostEnergy > 65 && Math.random() < 0.015) racer.isBoosting = true;
    if (racer.isBoosting) {
      racer.boostEnergy = Math.max(0, racer.boostEnergy - 46 * dt);
      if (racer.boostEnergy <= 8) racer.isBoosting = false;
    } else {
      racer.boostEnergy = Math.min(100, racer.boostEnergy + 12 * dt);
    }

    const baseAccel = 0.275 * racer.aiBaseSpeedFactor * rubberBand * (this.track.grip / 0.15);
    const accel = racer.isBoosting ? baseAccel * 1.48 : baseAccel;
    racer.vx += (dx / dist) * accel * frameScale;
    racer.vy += (dy / dist) * accel * frameScale;
  }

  private projectAndContainRacer(racer: RacerEntity): void {
    const samples = this.track.samples;
    const approxIdx = Math.floor((racer.progressS / this.track.totalLength) * (samples.length - 1));
    const searchRadius = 45;
    const startIdx = Math.max(0, approxIdx - searchRadius);
    const endIdx = Math.min(samples.length - 1, approxIdx + searchRadius);

    let bestIdx = approxIdx;
    let bestDistSq = Infinity;

    for (let i = startIdx; i <= endIdx; i++) {
      const s = samples[i];
      const dx = racer.x - s.x;
      const dy = racer.y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }

    if (bestDistSq > 450 * 450) {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const dx = racer.x - s.x;
        const dy = racer.y - s.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const sample = samples[bestIdx];
    const relX = racer.x - sample.x;
    const relY = racer.y - sample.y;
    const along = relX * sample.tx + relY * sample.ty;
    const lateral = relX * sample.nx + relY * sample.ny;

    racer.progressS = Math.max(0, Math.min(this.track.totalLength, sample.s + along));
    racer.lateralD = lateral;

    const maxLateral = sample.halfWidth - racer.radius;
    if (Math.abs(lateral) > maxLateral) {
      const sign = lateral > 0 ? 1 : -1;
      const clampedLateral = sign * maxLateral;
      racer.x = sample.x + sample.tx * along + sample.nx * clampedLateral;
      racer.y = sample.y + sample.ty * along + sample.ny * clampedLateral;

      const vn = racer.vx * sample.nx + racer.vy * sample.ny;
      if (vn * sign > 0) {
        const restitution = 0.72;
        racer.vx -= (1 + restitution) * vn * sample.nx;
        racer.vy -= (1 + restitution) * vn * sample.ny;

        if (racer.isPlayer && Math.abs(vn) > 1.8) {
          soundEngine.playCollision(Math.min(1, Math.abs(vn) / 6));
          this.screenShake = Math.min(8, Math.abs(vn) * 0.7);
        }
        if (Math.abs(vn) > 1.5) {
          this.spawnSpark(
            racer.x + sample.nx * sign * racer.radius,
            racer.y + sample.ny * sign * racer.radius,
            this.track.theme.wallColor,
            4
          );
        }
      }
    }
  }

  private handleTrackElements(racer: RacerEntity): void {
    // 1. Coins
    if (racer.z < 24) {
      for (const coin of this.track.coins) {
        if (this.collectedCoins.has(coin.id)) continue;
        if (Math.abs(racer.progressS - coin.s) > 45) continue;
        const sam = sampleTrackAtS(this.track, coin.s);
        const cx = sam.x + sam.nx * (coin.lateralOffset * sam.halfWidth);
        const cy = sam.y + sam.ny * (coin.lateralOffset * sam.halfWidth);
        if (Math.hypot(racer.x - cx, racer.y - cy) < racer.radius + 14) {
          this.collectedCoins.add(coin.id);
          racer.coinsCollected += 1;
          racer.boostEnergy = Math.min(100, racer.boostEnergy + 18);
          this.spawnSpark(cx, cy, '#FFD166', 7);
          if (racer.isPlayer) {
            soundEngine.playCoin();
            this.callbacks.onLocalCoinCollected?.(coin.id);
            this.floatingTexts.push({
              x: cx,
              y: cy - 12,
              text: '+1',
              color: '#FFD166',
              life: 0.7,
              maxLife: 0.7,
            });
          }
        }
      }
    }

    // 2. Boost Pads
    if (racer.z < 6 && racer.padCooldownMs <= 0) {
      for (const pad of this.track.boostPads) {
        if (Math.abs(racer.progressS - pad.s) > pad.length * 0.65) continue;
        const sam = sampleTrackAtS(this.track, pad.s);
        const px = sam.x + sam.nx * (pad.lateralOffset * sam.halfWidth);
        const py = sam.y + sam.ny * (pad.lateralOffset * sam.halfWidth);
        if (Math.hypot(racer.x - px, racer.y - py) < pad.width * 0.6 + racer.radius) {
          racer.vx = sam.tx * pad.power + racer.vx * 0.25;
          racer.vy = sam.ty * pad.power + racer.vy * 0.25;
          racer.padCooldownMs = 450;
          racer.boostEnergy = Math.min(100, racer.boostEnergy + 24);
          this.spawnSpark(racer.x, racer.y, '#00F0FF', 10);
          if (racer.isPlayer) {
            soundEngine.playBoostPad();
            this.floatingTexts.push({
              x: racer.x,
              y: racer.y - 18,
              text: 'BOOST!',
              color: '#00F0FF',
              life: 0.65,
              maxLife: 0.65,
            });
          }
          break;
        }
      }
    }

    // 3. Ramps & Jumps
    if (racer.z < 3 && racer.padCooldownMs <= 0) {
      for (const ramp of this.track.ramps) {
        if (Math.abs(racer.progressS - ramp.s) > ramp.length * 0.55) continue;
        const sam = sampleTrackAtS(this.track, ramp.s);
        const rx = sam.x + sam.nx * (ramp.lateralOffset * sam.halfWidth);
        const ry = sam.y + sam.ny * (ramp.lateralOffset * sam.halfWidth);
        if (Math.hypot(racer.x - rx, racer.y - ry) < ramp.width * 0.62 + racer.radius) {
          racer.vz = ramp.launchZVel;
          racer.z = 2;
          racer.vx += sam.tx * ramp.speedBoost;
          racer.vy += sam.ty * ramp.speedBoost;
          racer.padCooldownMs = 550;
          this.spawnRing(rx, ry, '#FBBF24', 24);
          if (racer.isPlayer) {
            soundEngine.playRamp();
            this.floatingTexts.push({
              x: racer.x,
              y: racer.y - 22,
              text: 'AIR TIME!',
              color: '#FBBF24',
              life: 0.75,
              maxLife: 0.75,
            });
          }
          break;
        }
      }
    }

    // 4. Bouncing Bumpers
    if (racer.z < 20) {
      this.track.bumpers.forEach((bmp, idx) => {
        if (Math.abs(racer.progressS - bmp.s) > 80) return;
        const sam = sampleTrackAtS(this.track, bmp.s);
        const bx = sam.x + sam.nx * (bmp.lateralOffset * sam.halfWidth);
        const by = sam.y + sam.ny * (bmp.lateralOffset * sam.halfWidth);
        const dx = racer.x - bx;
        const dy = racer.y - by;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = racer.radius + bmp.radius;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          racer.x = bx + nx * (minDist + 1);
          racer.y = by + ny * (minDist + 1);
          racer.vx = nx * bmp.bounceForce;
          racer.vy = ny * bmp.bounceForce;
          this.bumperFlashes.push({ idx, timer: 0.24 });
          this.spawnSpark(bx + nx * bmp.radius, by + ny * bmp.radius, '#F472B6', 9);
          if (racer.isPlayer) {
            soundEngine.playBumper();
            this.screenShake = 6;
          }
        }
      });
    }

    // 5. Moving Obstacles
    if (racer.z < 18) {
      for (const ob of this.track.movingObstacles) {
        if (Math.abs(racer.progressS - ob.s) > 80) continue;
        const sam = sampleTrackAtS(this.track, ob.s);
        const swing =
          Math.sin(this.animTime * ob.speed + ob.phase) *
          ob.amplitudeFraction *
          (sam.halfWidth - ob.radius - 10);
        const ox = sam.x + sam.nx * swing;
        const oy = sam.y + sam.ny * swing;
        const dx = racer.x - ox;
        const dy = racer.y - oy;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = racer.radius + ob.radius;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          racer.x = ox + nx * (minDist + 2);
          racer.y = oy + ny * (minDist + 2);
          racer.vx = nx * 8.2 - sam.tx * 1.4;
          racer.vy = ny * 8.2 - sam.ty * 1.4;
          this.spawnSpark(ox + nx * ob.radius, oy + ny * ob.radius, '#EF4444', 10);
          if (racer.isPlayer) {
            soundEngine.playObstacleHit();
            this.screenShake = 9;
          }
        }
      }
    }
  }

  private resolveMarbleCollisions(): void {
    const n = this.racers.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        if (a.isRemote && b.isRemote) continue;
        if (Math.abs(a.z - b.z) > 18) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;

        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          if (!a.isRemote) {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }
          if (!b.isRemote) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          }

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const restitution = 0.88;
            const impulse = -(1 + restitution) * velAlongNormal * 0.5;
            if (!a.isRemote) {
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
            }
            if (!b.isRemote) {
              b.vx += impulse * nx;
              b.vy += impulse * ny;
            }

            const impact = Math.abs(velAlongNormal);
            if (impact > 1.4) {
              this.spawnSpark((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#FFFFFF', 4);
              if (a.isPlayer || b.isPlayer) {
                soundEngine.playCollision(Math.min(1, impact / 6));
                this.screenShake = Math.min(5, impact * 0.5);
              }
            }
          }
        }
      }
    }
  }

  private spawnSpark(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4.5;
      const life = 0.25 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 2.5,
        color,
        alpha: 1,
        life,
        maxLife: life,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, size: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      color,
      alpha: 0.9,
      life: 0.35,
      maxLife: 0.35,
      ring: true,
    });
  }

  private spawnConfetti(x: number, y: number, count: number): void {
    const colors = ['#00F0FF', '#FFD166', '#FF5E3A', '#10B981', '#EC4899', '#A855F7'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 7;
      const life = 0.8 + Math.random() * 0.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4 + Math.random() * 4,
        color: colors[i % colors.length],
        alpha: 1,
        life,
        maxLife: life,
      });
    }
  }

  private updateParticles(dt: number, frameScale: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * frameScale;
      p.y += p.vy * frameScale;
      p.vx *= Math.pow(0.92, frameScale);
      p.vy *= Math.pow(0.92, frameScale);
      p.alpha = p.life / p.maxLife;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y -= 28 * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateWeather(dt: number): void {
    for (const wp of this.weatherParticles) {
      wp.x += wp.vx * dt;
      wp.y += wp.vy * dt;
      if (wp.x < -800) wp.x += 1600;
      if (wp.x > 800) wp.x -= 1600;
      if (wp.y < -500) wp.y += 1000;
      if (wp.y > 500) wp.y -= 1000;
    }
  }

  private computeTeamScores(sorted: RacerEntity[]): { redScore: number; blueScore: number } {
    if (!this.config.isTeamRace) return { redScore: 0, blueScore: 0 };
    let redScore = 0;
    let blueScore = 0;
    const total = sorted.length;
    sorted.forEach((r, idx) => {
      const pts = total - idx + (idx === 0 ? 2 : 0);
      if (r.team === 'red') redScore += pts;
      else if (r.team === 'blue') blueScore += pts;
    });
    return { redScore, blueScore };
  }

  private finalizeRace(): void {
    if (this.raceCompleted) return;
    this.raceCompleted = true;

    for (const r of this.racers) {
      if (!r.finished) {
        const remaining = Math.max(20, this.track.finishS - r.progressS);
        const speedPxPerMs = Math.max(0.35, Math.hypot(r.vx, r.vy) * 0.06);
        r.finishTimeMs = this.elapsedMs + remaining / speedPxPerMs;
        r.finished = true;
      }
    }

    const sorted = [...this.racers].sort(
      (a, b) => (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0)
    );
    const total = sorted.length;

    const standings: RacerStanding[] = sorted.map((r, idx) => ({
      id: r.id,
      name: r.name,
      isPlayer: r.isPlayer,
      playerSlot: r.playerSlot,
      team: r.team,
      character: r.character,
      position: idx + 1,
      finishTimeMs: r.finishTimeMs ?? this.elapsedMs,
      coinsCollected: r.coinsCollected,
      points: total - idx + (idx === 0 ? 2 : 0),
    }));

    const { redScore, blueScore } = this.computeTeamScores(sorted);
    const winningTeam: TeamId = this.config.isTeamRace
      ? redScore >= blueScore
        ? 'red'
        : 'blue'
      : 'none';

    const p1 = standings.find((s) => s.playerSlot === 1) ?? standings[0];
    const p2 = standings.find((s) => s.playerSlot === 2);
    const winner = standings[0];

    const placementTable = [110, 75, 50, 35, 25, 20, 15, 10];
    const diffBonus =
      this.config.difficulty === 'hard' ? 1.35 : this.config.difficulty === 'easy' ? 0.85 : 1;
    const placementReward = Math.round((placementTable[p1.position - 1] ?? 15) * diffBonus);
    const teamWinBonus =
      this.config.isTeamRace && p1.team === winningTeam ? 45 : 0;
    const firstPlaceBonus = p1.position === 1 ? 50 : teamWinBonus;
    const firstClearBonus = this.isFirstTrackClear ? 40 : 0;
    const trackCoinsEarned = p1.coinsCollected * 3;
    const totalCoinsEarned =
      trackCoinsEarned + placementReward + firstPlaceBonus + firstClearBonus;

    const isNewBest =
      this.previousBestMs === null || p1.finishTimeMs < this.previousBestMs;

    this.callbacks.onFinish({
      mode: this.config.mode,
      trackId: this.track.id,
      trackName: this.track.name,
      difficulty: this.config.difficulty,
      isTeamRace: this.config.isTeamRace,
      playerPosition: p1.position,
      player2Position: p2?.position,
      playerTimeMs: p1.finishTimeMs,
      player2TimeMs: p2?.finishTimeMs,
      winnerName: winner.name,
      winnerCharacter: winner.character,
      winningTeam,
      redScore,
      blueScore,
      standings,
      trackCoinsEarned,
      placementReward,
      firstPlaceBonus,
      firstClearBonus,
      totalCoinsEarned,
      isNewBest,
      previousBestMs: this.previousBestMs,
      wasRandomTrack: this.config.wasRandomTrack,
    });
  }

  public getHudSnapshot(): RaceHudSnapshot {
    const p1 = this.racers.find((r) => r.playerSlot === 1) ?? this.racers[0];
    const p2 = this.racers.find((r) => r.playerSlot === 2);
    const raceLen = Math.max(1, this.track.finishS - this.track.startS);

    const toHudInfo = (r: RacerEntity): PlayerHudInfo => ({
      position: r.position,
      boostEnergy: r.boostEnergy,
      isBoosting: r.isBoosting,
      coins: r.coinsCollected,
      progressPct: Math.max(0, Math.min(100, ((r.progressS - this.track.startS) / raceLen) * 100)),
      speedKmh: Math.round(Math.hypot(r.vx, r.vy) * 18),
      finished: r.finished,
    });

    const sorted = [...this.racers].sort((a, b) => a.position - b.position);
    const { redScore, blueScore } = this.computeTeamScores(sorted);

    return {
      countdown: this.raceStarted
        ? this.elapsedMs < 700
          ? 'GO'
          : null
        : this.lastCountdownStep,
      elapsedMs: this.elapsedMs,
      totalRacers: this.racers.length,
      isTeamRace: this.config.isTeamRace,
      redScore,
      blueScore,
      p1: toHudInfo(p1),
      p2: p2 ? toHudInfo(p2) : undefined,
      standings: sorted.map((r) => ({
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        playerSlot: r.playerSlot,
        team: r.team,
        position: r.position,
        color: r.character.primaryColor,
        progressPct: Math.max(
          0,
          Math.min(100, ((r.progressS - this.track.startS) / raceLen) * 100)
        ),
        finished: r.finished,
        connected: r.connected,
      })),
      minimapRacers: this.racers.map((r) => ({
        id: r.id,
        x: r.x,
        y: r.y,
        isPlayer: r.isPlayer,
        playerSlot: r.playerSlot,
        team: r.team,
        color: r.character.primaryColor,
      })),
    };
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    if (this.config.mode === 'local') {
      const horizontalSplit = width >= 768;
      if (horizontalSplit) {
        const halfW = Math.floor(width / 2);
        this.renderViewport(ctx, 0, 0, halfW, height, this.cam1X, this.cam1Y, 0.86);
        this.renderViewport(ctx, halfW, 0, width - halfW, height, this.cam2X, this.cam2Y, 0.86);

        // Glowing split divider
        ctx.save();
        ctx.strokeStyle = '#00F0FF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(halfW, 0);
        ctx.lineTo(halfW, height);
        ctx.stroke();
        ctx.restore();
      } else {
        const halfH = Math.floor(height / 2);
        this.renderViewport(ctx, 0, 0, width, halfH, this.cam1X, this.cam1Y, 0.72);
        this.renderViewport(ctx, 0, halfH, width, height - halfH, this.cam2X, this.cam2Y, 0.72);

        ctx.save();
        ctx.strokeStyle = '#00F0FF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, halfH);
        ctx.lineTo(width, halfH);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      const zoom = width < 640 ? 0.78 : width < 1024 ? 0.9 : 1.0;
      this.renderViewport(ctx, 0, 0, width, height, this.cam1X, this.cam1Y, zoom);
    }
  }

  private renderViewport(
    ctx: CanvasRenderingContext2D,
    vx: number,
    vy: number,
    vw: number,
    vh: number,
    camX: number,
    camY: number,
    zoom: number
  ): void {
    const theme = this.track.theme;
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();

    // Theme backdrop
    const bgGrad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
    bgGrad.addColorStop(0, theme.bgPrimary);
    bgGrad.addColorStop(1, theme.bgSecondary);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(vx, vy, vw, vh);

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    ctx.translate(vx + vw / 2 + shakeX, vy + vh / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    this.drawWorldBackground(ctx, camX, camY, vw / zoom, vh / zoom);
    this.drawSceneryProps(ctx, camX, camY, vw / zoom, vh / zoom);
    this.drawTrackSurface(ctx);
    this.drawStartFinishLines(ctx);
    this.drawBoostPads(ctx);
    this.drawRamps(ctx);
    this.drawCoins(ctx);
    this.drawBumpers(ctx);
    this.drawMovingObstacles(ctx);

    for (const racer of this.racers) {
      this.drawRacerTrail(ctx, racer);
    }

    const drawOrder = [...this.racers].sort((a, b) => a.z - b.z);
    for (const racer of drawOrder) {
      drawFoodCharacter(ctx, racer.x, racer.y, racer.radius, racer.character, racer.spinAngle, {
        z: racer.z,
        isBoosting: racer.isBoosting,
        timeSec: this.animTime,
        team: racer.team,
        disconnected: !racer.connected,
      });

      ctx.save();
      ctx.font = racer.isPlayer
        ? '700 12px Outfit, sans-serif'
        : '600 11px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      const labelY = racer.y - racer.z * 0.85 - racer.radius - 12;
      ctx.fillStyle = 'rgba(7, 11, 25, 0.78)';
      const tag = racer.connected ? racer.name : `${racer.name} (Offline)`;
      const textW = ctx.measureText(tag).width + 12;
      ctx.beginPath();
      ctx.roundRect(racer.x - textW / 2, labelY - 11, textW, 15, 4);
      ctx.fill();
      ctx.fillStyle =
        racer.team === 'red'
          ? '#FCA5A5'
          : racer.team === 'blue'
          ? '#93C5FD'
          : racer.isPlayer
          ? '#00F0FF'
          : '#E2E8F0';
      ctx.fillText(tag, racer.x, labelY);
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.7 - p.alpha), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const f of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / f.maxLife);
      ctx.font = '800 14px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // Weather overlay in screen-relative world space around camera
    this.drawWeatherOverlay(ctx, camX, camY);

    ctx.restore();
  }

  private drawWorldBackground(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): void {
    const gridSize = 120;
    const minX = Math.floor((camX - viewW * 0.7) / gridSize) * gridSize;
    const maxX = Math.ceil((camX + viewW * 0.7) / gridSize) * gridSize;
    const minY = Math.floor((camY - viewH * 0.7) / gridSize) * gridSize;
    const maxY = Math.ceil((camY + viewH * 0.7) / gridSize) * gridSize;

    ctx.save();
    ctx.strokeStyle = this.track.theme.gridColor;
    ctx.lineWidth = this.track.id === 'kitchen-speedway' ? 2 : 1;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += gridSize) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    for (let y = minY; y <= maxY; y += gridSize) {
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
    }
    ctx.stroke();

    // Chocolate / Pizza lava rivers in background
    if (this.track.id === 'pizza-volcano' || this.track.id === 'chocolate-mountain') {
      const riverColor =
        this.track.id === 'pizza-volcano'
          ? 'rgba(239, 68, 68, 0.14)'
          : 'rgba(146, 64, 14, 0.22)';
      ctx.fillStyle = riverColor;
      for (let x = minX; x <= maxX; x += 360) {
        ctx.beginPath();
        ctx.ellipse(x, camY + Math.sin(x * 0.01 + this.animTime) * 40, 120, 480, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSceneryProps(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): void {
    const halfW = viewW * 0.75;
    const halfH = viewH * 0.75;

    for (const prop of this.track.scenery) {
      if (Math.abs(prop.x - camX) > halfW || Math.abs(prop.y - camY) > halfH) continue;
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.rotation);
      const r = prop.size;

      switch (this.track.id) {
        case 'candy-kingdom': {
          // Giant lollipops & candy swirls
          ctx.fillStyle = prop.variant === 0 ? '#F472B6' : prop.variant === 1 ? '#34D399' : '#FACC15';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.42, 0, Math.PI * 1.4);
          ctx.stroke();
          break;
        }
        case 'fast-food-city': {
          // City rooftop blocks with glowing neon sign trim
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = prop.variant === 0 ? '#FACC15' : '#EF4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-r * 0.8, -r * 0.6, r * 1.6, r * 1.2, 6);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'dessert-desert': {
          // Giant cake & scoop dunes
          ctx.fillStyle = prop.variant === 0 ? '#FDE68A' : '#FDBA74';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#EC4899';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'kitchen-speedway': {
          // Plates & stove rings
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'ice-cream-island': {
          // Crystal icebergs & frosted cones
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = Math.cos(a) * r * 0.75;
            const py = Math.sin(a) * r * 0.75;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'pizza-volcano': {
          // Volcanic magma vents
          ctx.fillStyle = '#451A14';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FF5E3A';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'chocolate-mountain': {
          // Chocolate bars & fudge rocks
          ctx.fillStyle = '#4A2511';
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-r * 0.75, -r * 0.45, r * 1.5, r * 0.9, 5);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'neon-food-city': {
          // Glowing cyber pylons
          ctx.strokeStyle = prop.variant === 0 ? '#00F0FF' : '#A855F7';
          ctx.lineWidth = 2.5;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath();
          ctx.rect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
          ctx.fill();
          ctx.stroke();
          break;
        }
      }
      ctx.restore();
    }
  }

  private drawTrackSurface(ctx: CanvasRenderingContext2D): void {
    const samples = this.track.samples;
    const theme = this.track.theme;
    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      leftPts.push({ x: s.x + s.nx * s.halfWidth, y: s.y + s.ny * s.halfWidth });
      rightPts.push({ x: s.x - s.nx * s.halfWidth, y: s.y - s.ny * s.halfWidth });
    }
    const last = samples[samples.length - 1];
    leftPts.push({ x: last.x + last.nx * last.halfWidth, y: last.y + last.ny * last.halfWidth });
    rightPts.push({ x: last.x - last.nx * last.halfWidth, y: last.y - last.ny * last.halfWidth });

    ctx.save();
    ctx.beginPath();
    leftPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    for (let i = rightPts.length - 1; i >= 0; i--) {
      ctx.lineTo(rightPts[i].x, rightPts[i].y);
    }
    ctx.closePath();

    ctx.fillStyle = theme.surfaceColor;
    ctx.fill();

    // Inner racing lane
    ctx.strokeStyle = theme.surfaceStripe;
    ctx.lineWidth = 86;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 3) {
      const s = samples[i];
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();

    // Centerline dashed guide
    ctx.setLineDash([28, 28]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 3) {
      const s = samples[i];
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Alternating themed curbs & neon wall rails
    ctx.shadowColor = theme.borderGlow;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 8;

    ctx.strokeStyle = theme.curbColorA;
    ctx.beginPath();
    leftPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.beginPath();
    rightPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.setLineDash([22, 22]);
    ctx.strokeStyle = theme.curbColorB;
    ctx.beginPath();
    leftPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.beginPath();
    rightPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  private drawStartFinishLines(ctx: CanvasRenderingContext2D): void {
    this.drawCheckeredLine(ctx, this.track.startS, 'START', '#38BDF8');
    this.drawCheckeredLine(ctx, this.track.finishS, 'FINISH', '#FFD166');
  }

  private drawCheckeredLine(
    ctx: CanvasRenderingContext2D,
    s: number,
    label: string,
    accent: string
  ): void {
    const sam = sampleTrackAtS(this.track, s);
    const angle = Math.atan2(sam.ty, sam.tx);
    const width = sam.halfWidth * 2;
    const cols = 12;
    const cellW = 14;
    const cellH = width / cols;

    ctx.save();
    ctx.translate(sam.x, sam.y);
    ctx.rotate(angle);

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#0F172A';
        ctx.fillRect(-cellW + r * cellW, -sam.halfWidth + c * cellH, cellW, cellH + 0.5);
      }
    }

    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, -sam.halfWidth - 6, 11, 0, Math.PI * 2);
    ctx.arc(0, sam.halfWidth + 6, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.rotate(Math.PI / 2);
    ctx.font = '900 13px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.fillText(label, 0, -24);
    ctx.restore();
  }

  private drawBoostPads(ctx: CanvasRenderingContext2D): void {
    const pulse = (this.animTime * 4) % 1;
    for (const pad of this.track.boostPads) {
      const sam = sampleTrackAtS(this.track, pad.s);
      const px = sam.x + sam.nx * (pad.lateralOffset * sam.halfWidth);
      const py = sam.y + sam.ny * (pad.lateralOffset * sam.halfWidth);
      const angle = Math.atan2(sam.ty, sam.tx);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);

      ctx.fillStyle = 'rgba(0, 240, 255, 0.18)';
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-pad.length / 2, -pad.width / 2, pad.length, pad.width, 10);
      ctx.fill();
      ctx.stroke();

      for (let i = -1; i <= 1; i++) {
        const cx = i * 26 + pulse * 14 - 7;
        ctx.strokeStyle = i === 1 ? '#FFFFFF' : '#00F0FF';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 10, -16);
        ctx.lineTo(cx + 8, 0);
        ctx.lineTo(cx - 10, 16);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawRamps(ctx: CanvasRenderingContext2D): void {
    for (const ramp of this.track.ramps) {
      const sam = sampleTrackAtS(this.track, ramp.s);
      const rx = sam.x + sam.nx * (ramp.lateralOffset * sam.halfWidth);
      const ry = sam.y + sam.ny * (ramp.lateralOffset * sam.halfWidth);
      const angle = Math.atan2(sam.ty, sam.tx);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(angle);

      const grad = ctx.createLinearGradient(-ramp.length / 2, 0, ramp.length / 2, 0);
      grad.addColorStop(0, 'rgba(245, 158, 11, 0.15)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0.72)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-ramp.length / 2, -ramp.width / 2, ramp.length, ramp.width, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(ramp.length / 2 - 8, -ramp.width / 2 + 2, 6, ramp.width - 4);

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(8, 0);
      ctx.lineTo(-14, 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawCoins(ctx: CanvasRenderingContext2D): void {
    const spinW = Math.max(0.28, Math.abs(Math.cos(this.animTime * 4.5)));
    for (const coin of this.track.coins) {
      if (this.collectedCoins.has(coin.id)) continue;
      const sam = sampleTrackAtS(this.track, coin.s);
      const cx = sam.x + sam.nx * (coin.lateralOffset * sam.halfWidth);
      const cy = sam.y + sam.ny * (coin.lateralOffset * sam.halfWidth);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = '#FFD166';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11 * spinW, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (spinW > 0.5) {
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-1.5, -5, 3, 10);
      }
      ctx.restore();
    }
  }

  private drawBumpers(ctx: CanvasRenderingContext2D): void {
    this.track.bumpers.forEach((bmp, idx) => {
      const sam = sampleTrackAtS(this.track, bmp.s);
      const bx = sam.x + sam.nx * (bmp.lateralOffset * sam.halfWidth);
      const by = sam.y + sam.ny * (bmp.lateralOffset * sam.halfWidth);
      const flash = this.bumperFlashes.find((f) => f.idx === idx);
      const scale = flash ? 1.24 : 1;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);
      ctx.shadowColor = flash ? '#FFFFFF' : this.track.theme.accentColor;
      ctx.shadowBlur = flash ? 22 : 12;

      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = flash ? '#FFFFFF' : this.track.theme.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, bmp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FDE047' : '#F472B6';
      ctx.beginPath();
      ctx.arc(0, 0, bmp.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  private drawMovingObstacles(ctx: CanvasRenderingContext2D): void {
    for (const ob of this.track.movingObstacles) {
      const sam = sampleTrackAtS(this.track, ob.s);
      const swing =
        Math.sin(this.animTime * ob.speed + ob.phase) *
        ob.amplitudeFraction *
        (sam.halfWidth - ob.radius - 10);
      const ox = sam.x + sam.nx * swing;
      const oy = sam.y + sam.ny * swing;

      ctx.save();
      ctx.translate(ox, oy);

      switch (ob.kind) {
        case 'gummy': {
          ctx.shadowColor = '#EC4899';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#EC4899';
          ctx.strokeStyle = '#FBCFE8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-6, -5, 4, 0, Math.PI * 2);
          ctx.arc(6, -5, 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'crate': {
          ctx.rotate(this.animTime * 2.2);
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#991B1B';
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-ob.radius * 0.85, -ob.radius * 0.85, ob.radius * 1.7, ob.radius * 1.7, 6);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'donut-boulder': {
          ctx.rotate(this.animTime * 2.5);
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#92400E';
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3B210E';
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'whisk': {
          ctx.rotate(this.animTime * 5);
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-ob.radius * 0.8, 0);
          ctx.lineTo(ob.radius * 0.8, 0);
          ctx.moveTo(0, -ob.radius * 0.8);
          ctx.lineTo(0, ob.radius * 0.8);
          ctx.stroke();
          break;
        }
        case 'ice-pillar': {
          ctx.rotate(this.animTime * 1.6);
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#0C4A6E';
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = Math.cos(a) * ob.radius;
            const py = Math.sin(a) * ob.radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'meatball': {
          ctx.shadowColor = '#FF5E3A';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#7C2D12';
          ctx.strokeStyle = '#FF5E3A';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FDBA74';
          ctx.beginPath();
          ctx.arc(-5, -5, ob.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'truffle': {
          ctx.shadowColor = '#D97706';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#29150E';
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'laser-drone': {
          ctx.rotate(this.animTime * 4);
          ctx.shadowColor = '#EF4444';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#1E1B4B';
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(-ob.radius * 0.7, 0);
          ctx.lineTo(ob.radius * 0.7, 0);
          ctx.moveTo(0, -ob.radius * 0.7);
          ctx.lineTo(0, ob.radius * 0.7);
          ctx.stroke();
          break;
        }
      }
      ctx.restore();
    }
  }

  private drawRacerTrail(ctx: CanvasRenderingContext2D, racer: RacerEntity): void {
    const pts = racer.trail;
    if (pts.length < 2) return;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const ratio = i / pts.length;
      ctx.save();
      ctx.strokeStyle = p1.color;
      ctx.globalAlpha = ratio * 0.55;
      ctx.lineWidth = racer.radius * ratio * 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - p0.z * 0.85);
      ctx.lineTo(p1.x, p1.y - p1.z * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const isRain = this.track.theme.weather === 'neon-rain';
    for (const wp of this.weatherParticles) {
      ctx.save();
      ctx.globalAlpha = wp.alpha;
      const wx = camX + wp.x;
      const wy = camY + wp.y;
      if (isRain) {
        ctx.strokeStyle = wp.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 4, wy + 18);
        ctx.stroke();
      } else {
        ctx.fillStyle = wp.color;
        ctx.beginPath();
        ctx.arc(wx, wy, wp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
