// Race logic for Turbo Tumble GP: eight karts on the Sunset Mesa circuit,
// three laps, item crates, drifting, spin-outs and a live ranking. The
// renderer reads this state; input arrives as a plain object each step.

import { buildTrack, buildMinimap, findSegment, clamp, overlap, SEG_LEN, TOTAL_LAPS } from './track.js';

export const MAX_SPEED = 6400;
const ACCEL = 2900;
const BRAKE = 6200;
const DECEL = 1300;
const OFFROAD_LIMIT = 2300;
const OFFROAD_DECEL = 3400;
const CENTRIFUGAL = 0.31;
const KART_W = 0.34; // kart width as a fraction of the road half-width pair

export const ITEMS = {
  pepper: { name: 'Pepper Boost', hint: 'SPACE — burst of speed' },
  suds: { name: 'Suds Shield', hint: 'SPACE — bubble guard' },
  bolt: { name: 'Boomerang Bolt', hint: 'SPACE — zap the kart ahead' },
  slick: { name: 'Cactus-Oil Slick', hint: 'SPACE — drop it behind you' },
};

const RIVALS = [
  { name: 'You', body: '#e83a30', suit: '#ffd23f' },
  { name: 'Peppa', body: '#ff5d8f', suit: '#ffffff' },
  { name: 'Bruno', body: '#3f6fe8', suit: '#ffd23f' },
  { name: 'Ziggy', body: '#2ea36a', suit: '#17301f' },
  { name: 'Momo', body: '#8b5cf6', suit: '#ffe9a3' },
  { name: 'Kiki', body: '#ff8c1a', suit: '#2c2145' },
  { name: 'Rocco', body: '#3fd0c9', suit: '#123a3a' },
  { name: 'Luna', body: '#f2f2f7', suit: '#e83a30' },
];

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Kart {
  constructor(def, gridSlot, isPlayer) {
    this.name = def.name;
    this.body = def.body;
    this.suit = def.suit;
    this.isPlayer = isPlayer;
    this.reset(gridSlot);
  }
  reset(gridSlot) {
    const row = Math.floor(gridSlot / 2);
    this.progress = -800 - row * 850;              // behind the start line
    this.x = gridSlot % 2 === 0 ? -0.42 : 0.42;      // staggered grid slots
    this.speed = 0;
    this.item = null;
    this.boostT = 0;
    this.shieldT = 0;
    this.spinT = 0;
    this.driftT = 0;
    this.drifting = false;
    this.lean = 0;
    this.skill = 0.9;
    this.wander = gridSlot * 1.37;
    this.itemTimer = 0;
    this.finishedAt = null;
    this.bestLap = null;
    this.lapStart = null;
    this.lapsDone = 0;
  }
}

export class Game {
  constructor() {
    const track = buildTrack();
    this.segments = track.segments;
    this.trackLength = track.trackLength;
    this.minimap = buildMinimap(track.segments);
    this.rand = seededRandom(987654321);
    this.state = 'title';        // title | countdown | race | finished
    this.time = 0;
    this.raceTime = 0;
    this.countdown = 0;
    this.banner = null;          // { text, sub, t }
    this.toast = null;           // item pickup message
    this.slicks = [];            // { progress, x, ttl, owner }
    this.bolts = [];             // { from, to, t, target }
    this.confetti = [];
    this.shake = 0;
    this.setupGrid();
  }

  setupGrid() {
    // Player starts fifth; rivals fill the rest of the grid.
    const order = [1, 2, 3, 4, 0, 5, 6, 7];
    this.karts = RIVALS.map((def, i) => new Kart(def, order.indexOf(i), i === 0));
    this.player = this.karts[0];
    const skills = [1, 0.992, 0.982, 0.972, 0.962, 0.952, 0.942, 0.932];
    this.karts.forEach((kart, i) => { kart.skill = skills[i]; });
    for (const seg of this.segments) for (const crate of seg.crates) crate.taken = 0;
    this.slicks = [];
    this.bolts = [];
    this.confetti = [];
    this.raceTime = 0;
    this.updateRanking();
  }

  startRace() {
    this.setupGrid();
    this.state = 'countdown';
    this.countdown = 3.999;
    this.banner = null;
    this.toast = null;
  }

  zOf(progress) {
    const len = this.trackLength;
    return ((progress % len) + len) % len;
  }
  segmentAt(progress) { return findSegment(this.segments, this.zOf(progress)); }
  lapOf(kart) {
    return clamp(Math.floor(kart.progress / this.trackLength) + 1, 1, TOTAL_LAPS);
  }

  updateRanking() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
      if (a.finishedAt !== null) return -1;
      if (b.finishedAt !== null) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((kart, i) => { kart.place = i + 1; });
    this.standings = sorted;
  }

  giveItem(kart) {
    const behind = kart.place >= 6;
    const pool = behind
      ? ['pepper', 'pepper', 'bolt', 'suds', 'slick']
      : ['slick', 'suds', 'pepper', 'bolt', 'slick'];
    kart.item = pool[Math.floor(this.rand() * pool.length)];
    if (kart.isPlayer) {
      this.toast = { text: ITEMS[kart.item].name, sub: ITEMS[kart.item].hint, t: 2.6, kind: kart.item };
      this.events.push('pickup');
    }
  }

  useItem(kart) {
    if (!kart.item || kart.spinT > 0) return;
    const kind = kart.item;
    kart.item = null;
    if (kind === 'pepper') {
      kart.boostT = Math.max(kart.boostT, 2.3);
      if (kart.isPlayer) this.events.push('boost');
    } else if (kind === 'suds') {
      kart.shieldT = 9;
      if (kart.isPlayer) this.events.push('shield');
    } else if (kind === 'slick') {
      this.slicks.push({ progress: kart.progress - 500, x: kart.x, ttl: 26, owner: kart });
      if (kart.isPlayer) this.events.push('slick');
    } else if (kind === 'bolt') {
      const ahead = this.karts
        .filter((k) => k !== kart && k.progress > kart.progress && k.progress - kart.progress < 26000)
        .sort((a, b) => a.progress - b.progress)[0];
      if (ahead) {
        this.bolts.push({ from: kart.progress, to: ahead.progress, t: 0, target: ahead, owner: kart });
        if (kart.isPlayer || ahead.isPlayer) this.events.push('bolt');
        if (ahead.isPlayer) this.toast = { text: 'Incoming Bolt!', sub: 'A shield would block it', t: 1.6, kind: 'bolt' };
      } else if (kart.isPlayer) {
        this.toast = { text: 'No kart in range', sub: 'The bolt fizzles out', t: 1.6, kind: 'bolt' };
      }
    }
  }

  hitKart(kart, cause) {
    if (kart.shieldT > 0) {
      kart.shieldT = 0;
      if (kart.isPlayer) {
        this.toast = { text: 'Shield blocked it!', sub: cause, t: 1.8, kind: 'suds' };
        this.events.push('shield');
      }
      return;
    }
    if (kart.spinT > 0) return;
    kart.spinT = 1.35;
    kart.speed *= 0.32;
    kart.boostT = 0;
    if (kart.isPlayer) {
      this.shake = 0.55;
      this.toast = { text: 'Spin-out!', sub: cause, t: 2, kind: 'slick' };
      this.events.push('spin');
    }
  }

  step(dt, input) {
    this.events = [];
    this.time += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.toast) { this.toast.t -= dt; if (this.toast.t <= 0) this.toast = null; }
    this.shake = Math.max(0, this.shake - dt * 1.6);

    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before && after >= 0) this.events.push(after === 0 ? 'go' : 'beep');
      // Revving on the grid: karts shiver, nobody moves yet.
      for (const kart of this.karts) kart.lean = Math.sin(this.time * 30 + kart.progress) * 0.03;
      if (this.countdown <= 0) {
        this.state = 'race';
        this.banner = { text: 'GO!', sub: '', t: 1.1 };
      }
      return;
    }
    if (this.state !== 'race') {
      this.updateConfetti(dt);
      return;
    }

    this.raceTime += dt;
    this.updatePlayer(dt, input);
    for (const kart of this.karts) if (!kart.isPlayer) this.updateRival(dt, kart);
    this.updatePickupsAndHazards(dt);
    this.updateRanking();
    this.checkFinishes();
    this.updateConfetti(dt);
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const seg = this.segmentAt(p.progress);
    const speedRatio = p.speed / MAX_SPEED;
    const boosting = p.boostT > 0;
    const maxSpeed = MAX_SPEED * (boosting ? 1.42 : 1);

    let steer = 0;
    if (input.left) steer -= 1;
    if (input.right) steer += 1;
    if (input.mouseSteer) steer = clamp(input.mouseSteer, -1, 1);
    p.lean += (steer - p.lean) * Math.min(1, dt * 9);

    // Drifting: hold Shift while steering hard to charge a mini-boost.
    const wantDrift = input.drift && Math.abs(steer) > 0.4 && p.speed > MAX_SPEED * 0.45 && p.spinT <= 0;
    if (wantDrift) {
      p.drifting = true;
      p.driftT += dt;
    } else {
      if (p.drifting && p.driftT > 0.85) {
        p.boostT = Math.max(p.boostT, 0.9 + Math.min(0.7, p.driftT * 0.35));
        this.events.push('boost');
        this.toast = { text: 'Drift Boost!', sub: '', t: 1.2, kind: 'pepper' };
      }
      p.drifting = false;
      p.driftT = 0;
    }

    const dx = dt * 2.15 * speedRatio * (p.drifting ? 1.45 : 1);
    if (p.spinT <= 0) p.x += steer * dx;
    p.x -= dx * speedRatio * seg.curve * CENTRIFUGAL * (p.drifting ? 0.55 : 1);
    p.x = clamp(p.x, -2.35, 2.35);

    if (input.useItem) this.useItem(p);

    if (p.spinT > 0) {
      p.spinT -= dt;
      p.speed = Math.max(0, p.speed - BRAKE * 0.55 * dt);
    } else if (input.up || boosting) {
      p.speed += (boosting ? ACCEL * 1.7 : ACCEL) * dt;
    } else if (input.down) {
      p.speed -= BRAKE * dt;
    } else {
      p.speed -= DECEL * dt;
    }
    if (Math.abs(p.x) > 1 && p.speed > OFFROAD_LIMIT && !boosting) {
      p.speed -= OFFROAD_DECEL * dt;
      this.shake = Math.max(this.shake, 0.16);
    }
    p.speed = clamp(p.speed, 0, maxSpeed);
    if (!boosting && p.speed > MAX_SPEED) p.speed = Math.max(MAX_SPEED, p.speed - DECEL * 2.2 * dt);

    const prevProgress = p.progress;
    p.progress += p.speed * dt;
    this.trackLap(p, prevProgress);
    p.boostT = Math.max(0, p.boostT - dt);
    p.shieldT = Math.max(0, p.shieldT - dt);

    // Bumping rivals: shove sideways and scrub speed.
    for (const kart of this.karts) {
      if (kart.isPlayer) continue;
      const dz = kart.progress - p.progress;
      if (Math.abs(dz) < SEG_LEN * 1.15 && overlap(p.x, KART_W, kart.x, KART_W, 0.85)) {
        const push = p.x < kart.x ? -1 : 1;
        p.x = clamp(p.x + push * dt * 1.7, -2.35, 2.35);
        kart.x = clamp(kart.x - push * dt * 1.1, -1.6, 1.6);
        if (p.speed > kart.speed + 500) {
          p.speed = kart.speed + 500;
          this.shake = Math.max(this.shake, 0.3);
          this.events.push('bump');
        }
      }
    }
  }

  updateRival(dt, kart) {
    const seg = this.segmentAt(kart.progress);
    // Mild rubber-banding keeps the pack honest without deciding the race.
    const gap = this.player.progress - kart.progress;
    const band = clamp(gap / 70000, -0.03, 0.045);
    const target = MAX_SPEED * (kart.skill + band) * (kart.boostT > 0 ? 1.4 : 1);
    if (kart.spinT > 0) {
      kart.spinT -= dt;
      kart.speed = Math.max(0, kart.speed - BRAKE * 0.55 * dt);
    } else if (kart.speed < target) {
      kart.speed = Math.min(target, kart.speed + ACCEL * 0.92 * dt);
    } else {
      kart.speed = Math.max(target, kart.speed - DECEL * 1.6 * dt);
    }
    // Slow a touch for hard corners, wander between racing lines.
    const corner = clamp(1 - Math.abs(seg.curve) * 0.016, 0.86, 1);
    if (kart.speed > target * corner && kart.boostT <= 0) kart.speed -= DECEL * dt;

    kart.wander += dt * 0.35;
    let desiredX = Math.sin(kart.wander) * 0.55 - seg.curve * 0.045;
    // Steer around slicks and slower karts just ahead.
    for (const slick of this.slicks) {
      const dz = slick.progress - kart.progress;
      if (dz > 0 && dz < 2600 && Math.abs(slick.x - kart.x) < 0.5) desiredX = slick.x + (kart.x <= slick.x ? -0.75 : 0.75);
    }
    for (const other of this.karts) {
      if (other === kart) continue;
      const dz = other.progress - kart.progress;
      if (dz > 0 && dz < 1500 && Math.abs(other.x - kart.x) < 0.42) {
        desiredX = other.x + (kart.x <= other.x ? -0.7 : 0.7);
        if (kart.speed > other.speed + 900) kart.speed = other.speed + 900;
      }
    }
    desiredX = clamp(desiredX, -0.82, 0.82);
    const steerRate = dt * 1.15 * clamp(kart.speed / MAX_SPEED, 0, 1);
    kart.lean = clamp((desiredX - kart.x) * 1.6, -1, 1);
    kart.x += clamp(desiredX - kart.x, -steerRate, steerRate);
    kart.x -= dt * 2.15 * (kart.speed / MAX_SPEED) ** 2 * seg.curve * CENTRIFUGAL * 0.82;
    kart.x = clamp(kart.x, -1.5, 1.5);

    const prevProgress = kart.progress;
    kart.progress += kart.speed * dt;
    this.trackLap(kart, prevProgress);
    kart.boostT = Math.max(0, kart.boostT - dt);
    kart.shieldT = Math.max(0, kart.shieldT - dt);

    // Rivals use what they pick up, after a short think.
    if (kart.item) {
      kart.itemTimer -= dt;
      if (kart.itemTimer <= 0) this.useItem(kart);
    }
  }

  trackLap(kart, prevProgress) {
    const len = this.trackLength;
    const prevLap = Math.floor(prevProgress / len);
    const lap = Math.floor(kart.progress / len);
    if (lap <= prevLap) return;
    if (lap === 0) { kart.lapStart = this.raceTime; return; } // crossed the start line
    kart.lapsDone = lap;
    const lapTime = kart.lapStart === null ? 0 : this.raceTime - kart.lapStart;
    if (kart.lapStart !== null && (kart.bestLap === null || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = this.raceTime;
    if (kart.isPlayer && lap < TOTAL_LAPS) {
      this.events.push('lap');
      this.banner = lap === TOTAL_LAPS - 1
        ? { text: 'FINAL LAP!', sub: 'Bring it home', t: 2.2 }
        : { text: `LAP ${lap + 1}`, sub: `Lap time ${formatTime(lapTime)}`, t: 2 };
    }
  }

  updatePickupsAndHazards(dt) {
    for (const kart of this.karts) {
      const seg = this.segmentAt(kart.progress);
      for (const crate of seg.crates) {
        if (crate.taken > 0) continue;
        if (Math.abs(kart.x - crate.offset) < 0.3 && !kart.item && kart.spinT <= 0) {
          crate.taken = 7;
          kart.itemTimer = 1.2 + this.rand() * 3.4;
          this.giveItem(kart);
        }
      }
      for (const slick of this.slicks) {
        if (slick.owner === kart && this.raceTime - (slick.bornAt || 0) < 1.2) continue;
        const dz = Math.abs(((kart.progress - slick.progress) % this.trackLength + this.trackLength * 1.5) % this.trackLength - this.trackLength / 2);
        if (dz < SEG_LEN * 0.8 && Math.abs(kart.x - slick.x) < 0.3 && kart.speed > 1200) {
          slick.ttl = 0;
          this.hitKart(kart, 'Cactus-oil slick');
        }
      }
    }
    for (const seg of this.segments) {
      for (const crate of seg.crates) if (crate.taken > 0) crate.taken -= dt;
    }
    for (const slick of this.slicks) {
      if (slick.bornAt === undefined) slick.bornAt = this.raceTime;
      slick.ttl -= dt;
    }
    this.slicks = this.slicks.filter((s) => s.ttl > 0);

    for (const bolt of this.bolts) {
      bolt.t += dt / 0.75;
      bolt.from += (bolt.target.progress - bolt.from) * Math.min(1, dt * 7);
      if (bolt.t >= 1 && !bolt.done) {
        bolt.done = true;
        this.hitKart(bolt.target, `Bolt from ${bolt.owner.name}`);
      }
    }
    this.bolts = this.bolts.filter((b) => !b.done);
  }

  checkFinishes() {
    const finishProgress = TOTAL_LAPS * this.trackLength;
    for (const kart of this.karts) {
      if (kart.finishedAt === null && kart.progress >= finishProgress) {
        kart.finishedAt = this.raceTime;
        if (kart.isPlayer) this.finishRace();
      }
    }
  }

  finishRace() {
    this.state = 'finished';
    this.updateRanking();
    this.events.push('fanfare');
    const place = this.player.place;
    this.banner = {
      text: place === 1 ? 'YOU WIN!' : `FINISH — ${ordinal(place)}`,
      sub: `Race time ${formatTime(this.player.finishedAt)}`,
      t: 999,
    };
    for (let i = 0; i < 160; i++) {
      this.confetti.push({
        x: this.rand(), y: -0.05 - this.rand() * 0.35,
        vx: (this.rand() - 0.5) * 0.12, vy: 0.16 + this.rand() * 0.22,
        rot: this.rand() * Math.PI, hue: Math.floor(this.rand() * 360),
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 5;
      if (c.y > 1.05) { c.y = -0.05; c.x = this.rand(); }
    }
  }
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
