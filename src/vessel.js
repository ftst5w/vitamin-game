// A glass vessel with spring-simulated liquid, drawn on canvas.
let REDUCED = false; // set from the «المؤثرات الحركية» setting
let LIGHT = true; // light theme, the default: glass and etchings switch to dark green
const COLS = 22;
class Vessel {
  constructor(canvas, hue) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.hue = hue;
    this.level = 0; this.target = 0; this.speed = 0; this.ghost = null;
    this.y = new Float32Array(COLS); this.v = new Float32Array(COLS);
    this.bubbles = []; this.drops = []; this.marks = null; this.status = 'crit'; this.glow = 0; this.bad = 0;
    this.phase = Math.random() * 9;
  }
  resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || (this.w === w && this.h === h && this.r === r)) return;
    Object.assign(this, { w, h, r }); this.cv.width = w * r; this.cv.height = h * r;
  }
  set(level, instant) {
    this.target = Math.max(0, Math.min(1, level));
    if (instant || REDUCED) { this.level = this.target; this.speed = 0; }
  }
  splash(power = 1) {
    if (REDUCED) return;
    const m = COLS / 2;
    for (let i = 0; i < COLS; i++) this.v[i] += Math.exp(-((i - m) ** 2) / 5) * 5.5 * power;
    const y = this.py(this.level);
    for (let i = 0; i < 16 * power; i++) this.drops.push({
      x: this.w / 2 + (Math.random() - .5) * this.w * .3, y,
      vx: (Math.random() - .5) * 3, vy: -2 - Math.random() * 5 * power, s: 1.5 + Math.random() * 3 });
    for (let i = 0; i < 14; i++) this.bubble(this.w / 2 + (Math.random() - .5) * this.w * .4);
  }
  bubble(x) {
    const p = this.w * .14;
    this.bubbles.push({ x: x ?? p + Math.random() * (this.w - 2 * p), y: this.h - 10 - Math.random() * 14, s: 1 + Math.random() * 3, p: Math.random() * 6 });
  }
  top() { return this.h * .17; }
  py(l) { const b = this.h - 6; return b - l * (b - this.top()); }
  step() {
    if (REDUCED) return;
    this.speed += (this.target - this.level) * .018; this.speed *= .86; this.level += this.speed;
    const { y, v } = this;
    for (let i = 0; i < COLS; i++) { v[i] += -.03 * y[i]; v[i] *= .965; }
    for (let k = 0; k < 3; k++) for (let i = 0; i < COLS; i++) {
      if (i) v[i] += (y[i - 1] - y[i]) * .06;
      if (i < COLS - 1) v[i] += (y[i + 1] - y[i]) * .06;
    }
    for (let i = 0; i < COLS; i++) y[i] += v[i];
    this.phase += .03;
    if (this.level > .04 && this.bubbles.length < 40 && Math.random() < (this.status === 'tox' ? .4 : .035)) this.bubble();
    const s = this.py(this.level);
    this.bubbles = this.bubbles.filter(b => (b.y -= .5 + b.s * .3, b.x += Math.sin(b.y * .05 + b.p) * .3, b.y > s + 3));
    this.drops = this.drops.filter(d => (d.vy += .28, d.x += d.vx, d.y += d.vy, d.y < s + 6 || d.vy < 0));
    this.glow += ((this.status === 'ok' ? 1 : 0) - this.glow) * .06;
    this.bad += ((this.status === 'tox' ? 1 : 0) - this.bad) * .06;
  }
  body(c) {
    const { w, h } = this, n = w * .27, x = 3, r = w * .36;
    c.beginPath(); c.moveTo(n, 4); c.lineTo(n, h * .07);
    c.bezierCurveTo(n, h * .12, x, h * .1, x, h * .18);
    c.lineTo(x, h - 4 - r); c.quadraticCurveTo(x, h - 4, x + r, h - 4);
    c.lineTo(w - x - r, h - 4); c.quadraticCurveTo(w - x, h - 4, w - x, h - 4 - r);
    c.lineTo(w - x, h * .18); c.bezierCurveTo(w - x, h * .1, w - n, h * .12, w - n, h * .07); c.lineTo(w - n, 4);
  }
  draw() {
    const { ctx: c, w, h, r } = this; if (!w) return;
    if (REDUCED) { this.glow = +(this.status === 'ok'); this.bad = +(this.status === 'tox'); }
    const [L, C, H] = this.hue, col = (l, a = 1, ch = C) => `oklch(${l} ${ch} ${H} / ${a})`;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    c.save(); this.body(c); c.clip();
    const g0 = c.createLinearGradient(0, 0, w, 0);
    g0.addColorStop(0, `oklch(1 0 0 / ${LIGHT ? .6 : .16})`); g0.addColorStop(.3, `oklch(1 0 0 / ${LIGHT ? .3 : .04})`); g0.addColorStop(1, `oklch(1 0 0 / ${LIGHT ? .5 : .11})`);
    c.fillStyle = g0; c.fillRect(0, 0, w, h);
    const surf = i => this.py(this.level) - this.y[i] - (REDUCED ? 0 : Math.sin(this.phase + i * .45) * 1.4);
    const line = () => { for (let i = 0; i < COLS; i++) c.lineTo(i / (COLS - 1) * w, surf(i)); };
    if (this.level > .004) {
      const g = c.createLinearGradient(0, this.py(this.level), 0, h);
      g.addColorStop(0, col(L)); g.addColorStop(1, col(L - .2));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, h); line(); c.lineTo(w, h); c.fill();
      const side = c.createLinearGradient(0, 0, w, 0);
      side.addColorStop(0, col(L - .3, .55)); side.addColorStop(.28, col(L, 0)); side.addColorStop(.75, col(L, 0)); side.addColorStop(1, col(L - .3, .5));
      c.fillStyle = side; c.beginPath(); c.moveTo(0, h); line(); c.lineTo(w, h); c.fill();
      c.strokeStyle = col(Math.min(.96, L + .16), .95, C * .6); c.lineWidth = 2.5; c.beginPath(); line(); c.stroke();
      c.fillStyle = 'oklch(1 0 0 / .4)';
      for (const b of this.bubbles) { c.beginPath(); c.arc(b.x, b.y, b.s, 0, 7); c.fill(); }
    }
    if (this.ghost != null) {
      const a = this.py(Math.min(1, this.ghost)), z = this.py(this.level);
      c.fillStyle = col(L, .38); c.fillRect(0, a, w, Math.max(0, z - a));
      c.setLineDash([6, 5]); c.strokeStyle = LIGHT ? 'oklch(.25 .05 166)' : '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, a); c.lineTo(w, a); c.stroke(); c.setLineDash([]);
    }
    if (this.marks) {
      const m = this.marks, a = this.py(m.hi), b = this.py(m.lo);
      if (LIGHT) { // green on empty glass, plain white over liquid so its colour stays clean
        const z = Math.max(a, Math.min(b, this.py(this.level)));
        c.fillStyle = 'oklch(.72 .15 158 / .28)'; c.fillRect(0, a, w, z - a);
        c.fillStyle = 'oklch(1 0 0 / .24)'; c.fillRect(0, z, w, b - z);
      } else { c.fillStyle = `oklch(.95 .08 160 / ${.13 + this.glow * .1})`; c.fillRect(0, a, w, b - a); }
      c.strokeStyle = LIGHT ? 'oklch(.32 .07 162 / .85)' : 'oklch(.97 .05 160 / .9)'; c.lineWidth = 2;
      for (const y of [a, b]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      const f = Math.max(13, w * .15); c.font = `600 ${f}px Alexandria`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
      for (const [y, t] of [[a - f * .85, m.hiText], [b + f * .85, m.loText]]) {
        const tw = c.measureText(t).width + f * .9;
        c.fillStyle = 'oklch(.2 .04 165 / .82)'; c.beginPath(); c.roundRect(w / 2 - tw / 2, y - f * .72, tw, f * 1.44, f * .72); c.fill();
        c.fillStyle = '#fff'; c.fillText(t, w / 2, y + f * .06);
      }
      // danger zone: hatched glass above the toxic line
      const t = this.py(m.tox); c.save(); c.beginPath(); c.rect(0, h * .1, w, t - h * .1); c.clip();
      c.strokeStyle = `oklch(${LIGHT ? '.55 .19' : '.78 .15'} 25 / ${.3 + this.bad * .35})`; c.lineWidth = 2; c.beginPath();
      for (let x = -h; x < w; x += 11) { c.moveTo(x, t); c.lineTo(x + h * .4, t - h * .4); } c.stroke(); c.restore();
      c.lineWidth = 2; c.strokeStyle = LIGHT ? 'oklch(.52 .19 25)' : 'oklch(.8 .13 25 / .95)'; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(0, t); c.lineTo(w, t); c.stroke(); c.setLineDash([]);
    }
    c.restore();
    c.fillStyle = col(L); for (const d of this.drops) { c.beginPath(); c.arc(d.x, d.y, d.s, 0, 7); c.fill(); }
    c.lineCap = 'round'; c.lineWidth = 2.5;
    c.lineWidth = 2.5 + Math.max(this.glow, this.bad) * 1.2;
    if (LIGHT) c.strokeStyle = this.bad > .05 ? `oklch(.54 ${.05 + this.bad * .15} 25)` : `oklch(${.44 + this.glow * .06} ${.04 + this.glow * .1} 158 / ${.75 + this.glow * .25})`;
    else c.strokeStyle = this.bad > .05 ? `oklch(${.93 - this.bad * .22} ${this.bad * .18} 25)` : `oklch(.93 ${.02 + this.glow * .1} 160 / ${.6 + this.glow * .4})`; this.body(c); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(w * .23, 4); c.lineTo(w * .77, 4); c.stroke();
    c.strokeStyle = `oklch(1 0 0 / ${LIGHT ? .75 : .5})`; c.lineWidth = Math.max(3, w * .045);
    c.beginPath(); c.moveTo(w * .15, h * .23); c.lineTo(w * .15, h * .6); c.stroke();
    c.beginPath(); c.moveTo(w * .15, h * .65); c.lineTo(w * .15, h * .68); c.stroke();
  }
}
