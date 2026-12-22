// Boot, input and the frame loop. Keyboard drives, the mouse steers and
// clicks items, and ?shot=grid|race|boost|finish pre-rolls a deterministic
// race so screenshots are real renders of this exact code.

import { Game, MAX_SPEED } from './game.js';
import { Renderer } from './render.js';
import { SoundEngine } from './audio.js';
import { clamp } from './track.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = new Game();
const renderer = new Renderer(canvas);
const sound = new SoundEngine();

const keys = new Set();
let mouseSteer = 0;
let mouseActive = false;
let useItemQueued = false;
let paused = false;

const input = () => ({
  up: keys.has('ArrowUp') || keys.has('KeyW'),
  down: keys.has('ArrowDown') || keys.has('KeyS'),
  left: keys.has('ArrowLeft') || keys.has('KeyA'),
  right: keys.has('ArrowRight') || keys.has('KeyD'),
  drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  mouseSteer: mouseActive ? mouseSteer : 0,
  useItem: useItemQueued,
});

function startFromUi() {
  sound.ensure();
  if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
  game.startRace();
  status.textContent = 'Race started. Three laps, eight karts.';
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  sound.ensure();
  if (e.code === 'Space') {
    if (game.state === 'title' || game.state === 'finished') startFromUi();
    else useItemQueued = true;
  }
  if (e.code === 'Enter' && (game.state === 'title' || game.state === 'finished')) startFromUi();
  if (e.code === 'KeyR' && game.state !== 'title') startFromUi();
  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    status.textContent = muted ? 'Sound muted.' : 'Sound on.';
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.state === 'race' || game.state === 'countdown') {
      paused = !paused;
      status.textContent = paused ? 'Paused. Press P to resume.' : 'Resumed.';
    }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('resize', () => renderer.resize());

canvas.addEventListener('mousemove', (e) => {
  mouseActive = true;
  mouseSteer = clamp(((e.clientX / window.innerWidth) - 0.5) * 2.6, -1, 1);
});
canvas.addEventListener('mouseleave', () => { mouseActive = false; mouseSteer = 0; });
canvas.addEventListener('mousedown', (e) => {
  sound.ensure();
  if (game.state === 'title' || game.state === 'finished') {
    const b = renderer.startButton;
    if (!b || (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h)) {
      startFromUi();
    }
  } else if (game.state === 'race') {
    useItemQueued = true;
  }
});

// A simple autopilot used only to pre-roll screenshot scenes: it drives the
// player's kart like a rival would, so the frozen frame is a real race state.
function autopilotInput() {
  const p = game.player;
  const seg = game.segmentAt(p.progress + 2600);
  let desiredX = -seg.curve * 0.05;
  for (const kart of game.karts) {
    if (kart.isPlayer) continue;
    const dz = kart.progress - p.progress;
    if (dz > 0 && dz < 2200 && Math.abs(kart.x - p.x) < 0.5) {
      desiredX = kart.x + (p.x <= kart.x ? -0.72 : 0.72);
    }
  }
  for (const slick of game.slicks) {
    const dz = slick.progress - p.progress;
    if (dz > 0 && dz < 3000 && Math.abs(slick.x - p.x) < 0.55) {
      desiredX = slick.x + (p.x <= slick.x ? -0.8 : 0.8);
    }
  }
  desiredX = clamp(desiredX, -0.8, 0.8);
  return {
    up: true, down: false,
    left: p.x > desiredX + 0.06,
    right: p.x < desiredX - 0.06,
    drift: Math.abs(seg.curve) >= 4 && p.speed > MAX_SPEED * 0.6,
    mouseSteer: 0,
    useItem: Boolean(p.item && p.item !== 'suds'),
  };
}

function preRoll(seconds, onStep) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    game.step(dt, autopilotInput());
    if (onStep) onStep(i * dt);
  }
}

// Deterministic screenshot scenes. Each one is the game's own simulation and
// renderer, frozen at a moment that shows the race at its best.
function setupShot(name, at) {
  if (name === 'grid') {
    game.state = 'title';
    game.time = 2.4;
    return;
  }
  game.startRace();
  game.countdown = 0.01;
  game.step(0.02, autopilotInput()); // countdown -> race
  if (name === 'race') {
    preRoll(at || 39.5);
    game.player.item = 'bolt';
    game.toast = { text: 'Boomerang Bolt', sub: 'SPACE — zap the kart ahead', t: 3, kind: 'bolt' };
    game.banner = null;
  } else if (name === 'boost') {
    preRoll(at || 19);
    game.player.item = 'pepper';
    game.useItem(game.player);
    preRoll(0.55);
    game.toast = { text: 'Pepper Boost!', sub: 'Feel the mesa blur', t: 3, kind: 'pepper' };
    game.banner = null;
  } else if (name === 'finish') {
    preRoll(30);
    // Fast-forward the whole field to the last lap, player in the fight.
    const jump = game.trackLength * 2 - game.player.progress + game.trackLength * 0.55;
    for (const kart of game.karts) {
      kart.progress += jump + (kart.isPlayer ? 2800 : (kart.place - 4) * 650);
      kart.lapStart = game.raceTime - 24;
      kart.bestLap = 31.4 + kart.place * 0.7;
    }
    game.player.bestLap = 30.8;
    let guard = 0;
    while (game.state === 'race' && guard++ < 60 * 90) {
      game.step(1 / 60, autopilotInput());
    }
    game.banner = null;
    game.toast = null;
    // Let the confetti fall into frame.
    for (let i = 0; i < 70; i++) game.step(1 / 60, autopilotInput());
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  setupShot(shot, parseFloat(new URLSearchParams(location.search).get('t')) || 0);
  renderer.draw(game);
  document.title = `shot:${shot} ready`;
} else {
  let last = performance.now();
  let announced = '';
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 1 / 20);
    last = now;
    if (!paused) {
      game.step(dt, input());
      useItemQueued = false;
      for (const event of game.events) {
        if (event === 'beep') sound.beep(false);
        else if (event === 'go') sound.beep(true);
        else if (event === 'pickup') sound.pickup();
        else if (event === 'boost') sound.boost();
        else if (event === 'shield') sound.shield();
        else if (event === 'bolt') sound.bolt();
        else if (event === 'spin') sound.spin();
        else if (event === 'bump') sound.bump();
        else if (event === 'lap') sound.lap();
        else if (event === 'fanfare') sound.fanfare();
      }
      sound.setEngine(game.player.speed / MAX_SPEED, game.state === 'race');
      const line = game.state === 'race'
        ? `Position ${game.player.place} of 8, lap ${game.lapOf(game.player)} of 3.`
        : '';
      if (line && line !== announced) { announced = line; status.textContent = line; }
    }
    renderer.draw(game);
    if (paused) {
      const ctx = renderer.ctx;
      ctx.fillStyle = 'rgba(23,16,44,0.55)';
      ctx.fillRect(0, 0, renderer.width, renderer.height);
      ctx.fillStyle = '#fff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', renderer.width / 2, renderer.height / 2);
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText('Press P to resume · R to restart · M to mute', renderer.width / 2, renderer.height / 2 + 42);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
