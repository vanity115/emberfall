// world.js — the forest of Emberfall, drawn in code and proud of it:
// layered grass with tufts and wildflowers, pines and mossy oaks, grey
// rocks, berry bushes, the great campfire whose light is the whole map's
// law, and the creatures — the hooded survivor, rabbits, wolves, and the
// tall thing with antlers that watches from the dark. It is called the Deer.

export function drawGround(ctx, t, dark) {
  const base = ctx.createLinearGradient(0, 0, 0, 720);
  if (dark > 0.5) { base.addColorStop(0, '#1c2a18'); base.addColorStop(1, '#141f12'); }
  else { base.addColorStop(0, '#33512a'); base.addColorStop(1, '#27401f'); }
  ctx.fillStyle = base; ctx.fillRect(0, 0, 1280, 720);
  // light patches and worn earth, fixed by hash so they never swim
  for (let i = 0; i < 300; i++) {
    const x = (i * 613) % 1280, y = (i * 389) % 720;
    ctx.fillStyle = i % 3 ? 'rgba(255,255,210,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.beginPath(); ctx.ellipse(x, y, 10 + (i % 5) * 5, 5 + (i % 3) * 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  // the camp clearing: worn dirt around the fire pit
  const dirt = ctx.createRadialGradient(640, 400, 30, 640, 400, 250);
  dirt.addColorStop(0, 'rgba(133,102,62,0.55)');
  dirt.addColorStop(0.75, 'rgba(122,94,58,0.30)');
  dirt.addColorStop(1, 'rgba(122,94,58,0)');
  ctx.fillStyle = dirt; ctx.fillRect(390, 150, 500, 500);
  // grass tufts
  ctx.strokeStyle = dark > 0.5 ? 'rgba(96,128,74,0.55)' : 'rgba(126,168,92,0.6)';
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (i * 271) % 1280, y = (i * 461) % 720;
    const sway = Math.sin(t * 0.03 + i * 1.7) * 2;
    ctx.moveTo(x, y); ctx.lineTo(x + sway - 2, y - 10);
    ctx.moveTo(x + 4, y); ctx.lineTo(x + 4 + sway + 2, y - 12);
  }
  ctx.stroke();
  // wildflowers and pebbles
  for (let i = 0; i < 46; i++) {
    const x = (i * 419) % 1280, y = (i * 307) % 720;
    if (Math.hypot(x - 640, y - 400) < 120) continue;
    if (i % 3 === 0) {
      ctx.fillStyle = ['#e8e4f2', '#f2d06b', '#e88ab0'][i % 9 / 3 | 0] || '#e8e4f2';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(x - 1, y - 1, 1.1, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(160,160,150,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y, 4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawTree(ctx, x, y, s, kind, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(7, 9, 32, 9, 0, 0, Math.PI * 2); ctx.fill();
  // trunk with a root flare and a bark line
  ctx.fillStyle = '#5d4126';
  ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-4, -36); ctx.lineTo(4, -36); ctx.lineTo(6, 6); ctx.lineTo(1, 1); ctx.lineTo(-1, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,8,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(1, -30); ctx.stroke();
  if (kind === 'pine') {
    const tiers = [[46, -26], [38, -48], [28, -68]];
    tiers.forEach(([w, yy], i) => {
      ctx.fillStyle = i === 2 ? '#38663a' : '#2a5230';
      ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(0, yy - 36); ctx.lineTo(w, yy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,220,0.10)';
      ctx.beginPath(); ctx.moveTo(-w * 0.4, yy - 14); ctx.lineTo(0, yy - 34); ctx.lineTo(w * 0.2, yy - 12); ctx.closePath(); ctx.fill();
    });
  } else {
    const sway = Math.sin(t * 0.02 + x) * 1.6;
    ctx.fillStyle = '#2c5527';
    ctx.beginPath(); ctx.arc(-18 + sway, -50, 25, 0, Math.PI * 2); ctx.arc(17 + sway, -55, 27, 0, Math.PI * 2); ctx.arc(sway, -78, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a6e37';
    ctx.beginPath(); ctx.arc(-9 + sway, -63, 18, 0, Math.PI * 2); ctx.arc(15 + sway, -45, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,0.12)';
    ctx.beginPath(); ctx.arc(-13 + sway, -70, 9, 0, Math.PI * 2); ctx.arc(8 + sway, -84, 7, 0, Math.PI * 2); ctx.fill();
    // hanging moss
    ctx.strokeStyle = 'rgba(110,140,90,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24 + sway, -38); ctx.quadraticCurveTo(-26 + sway, -24, -23 + sway, -16);
    ctx.moveTo(26 + sway, -42); ctx.quadraticCurveTo(28 + sway, -28, 25 + sway, -20);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRock(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(2, 6, 27, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#767c83';
  ctx.beginPath();
  ctx.moveTo(-24, 4); ctx.lineTo(-14, -16); ctx.lineTo(4, -25); ctx.lineTo(22, -10); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9aa0a6';
  ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(4, -25); ctx.lineTo(10, -8); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(2, -22); ctx.lineTo(5, -14); ctx.lineTo(-3, -12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBush(ctx, x, y, s, berries, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(2, 5, 25, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a5024';
  ctx.beginPath(); ctx.arc(-12, -8, 15, 0, Math.PI * 2); ctx.arc(10, -10, 16, 0, Math.PI * 2); ctx.arc(0, -18, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38682f';
  ctx.beginPath(); ctx.arc(-4, -14, 10, 0, Math.PI * 2); ctx.arc(8, -4, 8, 0, Math.PI * 2); ctx.fill();
  if (berries > 0) {
    const spots = [[-12, -12], [6, -20], [12, -6], [-2, -6], [-16, -2]];
    for (let i = 0; i < Math.min(berries + 1, 5); i++) {
      ctx.fillStyle = '#d6455a';
      ctx.beginPath(); ctx.arc(spots[i][0], spots[i][1], 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(spots[i][0] - 1, spots[i][1] - 1, 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// The great campfire: stone ring, log pile, and flames that grow with its level.
export function drawFire(ctx, x, y, t, fuel01, level) {
  ctx.save(); ctx.translate(x, y);
  const R = 120 + level * 46 + fuel01 * 60;
  const glow = ctx.createRadialGradient(0, -8, 10, 0, -8, R);
  glow.addColorStop(0, 'rgba(255,176,66,0.40)');
  glow.addColorStop(0.6, 'rgba(255,140,40,0.16)');
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -8, R, 0, Math.PI * 2); ctx.fill();
  // ash bed + stone ring (more stones as the fire is built up)
  ctx.fillStyle = 'rgba(40,32,24,0.8)';
  ctx.beginPath(); ctx.ellipse(0, 5, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#787e85';
  const stones = 8 + level;
  for (let i = 0; i < stones; i++) {
    const a = i / stones * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * (30 + level * 2), Math.sin(a) * 11 + 5, 6.5, 0, Math.PI * 2); ctx.fill();
  }
  // logs
  ctx.strokeStyle = '#4a3120'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 5); ctx.lineTo(15, -2); ctx.moveTo(17, 6); ctx.lineTo(-14, -3); ctx.moveTo(-3, 8); ctx.lineTo(4, -6); ctx.stroke();
  ctx.fillStyle = '#c98a4b';
  ctx.beginPath(); ctx.arc(15, -2, 3.6, 0, Math.PI * 2); ctx.arc(-14, -3, 3.6, 0, Math.PI * 2); ctx.fill();
  // flames
  const fl = (h, w, c, ph) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-w, 3);
    ctx.quadraticCurveTo(-w * 0.4, -h * 0.6, Math.sin(t * 0.3 + ph) * 4.5, -h);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.55, w, 3);
    ctx.closePath(); ctx.fill();
  };
  const base = (16 + fuel01 * 20) * (1 + level * 0.22);
  fl(base + 18, 16, 'rgba(230,84,26,0.92)', 0);
  fl(base + 5, 11, 'rgba(245,158,44,0.95)', 2);
  fl(base - 7, 6.5, 'rgba(255,216,120,0.97)', 4);
  // rising embers
  ctx.fillStyle = 'rgba(255,196,96,0.85)';
  for (let i = 0; i < 4 + level * 2; i++) {
    const ex = Math.sin(t * 0.16 + i * 2.4) * (8 + i * 2), ey = -((t * 1.5 + i * 27) % (52 + level * 10));
    ctx.fillRect(ex, ey, 2.4, 2.4);
  }
  ctx.restore();
}

// The survivor: hooded, cloaked, satchel on the back — and a spear once crafted.
export function drawSurvivor(ctx, x, y, dir, moving, t, hasSpear, attackT) {
  ctx.save(); ctx.translate(x, y + (moving ? Math.abs(Math.sin(t * 0.35)) * 2.5 : 0));
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 17, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  const fx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const fy = dir === 'up' ? -1 : 1;
  // spear, swung when attacking
  if (hasSpear) {
    const sw = attackT > 0 ? Math.sin((1 - attackT / 12) * Math.PI) * 1.15 : 0;
    ctx.save();
    ctx.translate(fx * 10, -6);
    ctx.rotate((fx !== 0 ? (fx > 0 ? 0.5 : Math.PI - 0.5) : 0.9) + sw * (fx >= 0 ? 1 : -1));
    ctx.strokeStyle = '#8a6134'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -26); ctx.stroke();
    ctx.fillStyle = '#c9ced4';
    ctx.beginPath(); ctx.moveTo(-3.4, -26); ctx.lineTo(0, -36); ctx.lineTo(3.4, -26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // cloak with a stitched trim
  ctx.fillStyle = '#3c5c26';
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.quadraticCurveTo(16, -10, 14, 15); ctx.lineTo(-14, 15);
  ctx.quadraticCurveTo(-16, -10, 0, -22); ctx.fill();
  ctx.fillStyle = '#4f7531';
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(8, -10, 7.5, 13); ctx.lineTo(-7.5, 13); ctx.quadraticCurveTo(-8, -10, 0, -22); ctx.fill();
  ctx.strokeStyle = '#c9a44e'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-11, 12); ctx.lineTo(11, 12); ctx.stroke();
  // head + hood
  ctx.fillStyle = '#d9a877';
  ctx.beginPath(); ctx.arc(fx * 2, -24 + (dir === 'down' ? 0 : -1), 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f4c1e';
  ctx.beginPath(); ctx.arc(0, -27, 11, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
  ctx.fillRect(-11, -29, 22, 4.5);
  ctx.fillStyle = '#221812';
  if (dir === 'down') { ctx.fillRect(-4.5, -24, 2.4, 2.4); ctx.fillRect(2.5, -24, 2.4, 2.4); }
  if (dir === 'left') ctx.fillRect(-6.5, -24, 2.4, 2.4);
  if (dir === 'right') ctx.fillRect(4.5, -24, 2.4, 2.4);
  // satchel
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.roundRect(6, 2, 9, 8, 2); ctx.fill();
  ctx.strokeStyle = '#6d4522'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, 8); ctx.stroke();
  ctx.restore();
}

export function drawWolf(ctx, x, y, dirX, t, dark) {
  ctx.save(); ctx.translate(x, y);
  if (dirX < 0) ctx.scale(-1, 1);
  const run = Math.sin(t * 0.4 + x * 0.05) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 14, 25, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4c545d'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(-20, 14 + run); ctx.moveTo(12, 4); ctx.lineTo(18, 14 - run); ctx.stroke();
  ctx.fillStyle = '#626b74';
  ctx.beginPath(); ctx.ellipse(0, 0, 25, 11.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#79828c';
  ctx.beginPath(); ctx.ellipse(4, -3, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#626b74'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(-23, -2); ctx.quadraticCurveTo(-33, -7 + run, -37, 2); ctx.stroke();
  ctx.fillStyle = '#626b74';
  ctx.beginPath(); ctx.arc(25, -6, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(31, -4); ctx.lineTo(42, -1); ctx.lineTo(31, 2.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#79828c';
  ctx.beginPath(); ctx.moveTo(19, -14); ctx.lineTo(22, -22); ctx.lineTo(26, -14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(27, -14); ctx.lineTo(31, -21); ctx.lineTo(34, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark > 0.4 ? '#ff5340' : '#191920';
  ctx.beginPath(); ctx.arc(28, -7, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawRabbit(ctx, x, y, t, seed) {
  ctx.save(); ctx.translate(x, y);
  const hop = Math.abs(Math.sin(t * 0.11 + seed)) * 7;
  ctx.translate(0, -hop);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 10 + hop, 13, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8a894';
  ctx.beginPath(); ctx.ellipse(0, 2, 13, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -3, 6.4, 0, Math.PI * 2); ctx.fill();
  // long ears
  ctx.fillStyle = '#a89478';
  ctx.beginPath(); ctx.ellipse(8, -13, 2.8, 8, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13.5, -12.5, 2.8, 7.6, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b7c2';
  ctx.beginPath(); ctx.ellipse(8, -13, 1.2, 5, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241d16';
  ctx.beginPath(); ctx.arc(13.4, -4, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0e8da';
  ctx.beginPath(); ctx.arc(-12, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The Deer: very tall, very still, antlers like bare branches. It does not blink.
export function drawDeer(ctx, x, y, t, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#0d0f14';
  // legs — impossibly long
  ctx.fillRect(-13, -46, 5, 46); ctx.fillRect(8, -46, 5, 46);
  ctx.fillRect(-11, -2, 9, 3); ctx.fillRect(6, -2, 9, 3);
  // body
  ctx.beginPath(); ctx.ellipse(0, -58, 21, 12, 0, 0, Math.PI * 2); ctx.fill();
  // neck and head, held high
  ctx.save(); ctx.translate(15, -64); ctx.rotate(0.5);
  ctx.fillRect(-4, -26, 8, 28);
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(24, -92, 9, 7, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(29, -90); ctx.lineTo(37, -86); ctx.lineTo(29, -84); ctx.closePath(); ctx.fill();
  // antlers: bare branches
  ctx.strokeStyle = '#0d0f14'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(20, -97); ctx.quadraticCurveTo(12, -112, 4, -118);
  ctx.moveTo(14, -108); ctx.lineTo(6, -106);
  ctx.moveTo(27, -98); ctx.quadraticCurveTo(30, -114, 38, -121);
  ctx.moveTo(30, -109); ctx.lineTo(39, -108);
  ctx.stroke();
  ctx.restore();
  // the eyes are drawn after the darkness, elsewhere — they must not dim.
}

export function drawDeerEyes(ctx, x, y, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(x + 21, y - 93, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 28.5, y - 91, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawRainLayer(ctx, t, W = 1280, H = 720) {
  ctx.strokeStyle = 'rgba(180,205,235,0.38)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const rx = (i * 157 + t * 22) % (W + 80) - 40;
    const ry = (i * 211 + t * 38) % H;
    ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17);
  }
  ctx.stroke();
}

export function drawFireflies(ctx, t, dark) {
  if (dark < 0.3) return;
  ctx.fillStyle = 'rgba(220,255,150,0.8)';
  for (let i = 0; i < 22; i++) {
    const x = (i * 349) % 1280 + Math.sin(t * 0.02 + i * 2.1) * 22;
    const y = 140 + (i * 173) % 520 + Math.cos(t * 0.016 + i) * 14;
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.03 + i * 1.3));
    ctx.globalAlpha = a * dark;
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
