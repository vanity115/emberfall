// world.js — the forest itself: terrain, resources, animals, weather and the
// day/night clock. It owns positions and movement; main.js owns the rules
// (gathering, combat, crafting) and calls back into it.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;

export class World {
  constructor(seed = 20261130) {
    this.rng = makeRng(seed);
    this.w = 2600;
    this.h = 1900;
    this.fireX = this.w / 2;
    this.fireY = this.h / 2;
    this.day = 1;
    this.phase = 'day';
    this.phaseT = 0;
    this.rain = false;
    this.trees = [];
    this.stones = [];
    this.bushes = [];
    this.branches = [];
    this.rabbits = [];
    this.wolves = [];
    this.deer = null;
    this.drops = [];
    this.embers = [];
    this.scatter();
  }

  get dayLength() { return 60; }
  get duskLength() { return 12; }
  get nightLength() { return 48; }

  rand(a, b) { return a + this.rng() * (b - a); }

  clearOfFire(x, y, r) {
    const dx = x - this.fireX;
    const dy = y - this.fireY;
    return dx * dx + dy * dy > r * r;
  }

  scatter() {
    const rng = this.rng;
    for (let i = 0; i < 130; i++) {
      const x = this.rand(70, this.w - 70);
      const y = this.rand(70, this.h - 70);
      if (!this.clearOfFire(x, y, 240)) continue;
      this.trees.push({ x, y, r: this.rand(16, 26), pine: rng() < 0.62, chops: 3, sway: this.rand(0, TAU) });
    }
    for (let i = 0; i < 26; i++) {
      const x = this.rand(80, this.w - 80);
      const y = this.rand(80, this.h - 80);
      if (!this.clearOfFire(x, y, 200)) continue;
      this.stones.push({ x, y, r: this.rand(12, 20), amount: 2 + Math.floor(rng() * 2) });
    }
    for (let i = 0; i < 18; i++) {
      const x = this.rand(90, this.w - 90);
      const y = this.rand(90, this.h - 90);
      if (!this.clearOfFire(x, y, 210)) continue;
      this.bushes.push({ x, y, r: 20, berries: 3, regrow: 0 });
    }
    for (let i = 0; i < 26; i++) {
      const x = this.rand(90, this.w - 90);
      const y = this.rand(90, this.h - 90);
      if (!this.clearOfFire(x, y, 190)) continue;
      this.branches.push({ x, y, r: 9 });
    }
    for (let i = 0; i < 7; i++) this.spawnRabbit();
  }

  spawnRabbit() {
    const x = this.rand(120, this.w - 120);
    const y = this.rand(120, this.h - 120);
    this.rabbits.push({ x, y, vx: 0, vy: 0, dir: this.rand(0, TAU), idle: this.rand(0, 2), hp: 1, hop: 0 });
  }

  startDay(day) {
    this.day = day;
    this.phase = 'day';
    this.phaseT = 0;
    this.rain = false;
    this.wolves = [];
    this.deer = null;
    for (const b of this.bushes) {
      if (b.berries < 3) {
        b.regrow += 1;
        if (b.regrow >= 1) { b.berries = 3; b.regrow = 0; }
      }
    }
    for (let i = this.rabbits.length; i < 7; i++) this.spawnRabbit();
  }

  startDusk() {
    this.phase = 'dusk';
    this.phaseT = 0;
  }

  startNight() {
    this.phase = 'night';
    this.phaseT = 0;
    this.rain = this.day >= 2 && this.rng() < (this.day === 2 ? 0.6 : 0.85);
    const count = 2 + this.day;
    for (let i = 0; i < count; i++) {
      const a = this.rand(0, TAU);
      const d = this.rand(760, 980);
      this.wolves.push({
        x: this.fireX + Math.cos(a) * d,
        y: this.fireY + Math.sin(a) * d,
        hp: 2, biteCd: 0, state: 'stalk', stalkT: this.rand(1, 3),
      });
    }
    if (this.day >= 2 && !this.deer) {
      const a = this.rand(0, TAU);
      this.deer = {
        x: this.fireX + Math.cos(a) * 620,
        y: this.fireY + Math.sin(a) * 620,
        hp: 3, state: 'watch', warnT: 0, cx: 0, cy: 0, chargeT: 0,
      };
    }
  }

  // How bright the world is, 0 (deep night) to 1 (midday), for the light overlay.
  brightness() {
    if (this.phase === 'day') return 1;
    if (this.phase === 'dusk') return 1 - (this.phaseT / this.duskLength) * 0.62;
    if (this.phase === 'night') return this.rain ? 0.16 : 0.24;
    return 0.5;
  }

  nearest(list, x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const e of list) {
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  static dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  update(dt, px, py, fireLevel, hasTorch) {
    const events = [];
    // Phase clock.
    this.phaseT += dt;
    if (this.phase === 'day' && this.phaseT >= this.dayLength) this.startDusk();
    else if (this.phase === 'dusk' && this.phaseT >= this.duskLength) this.startNight();
    else if (this.phase === 'night' && this.phaseT >= this.nightLength) events.push({ type: 'night-over' });

    // Rain streaks and fire embers.
    if (this.rain) {
      for (let i = 0; i < 3; i++) {
        this.drops.push({ x: px + this.rand(-700, 700), y: py - 380, v: this.rand(520, 760) });
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.v * dt;
      d.x -= d.v * 0.22 * dt;
      if (d.y > py + 420) this.drops.splice(i, 1);
    }
    if (fireLevel > 0 && this.embers.length < 26) {
      this.embers.push({
        x: this.fireX + this.rand(-14, 14), y: this.fireY - 6,
        vx: this.rand(-12, 12), vy: -this.rand(28, 70), life: this.rand(0.5, 1.1),
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.life <= 0) this.embers.splice(i, 1);
    }

    // Rabbits: idle, hop about, flee the player.
    for (const r of this.rabbits) {
      const d = World.dist(r.x, r.y, px, py);
      if (d < 130) {
        const a = Math.atan2(r.y - py, r.x - px);
        r.vx = Math.cos(a) * 150;
        r.vy = Math.sin(a) * 150;
        r.idle = 0.4;
      } else if (r.idle > 0) {
        r.idle -= dt;
        r.vx *= 0.9;
        r.vy *= 0.9;
      } else {
        r.dir += this.rand(-1.4, 1.4) * dt;
        r.vx = Math.cos(r.dir) * 34;
        r.vy = Math.sin(r.dir) * 34;
        if (this.rng() < dt * 0.3) r.idle = this.rand(0.5, 2);
      }
      r.x = Math.max(40, Math.min(this.w - 40, r.x + r.vx * dt));
      r.y = Math.max(40, Math.min(this.h - 40, r.y + r.vy * dt));
      r.hop += dt * (Math.hypot(r.vx, r.vy) > 20 ? 10 : 2);
    }

    // Wolves: stalk the firelight, then close in and bite.
    for (const w of this.wolves) {
      w.biteCd -= dt;
      const dp = World.dist(w.x, w.y, px, py);
      const df = World.dist(w.x, w.y, this.fireX, this.fireY);
      const keepAway = hasTorch ? 170 : 120;
      if (w.state === 'stalk') {
        w.stalkT -= dt;
        const a = Math.atan2(w.y - this.fireY, w.x - this.fireX);
        const orbit = 300 + Math.sin(w.stalkT * 2) * 30;
        const tx = this.fireX + Math.cos(a) * orbit;
        const ty = this.fireY + Math.sin(a) * orbit;
        w.x += (tx - w.x) * 0.4 * dt;
        w.y += (ty - w.y) * 0.4 * dt;
        if (w.stalkT <= 0) w.state = 'hunt';
      } else {
        const speed = 132;
        const a = Math.atan2(py - w.y, px - w.x);
        if (dp > keepAway || df < 240) {
          w.x += Math.cos(a) * speed * dt;
          w.y += Math.sin(a) * speed * dt;
        }
        if (dp < 46 && w.biteCd <= 0) {
          w.biteCd = 1.4;
          events.push({ type: 'wolf-bite', wolf: w });
        }
      }
      w.x = Math.max(30, Math.min(this.w - 30, w.x));
      w.y = Math.max(30, Math.min(this.h - 30, w.y));
    }

    // The Deer: watches from the treeline; come too close and it charges.
    const deer = this.deer;
    if (deer) {
      const dp = World.dist(deer.x, deer.y, px, py);
      if (deer.state === 'watch') {
        if (dp < 280) {
          deer.state = 'warn';
          deer.warnT = 1.1;
          events.push({ type: 'deer-warn' });
        }
      } else if (deer.state === 'warn') {
        deer.warnT -= dt;
        deer.cx = px;
        deer.cy = py;
        if (deer.warnT <= 0) {
          deer.state = 'charge';
          deer.chargeT = 0.85;
          const a = Math.atan2(deer.cy - deer.y, deer.cx - deer.x);
          deer.vx = Math.cos(a);
          deer.vy = Math.sin(a);
          events.push({ type: 'deer-charge' });
        }
      } else if (deer.state === 'charge') {
        deer.chargeT -= dt;
        deer.x += deer.vx * 430 * dt;
        deer.y += deer.vy * 430 * dt;
        if (World.dist(deer.x, deer.y, px, py) < 52) {
          events.push({ type: 'deer-hit', deer });
          deer.state = 'recover';
          deer.warnT = 1.6;
        } else if (deer.chargeT <= 0) {
          deer.state = 'recover';
          deer.warnT = 1.6;
        }
      } else if (deer.state === 'recover') {
        deer.warnT -= dt;
        if (deer.warnT <= 0) {
          const a = Math.atan2(deer.y - this.fireY, deer.x - this.fireX);
          deer.x = this.fireX + Math.cos(a) * 620;
          deer.y = this.fireY + Math.sin(a) * 620;
          deer.state = 'watch';
        }
      }
      deer.x = Math.max(30, Math.min(this.w - 30, deer.x));
      deer.y = Math.max(30, Math.min(this.h - 30, deer.y));
    }
    return events;
  }
}
