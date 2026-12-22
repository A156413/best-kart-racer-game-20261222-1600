// Every picture in the game is drawn here with canvas paths: karts seen from
// behind, roadside cacti and billboards, floating item crates, oil slicks and
// the start gantry. No image files, so the game loads with zero requests.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// A kart from behind, centred on (x, y) at the contact patch, w pixels wide.
// opts: lean (-1..1), spin (radians of a spin-out), boost (flames), shield.
export function drawKart(ctx, x, y, w, body, suit, opts = {}) {
  const h = w * 0.78;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(Math.sin(opts.spin) * 0.5);
  ctx.rotate((opts.lean || 0) * 0.06);
  const bounce = opts.bounce || 0;
  ctx.translate(0, -bounce * h * 0.02);

  // Shadow
  ctx.fillStyle = 'rgba(20,8,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.015, w * 0.52, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost flames
  if (opts.boost) {
    for (const sx of [-0.24, 0.24]) {
      const fl = h * (0.34 + 0.16 * Math.sin(opts.time * 40 + sx * 20));
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.45, '#ff9e2c');
      grad.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx * w - w * 0.07, -h * 0.17);
      ctx.lineTo(sx * w + w * 0.07, -h * 0.17);
      ctx.lineTo(sx * w, -h * 0.17 + fl);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with hubcaps
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#17141f';
    rr(ctx, sx * w * 0.5 - w * 0.13, -h * 0.34, w * 0.26, h * 0.34, w * 0.07);
    ctx.fill();
    ctx.fillStyle = '#3a3550';
    rr(ctx, sx * w * 0.5 - w * 0.13, -h * 0.34, w * 0.26, h * 0.1, w * 0.05);
    ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath();
    ctx.arc(sx * w * 0.5, -h * 0.16, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // Front wheels peeking out
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#211d2e';
    rr(ctx, sx * w * 0.42 - w * 0.09, -h * 0.52, w * 0.18, h * 0.24, w * 0.05);
    ctx.fill();
  }

  // Chassis and nose
  ctx.fillStyle = shade(body, 0.72);
  rr(ctx, -w * 0.42, -h * 0.46, w * 0.84, h * 0.34, w * 0.1);
  ctx.fill();
  ctx.fillStyle = body;
  rr(ctx, -w * 0.4, -h * 0.52, w * 0.8, h * 0.3, w * 0.1);
  ctx.fill();
  ctx.fillStyle = shade(body, 1.25);
  rr(ctx, -w * 0.4, -h * 0.52, w * 0.8, h * 0.09, w * 0.05);
  ctx.fill();
  // Racing stripe
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, -w * 0.07, -h * 0.52, w * 0.14, h * 0.3, w * 0.03);
  ctx.fill();

  // Exhausts
  for (const sx of [-0.24, 0.24]) {
    ctx.fillStyle = '#8b93a7';
    ctx.beginPath();
    ctx.arc(sx * w, -h * 0.19, w * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a2438';
    ctx.beginPath();
    ctx.arc(sx * w, -h * 0.19, w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seat and driver torso
  ctx.fillStyle = '#262036';
  rr(ctx, -w * 0.24, -h * 0.78, w * 0.48, h * 0.36, w * 0.09);
  ctx.fill();
  ctx.fillStyle = suit;
  rr(ctx, -w * 0.19, -h * 0.82, w * 0.38, h * 0.34, w * 0.1);
  ctx.fill();
  ctx.fillStyle = shade(suit, 0.75);
  rr(ctx, -w * 0.19, -h * 0.58, w * 0.38, h * 0.1, w * 0.04);
  ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = suit;
  ctx.lineWidth = w * 0.09;
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * w * 0.17, -h * 0.74);
    ctx.lineTo(sx * w * 0.3, -h * 0.58);
    ctx.stroke();
  }
  // Steering wheel
  ctx.strokeStyle = '#17141f';
  ctx.lineWidth = w * 0.045;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.6, w * 0.17, h * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Helmet with visor stripe
  const hy = -h * 0.92, hr = w * 0.21;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(0, hy, hr, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineTo(0, hy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(body, 0.8);
  rr(ctx, -hr, hy + hr * 0.35, hr * 2, hr * 0.34, hr * 0.16);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-hr * 0.4, hy - hr * 0.45, hr * 0.34, hr * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Spoiler on struts
  ctx.fillStyle = '#262036';
  for (const sx of [-0.3, 0.3]) ctx.fillRect(sx * w - w * 0.025, -h * 0.72, w * 0.05, h * 0.2);
  ctx.fillStyle = shade(body, 0.85);
  rr(ctx, -w * 0.52, -h * 0.8, w * 1.04, h * 0.11, w * 0.04);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  rr(ctx, -w * 0.52, -h * 0.8, w * 1.04, h * 0.035, w * 0.02);
  ctx.fill();

  // Suds shield bubble
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(150,230,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(150,230,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.62, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [bx, by, br] of [[-0.35, -0.85, 0.06], [0.42, -0.7, 0.045], [0.2, -1.0, 0.035]]) {
      ctx.beginPath();
      ctx.arc(bx * w, by * h, br * w, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCactus(ctx, x, y, w) {
  const h = w * 1.7;
  ctx.fillStyle = 'rgba(20,8,30,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e7a4f';
  rr(ctx, x - w * 0.16, y - h, w * 0.32, h, w * 0.16); ctx.fill();
  rr(ctx, x - w * 0.52, y - h * 0.72, w * 0.2, h * 0.34, w * 0.1); ctx.fill();
  rr(ctx, x - w * 0.52, y - h * 0.46, w * 0.38, w * 0.2, w * 0.1); ctx.fill();
  rr(ctx, x + w * 0.32, y - h * 0.86, w * 0.2, h * 0.4, w * 0.1); ctx.fill();
  rr(ctx, x + w * 0.1, y - h * 0.56, w * 0.42, w * 0.2, w * 0.1); ctx.fill();
  ctx.fillStyle = '#2ea36a';
  rr(ctx, x - w * 0.16, y - h, w * 0.13, h, w * 0.07); ctx.fill();
  ctx.fillStyle = '#ff5d8f';
  ctx.beginPath(); ctx.arc(x, y - h - w * 0.05, w * 0.09, 0, Math.PI * 2); ctx.fill();
}

export function drawRock(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(20,8,30,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.6, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9a5b43';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.6, y);
  ctx.lineTo(x - w * 0.35, y - w * 0.55);
  ctx.lineTo(x + w * 0.05, y - w * 0.8);
  ctx.lineTo(x + w * 0.45, y - w * 0.45);
  ctx.lineTo(x + w * 0.62, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b87355';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.35, y - w * 0.55);
  ctx.lineTo(x + w * 0.05, y - w * 0.8);
  ctx.lineTo(x + w * 0.2, y - w * 0.2);
  ctx.lineTo(x - w * 0.15, y);
  ctx.lineTo(x - w * 0.45, y);
  ctx.closePath(); ctx.fill();
}

export function drawPalm(ctx, x, y, w, sway) {
  const h = w * 2.1;
  ctx.strokeStyle = '#7a4a2b';
  ctx.lineWidth = w * 0.14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.18, y - h * 0.6, x + w * 0.42, y - h);
  ctx.stroke();
  const tx = x + w * 0.42, ty = y - h;
  ctx.strokeStyle = '#1e9e62';
  ctx.lineWidth = w * 0.1;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + i * 0.15) + sway * 0.03;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * w * 0.75, ty - Math.sin(a) * w * 0.55,
      tx + Math.cos(a) * w * 1.15, ty - Math.sin(a) * w * 0.3 + w * 0.42);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.arc(tx - w * 0.1, ty + w * 0.1, w * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(tx + w * 0.12, ty + w * 0.12, w * 0.1, 0, Math.PI * 2); ctx.fill();
}

export function drawBillboard(ctx, x, y, w, label) {
  const bw = w * 2.5, bh = w * 1.15;
  ctx.fillStyle = '#4a3b5c';
  ctx.fillRect(x - w * 0.08, y - w * 1.1, w * 0.16, w * 1.1);
  ctx.fillRect(x - bw * 0.32, y - w * 1.1, w * 0.12, w * 1.1);
  ctx.fillRect(x + bw * 0.2, y - w * 1.1, w * 0.12, w * 1.1);
  const grad = ctx.createLinearGradient(x, y - w * 1.1 - bh, x, y - w * 1.1);
  grad.addColorStop(0, '#ffd23f');
  grad.addColorStop(1, '#ff7b3f');
  ctx.fillStyle = grad;
  rr(ctx, x - bw / 2, y - w * 1.1 - bh, bw, bh, w * 0.08); ctx.fill();
  ctx.strokeStyle = '#7c2d5e';
  ctx.lineWidth = Math.max(2, w * 0.05);
  rr(ctx, x - bw / 2, y - w * 1.1 - bh, bw, bh, w * 0.08); ctx.stroke();
  ctx.fillStyle = '#5b1e4e';
  ctx.font = `900 ${Math.round(bh * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - w * 1.1 - bh / 2 + 1, bw * 0.92);
}

export function drawLamp(ctx, x, y, w) {
  ctx.strokeStyle = '#3a3550';
  ctx.lineWidth = Math.max(2, w * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - w * 2.2);
  ctx.lineTo(x + (x < 640 ? 1 : -1) * w * 0.55, y - w * 2.35);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a3';
  ctx.beginPath();
  ctx.arc(x + (x < 640 ? 1 : -1) * w * 0.58, y - w * 2.32, w * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFlag(ctx, x, y, w, hue, time) {
  ctx.strokeStyle = '#e8e4f2';
  ctx.lineWidth = Math.max(2, w * 0.06);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - w * 1.9); ctx.stroke();
  const wave = Math.sin(time * 6 + x * 0.01) * w * 0.08;
  ctx.fillStyle = `hsl(${hue} 85% 58%)`;
  ctx.beginPath();
  ctx.moveTo(x, y - w * 1.9);
  ctx.quadraticCurveTo(x + w * 0.45, y - w * 1.82 + wave, x + w * 0.85, y - w * 1.68 + wave);
  ctx.quadraticCurveTo(x + w * 0.45, y - w * 1.52 + wave, x, y - w * 1.42);
  ctx.closePath(); ctx.fill();
}

export function drawGrandstand(ctx, x, y, w) {
  const bw = w * 3.4, bh = w * 1.5;
  ctx.fillStyle = '#5b4a7a';
  rr(ctx, x - bw / 2, y - bh, bw, bh, w * 0.06); ctx.fill();
  const rows = ['#ff5d8f', '#ffd23f', '#3fd0c9', '#ff7b3f', '#8b7bff'];
  for (let r = 0; r < 5; r++) {
    ctx.fillStyle = rows[r];
    const ry = y - bh + (r + 0.6) * (bh / 6);
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      ctx.arc(x - bw / 2 + (i + 0.5) * (bw / 22), ry + ((i * 7 + r * 3) % 3) * w * 0.02, w * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#2c2145';
  ctx.beginPath();
  ctx.moveTo(x - bw / 2 - w * 0.2, y - bh);
  ctx.lineTo(x, y - bh - w * 0.55);
  ctx.lineTo(x + bw / 2 + w * 0.2, y - bh);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 ${Math.round(w * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET MESA GP', x, y - bh - w * 0.12);
}

export function drawArch(ctx, x, y, roadHalfW, label, checkered) {
  const top = y - roadHalfW * 0.95;
  ctx.fillStyle = '#2c2145';
  ctx.fillRect(x - roadHalfW * 1.18, top, roadHalfW * 0.09, y - top);
  ctx.fillRect(x + roadHalfW * 1.09, top, roadHalfW * 0.09, y - top);
  const bw = roadHalfW * 2.36, bh = roadHalfW * 0.3;
  if (checkered) {
    const cell = bw / 24;
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#17141f' : '#f5f2ff';
        ctx.fillRect(x - bw / 2 + i * cell, top + j * bh / 2, cell + 1, bh / 2 + 1);
      }
    }
  } else {
    const grad = ctx.createLinearGradient(x - bw / 2, top, x + bw / 2, top);
    grad.addColorStop(0, '#ff5d8f');
    grad.addColorStop(0.5, '#ffd23f');
    grad.addColorStop(1, '#3fd0c9');
    ctx.fillStyle = grad;
    rr(ctx, x - bw / 2, top, bw, bh, bh * 0.25); ctx.fill();
  }
  ctx.fillStyle = checkered ? '#ffd23f' : '#2c2145';
  ctx.font = `900 ${Math.round(bh * 0.62)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (checkered) {
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = Math.max(2, bh * 0.09);
    ctx.strokeText(label, x, top + bh / 2 + 1);
  }
  ctx.fillText(label, x, top + bh / 2 + 1);
}

// A floating item crate: a glowing gift box with a question mark, bobbing.
export function drawCrate(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3.2 + x * 0.02) * w * 0.12;
  const cy = y - w * 0.85 + bob;
  ctx.fillStyle = 'rgba(255,210,63,0.28)';
  ctx.beginPath(); ctx.arc(x, cy, w * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,8,30,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(x - w / 2, cy - w / 2, x + w / 2, cy + w / 2);
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(0.55, '#ffb03a');
  grad.addColorStop(1, '#ff7b3f');
  ctx.fillStyle = grad;
  rr(ctx, x - w / 2, cy - w / 2, w, w, w * 0.16); ctx.fill();
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = Math.max(2, w * 0.06);
  rr(ctx, x - w / 2, cy - w / 2, w, w, w * 0.16); ctx.stroke();
  ctx.fillStyle = '#ff5d8f';
  ctx.fillRect(x - w * 0.09, cy - w / 2, w * 0.18, w);
  ctx.fillRect(x - w / 2, cy - w * 0.09, w, w * 0.18);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(w * 0.72)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', x, cy + w * 0.04);
}

export function drawSlick(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(24,16,48,0.82)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.62, w * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,220,0.5)';
  ctx.beginPath(); ctx.ellipse(x - w * 0.18, y - w * 0.04, w * 0.3, w * 0.09, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(63,208,201,0.45)';
  ctx.beginPath(); ctx.ellipse(x + w * 0.22, y + w * 0.03, w * 0.22, w * 0.07, 0.15, 0, Math.PI * 2); ctx.fill();
}

export function drawBolt(ctx, x, y, w, time) {
  ctx.fillStyle = 'rgba(140,230,255,0.35)';
  ctx.beginPath(); ctx.arc(x, y, w * 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#bffbff';
  ctx.beginPath(); ctx.arc(x, y, w * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3fd0c9';
  ctx.lineWidth = Math.max(2, w * 0.14);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = time * 9 + i * (Math.PI * 2 / 5);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * w * 0.45, y + Math.sin(a) * w * 0.45);
    ctx.lineTo(x + Math.cos(a + 0.7) * w * 0.8, y + Math.sin(a + 0.7) * w * 0.8);
    ctx.stroke();
  }
}

// Item icons for the HUD slot and the pickup toast.
export function drawItemIcon(ctx, kind, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'pepper') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#e83a30';
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.32);
    ctx.quadraticCurveTo(w * 0.42, -w * 0.1, w * 0.16, w * 0.34);
    ctx.quadraticCurveTo(w * 0.02, w * 0.5, -w * 0.1, w * 0.34);
    ctx.quadraticCurveTo(-w * 0.34, -w * 0.05, 0, -w * 0.32);
    ctx.fill();
    ctx.fillStyle = '#2ea36a';
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.36, w * 0.2, w * 0.1, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.1, -w * 0.05, w * 0.07, w * 0.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'suds') {
    ctx.strokeStyle = 'rgba(150,230,255,0.95)';
    ctx.fillStyle = 'rgba(150,230,255,0.25)';
    ctx.lineWidth = w * 0.06;
    ctx.beginPath(); ctx.arc(0, 0, w * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [bx, by, br] of [[-0.16, -0.14, 0.1], [0.14, 0.08, 0.13], [0.05, -0.24, 0.07], [-0.05, 0.22, 0.08]]) {
      ctx.beginPath(); ctx.arc(bx * w, by * w, br * w, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'bolt') {
    drawBolt(ctx, 0, 0, w * 0.55, 1.2);
  } else if (kind === 'slick') {
    ctx.fillStyle = '#241a44';
    ctx.beginPath(); ctx.ellipse(0, w * 0.08, w * 0.44, w * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,110,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.14, 0, w * 0.2, w * 0.1, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a44';
    ctx.beginPath();
    ctx.moveTo(-w * 0.06, -w * 0.42);
    ctx.quadraticCurveTo(w * 0.22, -w * 0.05, w * 0.1, w * 0.12);
    ctx.quadraticCurveTo(0, w * 0.22, -w * 0.1, w * 0.12);
    ctx.quadraticCurveTo(-w * 0.24, -w * 0.05, -w * 0.06, -w * 0.42);
    ctx.fill();
  }
  ctx.restore();
}
