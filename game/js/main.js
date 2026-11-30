// main.js — EMBERFALL: 99 Nights in the Forest.
// One campfire stands at the clearing's heart, and the law of the forest
// is simple: the fire must not go out. By day you gather wood, stone,
// berries and meat; you craft a spear, a torch, a bedroll, a pelt coat.
// By night the wolves prowl the firelight's edge, the cold hunts anyone
// who strays, the rain tries to drown the flame — and from the second
// night on, the Deer stands in the dark and watches. Stay in the light.
// Survive 99 nights.
//
// The drawing lives in world.js, the sound in audio.js; this file is the
// game itself: state, cycle, fire, crafting, combat, creatures, HUD.
// Screenshot scenes: ?shot=menu|day|dusk|night

import { drawGround, drawTree, drawRock, drawBush, drawFire, drawSurvivor, drawWolf, drawRabbit, drawDeer, drawDeerEyes, drawRainLayer, drawFireflies } from './world.js';
import { SoundKit } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const sound = new SoundKit();

const DAY = 3000, DUSK = 720, NIGHT = 2520, CYCLE = DAY + DUSK + NIGHT;
const FIRE_X = 640, FIRE_Y = 400;

const keys = {};
let pressed = {};
window.addEventListener('keydown', (e) => {
  sound.unlock();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') sound.enabled = !sound.enabled;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
const mouse = { x: 0, y: 0, clicked: false };
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', (e) => { const p = toGame(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('mousedown', () => { sound.unlock(); mouse.clicked = true; });

let buttons = [];
function button(x, y, w, h, label, action, primary = false) {
  buttons.push({ action });
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = hover ? '#e8a34c' : primary ? '#8a5a26' : 'rgba(14,20,12,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#e8a34c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = hover ? '#1d1408' : '#f3e6c8';
  ctx.font = 'bold 23px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  if (hover && mouse.clicked) { sound.click(); action(); }
}

// ---------- state ----------
const g = { state: 'menu', time: 0, shotMode: false, best: 0 };
let P, nodes, fire, wolves, rabbits, deer, toasts, cycleT, nightNum, nightsDone, rainTonight, invuln, shake, attackCd, darkTime, banner, endReason, sleeping;

function scatter() {
  nodes = [];
  const put = (kind, x, y) => nodes.push({ kind, x, y, s: 0.85 + ((x * 7 + y * 13) % 40) / 100, hp: 3, gone: false, regrow: 0, berries: kind === 'bush' ? 3 : 0, treeKind: (x + y) % 2 ? 'pine' : 'oak' });
  const spots = [
    ['tree', 130, 170], ['tree', 250, 120], ['tree', 1080, 150], ['tree', 1180, 300], ['tree', 150, 560],
    ['tree', 300, 640], ['tree', 1010, 610], ['tree', 1150, 540], ['tree', 480, 110], ['tree', 820, 120],
    ['tree', 90, 350], ['tree', 1210, 90],
    ['rock', 420, 250], ['rock', 900, 300], ['rock', 560, 610], ['rock', 180, 400], ['rock', 1060, 430],
    ['bush', 700, 200], ['bush', 330, 470], ['bush', 950, 490], ['bush', 620, 130], ['bush', 230, 260],
  ];
  for (const [k, x, y] of spots) put(k, x, y);
}

function newGame() {
  P = { x: 560, y: 460, dir: 'down', moving: false, hp: 100, hunger: 85, warmth: 100, wood: 0, stone: 0, berries: 0, raw: 0, cooked: 0, pelts: 0, spear: false, torch: false, coat: false, bedroll: null, attackT: 0 };
  scatter();
  fire = { fuel: 72, level: 1, fedTotal: 0 };
  wolves = []; deer = null; toasts = [];
  rabbits = Array.from({ length: 4 }, (_, i) => ({ x: 200 + i * 260, y: 240 + (i % 3) * 150, hp: 8, seed: i * 37, wander: 0, tx: 0, ty: 0 }));
  cycleT = 0; nightNum = 1; nightsDone = 0; rainTonight = false;
  invuln = 0; shake = 0; attackCd = 0; darkTime = 0; sleeping = false; endReason = '';
  banner = { text: 'DAY 1', sub: 'Gather before dark. The fire must not go out.', ttl: 200 };
  g.state = 'play';
}
function toast(text, color = '#f3e6c8') { toasts.push({ text, color, ttl: 180 }); }
function bigBanner(text, sub = '') { banner = { text, sub, ttl: 210 }; }

function phase() {
  if (cycleT < DAY) return { name: 'DAY', dark: 0 };
  if (cycleT < DAY + DUSK) return { name: 'DUSK', dark: (cycleT - DAY) / DUSK * 0.88 };
  return { name: 'NIGHT', dark: 0.88 - Math.max(0, cycleT - DAY - DUSK - (NIGHT - 260)) / 260 * 0.88 };
}
function fireRadius() { return fire.fuel > 0 ? 92 + fire.level * 36 + fire.fuel * 0.35 : 0; }
function playerLight() {
  let r = 58;
  if (Math.hypot(P.x - FIRE_X, P.y - FIRE_Y) < fireRadius()) r = Math.max(r, fireRadius());
  if (P.torch) r = Math.max(r, 118);
  return r;
}
function inFirelight(x, y) { return fire.fuel > 0 && Math.hypot(x - FIRE_X, y - FIRE_Y) < fireRadius(); }
function nearestNode(maxD) {
  let best = null, bd = maxD;
  for (const n of nodes) {
    if (n.gone) continue;
    const d = Math.hypot(n.x - P.x, n.y - P.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// ---------- crafting ----------
const CRAFTS = [
  { id: 'spear', label: '🗡 Spear', cost: { wood: 4, stone: 2 }, desc: 'Real damage. Wolves fear it.', can: () => !P.spear, done: () => { P.spear = true; } },
  { id: 'torch', label: '🔦 Torch', cost: { wood: 3 }, desc: 'Carry your own light.', can: () => !P.torch, done: () => { P.torch = true; } },
  { id: 'bedroll', label: '🛏 Bedroll', cost: { wood: 6 }, desc: 'Sleep by it: the night runs fast.', can: () => !P.bedroll, done: () => { P.bedroll = { x: P.x, y: P.y + 18 }; } },
  { id: 'coat', label: '🧥 Pelt coat', cost: { pelts: 3 }, desc: 'The cold drains 40% slower.', can: () => !P.coat, done: () => { P.coat = true; } },
  { id: 'poultice', label: '🩹 Poultice', cost: { berries: 3 }, desc: 'Heal 30 health, right now.', can: () => P.hp < 100, done: () => { P.hp = Math.min(100, P.hp + 30); } },
];
function afford(c) { return Object.entries(c.cost).every(([k, v]) => P[k] >= v); }
function costText(c) { return Object.entries(c.cost).map(([k, v]) => `${v} ${k}`).join(' + '); }
function tryCraft(c) {
  if (!c.can()) { toast(c.id === 'poultice' ? 'You are not hurt' : 'Already yours', '#e88a7a'); return; }
  if (!afford(c)) { toast(`Needs ${costText(c)}`, '#e88a7a'); return; }
  for (const [k, v] of Object.entries(c.cost)) P[k] -= v;
  c.done();
  sound.craft();
  toast(`Crafted: ${c.label.replace(/^\S+ /, '')}`, '#ffe9a8');
}

// ---------- update ----------
function hurtPlayer(dmg, why) {
  if (invuln > 0) return;
  P.hp -= dmg; invuln = 45; shake = 8; sleeping = false;
  sound.hurt();
  if (P.hp <= 0) { endReason = why; g.state = 'lose'; g.best = Math.max(g.best, nightsDone); }
}

function update() {
  if (g.state !== 'play') return;
  const ph = phase();
  // --- movement (frozen while sleeping) ---
  let dx = 0, dy = 0;
  if (!sleeping) {
    if (keys.KeyA || keys.ArrowLeft) dx -= 1;
    if (keys.KeyD || keys.ArrowRight) dx += 1;
    if (keys.KeyW || keys.ArrowUp) dy -= 1;
    if (keys.KeyS || keys.ArrowDown) dy += 1;
  }
  P.moving = !!(dx || dy);
  if (P.moving) {
    const m = Math.hypot(dx, dy);
    P.x = Math.max(34, Math.min(W - 34, P.x + dx / m * 3.2));
    P.y = Math.max(118, Math.min(H - 28, P.y + dy / m * 3.2));
    P.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  // --- interact ---
  const nearFire = Math.hypot(P.x - FIRE_X, P.y - FIRE_Y) < 74;
  const nearBed = P.bedroll && Math.hypot(P.x - P.bedroll.x, P.y - P.bedroll.y) < 46;
  if (pressed.KeyE) {
    if (sleeping) sleeping = false;
    else if (nearFire && P.wood > 0) {
      P.wood -= 1; fire.fuel = Math.min(100, fire.fuel + 17); fire.fedTotal += 1;
      sound.feed();
      if (fire.fedTotal % 12 === 0 && fire.level < 5) {
        fire.level += 1;
        bigBanner('THE FIRE GROWS', `Campfire level ${fire.level} — its light reaches further.`);
        sound.dawn();
      } else toast('You feed the fire (+17 fuel)', '#ffb45e');
    } else if (nearBed && ph.name === 'NIGHT') {
      sleeping = true; toast('You sleep… the night runs fast, and hungry.', '#b9c8e8');
    } else {
      const n = nearestNode(58);
      if (n) {
        if (n.kind === 'bush') {
          if (n.berries > 0) { n.berries -= 1; P.berries += 1; sound.pick(); toast('+1 berries', '#ff8fa0'); }
        } else {
          n.hp -= 1; sound.chop(); shake = Math.max(shake, 2);
          if (n.hp <= 0) {
            n.gone = true; n.regrow = 2600;
            if (n.kind === 'tree') { P.wood += 2; toast('+2 wood', '#d9b078'); }
            else { P.stone += 2; toast('+2 stone', '#c9ced4'); }
            sound.pick();
          }
        }
      }
    }
  }
  if (pressed.KeyR && nearFire && P.raw > 0) {
    P.cooked += P.raw; toast(`Cooked ${P.raw} meat over the fire`, '#ffb45e'); P.raw = 0; sound.sizzle();
  }
  if (pressed.KeyF) {
    if (P.cooked > 0) { P.cooked -= 1; P.hunger = Math.min(100, P.hunger + 45); sound.eat(); toast('Cooked meat (+45 hunger)', '#ffcf8a'); }
    else if (P.berries > 0) { P.berries -= 1; P.hunger = Math.min(100, P.hunger + 22); sound.eat(); toast('Berries (+22 hunger)', '#ff8fa0'); }
    else if (P.raw > 0) {
      P.raw -= 1; P.hunger = Math.min(100, P.hunger + 12); sound.eat();
      if (Math.random() < 0.25) { P.hp -= 6; toast('Raw meat… a mistake. (-6 health)', '#e88a7a'); }
      else toast('Raw meat (+12 hunger). Cook it next time.', '#d8c9a3');
    }
  }
  CRAFTS.forEach((c, i) => { if (pressed['Digit' + (i + 1)]) tryCraft(c); });
  // --- attack ---
  if (attackCd > 0) attackCd -= 1;
  if (P.attackT > 0) P.attackT -= 1;
  if ((pressed.Space || pressed.KeyJ) && attackCd <= 0 && !sleeping) {
    attackCd = 22; P.attackT = 12; sound.swing();
    const dmg = P.spear ? 16 : 8;
    const fx = P.dir === 'left' ? -1 : P.dir === 'right' ? 1 : 0;
    const fy = P.dir === 'up' ? -1 : P.dir === 'down' ? 1 : 0;
    const hx = P.x + fx * 40, hy = P.y + fy * 40;
    for (const w of wolves) if (Math.hypot(w.x - hx, w.y - hy) < 42) { w.hp -= dmg; w.flash = 6; sound.thud(); }
    for (const r of rabbits) if (Math.hypot(r.x - hx, r.y - hy) < 40) { r.hp -= dmg; sound.thud(); }
  }
  // --- needs ---
  P.hunger = Math.max(0, P.hunger - 100 / (240 * 60) * (sleeping ? 0.6 : 1));
  if (ph.name === 'NIGHT') {
    if (inFirelight(P.x, P.y)) P.warmth = Math.min(100, P.warmth + 0.16);
    else P.warmth = Math.max(0, P.warmth - 100 / (40 * 60) * (P.coat ? 0.6 : 1));
  } else P.warmth = Math.min(100, P.warmth + 0.12);
  if (P.hunger <= 0) P.hp -= 0.03;
  if (P.warmth <= 0) P.hp -= 0.065;
  if (inFirelight(P.x, P.y) && P.hunger > 45 && P.hp > 0) P.hp = Math.min(100, P.hp + 0.008);
  if (P.hp <= 0 && g.state === 'play') {
    endReason = P.warmth <= 0 ? 'The cold took you, far from the light.' : 'Hunger and wounds wore you down.';
    g.state = 'lose'; g.best = Math.max(g.best, nightsDone); return;
  }
  // --- the fire ---
  const drain = (100 / (95 * 60)) * (rainTonight && ph.name === 'NIGHT' ? 2.2 : 1);
  fire.fuel = Math.max(0, fire.fuel - drain);
  if (fire.fuel <= 0 && ph.name === 'NIGHT') {
    P.hp -= 0.05;
    if (Math.random() < 0.01) toast('THE FIRE IS OUT — the dark is in the clearing!', '#e86a5e');
    if (P.hp <= 0) { endReason = 'The fire died, and then the forest came in.'; g.state = 'lose'; g.best = Math.max(g.best, nightsDone); return; }
  }
  // --- nodes regrow, berries return ---
  for (const n of nodes) {
    if (n.gone && --n.regrow <= 0) { n.gone = false; n.hp = 3; }
    if (n.kind === 'bush' && n.berries < 3 && Math.random() < 0.0004) n.berries += 1;
  }
  // --- rabbits ---
  for (const r of rabbits) {
    if (r.hp <= 0) continue;
    r.wander -= 1;
    if (r.wander <= 0) { r.wander = 120 + Math.random() * 200; r.tx = r.x + (Math.random() - 0.5) * 260; r.ty = r.y + (Math.random() - 0.5) * 200; }
    const flee = Math.hypot(P.x - r.x, P.y - r.y) < 90;
    const tx = flee ? r.x + (r.x - P.x) : r.tx, ty = flee ? r.y + (r.y - P.y) : r.ty;
    const d = Math.hypot(tx - r.x, ty - r.y);
    if (d > 4) { r.x += (tx - r.x) / d * (flee ? 2.4 : 0.8); r.y += (ty - r.y) / d * (flee ? 2.4 : 0.8); }
    r.x = Math.max(30, Math.min(W - 30, r.x)); r.y = Math.max(120, Math.min(H - 24, r.y));
  }
  rabbits = rabbits.filter((r) => {
    if (r.hp <= 0) { P.raw += 1; toast('+1 raw meat (rabbit)', '#ffcf8a'); sound.pick(); return false; }
    return true;
  });
  while (rabbits.length < 4 && Math.random() < 0.004) rabbits.push({ x: Math.random() < 0.5 ? 40 : W - 40, y: 200 + Math.random() * 400, hp: 8, seed: Math.random() * 90, wander: 0, tx: 0, ty: 0 });
  // --- wolves ---
  if (ph.name === 'NIGHT') {
    const cap = Math.min(5, 1 + Math.ceil(nightNum / 2));
    if (Math.random() < 0.004 && wolves.length < cap) {
      const side = Math.random() < 0.5 ? -40 : W + 40;
      wolves.push({ x: side, y: 160 + Math.random() * 480, hp: 30, dirX: side < 0 ? 1 : -1, growled: false, flash: 0 });
    }
  }
  for (const w of wolves) {
    if (w.flash > 0) w.flash -= 1;
    const d = Math.hypot(P.x - w.x, P.y - w.y);
    if (!w.growled && d < 330) { w.growled = true; sound.growl(); }
    if (inFirelight(w.x, w.y) && fire.fuel > 0) {
      const a = Math.atan2(w.y - FIRE_Y, w.x - FIRE_X) + 0.009;
      w.x = FIRE_X + Math.cos(a) * (fireRadius() + 16);
      w.y = FIRE_Y + Math.sin(a) * (fireRadius() + 16);
      w.dirX = P.x >= w.x ? 1 : -1;
    } else {
      const sp = 1.8 + nightNum * 0.03;
      w.x += (P.x - w.x) / (d || 1) * sp;
      w.y += (P.y - w.y) / (d || 1) * sp;
      w.dirX = P.x >= w.x ? 1 : -1;
      if (d < 27) hurtPlayer(11, 'The wolves of Emberfall fed well that night.');
    }
  }
  wolves = wolves.filter((w) => {
    if (w.hp <= 0) {
      P.raw += 1; if (Math.random() < 0.55) { P.pelts += 1; toast('Wolf down: +1 meat, +1 pelt', '#ffe9a8'); }
      else toast('Wolf down: +1 meat', '#ffcf8a');
      return false;
    }
    return true;
  });
  if (ph.name === 'DAY') wolves = [];
  // --- the Deer ---
  if (ph.name === 'NIGHT' && nightNum >= 2 && !deer && cycleT > DAY + DUSK + 200) {
    const a = Math.random() * Math.PI * 2;
    deer = { x: FIRE_X + Math.cos(a) * 480, y: FIRE_Y + Math.sin(a) * 330, alpha: 0, charging: false };
    deer.x = Math.max(50, Math.min(W - 50, deer.x)); deer.y = Math.max(150, Math.min(H - 60, deer.y));
    bigBanner('', '');
    toast('Something tall is standing in the trees…', '#cfd8ea');
  }
  if (deer) {
    deer.alpha = Math.min(0.92, deer.alpha + 0.006);
    const lit = inFirelight(P.x, P.y) || (P.torch && Math.hypot(P.x - deer.x, P.y - deer.y) > 130);
    if (!lit && ph.name === 'NIGHT') darkTime += 1; else darkTime = Math.max(0, darkTime - 3);
    if (darkTime > 250 && !deer.charging) { deer.charging = true; sound.shriek(); bigBanner('THE DEER CHARGES', ''); }
    if (deer.charging) {
      const d = Math.hypot(P.x - deer.x, P.y - deer.y);
      deer.x += (P.x - deer.x) / (d || 1) * 6.1;
      deer.y += (P.y - deer.y) / (d || 1) * 6.1;
      if (d < 30) { hurtPlayer(34, 'The Deer does not miss twice. It did not need to.'); deer = null; darkTime = 0; }
      if (inFirelight(deer.x, deer.y)) { deer = null; darkTime = 0; toast('It stops at the light. It always stops at the light.', '#cfd8ea'); }
    }
    if (ph.name === 'DAY') deer = null;
  }
  if (invuln > 0) invuln -= 1;
  if (shake > 0) shake *= 0.85;
  if (banner && --banner.ttl <= 0) banner = null;
  toasts = toasts.filter((t) => --t.ttl > 0);
  // --- the clock ---
  cycleT += sleeping ? 6 : 1;
  if (cycleT >= DAY && cycleT - (sleeping ? 6 : 1) < DAY) {
    rainTonight = Math.random() < 0.3;
  }
  if (cycleT >= DAY + DUSK && cycleT - (sleeping ? 6 : 1) < DAY + DUSK) {
    bigBanner(`NIGHT ${nightNum}`, rainTonight ? 'Rain tonight — the fire will hunger.' : nightNum >= 2 ? 'Stay in the light. It is watching.' : 'Stay in the light.');
    if (rainTonight) sound.thunder?.();
  }
  if (cycleT >= CYCLE) {
    cycleT = 0; sleeping = false; nightsDone += 1;
    sound.dawn();
    if (nightsDone >= 99) { g.state = 'win'; g.best = 99; return; }
    nightNum += 1; deer = null; darkTime = 0;
    bigBanner(`DAY ${nightNum}`, `You survived night ${nightsDone}. ${99 - nightsDone} to go.`);
    P.hunger = Math.max(P.hunger, 30);
  }
}

// ---------- draw ----------
function bar(x, y, w, v, color, label, icon) {
  ctx.fillStyle = 'rgba(8,12,6,0.72)';
  ctx.beginPath(); ctx.roundRect(x - 8, y - 19, w + 16, 40, 9); ctx.fill();
  ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 13.5px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x, y - 6);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * v / 100), 11, 5); ctx.fill();
  ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 12.5px Georgia'; ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(v)), x + w, y - 6);
}
function slot(x, y, icon, n, label) {
  ctx.fillStyle = 'rgba(8,12,6,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, 62, 56, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,78,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.font = '21px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(icon, x + 31, y + 26);
  ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 16px Georgia';
  ctx.fillText(String(n), x + 31, y + 48);
  ctx.fillStyle = 'rgba(243,230,200,0.6)'; ctx.font = '10.5px Georgia';
  ctx.fillText(label, x + 31, y + 68);
}
function hud() {
  const ph = phase();
  // top-center clock pill
  ctx.fillStyle = 'rgba(8,12,6,0.78)';
  ctx.beginPath(); ctx.roundRect(440, 12, 400, 62, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,78,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 25px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(ph.name === 'NIGHT' ? `🌙 NIGHT ${nightNum}` : ph.name === 'DUSK' ? `🌇 DUSK — NIGHT ${nightNum} COMES` : `☀ DAY ${nightNum}`, 640, 42);
  const seg = ph.name === 'DAY' ? cycleT / DAY : ph.name === 'DUSK' ? (cycleT - DAY) / DUSK : (cycleT - DAY - DUSK) / NIGHT;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.roundRect(470, 54, 340, 9, 4); ctx.fill();
  ctx.fillStyle = ph.name === 'NIGHT' ? '#7fb2e0' : '#f2c14e';
  ctx.beginPath(); ctx.roundRect(470, 54, 340 * seg, 9, 4); ctx.fill();
  ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(`Nights survived: ${nightsDone} / 99`, 24, 40);
  if (rainTonight && ph.name !== 'DAY') { ctx.fillStyle = '#9fc3e8'; ctx.fillText('🌧 Rain tonight', 24, 64); }
  // left-bottom vitals
  bar(24, 596, 210, P.hp, P.hp > 30 ? '#7fb069' : '#e2574c', 'HEALTH', '❤');
  bar(24, 644, 210, P.hunger, '#e8a34c', 'HUNGER', '🍖');
  bar(24, 692, 210, P.warmth, '#7fb2e0', 'WARMTH', '🌡');
  // fire meter, bottom center
  ctx.fillStyle = 'rgba(8,12,6,0.72)';
  ctx.beginPath(); ctx.roundRect(520, 648, 240, 58, 10); ctx.fill();
  ctx.fillStyle = '#ffb45e'; ctx.font = 'bold 14px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`🔥 CAMPFIRE Lv${fire.level} ${'●'.repeat(fire.level)}${'○'.repeat(5 - fire.level)}`, 640, 668);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.roundRect(536, 678, 208, 12, 6); ctx.fill();
  ctx.fillStyle = fire.fuel > 25 ? '#f08c2e' : '#e2574c';
  ctx.beginPath(); ctx.roundRect(536, 678, 208 * fire.fuel / 100, 12, 6); ctx.fill();
  // inventory slots, bottom right of the fire meter
  const inv = [['🪵', P.wood, 'wood'], ['🪨', P.stone, 'stone'], ['🫐', P.berries, 'berry'], ['🥩', P.raw, 'raw'], ['🍗', P.cooked, 'cooked'], ['🐺', P.pelts, 'pelts']];
  inv.forEach(([icon, n, label], i) => slot(782 + i * 70, 640, icon, n, label));
  // hint line
  ctx.fillStyle = 'rgba(243,230,200,0.9)'; ctx.font = 'italic 16.5px Georgia'; ctx.textAlign = 'center';
  let hint = '';
  const n = nearestNode(58);
  if (sleeping) hint = 'Sleeping… press E to wake';
  else if (nearFirePos()) hint = P.wood > 0 ? 'E — feed the fire' : 'The fire needs wood — E gathers nearby';
  else if (P.bedroll && Math.hypot(P.x - P.bedroll.x, P.y - P.bedroll.y) < 46 && ph.name === 'NIGHT') hint = 'E — sleep until dawn';
  else if (P.raw > 0 && nearFirePos()) hint = 'R — cook your meat';
  else if (n) hint = n.kind === 'bush' ? 'E — pick berries' : `E — ${n.kind === 'tree' ? 'chop wood' : 'mine stone'} (${n.hp} left)`;
  if (hint) ctx.fillText(hint, P.x, P.y - 54);
  // toasts
  ctx.textAlign = 'center';
  toasts.slice(-3).forEach((t, i, arr) => {
    ctx.globalAlpha = Math.min(1, t.ttl / 40);
    ctx.fillStyle = t.color; ctx.font = 'bold 20px Georgia';
    ctx.fillText(t.text, 640, 130 + (arr.length - 1 - i) * 27);
    ctx.globalAlpha = 1;
  });
}
function nearFirePos() { return Math.hypot(P.x - FIRE_X, P.y - FIRE_Y) < 74; }

function craftPanel() {
  const x = 1076, y = 150;
  ctx.fillStyle = 'rgba(8,12,6,0.78)';
  ctx.beginPath(); ctx.roundRect(x - 10, y - 34, 196, CRAFTS.length * 57 + 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,78,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('⚒ CRAFT [1-5]', x, y - 12);
  CRAFTS.forEach((c, i) => {
    const by = y + 8 + i * 57;
    const owned = !c.can() && c.id !== 'poultice';
    const ok = c.can() && afford(c);
    buttons.push({ action: () => tryCraft(c) });
    const hover = mouse.x >= x && mouse.x <= x + 176 && mouse.y >= by && mouse.y <= by + 50;
    ctx.fillStyle = hover && ok ? 'rgba(232,163,76,0.85)' : 'rgba(20,28,16,0.9)';
    ctx.beginPath(); ctx.roundRect(x, by, 176, 50, 9); ctx.fill();
    ctx.strokeStyle = owned ? 'rgba(120,120,120,0.4)' : ok ? '#c9a44e' : 'rgba(150,150,150,0.35)'; ctx.stroke();
    ctx.fillStyle = owned ? '#8a8a8a' : hover && ok ? '#1d1408' : '#f3e6c8';
    ctx.font = 'bold 15.5px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${c.label}`, x + 9, by + 21);
    ctx.font = '12px Georgia';
    ctx.fillText(owned ? 'crafted ✓' : costText(c), x + 9, by + 40);
    if (hover && mouse.clicked) { sound.click(); tryCraft(c); }
  });
}

function minimap() {
  const x = 1096, y = 14, w = 168, h = 94;
  ctx.fillStyle = 'rgba(8,12,6,0.66)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,78,0.4)'; ctx.stroke();
  const px = (wx) => x + wx / W * w, py = (wy) => y + wy / H * h;
  ctx.fillStyle = 'rgba(120,160,90,0.5)';
  for (const n of nodes) if (n.kind === 'tree' && !n.gone) ctx.fillRect(px(n.x) - 1.5, py(n.y) - 1.5, 3, 3);
  ctx.fillStyle = '#f08c2e';
  ctx.beginPath(); ctx.arc(px(FIRE_X), py(FIRE_Y), 4 + Math.sin(g.time * 0.2) * 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e86a5e';
  for (const wf of wolves) { ctx.beginPath(); ctx.arc(px(wf.x), py(wf.y), 2.6, 0, Math.PI * 2); ctx.fill(); }
  if (deer) { ctx.fillStyle = '#e8ecf5'; ctx.beginPath(); ctx.arc(px(deer.x), py(deer.y), 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(P.x), py(P.y), 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawPlay() {
  const ph = phase();
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawGround(ctx, g.time, ph.dark);
  // bedroll on the ground
  if (P.bedroll) {
    ctx.fillStyle = '#7a4a3a';
    ctx.beginPath(); ctx.roundRect(P.bedroll.x - 20, P.bedroll.y - 9, 40, 19, 8); ctx.fill();
    ctx.fillStyle = '#a8765a'; ctx.fillRect(P.bedroll.x - 20, P.bedroll.y - 9, 13, 19);
  }
  const actors = [
    ...nodes.filter((n) => !n.gone).map((n) => ({ y: n.y, draw: () => n.kind === 'tree' ? drawTree(ctx, n.x, n.y, n.s, n.treeKind, g.time) : n.kind === 'rock' ? drawRock(ctx, n.x, n.y, n.s) : drawBush(ctx, n.x, n.y, n.s, n.berries, g.time) })),
    ...rabbits.map((r) => ({ y: r.y, draw: () => drawRabbit(ctx, r.x, r.y, g.time, r.seed) })),
    { y: P.y, draw: () => drawSurvivor(ctx, P.x, P.y, P.dir, P.moving, g.time, P.spear, P.attackT) },
    ...wolves.map((w) => ({ y: w.y, draw: () => { if (w.flash > 0) { ctx.globalAlpha = 0.55; } drawWolf(ctx, w.x, w.y, w.dirX, g.time, ph.dark); ctx.globalAlpha = 1; } })),
  ].sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  if (deer) drawDeer(ctx, deer.x, deer.y, g.time, deer.alpha * (ph.name === 'DAY' ? 0 : 1));
  ctx.restore();
  // darkness with light holes: fire, the player, the torch
  if (ph.dark > 0.02) {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(P.x + playerLight(), P.y);
    ctx.arc(P.x, P.y, playerLight(), 0, Math.PI * 2);
    if (fire.fuel > 0) { ctx.moveTo(FIRE_X + fireRadius(), FIRE_Y); ctx.arc(FIRE_X, FIRE_Y, fireRadius(), 0, Math.PI * 2); }
    ctx.fillStyle = `rgba(6,10,26,${ph.dark * 0.84})`;
    ctx.fill('evenodd');
  }
  if (fire.fuel > 0) drawFire(ctx, FIRE_X, FIRE_Y, g.time, fire.fuel / 100, fire.level);
  else {
    ctx.fillStyle = '#3a332a';
    ctx.beginPath(); ctx.ellipse(FIRE_X, FIRE_Y + 5, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,200,200,0.5)'; ctx.font = 'italic 16px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('cold ashes — feed me wood (E)', FIRE_X, FIRE_Y - 18);
  }
  if (ph.dark > 0.4) {
    ctx.fillStyle = '#ff5340';
    for (const w of wolves) { ctx.beginPath(); ctx.arc(w.x + 28 * w.dirX, w.y - 7, 2.4, 0, Math.PI * 2); ctx.fill(); }
    if (deer) drawDeerEyes(ctx, deer.x, deer.y, deer.alpha);
  }
  drawFireflies(ctx, g.time, ph.dark);
  if (rainTonight && ph.name === 'NIGHT') drawRainLayer(ctx, g.time);
  // hurt vignette
  if (invuln > 30 || P.hp < 25) {
    const a = invuln > 30 ? 0.22 : 0.12 + Math.sin(g.time * 0.1) * 0.05;
    const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 720);
    vg.addColorStop(0, 'rgba(160,20,10,0)');
    vg.addColorStop(1, `rgba(160,20,10,${a})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  hud();
  craftPanel();
  minimap();
  // banner
  if (banner && banner.text) {
    const a = Math.min(1, banner.ttl / 60);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 64px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(banner.text, 640, 268);
    if (banner.sub) {
      ctx.fillStyle = '#f3e6c8'; ctx.font = 'italic 23px Georgia';
      ctx.fillText(banner.sub, 640, 308);
    }
    ctx.globalAlpha = 1;
  }
  if (sleeping) {
    ctx.fillStyle = 'rgba(10,14,30,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#cfd8ea'; ctx.font = 'italic 26px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('💤 sleeping…', P.x, P.y - 60);
  }
}

// ---------- screens ----------
function forestBackdrop(dark, withDeer) {
  drawGround(ctx, g.time, dark);
  drawTree(ctx, 140, 300, 1.6, 'pine', g.time);
  drawTree(ctx, 1130, 270, 1.7, 'oak', g.time);
  drawTree(ctx, 1080, 580, 1.4, 'pine', g.time);
  drawTree(ctx, 180, 610, 1.45, 'oak', g.time);
  drawTree(ctx, 420, 130, 1.2, 'pine', g.time);
  drawTree(ctx, 880, 120, 1.25, 'oak', g.time);
  drawRock(ctx, 300, 660, 1.1);
  drawBush(ctx, 990, 650, 1.15, 3, g.time);
  drawFire(ctx, FIRE_X, 560, g.time, 0.85, 2);
  drawFireflies(ctx, g.time, Math.max(0.4, dark));
  if (withDeer) { drawDeer(ctx, 1010, 330, g.time, 0.85); drawDeerEyes(ctx, 1010, 330, 0.9); }
}
function drawMenu() {
  forestBackdrop(0.75, true);
  ctx.fillStyle = 'rgba(6,10,5,0.45)'; ctx.fillRect(0, 74, W, 240);
  const grad = ctx.createLinearGradient(0, 100, 0, 205);
  grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#d97f35');
  ctx.fillStyle = grad; ctx.font = 'bold 96px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL', W / 2, 188);
  ctx.fillStyle = '#f3e6c8'; ctx.font = 'italic 27px Georgia';
  ctx.fillText('99 nights in the forest. One fire between you and the dark.', W / 2, 240);
  button(440, 348, 400, 62, '🔥  SURVIVE', () => newGame(), true);
  button(440, 428, 400, 62, 'HOW TO PLAY', () => { g.state = 'howto'; });
  ctx.fillStyle = 'rgba(243,230,200,0.85)'; ctx.font = '19px Georgia';
  ctx.fillText(g.best > 0 ? `Your best so far: ${g.best} night${g.best === 1 ? '' : 's'} survived.` : 'Feed the fire. Craft by daylight. Never follow the eyes.', W / 2, 556);
}
function drawHowto() {
  forestBackdrop(0.85, false);
  ctx.fillStyle = 'rgba(8,12,6,0.92)';
  ctx.beginPath(); ctx.roundRect(150, 46, 980, 620, 16); ctx.fill();
  ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffb45e'; ctx.font = 'bold 38px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('HOW TO SURVIVE 99 NIGHTS', W / 2, 108);
  ctx.fillStyle = '#f3e6c8'; ctx.font = '21px Georgia'; ctx.textAlign = 'left';
  const rows = [
    'MOVE — WASD / arrows. GATHER — E at trees, rocks, bushes.',
    'THE FIRE — it burns all day and all night. Stand by it with wood',
    'and press E to feed it. Every 12 logs fed, it grows a level and',
    'its light reaches further. If it dies at night, so do you.',
    'EAT — F eats your best food. Rabbits and wolves drop meat;',
    'press R at the fire to cook it (+45 hunger, and no regrets).',
    'CRAFT — keys 1-5 or click: Spear, Torch, Bedroll (sleep through',
    'the night beside it), Pelt coat (3 wolf pelts), Poultice.',
    'FIGHT — SPACE swings. Wolves prowl the firelight\'s edge and',
    'will not cross it. Two spear hits drop one.',
    'THE DEER — from night 2 it stands in the trees and watches.',
    'Linger in the dark and it charges. The light is the only law.',
    'RAIN — some nights the fire burns twice as fast. Stockpile wood.',
  ];
  rows.forEach((r, i) => ctx.fillText(r, 225, 168 + i * 37));
  button(490, 586, 300, 54, 'BACK', () => { g.state = 'menu'; });
}
function drawEndScreen(win) {
  forestBackdrop(win ? 0.3 : 0.9, !win);
  ctx.fillStyle = 'rgba(8,12,6,0.85)';
  ctx.beginPath(); ctx.roundRect(280, 110, 720, 350, 16); ctx.fill();
  ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = win ? '#ffe9a8' : '#e88a7a';
  ctx.font = 'bold 50px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(win ? '99 NIGHTS — YOU LEGEND' : 'THE FOREST KEEPS YOU', W / 2, 196);
  ctx.fillStyle = '#f3e6c8'; ctx.font = '23px Georgia';
  if (win) {
    ctx.fillText('Ninety-nine nights, and the fire still lit at dawn.', W / 2, 256);
    ctx.fillText('The Deer tips its antlers, somewhere in the trees.', W / 2, 292);
  } else {
    ctx.fillText(endReason, W / 2, 256);
    ctx.fillText(`You survived ${nightsDone} night${nightsDone === 1 ? '' : 's'} of 99. Best: ${g.best}.`, W / 2, 292);
  }
  ctx.fillStyle = '#ffb45e'; ctx.font = '20px Georgia';
  ctx.fillText(`Fire reached level ${fire.level} · Wolves and rabbits fed the forest too`, W / 2, 344);
  button(350, 500, 280, 58, 'TRY AGAIN', () => newGame(), true);
  button(650, 500, 280, 58, 'MAIN MENU', () => { g.state = 'menu'; });
}
function drawPaused() {
  drawPlay();
  ctx.fillStyle = 'rgba(6,9,5,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 54px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, 330);
  ctx.fillStyle = '#f3e6c8'; ctx.font = '22px Georgia';
  ctx.fillText('Press P to return to the clearing', W / 2, 376);
}

// ---------- staged screenshot scenes ----------
function stageShot(name) {
  g.shotMode = true;
  newGame();
  if (name === 'menu') { g.state = 'menu'; return; }
  g.state = 'play';
  banner = null;
  if (name === 'day') {
    cycleT = 1400; P.x = 268; P.y = 210; P.dir = 'right'; P.spear = true;
    P.wood = 6; P.stone = 3; P.berries = 2; P.raw = 1;
    nodes.find((n) => n.kind === 'tree' && n.x === 250).hp = 2;
    fire.fuel = 84;
    return;
  }
  if (name === 'dusk') {
    cycleT = DAY + 380; P.x = 566; P.y = 452; P.dir = 'right';
    P.wood = 5; P.stone = 2; P.berries = 3; P.cooked = 1; P.spear = true; P.bedroll = { x: 520, y: 486 };
    fire.fuel = 78; fire.level = 2; fire.fedTotal = 12;
    bigBanner('NIGHT 1', 'Stay in the light.');
    return;
  }
  if (name === 'night') {
    cycleT = DAY + DUSK + 1100; nightNum = 3; nightsDone = 2;
    P.x = 572; P.y = 446; P.dir = 'right'; P.spear = true; P.torch = true;
    P.wood = 3; P.stone = 1; P.berries = 1; P.cooked = 1; P.pelts = 2; P.hp = 86; P.warmth = 92;
    fire.fuel = 66; fire.level = 2; fire.fedTotal = 14;
    const fr = fireRadius();
    wolves = [
      { x: FIRE_X + fr + 18, y: 372, hp: 30, dirX: -1, growled: true, flash: 0 },
      { x: FIRE_X - fr - 30, y: 452, hp: 30, dirX: 1, growled: true, flash: 0 },
      { x: 980, y: 560, hp: 30, dirX: -1, growled: true, flash: 0 },
    ];
    deer = { x: 226, y: 330, alpha: 0.92, charging: false };
    return;
  }
  g.state = 'menu';
}

// state before the first newGame
P = { x: 560, y: 460, dir: 'down', moving: false, hp: 100, hunger: 85, warmth: 100, wood: 0, stone: 0, berries: 0, raw: 0, cooked: 0, pelts: 0, spear: false, torch: false, coat: false, bedroll: null, attackT: 0 };
nodes = []; fire = { fuel: 72, level: 1, fedTotal: 0 }; wolves = []; rabbits = []; deer = null; toasts = [];
cycleT = 0; nightNum = 1; nightsDone = 0; rainTonight = false; invuln = 0; shake = 0; attackCd = 0; darkTime = 0; banner = null; endReason = ''; sleeping = false;

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

function frame() {
  g.time += 1;
  buttons = [];
  if (!g.shotMode) {
    if (pressed.KeyP && g.state === 'play') g.state = 'pause';
    else if (pressed.KeyP && g.state === 'pause') g.state = 'play';
    if (g.state === 'play') update();
  }
  if (g.state === 'menu') drawMenu();
  else if (g.state === 'howto') drawHowto();
  else if (g.state === 'play') drawPlay();
  else if (g.state === 'pause') drawPaused();
  else if (g.state === 'win') drawEndScreen(true);
  else if (g.state === 'lose') drawEndScreen(false);
  pressed = {};
  mouse.clicked = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
