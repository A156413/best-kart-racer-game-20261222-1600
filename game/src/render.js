// Rendering: sunset sky and mesas, the projected road with rumble strips and
// lane paint, roadside scenery, rival karts, item crates and slicks, then the
// HUD (position, lap counter, minimap, item slot, speedometer) and screens.

import { SEG_LEN, ROAD_W, CAMERA_H, CAMERA_DEPTH, PLAYER_Z, DRAW_DIST, TOTAL_LAPS, clamp, lerp } from './track.js';
import { MAX_SPEED, ITEMS, ordinal, formatTime } from './game.js';
import {
  drawKart, drawCactus, drawRock, drawPalm, drawBillboard, drawLamp, drawFlag,
  drawGrandstand, drawArch, drawCrate, drawSlick, drawBolt, drawItemIcon,
} from './sprites.js';

const COLORS = {
  skyTop: '#2b1b5e', skyMid: '#8e3a7d', skyLow: '#ff7b3f', sun: '#ffd23f',
  mesaFar: '#6e3560', mesaNear: '#8e4460',
  light: { road: '#5a5566', grass: '#c97b4a', rumble: '#f5f2ff', lane: '#ffd23f' },
  dark: { road: '#524e5e', grass: '#bd6f40', rumble: '#e83a30', lane: null },
  start: { road: '#6a6478', grass: '#c97b4a', rumble: '#17141f', lane: null },
  fog: 'rgba(255,150,90,',
};

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height, depth) {
  const dz = p.z - cameraZ;
  p.camera = { x: p.x - cameraX, y: p.y - cameraY, z: dz };
  p.scale = depth / Math.max(1, dz);
  p.screen = {
    x: Math.round(width / 2 + (p.scale * p.camera.x * width) / 2),
    y: Math.round(height / 2 - (p.scale * p.camera.y * height) / 2),
    w: Math.round((p.scale * ROAD_W * width) / 2),
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.dpr = dpr;
  }

  draw(game) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const w = this.width, h = this.height;
    const player = game.player;
    const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 22 : 0;
    const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawSky(game, w, h);
    this.drawRoad(game, w, h);
    if (game.state !== 'title') this.drawPlayerKart(game, w, h);
    ctx.restore();
    if (player.boostT > 0 && game.state === 'race') this.drawSpeedLines(game, w, h);
    this.drawHud(game, w, h);
    if (game.state === 'title') this.drawTitle(game, w, h);
    if (game.state === 'countdown') this.drawCountdown(game, w, h);
    if (game.state === 'finished') this.drawResults(game, w, h);
    if (game.banner && game.state === 'race') this.drawBanner(game, w, h);
    if (game.toast && game.state === 'race') this.drawToast(game, w, h);
    this.drawConfetti(game, w, h);
  }

  drawSky(game, w, h) {
    const ctx = this.ctx;
    const horizon = h * 0.52;
    const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
    grad.addColorStop(0, COLORS.skyTop);
    grad.addColorStop(0.55, COLORS.skyMid);
    grad.addColorStop(0.88, COLORS.skyLow);
    grad.addColorStop(1, '#ffb03a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Stars up top
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 173) % 1000) / 1000 * w;
      const sy = ((i * 97) % 300) / 1000 * h;
      ctx.globalAlpha = 0.25 + ((i * 31) % 10) / 16;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Sun with retro bands
    const sunX = w * 0.72 - this.skyOffset * 0.4, sunY = horizon - h * 0.16, sunR = h * 0.14;
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#ffe066');
    sunGrad.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = sunGrad;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.skyMid;
    for (let i = 0; i < 4; i++) ctx.fillRect(sunX - sunR, sunY + sunR * (0.18 + i * 0.2), sunR * 2, sunR * 0.05 + i * 1.6);
    // Clouds
    ctx.fillStyle = 'rgba(255,190,170,0.55)';
    for (let i = 0; i < 7; i++) {
      const cx = (((i * 331 + game.time * (4 + i)) % (w + 360)) - 180);
      const cy = h * (0.08 + (i % 4) * 0.07);
      const cw = 90 + (i % 3) * 55;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, cw * 0.16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.4, cy + 6, cw * 0.6, cw * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mesa silhouettes, two parallax layers
    this.mesaLayer(w, horizon, this.skyOffset * 0.6, COLORS.mesaFar, h * 0.16, 0.9);
    this.mesaLayer(w, horizon + 4, this.hillOffset, COLORS.mesaNear, h * 0.1, 1.7);
  }

  mesaLayer(w, horizon, offset, color, amp, seed) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    const step = w / 24;
    for (let i = 0; i <= 24; i++) {
      const x = i * step;
      const t = (x + offset) * 0.004 * seed;
      const plateau = Math.abs(Math.sin(t * 1.7 + seed)) > 0.45 ? 1 : 0.35;
      const y = horizon - amp * plateau * (0.55 + 0.45 * Math.sin(t * 3.1 + seed * 2));
      ctx.lineTo(x, y);
      ctx.lineTo(x + step * 0.7, y);
    }
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fill();
  }

  drawRoad(game, w, h) {
    const ctx = this.ctx;
    const segments = game.segments;
    const total = segments.length;
    const player = game.player;
    // On the title screen the camera sits behind the starting grid so all
    // eight karts, the gantry and the road ahead are in frame.
    const camProgress = game.state === 'title' ? -4700 : player.progress;
    const camX = game.state === 'title' ? 0 : player.x;
    const position = game.zOf(camProgress);
    const baseSegment = segments[Math.floor(position / SEG_LEN) % total];
    const basePct = (position % SEG_LEN) / SEG_LEN;
    const playerSegment = segments[Math.floor(game.zOf(camProgress + PLAYER_Z) / SEG_LEN) % total];
    const playerPct = (game.zOf(camProgress + PLAYER_Z) % SEG_LEN) / SEG_LEN;
    const playerY = lerp(playerSegment.p1.y, playerSegment.p2.y, playerPct);
    const maxY = h;
    const boostFov = player.boostT > 0 ? 0.94 : 1;
    const depth = CAMERA_DEPTH * boostFov;

    // Parallax drift from the curve under the kart.
    const speedRatio = player.speed / MAX_SPEED;
    this.skyOffset += playerSegment.curve * speedRatio * 2.2;
    this.hillOffset += playerSegment.curve * speedRatio * 5.5;

    let x = 0;
    let dx = -(baseSegment.curve * basePct);
    const drawn = [];
    for (let n = 0; n < DRAW_DIST; n++) {
      const segment = segments[(baseSegment.index + n) % total];
      segment.looped = segment.index < baseSegment.index;
      segment.fog = Math.pow(n / DRAW_DIST, 2) * 0.72;
      segment.clip = maxY;
      const camZ = position - (segment.looped ? game.trackLength : 0);
      project(segment.p1, camX * ROAD_W - x, playerY + CAMERA_H, camZ, w, h, depth);
      project(segment.p2, camX * ROAD_W - x - dx, playerY + CAMERA_H, camZ, w, h, depth);
      x += dx;
      dx += segment.curve;
      if (segment.p1.camera.z <= depth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) {
        continue;
      }
      this.renderSegment(game, w, segment);
      drawn.push(segment);
    }

    // Scenery, crates, slicks and rival karts, far to near.
    for (let n = drawn.length - 1; n >= 0; n--) {
      const segment = drawn[n];
      for (const sprite of segment.sprites) this.renderSprite(game, segment, sprite);
      for (const crate of segment.crates) {
        if (crate.taken > 0) continue;
        const scale = segment.p1.scale;
        const cx = segment.p1.screen.x + (scale * crate.offset * ROAD_W * w) / 2;
        const cw = clamp(scale * ROAD_W * w * 0.13, 2, 125);
        if (segment.p1.screen.y < segment.clip + cw) drawCrate(ctx, cx, segment.p1.screen.y, cw, game.time);
      }
      for (const slick of game.slicks) {
        const slickSeg = Math.floor(game.zOf(slick.progress) / SEG_LEN) % total;
        if (slickSeg !== segment.index) continue;
        const scale = segment.p1.scale;
        const sx = segment.p1.screen.x + (scale * slick.x * ROAD_W * w) / 2;
        drawSlick(ctx, sx, segment.p1.screen.y, clamp(scale * ROAD_W * w * 0.2, 2, 240));
      }
      for (const kart of game.karts) {
        if (kart.isPlayer && game.state !== 'title') continue;
        const kartSeg = Math.floor(game.zOf(kart.progress) / SEG_LEN) % total;
        if (kartSeg !== segment.index) continue;
        this.renderRivalKart(game, segment, kart, w);
      }
      for (const bolt of game.bolts) {
        const boltSeg = Math.floor(game.zOf(bolt.from) / SEG_LEN) % total;
        if (boltSeg !== segment.index) continue;
        const scale = segment.p1.scale;
        const bx = segment.p1.screen.x + (scale * bolt.target.x * ROAD_W * w) / 2;
        drawBolt(ctx, bx, segment.p1.screen.y - clamp(scale * ROAD_W * w * 0.14, 4, 90),
          clamp(scale * ROAD_W * w * 0.09, 3, 70), game.time);
      }
    }
  }

  renderSegment(game, w, segment) {
    const ctx = this.ctx;
    const p1 = segment.p1.screen, p2 = segment.p2.screen;
    const isStart = segment.index < 2;
    const c = isStart ? COLORS.start : (segment.color ? COLORS.dark : COLORS.light);
    const r1 = p1.w / 7, r2 = p2.w / 7;
    const l1 = p1.w / 34, l2 = p2.w / 34;
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    // Desert speckles on the shoulder
    if (segment.index % 5 === 0 && p1.y - p2.y > 3) {
      ctx.fillStyle = 'rgba(120,60,30,0.35)';
      const sx = (segment.index * 2654435761 % 1000) / 1000 * w;
      ctx.fillRect(sx, p2.y + (p1.y - p2.y) * 0.4, Math.max(2, p1.w * 0.03), 2);
      ctx.fillRect(w - sx, p2.y + (p1.y - p2.y) * 0.7, Math.max(2, p1.w * 0.025), 2);
    }
    polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
    if (isStart) {
      // Chequered start/finish line painted across the road.
      const cells = 12;
      for (let i = 0; i < cells; i++) {
        if ((i + segment.index) % 2) continue;
        const x1 = p1.x - p1.w + (2 * p1.w * i) / cells;
        const x2 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cells;
        const x3 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cells;
        const x4 = p2.x - p2.w + (2 * p2.w * i) / cells;
        polygon(ctx, x1, p1.y, x2, p1.y, x3, p2.y, x4, p2.y, '#f5f2ff');
      }
    } else if (c.lane) {
      const lanew1 = (p1.w * 2) / 3, lanew2 = (p2.w * 2) / 3;
      let lx1 = p1.x - p1.w + lanew1, lx2 = p2.x - p2.w + lanew2;
      for (let lane = 1; lane < 3; lane++) {
        polygon(ctx, lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, c.lane);
        lx1 += lanew1; lx2 += lanew2;
      }
    }
    if (segment.fog > 0.02) {
      ctx.fillStyle = `${COLORS.fog}${segment.fog})`;
      ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    }
  }

  renderSprite(game, segment, sprite) {
    const ctx = this.ctx;
    const w = this.width;
    const scale = segment.p1.scale;
    const destX = segment.p1.screen.x + (scale * sprite.offset * ROAD_W * w) / 2;
    const destY = segment.p1.screen.y;
    const unit = scale * ROAD_W * w; // pixels per road half-width pair
    if (unit < 3) return;
    if (sprite.kind === 'gantry') {
      drawArch(ctx, segment.p1.screen.x, destY, segment.p1.screen.w, 'START · FINISH', true);
    } else if (sprite.kind === 'arch') {
      drawArch(ctx, segment.p1.screen.x, destY, segment.p1.screen.w, 'TURBO TUMBLE GP', false);
    } else if (sprite.kind === 'cactus') {
      drawCactus(ctx, destX, destY, clamp(unit * 0.1 * sprite.scale, 2, 260));
    } else if (sprite.kind === 'rock') {
      drawRock(ctx, destX, destY, clamp(unit * 0.16 * sprite.scale, 2, 340));
    } else if (sprite.kind === 'palm') {
      drawPalm(ctx, destX, destY, clamp(unit * 0.09 * sprite.scale, 2, 220), Math.sin(game.time * 1.4 + segment.index));
    } else if (sprite.kind === 'billboard') {
      drawBillboard(ctx, destX, destY, clamp(unit * 0.13 * sprite.scale, 2, 320), sprite.label);
    } else if (sprite.kind === 'lamp') {
      drawLamp(ctx, destX, destY, clamp(unit * 0.07, 1, 150));
    } else if (sprite.kind === 'flag') {
      drawFlag(ctx, destX, destY, clamp(unit * 0.08, 1, 170), sprite.hue, game.time);
    } else if (sprite.kind === 'grandstand') {
      drawGrandstand(ctx, destX, destY, clamp(unit * 0.14 * sprite.scale, 2, 380));
    }
  }

  renderRivalKart(game, segment, kart, w) {
    const ctx = this.ctx;
    const pct = (game.zOf(kart.progress) % SEG_LEN) / SEG_LEN;
    const scale = lerp(segment.p1.scale, segment.p2.scale, pct);
    const destX = lerp(segment.p1.screen.x, segment.p2.screen.x, pct) + (scale * kart.x * ROAD_W * w) / 2;
    const destY = lerp(segment.p1.screen.y, segment.p2.screen.y, pct);
    const kartW = clamp(scale * ROAD_W * w * 0.155, 2, 355);
    if (destY - kartW > segment.clip && kartW < 430) return;
    const bounce = kart.speed > 400 ? Math.abs(Math.sin(game.time * 17 + kart.progress * 0.001)) * 0.6 : 0;
    drawKart(ctx, destX, destY, kartW, kart.body, kart.suit, {
      lean: kart.lean,
      spin: kart.spinT > 0 ? (1.35 - kart.spinT) * 9 : 0,
      boost: kart.boostT > 0,
      shield: kart.shieldT > 0,
      bounce,
      time: game.time,
    });
    if (kartW > 46 && kartW < 270) {
      ctx.font = `700 ${Math.round(clamp(kartW * 0.13, 10, 19))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const label = `${kart.place}. ${kart.name}`;
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(23,16,44,0.72)';
      ctx.beginPath();
      ctx.roundRect(destX - tw / 2, destY - kartW * 0.98 - 24, tw, 21, 10);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(label, destX, destY - kartW * 0.98 - 9);
    }
  }

  drawPlayerKart(game, w, h) {
    const ctx = this.ctx;
    const p = game.player;
    const kartW = clamp(w * 0.27, 190, 360);
    const speedRatio = p.speed / MAX_SPEED;
    const bounce = p.speed > 400 ? Math.abs(Math.sin(game.time * 19)) * (Math.abs(p.x) > 1 ? 1.6 : 0.55) : 0;
    const x = w / 2 + p.lean * w * 0.012;
    const y = h - h * 0.035 + bounce * 2;
    if (p.drifting) {
      // Drift sparks from the rear tyres.
      ctx.fillStyle = p.driftT > 0.85 ? '#7df9ff' : '#ffd23f';
      for (let i = 0; i < 14; i++) {
        const sx = x + (i % 2 ? 1 : -1) * kartW * (0.42 + Math.random() * 0.14);
        const sy = y - Math.random() * kartW * 0.1;
        ctx.fillRect(sx, sy, 3.5, 3.5);
      }
    }
    drawKart(ctx, x, y, kartW, p.body, p.suit, {
      lean: p.lean,
      spin: p.spinT > 0 ? (1.35 - p.spinT) * 9 : 0,
      boost: p.boostT > 0,
      shield: p.shieldT > 0,
      bounce,
      time: game.time,
    });
    void speedRatio;
  }

  drawSpeedLines(game, w, h) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + game.time * 2;
      const r1 = h * (0.42 + ((i * 37) % 10) / 40);
      const r2 = r1 + h * 0.09;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1 * 1.5, h / 2 + Math.sin(a) * r1);
      ctx.lineTo(w / 2 + Math.cos(a) * r2 * 1.5, h / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  panel(x, y, w, h, radius = 14) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(23,16,44,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  drawHud(game, w, h) {
    if (game.state === 'title') return;
    const ctx = this.ctx;
    const p = game.player;
    const pad = Math.max(14, w * 0.016);

    // Position and lap counter, top-left.
    this.panel(pad, pad, 196, 104);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText(ordinal(p.place), pad + 16, pad + 58);
    const placeW = ctx.measureText(ordinal(p.place)).width;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('/ 8', pad + 24 + placeW, pad + 58);
    ctx.fillStyle = '#fff';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(`LAP ${game.lapOf(p)}/${TOTAL_LAPS}`, pad + 16, pad + 92);
    if (game.lapOf(p) === TOTAL_LAPS && game.state === 'race') {
      ctx.fillStyle = '#ff5d8f';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.fillText('FINAL LAP', pad + 122, pad + 92);
    }

    // Live standings under the position panel.
    const sy = pad + 116;
    this.panel(pad, sy, 196, 8 * 21 + 14, 12);
    ctx.font = '700 14.5px system-ui, sans-serif';
    game.standings.forEach((kart, i) => {
      const y = sy + 24 + i * 21;
      ctx.fillStyle = kart.body;
      ctx.beginPath(); ctx.arc(pad + 18, y - 4.5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = kart.isPlayer ? '#ffd23f' : 'rgba(255,255,255,0.88)';
      ctx.fillText(`${i + 1}. ${kart.name}${kart.isPlayer ? ' (you)' : ''}`, pad + 32, y);
      if (kart.finishedAt !== null) {
        ctx.fillStyle = '#7df9ff';
        ctx.textAlign = 'right';
        ctx.fillText(formatTime(kart.finishedAt), pad + 184, y);
        ctx.textAlign = 'left';
      }
    });

    // Race clock and best lap, top-right.
    this.panel(w - pad - 196, pad, 196, 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(formatTime(game.raceTime), w - pad - 16, pad + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillText(`BEST LAP ${formatTime(p.bestLap)}`, w - pad - 16, pad + 63);
    ctx.textAlign = 'left';

    this.drawMinimap(game, w - pad - 150, pad + 88, 150, 150);
    this.drawItemSlot(game, pad, h - pad - 108);
    this.drawSpeedometer(game, w - pad - 176, h - pad - 132);
  }

  drawMinimap(game, x, y, w, h) {
    const ctx = this.ctx;
    this.panel(x, y, w, h, 14);
    const pts = game.minimap;
    const px = (p) => x + 16 + p.x * (w - 32);
    const py = (p) => y + 16 + p.y * (h - 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f5f2ff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Start line tick
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(px(pts[0]) - 5, py(pts[0]) - 2, 10, 4);
    for (const kart of game.karts) {
      const t = game.zOf(kart.progress) / game.trackLength;
      const idx = Math.floor(t * pts.length) % pts.length;
      const p = pts[idx];
      ctx.fillStyle = kart.body;
      ctx.strokeStyle = kart.isPlayer ? '#ffd23f' : 'rgba(0,0,0,0.5)';
      ctx.lineWidth = kart.isPlayer ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.arc(px(p), py(p), kart.isPlayer ? 6 : 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  drawItemSlot(game, x, y) {
    const ctx = this.ctx;
    const p = game.player;
    this.panel(x, y, 216, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ITEM', x + 16, y + 24);
    // Slot box
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(x + 16, y + 34, 58, 58, 12);
    ctx.fill();
    ctx.strokeStyle = p.item ? '#ffd23f' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (p.item) {
      const pulse = 1 + Math.sin(game.time * 6) * 0.05;
      drawItemIcon(ctx, p.item, x + 45, y + 63, 52 * pulse);
      ctx.fillStyle = '#fff';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillText(ITEMS[p.item].name, x + 86, y + 58, 122);
      ctx.fillStyle = '#ffd23f';
      ctx.font = '800 13.5px system-ui, sans-serif';
      ctx.fillText('SPACE / CLICK', x + 86, y + 80);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', x + 45, y + 72);
      ctx.textAlign = 'left';
      ctx.font = '700 14.5px system-ui, sans-serif';
      ctx.fillText('Drive through', x + 86, y + 58);
      ctx.fillText('a gold crate!', x + 86, y + 79);
    }
    if (p.shieldT > 0) {
      ctx.fillStyle = '#7df9ff';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText(`SHIELD ${p.shieldT.toFixed(0)}s`, x + 150, y + 24);
    }
  }

  drawSpeedometer(game, x, y) {
    const ctx = this.ctx;
    const p = game.player;
    const cx = x + 88, cy = y + 82, r = 72;
    ctx.fillStyle = 'rgba(23,16,44,0.78)';
    ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const ratio = clamp(p.speed / (MAX_SPEED * 1.42), 0, 1);
    const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(cx, cy, r - 8, start, start + sweep); ctx.stroke();
    ctx.strokeStyle = p.boostT > 0 ? '#ff7b3f' : '#3fd0c9';
    ctx.beginPath(); ctx.arc(cx, cy, r - 8, start, start + sweep * ratio); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(String(Math.round(p.speed / MAX_SPEED * 168)), cx, cy + 12);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(p.boostT > 0 ? 'BOOST! km/h' : 'km/h', cx, cy + 34);
    ctx.textAlign = 'left';
  }

  drawBanner(game, w, h) {
    const ctx = this.ctx;
    const b = game.banner;
    const scale = b.t > 1.8 ? 1 : 1 + (1.8 - b.t) * 0.02;
    ctx.save();
    ctx.translate(w / 2, h * 0.3);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(23,16,44,0.9)';
    ctx.lineWidth = 12;
    ctx.strokeText(b.text, 0, 0);
    const grad = ctx.createLinearGradient(0, -60, 0, 10);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(1, '#ff7b3f');
    ctx.fillStyle = grad;
    ctx.fillText(b.text, 0, 0);
    if (b.sub) {
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(23,16,44,0.85)';
      ctx.lineWidth = 6;
      ctx.strokeText(b.sub, 0, 40);
      ctx.fillText(b.sub, 0, 40);
    }
    ctx.restore();
  }

  drawToast(game, w, h) {
    const ctx = this.ctx;
    const t = game.toast;
    const bw = 340, bh = 74, x = w / 2 - bw / 2, y = h - 196;
    this.panel(x, y, bw, bh, 16);
    drawItemIcon(ctx, t.kind, x + 42, y + bh / 2, 52);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(t.text, x + 82, y + 34);
    if (t.sub) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(t.sub, x + 82, y + 57);
    }
  }

  drawCountdown(game, w, h) {
    const ctx = this.ctx;
    const n = Math.ceil(game.countdown);
    // Start lights
    const lx = w / 2, ly = h * 0.2;
    this.panel(lx - 118, ly - 40, 236, 80, 20);
    for (let i = 0; i < 3; i++) {
      const lit = 3 - n >= i;
      ctx.fillStyle = lit ? '#e83a30' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(lx - 68 + i * 68, ly, 25, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,90,70,0.35)';
        ctx.beginPath(); ctx.arc(lx - 68 + i * 68, ly, 36, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = 'center';
    ctx.font = '900 120px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(23,16,44,0.9)';
    ctx.lineWidth = 16;
    const label = String(Math.max(1, n));
    ctx.strokeText(label, w / 2, h * 0.46);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(label, w / 2, h * 0.46);
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(23,16,44,0.8)';
    ctx.lineWidth = 5;
    const tip = 'Hold ↑ / W to launch · grab gold crates for items';
    ctx.strokeText(tip, w / 2, h * 0.53);
    ctx.fillText(tip, w / 2, h * 0.53);
  }

  drawTitle(game, w, h) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(23,16,44,0.42)');
    grad.addColorStop(0.55, 'rgba(23,16,44,0.05)');
    grad.addColorStop(1, 'rgba(23,16,44,0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(23,16,44,0.92)';
    ctx.lineWidth = 18;
    ctx.strokeText('TURBO TUMBLE GP', w / 2, h * 0.2);
    const tg = ctx.createLinearGradient(0, h * 0.2 - 80, 0, h * 0.2 + 8);
    tg.addColorStop(0, '#ffe066');
    tg.addColorStop(0.55, '#ff9e2c');
    tg.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = tg;
    ctx.fillText('TURBO TUMBLE GP', w / 2, h * 0.2);
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(23,16,44,0.85)';
    ctx.lineWidth = 6;
    const sub = 'Sunset Mesa · 8 karts · 3 laps · items, drifts and spin-outs';
    ctx.strokeText(sub, w / 2, h * 0.2 + 44);
    ctx.fillText(sub, w / 2, h * 0.2 + 44);

    // Controls card
    const cw = 560, ch = 128, cx = w / 2 - cw / 2, cy = h * 0.62;
    this.panel(cx, cy, cw, ch, 18);
    ctx.font = '700 17.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const lines = [
      '↑ ↓ ← → / WASD — drive        Mouse — steer',
      'SPACE / Click — use item       SHIFT — drift for boost',
      'Gold crates hold Pepper Boosts, Suds Shields,',
      'Boomerang Bolts and Cactus-Oil Slicks. First over the line wins!',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, cy + 34 + i * 26));

    // Start button (also Enter / Space)
    const bw = 300, bh = 64, bx = w / 2 - bw / 2, by = cy + ch + 22;
    this.startButton = { x: bx, y: by, w: bw, h: bh };
    const pulse = 1 + Math.sin(game.time * 4) * 0.02;
    ctx.save();
    ctx.translate(w / 2, by + bh / 2);
    ctx.scale(pulse, pulse);
    const bg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    bg.addColorStop(0, '#ff9e2c');
    bg.addColorStop(1, '#e83a30');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 32);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 29px system-ui, sans-serif';
    ctx.fillText('🏁 START RACE', 0, 10);
    ctx.restore();
  }

  drawResults(game, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(23,16,44,0.45)';
    ctx.fillRect(0, 0, w, h);
    const bw = 560, bh = 512, bx = w / 2 - bw / 2, by = h / 2 - bh / 2;
    this.panel(bx, by, bw, bh, 22);
    ctx.textAlign = 'center';
    const place = game.player.place;
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillStyle = place === 1 ? '#ffd23f' : '#fff';
    ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `FINISH — ${ordinal(place)}`, w / 2, by + 70);
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`Sunset Mesa GP · 3 laps · your best lap ${formatTime(game.player.bestLap)}`, w / 2, by + 102);
    const winnerTime = game.standings[0].finishedAt;
    game.standings.forEach((kart, i) => {
      const y = by + 142 + i * 35;
      if (kart.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,63,0.16)';
        ctx.beginPath();
        ctx.roundRect(bx + 22, y - 25, bw - 44, 34, 10);
        ctx.fill();
      }
      ctx.fillStyle = kart.body;
      ctx.beginPath(); ctx.arc(bx + 52, y - 6, 10, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#fff';
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`${i + 1}.  ${kart.name}${kart.isPlayer ? ' (you)' : ''}`, bx + 76, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      const label = kart.finishedAt !== null
        ? (i === 0 ? formatTime(kart.finishedAt) : `+${(kart.finishedAt - winnerTime).toFixed(1)}s`)
        : `lap ${game.lapOf(kart)}/${TOTAL_LAPS}`;
      ctx.fillText(label, bx + bw - 40, y);
      ctx.textAlign = 'center';
    });
    const btnW = 300, btnH = 58, btnX = w / 2 - btnW / 2, btnY = by + bh - btnH - 24;
    this.startButton = { x: btnX, y: btnY, w: btnW, h: btnH };
    const bg = ctx.createLinearGradient(0, btnY, 0, btnY + btnH);
    bg.addColorStop(0, '#ff9e2c');
    bg.addColorStop(1, '#e83a30');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 29);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText('↻ RACE AGAIN', w / 2, btnY + 37);
  }

  drawConfetti(game, w, h) {
    if (!game.confetti.length) return;
    const ctx = this.ctx;
    for (const c of game.confetti) {
      ctx.save();
      ctx.translate(c.x * w, c.y * h);
      ctx.rotate(c.rot);
      ctx.fillStyle = `hsl(${c.hue} 90% 62%)`;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }
}
