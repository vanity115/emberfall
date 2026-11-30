// main.js — Emberfall: 99 Nights in the Forest.
// A three-night survival game: keep the campfire alive, gather, craft, hunt,
// and live through the wolves — and the Deer that watches from the treeline.
// Plain canvas 2D, no libraries, no network.

import { World } from './world.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VW = 1280;
const VH = 720;
const TAU = Math.PI * 2;

const sounds = new SoundBank();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = shot ? 7 : (Date.now() % 2147483647);

const world = new World(seed);

const game = {
  state: 'menu', // menu | play | over | won
  time: 0,
  shakeT: 0,
  shakeMag: 0,
  player: {
    x: world.fireX + 130, y: world.fireY + 90,
    vx: 0, vy: 0, face: 1, moving: false,
    hp: 100, hunger: 100, warmth: 100,
  },
  inv: { wood: 0, stone: 0, berries: 0, rawMeat: 0, cooked: 0, pelt: 0, poultice: 0 },
  gear: { spear: false, torch: false, bedroll: false, coat: false },
  fire: 3,
  fireT: 0,
  kills: 0,
  wolvesSlain: 0,
  crafted: 0,
  restedNight: 0,
  floaters: [],
  sparks: [],
  toast: '',
  toastT: 0,
  camX: 0,
  camY: 0,
};

const keys = {};
const CRAFT = [
  { key: '1', name: 'Spear', cost: { wood: 2, stone: 1 }, make: () => { game.gear.spear = true; } },
  { key: '2', name: 'Torch', cost: { wood: 2 }, make: () => { game.gear.torch = true; } },
  { key: '3', name: 'Bedroll', cost: { wood: 3, pelt: 1 }, make: () => { game.gear.bedroll = true; } },
  { key: '4', name: 'Pelt coat', cost: { pelt: 3 }, make: () => { game.gear.coat = true; } },
  { key: '5', name: 'Poultice', cost: { berries: 2 }, make: () => { game.inv.poultice += 1; } },
];

function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}

function canAfford(cost) {
  return Object.entries(cost).every(([k, v]) => (game.inv[k] ?? 0) >= v);
}

function pay(cost) {
  for (const [k, v] of Object.entries(cost)) game.inv[k] -= v;
}

function floater(x, y, text, color = '#ffe9a8') {
  game.floaters.push({ x, y, text, color, life: 1.4 });
}

function toast(text) {
  game.toast = text;
  game.toastT = 3.2;
}

function shake(mag, t) {
  game.shakeMag = mag;
  game.shakeT = t;
}

function burst(x, y, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const s = 60 + Math.random() * 140;
    game.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5, color });
  }
}

function startGame() {
  if (game.state !== 'menu') return;
  game.state = 'play';
  sounds.unlock();
  sounds.tap();
  toast('Night 1 — gather wood and food before dark. Keep the fire alive.');
}

function beginShotScene() {
  // Deterministic staged scenes for the screenshots (?shot=menu|day|dusk|night).
  if (shot === 'day') {
    game.state = 'play';
    world.phase = 'day';
    world.phaseT = 30;
    game.fire = 3;
    game.inv.wood = 6;
    game.inv.stone = 2;
    game.inv.berries = 4;
    game.player.x = world.fireX + 150;
    game.player.y = world.fireY + 110;
  } else if (shot === 'dusk') {
    game.state = 'play';
    world.phase = 'dusk';
    world.phaseT = 6;
    game.fire = 3;
    game.inv.wood = 8;
    game.inv.berries = 3;
    game.player.x = world.fireX + 130;
    game.player.y = world.fireY + 80;
  } else if (shot === 'night') {
    game.state = 'play';
    world.startNight();
    world.phaseT = 20;
    for (const w of world.wolves) { w.state = 'hunt'; w.stalkT = 0; }
    game.fire = 4;
    game.gear.spear = true;
    game.gear.torch = true;
    game.inv.wood = 5;
    game.player.x = world.fireX + 120;
    game.player.y = world.fireY + 100;
  }
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  keys[e.key.toLowerCase()] = true;
  sounds.unlock();
  if (game.state === 'menu' && (e.key === 'Enter' || e.key === ' ')) startGame();
  else if (game.state === 'play') {
    if (e.key.toLowerCase() === 'e') interact();
    if (e.key === ' ') swing();
    if (e.key.toLowerCase() === 'f') feedFire();
    if (e.key.toLowerCase() === 'r') eat();
    if (e.key.toLowerCase() === 'h') usePoultice();
    if (e.key.toLowerCase() === 'b') rest();
    const craft = CRAFT.find((c) => c.key === e.key);
    if (craft) tryCraft(craft);
  } else if ((game.state === 'over' || game.state === 'won') && e.key === 'Enter') {
    location.reload();
  }
});

addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('click', (e) => {
  sounds.unlock();
  if (game.state !== 'menu') return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * VW;
  const y = ((e.clientY - r.top) / r.height) * VH;
  if (x > 480 && x < 800 && y > 348 && y < 412) startGame();
});

canvas.addEventListener('mousemove', (e) => {
  if (game.state !== 'menu') return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * VW;
  const y = ((e.clientY - r.top) / r.height) * VH;
  game.hoverButton = x > 480 && x < 800 && y > 348 && y < 412;
});

// ---- actions ---------------------------------------------------------------

function tryCraft(c) {
  const p = game.player;
  const owned = c.key === '5' ? false : (c.key === '1' ? game.gear.spear : c.key === '2' ? game.gear.torch : c.key === '3' ? game.gear.bedroll : game.gear.coat);
  if (owned) { toast(`Already have a ${c.name}.`); return; }
  if (!canAfford(c.cost)) { toast(`Need ${costText(c.cost)} to craft a ${c.name}.`); return; }
  pay(c.cost);
  c.make();
  game.crafted += 1;
  sounds.craft();
  floater(p.x, p.y - 34, `Crafted ${c.name}!`, '#9fe08a');
}

function interact() {
  const p = game.player;
  const nearFire = World.dist(p.x, p.y, world.fireX, world.fireY) < 120;
  if (nearFire && game.inv.rawMeat > 0) {
    game.inv.rawMeat -= 1;
    game.inv.cooked += 1;
    sounds.stoke();
    floater(p.x, p.y - 34, 'Cooked meat', '#ffb36b');
    return;
  }
  const tree = world.nearest(world.trees, p.x, p.y, 78);
  const stone = world.nearest(world.stones, p.x, p.y, 70);
  const bush = world.nearest(world.bushes.filter((b) => b.berries > 0), p.x, p.y, 70);
  const branch = world.nearest(world.branches, p.x, p.y, 66);
  const cands = [
    tree && { d: World.dist(p.x, p.y, tree.x, tree.y), run: () => {
      tree.chops -= 1;
      game.inv.wood += 2;
      sounds.chopWood();
      burst(tree.x, tree.y - 10, '#c9a35f', 6);
      floater(tree.x, tree.y - 30, '+2 wood', '#e8c87a');
      if (tree.chops <= 0) world.trees.splice(world.trees.indexOf(tree), 1);
    } },
    stone && { d: World.dist(p.x, p.y, stone.x, stone.y), run: () => {
      stone.amount -= 1;
      game.inv.stone += 1;
      sounds.gather();
      floater(stone.x, stone.y - 24, '+1 stone', '#cfd4da');
      if (stone.amount <= 0) world.stones.splice(world.stones.indexOf(stone), 1);
    } },
    bush && { d: World.dist(p.x, p.y, bush.x, bush.y), run: () => {
      const n = bush.berries;
      bush.berries = 0;
      game.inv.berries += n;
      sounds.gather();
      floater(bush.x, bush.y - 28, `+${n} berries`, '#e08ab0');
    } },
    branch && { d: World.dist(p.x, p.y, branch.x, branch.y), run: () => {
      game.inv.wood += 2;
      sounds.chopWood();
      floater(branch.x, branch.y - 20, '+2 wood', '#e8c87a');
      world.branches.splice(world.branches.indexOf(branch), 1);
    } },
  ].filter(Boolean).sort((a, b) => a.d - b.d);
  if (cands.length > 0) { cands[0].run(); return; }
  toast(nearFire ? 'Feed the fire with F, or cook meat with E.' : 'Nothing to gather here — look for trees, rocks, bushes and branches.');
}

function swing() {
  const p = game.player;
  sounds.swing();
  const range = game.gear.spear ? 96 : 58;
  const arc = Math.PI * 0.75;
  const hit = (e, ex, ey, r) => {
    const d = World.dist(p.x, p.y, ex, ey);
    if (d > range + r) return false;
    const a = Math.atan2(ey - p.y, ex - p.x);
    let diff = Math.abs(a - (p.face > 0 ? 0 : Math.PI));
    if (diff > Math.PI) diff = TAU - diff;
    return diff < arc;
  };
  let struck = false;
  for (let i = world.rabbits.length - 1; i >= 0; i--) {
    const r = world.rabbits[i];
    if (hit(r, r.x, r.y, 10)) {
      world.rabbits.splice(i, 1);
      game.inv.rawMeat += 1;
      game.inv.pelt += 1;
      game.kills += 1;
      sounds.thud();
      burst(r.x, r.y, '#e8e0d0', 8);
      floater(r.x, r.y - 20, '+1 meat, +1 pelt', '#f0d9a0');
      struck = true;
    }
  }
  for (let i = world.wolves.length - 1; i >= 0; i--) {
    const w = world.wolves[i];
    if (!game.gear.spear) continue;
    if (hit(w, w.x, w.y, 16)) {
      w.hp -= 1;
      sounds.yelp();
      burst(w.x, w.y, '#ff6b5e', 8);
      floater(w.x, w.y - 26, w.hp <= 0 ? 'Wolf down!' : 'Hit!', '#ff9d8a');
      if (w.hp <= 0) {
        world.wolves.splice(i, 1);
        game.inv.pelt += 1;
        game.kills += 1;
        game.wolvesSlain += 1;
        floater(w.x, w.y - 40, '+1 pelt', '#f0d9a0');
      } else {
        w.x += (w.x - p.x) * 0.25;
        w.y += (w.y - p.y) * 0.25;
      }
      struck = true;
    }
  }
  const deer = world.deer;
  if (deer && game.gear.spear && hit(deer, deer.x, deer.y, 30)) {
    deer.hp -= 1;
    sounds.yelp();
    burst(deer.x, deer.y - 30, '#c9a0e8', 10);
    if (deer.hp <= 0) {
      world.deer = null;
      game.inv.pelt += 3;
      game.inv.rawMeat += 2;
      game.kills += 1;
      floater(deer.x, deer.y - 50, 'The Deer falls. +3 pelt, +2 meat', '#d9b8f0');
    } else {
      floater(deer.x, deer.y - 50, 'The Deer staggers!', '#d9b8f0');
      deer.state = 'recover';
      deer.warnT = 2;
    }
    struck = true;
  }
  if (!struck && !game.gear.spear) {
    for (const w of world.wolves) {
      if (World.dist(p.x, p.y, w.x, w.y) < 70) {
        w.x += (w.x - p.x) * 0.3;
        w.y += (w.y - p.y) * 0.3;
        w.state = 'stalk';
        w.stalkT = 2;
      }
    }
  }
}

function feedFire() {
  const p = game.player;
  if (World.dist(p.x, p.y, world.fireX, world.fireY) > 130) { toast('Stand by the campfire to feed it.'); return; }
  if (game.inv.wood < 1) { toast('No wood — chop a tree or gather branches.'); return; }
  if (game.fire >= 5) { toast('The fire already burns at its brightest.'); return; }
  game.inv.wood -= 1;
  game.fire += 1;
  game.fireT = 0;
  sounds.stoke();
  floater(world.fireX, world.fireY - 46, 'The fire roars higher', '#ffb36b');
}

function eat() {
  const p = game.player;
  if (game.inv.cooked > 0) {
    game.inv.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + 35);
    p.hp = Math.min(100, p.hp + 6);
    sounds.munch();
    floater(p.x, p.y - 34, 'Ate cooked meat (+35 food)', '#ffb36b');
  } else if (game.inv.berries > 0) {
    game.inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + 12);
    sounds.munch();
    floater(p.x, p.y - 34, 'Ate berries (+12 food)', '#e08ab0');
  } else {
    toast('Nothing to eat — gather berries or hunt rabbits.');
  }
}

function usePoultice() {
  const p = game.player;
  if (game.inv.poultice < 1) { toast('No poultice — craft one with 5 (2 berries).'); return; }
  if (p.hp >= 100) { toast('Already at full health.'); return; }
  game.inv.poultice -= 1;
  p.hp = Math.min(100, p.hp + 30);
  sounds.craft();
  floater(p.x, p.y - 34, '+30 health', '#9fe08a');
}

function rest() {
  const p = game.player;
  if (!game.gear.bedroll) { toast('Need a bedroll first — craft one with 3.'); return; }
  if (World.dist(p.x, p.y, world.fireX, world.fireY) > 130) { toast('Rest by the campfire.'); return; }
  if (game.restedNight === world.day && world.phase === 'night') { toast('Already rested tonight.'); return; }
  if (world.phase !== 'night') { toast('Rest is for the night hours.'); return; }
  game.restedNight = world.day;
  p.hp = Math.min(100, p.hp + 25);
  p.warmth = Math.min(100, p.warmth + 20);
  sounds.sunrise();
  floater(p.x, p.y - 34, 'Rested by the fire (+25 health)', '#9fe08a');
}

function hurt(amount, sx, sy) {
  const p = game.player;
  p.hp -= amount;
  sounds.hurt();
  burst(p.x, p.y - 10, '#ff5e4d', 12);
  shake(7, 0.35);
  floater(p.x, p.y - 40, `-${amount}`, '#ff7a6b');
  if (sx !== undefined) {
    const d = Math.hypot(p.x - sx, p.y - sy) || 1;
    p.x += ((p.x - sx) / d) * 46;
    p.y += ((p.y - sy) / d) * 46;
  }
  if (p.hp <= 0) {
    p.hp = 0;
    game.state = 'over';
    sounds.growl();
  }
}

// ---- update ----------------------------------------------------------------

function update(dt) {
  const p = game.player;
  game.time += dt;
  if (game.shakeT > 0) game.shakeT -= dt;
  if (game.toastT > 0) game.toastT -= dt;

  // Movement.
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) {
    mx /= mag;
    my /= mag;
    p.face = mx !== 0 ? Math.sign(mx) : p.face;
    p.moving = true;
  } else p.moving = false;
  const speed = 235;
  p.x = Math.max(30, Math.min(world.w - 30, p.x + mx * speed * dt));
  p.y = Math.max(30, Math.min(world.h - 30, p.y + my * speed * dt));
  // Trees block movement.
  for (const t of world.trees) {
    const d = World.dist(p.x, p.y, t.x, t.y);
    if (d < t.r + 14 && d > 0) {
      p.x = t.x + ((p.x - t.x) / d) * (t.r + 14);
      p.y = t.y + ((p.y - t.y) / d) * (t.r + 14);
    }
  }

  // Fire: burns down over time, faster at night and in the rain.
  const drain = world.rain ? 11 : world.phase === 'night' ? 17 : 26;
  game.fireT += dt;
  if (game.fireT >= drain) {
    game.fireT = 0;
    if (game.fire > 0) game.fire -= 1;
  }

  // Hunger, warmth, recovery.
  const nearFire = World.dist(p.x, p.y, world.fireX, world.fireY) < 200 + game.fire * 30;
  p.hunger = Math.max(0, p.hunger - 0.65 * dt);
  if (nearFire) p.warmth = Math.min(100, p.warmth + 15 * dt);
  else if (world.phase === 'night' || world.rain) p.warmth = Math.max(0, p.warmth - (game.gear.coat ? 2 : 4.2) * dt);
  else p.warmth = Math.max(0, p.warmth - 0.7 * dt);
  if (p.hunger <= 0) p.hp -= 4 * dt;
  if (p.warmth <= 0) p.hp -= 5 * dt;
  if (game.fire === 0 && world.phase === 'night') p.hp -= 2 * dt;
  if (p.hunger > 30 && p.warmth > 30 && nearFire) p.hp = Math.min(100, p.hp + 1.2 * dt);
  if (p.hp <= 0) {
    p.hp = 0;
    game.state = 'over';
    sounds.growl();
  }

  // World events.
  const events = world.update(dt, p.x, p.y, game.fire, game.gear.torch);
  for (const ev of events) {
    if (ev.type === 'wolf-bite') hurt(12, ev.wolf.x, ev.wolf.y);
    else if (ev.type === 'deer-warn') { sounds.growl(); toast('The Deer has noticed you. Back away — or stand your ground.'); }
    else if (ev.type === 'deer-charge') { sounds.snarl(); shake(5, 0.3); }
    else if (ev.type === 'deer-hit') hurt(26, ev.deer.x, ev.deer.y);
    else if (ev.type === 'night-over') {
      if (world.day >= 3) {
        game.state = 'won';
        sounds.triumph();
      } else {
        world.startDay(world.day + 1);
        p.hp = Math.min(100, p.hp + 10);
        sounds.sunrise();
        toast(`Dawn of day ${world.day} — the fire held. ${3 - world.day + 1} night${world.day === 3 ? '' : 's'} to go.`);
      }
    }
  }

  // Floaters and sparks.
  for (let i = game.floaters.length - 1; i >= 0; i--) {
    const f = game.floaters[i];
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) game.floaters.splice(i, 1);
  }
  for (let i = game.sparks.length - 1; i >= 0; i--) {
    const s = game.sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 160 * dt;
    s.life -= dt;
    if (s.life <= 0) game.sparks.splice(i, 1);
  }

  // Camera follows the player.
  const tx = Math.max(0, Math.min(world.w - VW, p.x - VW / 2));
  const ty = Math.max(0, Math.min(world.h - VH, p.y - VH / 2));
  game.camX += (tx - game.camX) * Math.min(1, 8 * dt);
  game.camY += (ty - game.camY) * Math.min(1, 8 * dt);
}

// ---- rendering ---------------------------------------------------------------

const tufts = [];
for (let i = 0; i < 260; i++) {
  tufts.push({ x: Math.random() * world.w, y: Math.random() * world.h, s: 2 + Math.random() * 4, c: Math.random() < 0.5 ? '#2c4426' : '#243d20' });
}
const dirtPatches = [];
for (let i = 0; i < 46; i++) {
  dirtPatches.push({ x: world.fireX + (Math.random() - 0.5) * 700, y: world.fireY + (Math.random() - 0.5) * 520, r: 26 + Math.random() * 60 });
}

function drawTree(t) {
  const sway = Math.sin(game.time * 0.9 + t.sway) * 3;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(t.x - 4, t.y - 6, 8, 22);
  if (t.pine) {
    ctx.fillStyle = '#1e3a1c';
    for (let i = 0; i < 3; i++) {
      const w = t.r * 2 - i * 11;
      const y = t.y - 8 - i * 16;
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2 + sway * (i + 1) * 0.3, y);
      ctx.lineTo(t.x + sway * (i + 1) * 0.3, y - 26);
      ctx.lineTo(t.x + w / 2 + sway * (i + 1) * 0.3, y);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2c4d22';
    ctx.beginPath();
    ctx.arc(t.x + sway, t.y - 26, t.r + 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3a6128';
    ctx.beginPath();
    ctx.arc(t.x - 8 + sway, t.y - 34, t.r * 0.55, 0, TAU);
    ctx.fill();
  }
}

function drawPlayer(p) {
  const bob = p.moving ? Math.sin(game.time * 11) * 2 : 0;
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 15, 6, 0, 0, TAU);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#8a6b42';
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y + 14);
  ctx.quadraticCurveTo(p.x - 14, p.y - 8 + bob, p.x, p.y - 12 + bob);
  ctx.quadraticCurveTo(p.x + 14, p.y - 8 + bob, p.x + 12, p.y + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#6d4f2e';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3, p.y - 13 + bob, 5.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 5, p.y - 14 + bob, 1.3, 0, TAU);
  ctx.fill();
  // Spear in hand.
  if (game.gear.spear) {
    ctx.strokeStyle = '#8a6f4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + p.face * 10, p.y + 8);
    ctx.lineTo(p.x + p.face * 16, p.y - 30 + bob);
    ctx.stroke();
    ctx.fillStyle = '#d7dde2';
    ctx.beginPath();
    ctx.moveTo(p.x + p.face * 16, p.y - 32 + bob);
    ctx.lineTo(p.x + p.face * 12, p.y - 22 + bob);
    ctx.lineTo(p.x + p.face * 20, p.y - 22 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Torch glow handled in the light pass; the torch itself:
  if (game.gear.torch) {
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.arc(p.x - p.face * 12, p.y - 6 + bob, 4, 0, TAU);
    ctx.fill();
  }
}

function drawRabbit(r) {
  const hop = Math.sin(r.hop) * 3;
  ctx.fillStyle = '#b09a7a';
  ctx.beginPath();
  ctx.ellipse(r.x, r.y - 4 - hop, 11, 8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r.x - 7, r.y - 12 - hop, 3, 7, -0.3, 0, TAU);
  ctx.ellipse(r.x - 2, r.y - 13 - hop, 3, 7, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(r.x + 8, r.y - 6 - hop, 1.4, 0, TAU);
  ctx.fill();
}

function drawWolf(w) {
  const run = w.state === 'hunt' ? Math.sin(game.time * 14) * 2 : 0;
  ctx.fillStyle = '#3a3f46';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y - 8 + run, 20, 11, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x - 18, w.y - 10 + run);
  ctx.lineTo(w.x - 30, w.y - 16 + run);
  ctx.lineTo(w.x - 28, w.y - 6 + run);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + 16, w.y - 14 + run, 8, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 11, w.y - 20 + run);
  ctx.lineTo(w.x + 13, w.y - 27 + run);
  ctx.lineTo(w.x + 17, w.y - 20 + run);
  ctx.closePath();
  ctx.moveTo(w.x + 18, w.y - 20 + run);
  ctx.lineTo(w.x + 20, w.y - 27 + run);
  ctx.lineTo(w.x + 24, w.y - 20 + run);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = world.phase === 'night' ? '#ffd34d' : '#c9a86a';
  ctx.beginPath();
  ctx.arc(w.x + 19, w.y - 15 + run, 1.8, 0, TAU);
  ctx.fill();
}

function drawDeer(d) {
  const watch = d.state === 'watch';
  ctx.fillStyle = '#4d3a28';
  ctx.beginPath();
  ctx.ellipse(d.x, d.y - 16, 26, 15, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4d3a28';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(d.x - 18, d.y - 8);
  ctx.lineTo(d.x - 20, d.y + 14);
  ctx.moveTo(d.x + 18, d.y - 8);
  ctx.lineTo(d.x + 20, d.y + 14);
  ctx.stroke();
  // Long neck and head, turned toward the player.
  const a = Math.atan2(game.player.y - d.y, game.player.x - d.x);
  const hx = d.x + Math.cos(a) * 26;
  const hy = d.y - 34 + Math.sin(a) * 4;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(d.x, d.y - 24);
  ctx.quadraticCurveTo(d.x + Math.cos(a) * 14, d.y - 40, hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#5d4832';
  ctx.beginPath();
  ctx.ellipse(hx, hy, 9, 6, a, 0, TAU);
  ctx.fill();
  // Antlers.
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx - 4, hy - 4);
  ctx.lineTo(hx - 12, hy - 20);
  ctx.moveTo(hx - 12, hy - 20);
  ctx.lineTo(hx - 18, hy - 16);
  ctx.moveTo(hx - 12, hy - 20);
  ctx.lineTo(hx - 8, hy - 26);
  ctx.moveTo(hx + 4, hy - 4);
  ctx.lineTo(hx + 12, hy - 20);
  ctx.moveTo(hx + 12, hy - 20);
  ctx.lineTo(hx + 18, hy - 16);
  ctx.moveTo(hx + 12, hy - 20);
  ctx.lineTo(hx + 8, hy - 26);
  ctx.stroke();
  // Eyes: two pale glows, always watching.
  ctx.fillStyle = watch ? '#e8f0ff' : '#ff5e4d';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(a) * 6 - 2, hy - 2, 2.2, 0, TAU);
  ctx.arc(hx + Math.cos(a) * 6 + 2, hy - 2, 2.2, 0, TAU);
  ctx.fill();
  if (d.state === 'warn') {
    ctx.fillStyle = '#ff5e4d';
    ctx.font = 'bold 15px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText('!', d.x, d.y - 62);
  }
}

function drawFire() {
  const fx = world.fireX;
  const fy = world.fireY;
  const flick = Math.sin(game.time * 9) * 2 + Math.sin(game.time * 23) * 1.2;
  // Stone ring.
  ctx.fillStyle = '#6f6f74';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    ctx.beginPath();
    ctx.arc(fx + Math.cos(a) * 30, fy + Math.sin(a) * 22, 7, 0, TAU);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(fx - 18, fy + 8);
  ctx.lineTo(fx + 18, fy - 6);
  ctx.moveTo(fx + 18, fy + 8);
  ctx.lineTo(fx - 18, fy - 6);
  ctx.stroke();
  if (game.fire <= 0) return;
  const h = 14 + game.fire * 9 + flick;
  const g = ctx.createRadialGradient(fx, fy - 8, 4, fx, fy - 8, 60 + game.fire * 12);
  g.addColorStop(0, 'rgba(255, 214, 110, 0.95)');
  g.addColorStop(0.45, 'rgba(255, 140, 50, 0.55)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(fx, fy - 8, 60 + game.fire * 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff7a26';
  ctx.beginPath();
  ctx.moveTo(fx - 13, fy + 4);
  ctx.quadraticCurveTo(fx - 12, fy - h * 0.7, fx, fy - h);
  ctx.quadraticCurveTo(fx + 12, fy - h * 0.7, fx + 13, fy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.moveTo(fx - 7, fy + 4);
  ctx.quadraticCurveTo(fx - 6, fy - h * 0.45, fx, fy - h * 0.62);
  ctx.quadraticCurveTo(fx + 6, fy - h * 0.45, fx + 7, fy + 4);
  ctx.closePath();
  ctx.fill();
  // Embers.
  for (const e of world.embers) {
    ctx.fillStyle = `rgba(255, ${140 + Math.floor(e.life * 60)}, 40, ${Math.min(1, e.life)})`;
    ctx.fillRect(e.x, e.y, 2.5, 2.5);
  }
}

function drawWorld() {
  const p = game.player;
  const shX = game.shakeT > 0 ? (Math.random() - 0.5) * game.shakeMag : 0;
  const shY = game.shakeT > 0 ? (Math.random() - 0.5) * game.shakeMag : 0;
  const camX = Math.round(game.camX + shX);
  const camY = Math.round(game.camY + shY);
  ctx.save();
  ctx.translate(-camX, -camY);

  // Ground.
  ctx.fillStyle = '#223a1c';
  ctx.fillRect(camX - 20, camY - 20, VW + 40, VH + 40);
  ctx.fillStyle = '#1d3319';
  for (const d of dirtPatches) {
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#2a4a22';
  for (const t of tufts) {
    if (t.x < camX - 10 || t.x > camX + VW + 10 || t.y < camY - 10 || t.y > camY + VH + 10) continue;
    ctx.fillRect(t.x, t.y, t.s, 2);
  }
  // Clearing around the fire.
  ctx.fillStyle = '#3a2f1d';
  ctx.beginPath();
  ctx.ellipse(world.fireX, world.fireY, 210, 160, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#433723';
  ctx.beginPath();
  ctx.ellipse(world.fireX, world.fireY, 150, 112, 0, 0, TAU);
  ctx.fill();

  // Stones, bushes, branches.
  for (const s of world.stones) {
    ctx.fillStyle = '#7d838c';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.arc(s.x - 3, s.y - 4, s.r * 0.5, 0, TAU);
    ctx.fill();
  }
  for (const b of world.bushes) {
    ctx.fillStyle = '#2e5226';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3c6b2f';
    ctx.beginPath();
    ctx.arc(b.x - 6, b.y - 5, b.r * 0.55, 0, TAU);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#d1477e';
      for (let i = 0; i < b.berries; i++) {
        const a = (i / 3) * TAU + 0.5;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 9, b.y + Math.sin(a) * 7 - 2, 3.2, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (const b of world.branches) {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y + 4);
    ctx.lineTo(b.x + 8, b.y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y - 5);
    ctx.lineTo(b.x + 7, b.y + 6);
    ctx.stroke();
  }

  // Fire before the depth-sorted actors.
  drawFire();

  // Depth-sorted: trees, animals, player.
  const actors = [];
  for (const t of world.trees) actors.push({ y: t.y, draw: () => drawTree(t) });
  for (const r of world.rabbits) actors.push({ y: r.y, draw: () => drawRabbit(r) });
  for (const w of world.wolves) actors.push({ y: w.y, draw: () => drawWolf(w) });
  if (world.deer) actors.push({ y: world.deer.y, draw: () => drawDeer(world.deer) });
  actors.push({ y: p.y, draw: () => drawPlayer(p) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // Sparks and floaters.
  for (const s of game.sparks) {
    ctx.globalAlpha = Math.max(0, s.life * 2);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia';
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Night darkness + firelight.
  const bright = world.brightness();
  if (bright < 1) {
    ctx.fillStyle = `rgba(6, 8, 26, ${(1 - bright) * 0.78})`;
    ctx.fillRect(camX - 20, camY - 20, VW + 40, VH + 40);
    const glow = (x, y, r, a) => {
      const g = ctx.createRadialGradient(x, y, 6, x, y, r);
      g.addColorStop(0, `rgba(255, 170, 70, ${a})`);
      g.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    };
    if (game.fire > 0) glow(world.fireX, world.fireY - 6, 190 + game.fire * 52, 0.5);
    if (game.gear.torch) glow(p.x, p.y - 8, 150, 0.34);
  }

  // Rain.
  if (world.rain) {
    ctx.strokeStyle = 'rgba(170, 200, 235, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of world.drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 5, d.y + 16);
    }
    ctx.stroke();
  }

  // Vignette.
  const v = ctx.createRadialGradient(camX + VW / 2, camY + VH / 2, VH * 0.42, camX + VW / 2, camY + VH / 2, VH * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(camX - 20, camY - 20, VW + 40, VH + 40);

  ctx.restore();
}

// ---- HUD and screens ---------------------------------------------------------

function bar(x, y, w, label, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, 14);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), 12);
  ctx.fillStyle = '#f0ead8';
  ctx.font = '11px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 24);
}

function drawHud() {
  const p = game.player;
  ctx.textAlign = 'left';
  // Day, phase and objective.
  const phaseName = world.phase === 'day' ? 'Day' : world.phase === 'dusk' ? 'Dusk' : world.phase === 'night' ? 'Night' : 'Dawn';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(14, 12, 330, 56);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 19px Georgia';
  ctx.fillText(`Day ${world.day} — ${phaseName}${world.rain ? ' · rain' : ''}`, 24, 34);
  ctx.fillStyle = '#d6ddc2';
  ctx.font = '13px Georgia';
  const obj = game.state === 'play'
    ? (world.phase === 'night' ? 'Survive the night — the fire is your life.' : 'Gather wood, stone and food before dark.')
    : '';
  ctx.fillText(obj, 24, 54);

  // Bars.
  bar(16, 84, 190, `Health ${Math.ceil(p.hp)}`, p.hp / 100, '#c94f43');
  bar(16, 116, 190, `Food ${Math.ceil(p.hunger)}`, p.hunger / 100, '#d99a3c');
  bar(16, 148, 190, `Warmth ${Math.ceil(p.warmth)}`, p.warmth / 100, '#4f9ec9');

  // Fire level.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(16, 178, 190, 40);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px Georgia';
  ctx.fillText('Campfire', 24, 196);
  for (let i = 0; i < 5; i++) {
    ctx.font = '17px Georgia';
    ctx.fillStyle = i < game.fire ? '#ff9d3c' : '#4a4a4a';
    ctx.fillText('▲', 24 + i * 24, 214);
  }
  if (game.fire === 0) {
    ctx.fillStyle = '#ff7a6b';
    ctx.font = 'bold 13px Georgia';
    ctx.fillText('THE FIRE IS OUT!', 104, 214);
  }

  // Inventory.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(16, VH - 96, 400, 82);
  ctx.fillStyle = '#f0ead8';
  ctx.font = '14px Georgia';
  const inv = game.inv;
  ctx.fillText(`Wood ${inv.wood}   Stone ${inv.stone}   Berries ${inv.berries}   Meat ${inv.rawMeat}   Cooked ${inv.cooked}`, 26, VH - 70);
  ctx.fillText(`Pelt ${inv.pelt}   Poultice ${inv.poultice}   Spear ${game.gear.spear ? '✓' : '—'}   Torch ${game.gear.torch ? '✓' : '—'}`, 26, VH - 48);
  ctx.fillStyle = '#a9b694';
  ctx.font = '12px Georgia';
  ctx.fillText('1 Spear  2 Torch  3 Bedroll  4 Coat  5 Poultice   ·   E gather · F feed fire · R eat · H heal · B rest', 26, VH - 26);

  // Crafting costs.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(VW - 330, VH - 96, 316, 82);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px Georgia';
  ctx.fillText('Craft', VW - 320, VH - 70);
  ctx.fillStyle = '#d6ddc2';
  ctx.font = '12px Georgia';
  CRAFT.forEach((c, i) => {
    ctx.fillText(`${c.key} ${c.name} — ${costText(c.cost)}`, VW - 320, VH - 50 + i * 14);
  });

  // Minimap.
  const mw = 168;
  const mh = 116;
  const mx = VW - mw - 14;
  const my = 14;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
  ctx.fillStyle = '#1d3319';
  ctx.fillRect(mx, my, mw, mh);
  const sx = mw / world.w;
  const sy = mh / world.h;
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.arc(mx + world.fireX * sx, my + world.fireY * sy, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f0ead8';
  ctx.fillRect(mx + p.x * sx - 2, my + p.y * sy - 2, 4, 4);
  ctx.fillStyle = '#ff5e4d';
  for (const w of world.wolves) ctx.fillRect(mx + w.x * sx - 2, my + w.y * sy - 2, 4, 4);
  if (world.deer) {
    ctx.fillStyle = '#c9a0e8';
    ctx.fillRect(mx + world.deer.x * sx - 2, my + world.deer.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = '#b09a7a';
  for (const r of world.rabbits) ctx.fillRect(mx + r.x * sx - 1.5, my + r.y * sy - 1.5, 3, 3);
  ctx.strokeStyle = 'rgba(240,234,216,0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + game.camX * sx, my + game.camY * sy, VW * sx, VH * sy);

  // Toast.
  if (game.toastT > 0) {
    ctx.globalAlpha = Math.min(1, game.toastT);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(game.toast).width + 28;
    ctx.fillRect(VW / 2 - w / 2, 76, w, 30);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '14px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, VW / 2, 96);
    ctx.globalAlpha = 1;
  }
}

function drawMenu() {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#0a120a');
  g.addColorStop(0.6, '#14220f');
  g.addColorStop(1, '#060a06');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  // A distant fire glow and treeline silhouettes.
  const fg = ctx.createRadialGradient(640, 470, 10, 640, 470, 320);
  fg.addColorStop(0, 'rgba(255, 150, 50, 0.5)');
  fg.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = '#0d180c';
  for (let i = 0; i < 22; i++) {
    const x = i * 62 + 20;
    const h = 150 + ((i * 37) % 120);
    ctx.beginPath();
    ctx.moveTo(x - 34, VH);
    ctx.lineTo(x, VH - h);
    ctx.lineTo(x + 34, VH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb36b';
  ctx.font = '15px Georgia';
  ctx.fillText('— A HOMAGE TO 99 NIGHTS IN THE FOREST —', VW / 2, 128);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 74px Georgia';
  ctx.fillText('EMBERFALL', VW / 2, 208);
  ctx.fillStyle = '#d6ddc2';
  ctx.font = '20px Georgia';
  ctx.fillText('Three nights. One fire. Something watches from the trees.', VW / 2, 248);
  ctx.font = '15px Georgia';
  ctx.fillStyle = '#a9b694';
  ctx.fillText('Gather wood, stone and berries by day. Feed the fire. Craft a spear,', VW / 2, 292);
  ctx.fillText('a torch, a bedroll, a pelt coat, a poultice. Hunt rabbits. Cook meat.', VW / 2, 314);
  ctx.fillText('When night falls the wolves come — and the Deer is always watching.', VW / 2, 336);
  const hover = game.hoverButton;
  ctx.fillStyle = hover ? '#ff9d3c' : '#e07f2e';
  ctx.fillRect(480, 348, 320, 64);
  ctx.fillStyle = '#1c1410';
  ctx.font = 'bold 24px Georgia';
  ctx.fillText('SURVIVE THE NIGHT', VW / 2, 388);
  ctx.fillStyle = '#a9b694';
  ctx.font = '14px Georgia';
  ctx.fillText('WASD move · E gather · Space swing spear · F feed fire · R eat · H poultice · B rest · 1–5 craft', VW / 2, 452);
  ctx.fillText('Click SURVIVE or press Enter. Sound on for the full forest.', VW / 2, 476);
}

function drawEnd(won) {
  ctx.fillStyle = won ? 'rgba(10, 26, 12, 0.82)' : 'rgba(16, 6, 6, 0.82)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 52px Georgia';
  ctx.fillText(won ? 'DAWN BREAKS' : 'THE FOREST KEEPS YOU', VW / 2, 260);
  ctx.fillStyle = '#d6ddc2';
  ctx.font = '20px Georgia';
  ctx.fillText(
    won ? 'You survived all three nights. The fire never died — and neither did you.'
      : `You fell on day ${world.day}, ${world.phase}. The fire burns on without you.`,
    VW / 2, 306,
  );
  ctx.font = '16px Georgia';
  ctx.fillText(`Nights survived: ${won ? 3 : world.day - 1} · Animals taken: ${game.kills} · Wolves slain: ${game.wolvesSlain} · Items crafted: ${game.crafted}`, VW / 2, 352);
  ctx.fillStyle = '#a9b694';
  ctx.font = '15px Georgia';
  ctx.fillText('Press Enter to try again.', VW / 2, 402);
}

// ---- main loop ---------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state === 'play') update(dt);
  ctx.clearRect(0, 0, VW, VH);
  if (game.state === 'menu') {
    drawMenu();
  } else {
    drawWorld();
    drawHud();
    if (game.state === 'over') drawEnd(false);
    if (game.state === 'won') drawEnd(true);
  }
  requestAnimationFrame(frame);
}

beginShotScene();
if (shot === 'menu') game.state = 'menu';
requestAnimationFrame(frame);
