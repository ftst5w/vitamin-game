const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));

const VITS = [
  { short: 'د', name: 'فيتامين د', hue: [.88, .175, 98] },
  { short: 'ب12', name: 'فيتامين ب12', hue: [.64, .215, 12] },
  { short: 'ج', name: 'فيتامين ج', hue: [.74, .18, 52] },
  { short: 'أ', name: 'فيتامين أ', hue: [.74, .125, 245] },
];
const STATUS = { crit: 'نقص حاد', low: 'نقص', ok: 'موزون', high: 'زيادة', tox: 'سُمّية' };
const ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة'];
const DEFAULTS = {
  teams: 3, stages: 4, questions: 5, minutes: 5,
  doseMode: 'random', doses: [15, 25, 40], fixed: 25,
  wrong: 'none', wrongPct: 10,
  neg: true, negWrong: true, negRand: true, negRate: 10, negPct: 10, hideLast: 2,
  start: 0, mustUse: true, preview: true, motion: true, pace: 'auto', voice: true, penHigh: 1, penTox: 1.5,
  // حد النقص الحاد، بداية الموزون، نهاية الموزون، بداية السمية
  ranges: [[10, 30, 50, 70], [200, 500, 800, 1100], [30, 90, 130, 180], [15, 40, 65, 90]],
};
DEFAULTS.qs = QUESTIONS;
const KEY = 'vitamin-game-v1';
let cfg = clone(DEFAULTS), S, history = [], sound = false, sel = null, seq = 1;

/* ---------- rules ---------- */
const freshTeam = i => ({ name: ['الفريق الأول', 'الفريق الثاني', 'الفريق الثالث', 'الفريق الرابع'][i], v: cfg.ranges.map(r => r[1] * cfg.start / 100), caps: [], right: 0 });
const freshState = names => ({ phase: 'start', stage: 0, teams: [0, 1, 2, 3].map(i => ({ ...freshTeam(i), ...(names && { name: names[i] }) })) });
function statusOf(k, v) {
  const [a, b, c, d] = cfg.ranges[k]; v = Math.round(v);
  return v <= a ? 'crit' : v < b ? 'low' : v <= c ? 'ok' : v <= d ? 'high' : 'tox';
}
function scoreOf(k, v) {
  const [, b, c] = cfg.ranges[k], s = statusOf(k, v); v = Math.round(v);
  if (s === 'ok') return 100;
  if (s === 'crit' || s === 'low') return Math.min(99, v / b * 100);
  return Math.max(0, 100 - (v - c) / c * 100 * (s === 'high' ? cfg.penHigh : cfg.penTox));
}
const exact = t => t.v.reduce((s, v, k) => s + scoreOf(k, v), 0) / 4;
const total = t => Math.round(exact(t));
const balanced = t => t.v.filter((v, k) => statusOf(k, v) === 'ok').length;
const active = () => S.teams.slice(0, cfg.teams);
const levelOf = (k, v) => v / (cfg.ranges[k][3] * 1.15);
const cmp = (a, b) => total(b) - total(a) || balanced(b) - balanced(a) || b.right - a.right || Math.round((exact(b) - exact(a)) * 100);
const randSize = () => Math.random() * 3 | 0;
const rolled = () => cfg.neg && cfg.negRand && ['random', 'mystery'].includes(cfg.doseMode) && Math.random() * 100 < cfg.negRate;
const newCap = gift => ({ id: seq++, s: !gift && rolled() ? 'n' : cfg.doseMode === 'choose' ? null : cfg.doseMode === 'fixed' ? 'f' : randSize(), hidden: cfg.doseMode === 'mystery' });
const pctOf = s => s === 'n' ? -cfg.negPct : s === 'f' ? cfg.fixed : cfg.doses[s];
const signed = p => (p < 0 ? '−' : '+') + Math.abs(p) + '%';
// scores stay secret once the first of the last stages is graded, until the results are announced
const hiding = () => S.phase === 'play' && !S.told && S.stage > Math.max(0, cfg.stages - cfg.hideLast);

function save() { try { localStorage.setItem(KEY, JSON.stringify({ cfg, S, sound, seq, history, lightMode: LIGHT })); } catch { } }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d?.S?.teams?.length === 4) { cfg = { ...clone(DEFAULTS), ...d.cfg }; S = d.S;
      // older saves: carry the negative capsule choice over, and never change the rules of a contest under way
      if (d.cfg.neg === undefined) {
        const had = cfg.wrong === 'neg'; cfg.negWrong = had || (d.cfg.hideLast === undefined && cfg.wrong === 'none' && !S.stage); cfg.negRand = !S.stage;
        if (had) { cfg.wrong = 'none'; cfg.negPct = Math.min(100, cfg.wrongPct); }
      }
      sound = !!d.sound; LIGHT = d.lightMode ?? true; seq = d.seq || 1; history = Array.isArray(d.history) ? d.history : []; return; }
  } catch { }
  S = freshState();
}
function commit() { history.push(JSON.stringify(S)); if (history.length > 60) history.shift(); }

/* ---------- sound ---------- */
let ac;
function tone(f, at = 0, len = .18, type = 'sine', vol = .16, to) {
  if (!sound) return; ac ??= new AudioContext(); ac.resume();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
const sfx = {
  pick: () => tone(620, 0, .07, 'triangle', .1),
  drop: () => { tone(520, 0, .22, 'sine', .22, 120); tone(900, .07, .12, 'sine', .08, 1500); },
  ok: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .1 + i * .08, .5, 'sine', .13)),
  bad: () => { tone(190, .05, .4, 'sawtooth', .07, 90); tone(140, .2, .5, 'sawtooth', .07, 70); },
  time: () => [0, .3, .6].forEach(a => tone(880, a, .22, 'square', .07)),
};

/* ---------- scale component ---------- */
const scales = new Set();
function makeScale(host, team, { onDrop, before = null } = {}) {
  const el = document.createElement('article');
  el.className = 'team';
  el.innerHTML = `<header class="team-head"><h2></h2><div class="score"><span>0</span><small>%</small></div></header>
    <div class="scale"><div class="post"></div><div class="beam"></div><div class="pivot"></div><svg class="lead-crown"><use href="#i-crown"/></svg>
    <div class="hang">${VITS.map((v, k) => `<button type="button" class="vessel" data-k="${k}" style="--c:oklch(${Math.max(.8, v.hue[0])} ${v.hue[1] * .75} ${v.hue[2]});--cl:oklch(.45 ${v.hue[1] * .8} ${v.hue[2]})"><canvas></canvas><span class="vit"><small>فيتامين</small> ${v.short}</span><span class="val"></span><span class="chip"></span></button>`).join('')}</div></div>
    <div class="base"></div><div class="tray"></div>`;
  host.insertBefore(el, before);
  const sc = { el, team, onDrop, angle: 0, av: 0, shown: 0, last: [], btns: $$('.vessel', el), beam: $('.beam', el) };
  sc.vs = sc.btns.map((b, k) => new Vessel($('canvas', b), VITS[k].hue));
  sc.off = [0, 0, 0, 0];
  el._sc = sc; scales.add(sc);
  sc.btns.forEach((b, k) => {
    b.onclick = () => { if (aimed(sc)) { const c = sel; select(null); dose(sc, k, c.cap, c.el); } else if (sc.team.caps.length) toast('اختر كبسولة أولًا، ثم القارورة'); };
    const hov = on => { b.classList.toggle('over', on); sc.vs[k].ghost = on && aimed(sc) ? ghost(sc, k, sel.cap) : null; };
    b.onpointerenter = () => hov(true); b.onpointerleave = () => hov(false);
    b.onfocus = () => hov(true); b.onblur = () => hov(false);
  });
  // the tray can wrap and resize the vessels without the window changing
  sc.ro = new ResizeObserver(() => measure(sc)); sc.ro.observe(sc.btns[0]); sc.ro.observe($('canvas', el));
  measure(sc); paint(sc, true);
  return sc;
}
const ghost = (sc, k, cap) => !cfg.preview || cap.hidden ? null : levelOf(k, Math.max(0, sc.team.v[k] + cfg.ranges[k][1] * pctOf(cap.s) / 100));
function dropScale(sc) { scales.delete(sc); sc.ro.disconnect(); sc.el.remove(); }
function measure(sc) {
  sc.vs.forEach(v => v.resize());
  const w = $('.hang', sc.el).clientWidth / 2;
  sc.off = sc.btns.map(b => b.offsetLeft + b.offsetWidth / 2 - w);
  sc.half = w || 1;
}
function paintVessel(sc, k, instant) {
  const v = sc.team.v[k], st = statusOf(k, v), r = cfg.ranges[k], b = sc.btns[k], vs = sc.vs[k];
  vs.set(levelOf(k, v), instant); vs.status = st;
  vs.marks = { lo: levelOf(k, r[1]), hi: levelOf(k, r[2]), tox: levelOf(k, r[3]), loText: r[1], hiText: r[2] };
  $('.val', b).textContent = Math.round(v);
  const chip = $('.chip', b); const empty = Math.round(v) === 0; chip.className = 'chip ' + (empty ? '' : st); chip.innerHTML = empty ? 'فارغة' : icon(st) + STATUS[st];
  b.setAttribute('aria-label', `${VITS[k].name}: ${Math.round(v)}، ${STATUS[st]}، الموزون من ${r[1]} إلى ${r[2]}`);
  const was = sc.last[k]; sc.last[k] = st; return { was, st };
}
function paint(sc, instant) {
  $('h2', sc.el).textContent = sc.team.name;
  VITS.forEach((_, k) => paintVessel(sc, k, instant));
  paintScore(sc, instant); paintTray(sc);
}
function paintScore(sc, instant) {
  const n = $('.score span', sc.el), to = total(sc.team);
  gsap.killTweensOf(sc, 'shown');
  const veil = !sc.onDrop && hiding(); $('.score', sc.el).classList.toggle('veil', veil);
  if (veil) { sc.shown = 0; n.textContent = '؟'; return; }
  if (instant || REDUCED) { sc.shown = to; n.textContent = to; }
  else gsap.to(sc, { shown: to, duration: .9, ease: 'power3.out', onUpdate: () => n.textContent = Math.round(sc.shown) });
}
const capHTML = c => { const p = pctOf(c.s), neg = c.s === 'n' && !c.hidden, i = neg ? 0 : c.hidden || c.s === 'f' ? 1 : c.s; return `<button type="button" class="cap s${i}${neg ? ' neg' : ''}" data-id="${c.id}" data-s="${c.s}" aria-pressed="false" aria-label="${c.hidden ? 'كبسولة غامضة' : neg ? `كبسولة سالبة، تخفض ${-p}%` : `كبسولة ${p}%`}">${c.hidden ? '؟' : signed(p)}</button>`; };
function paintTray(sc) {
  const t = $('.tray', sc.el), caps = sc.team.caps, free = caps.filter(c => c.s === null);
  let h = caps.filter(c => c.s !== null).map(capHTML).join('');
  if (free.length) h += `<span class="left">بقي ${free.length}</span>` + [0, 1, 2].map(s => capHTML({ id: free[0].id, s })).join('');
  t.innerHTML = (h || '<p>لا كبسولات الآن</p>') + (sc.onDrop ? '' : '<button type="button" class="bonus" title="منح كبسولة إضافية" aria-label="منح كبسولة إضافية">+</button>');
}
// the presenter's capsule belongs to no team (sc is null), so it can land on any of them
const targets = s => !s ? [] : s.sc ? [s.sc] : board, aimed = sc => targets(sel).includes(sc);
function select(s) {
  if (sel) { targets(sel).forEach(sc => { sc.el.classList.remove('aim'); sc.vs.forEach(v => v.ghost = null); }); sel.el.setAttribute('aria-pressed', 'false'); }
  sel = s;
  if (s) { targets(s).forEach(sc => sc.el.classList.add('aim')); s.el.setAttribute('aria-pressed', 'true'); sfx.pick(); }
}
const capOf = (sc, b) => { if (!sc) return { id: 'host', s: 'n' }; const c = sc.team.caps.find(c => c.id == b.dataset.id); return c && { ...c, s: isNaN(b.dataset.s) ? b.dataset.s : +b.dataset.s }; };

/* ---------- dosing ---------- */
function dose(sc, k, cap, fromEl, at) {
  const host = cap.id === 'host', i = sc.team.caps.findIndex(c => c.id === cap.id); if (i < 0 && !host) return;
  // a negative capsule has to cost something: no hiding it in an empty vessel
  const has = v => Math.round(v) > 0;
  if (host && !has(sc.team.v[k])) return toast('القارورة فارغة، ليس فيها ما يُخصم');
  if (cap.s === 'n' && !host && !cap.hidden && !has(sc.team.v[k]) && (sc.team.v.some(has) || sc.team.caps.some(c => c.s !== 'n')))
    return toast(sc.team.v.some(has) ? 'القارورة فارغة، ضعوا السالبة في قارورة فيها سائل' : 'ابدؤوا بكبسولة موجبة، ثم ضعوا السالبة');
  if (!sc.onDrop) commit();
  const box = fromEl.getBoundingClientRect(), pct = pctOf(cap.s);
  if (!host) sc.team.caps.splice(i, 1);
  sc.team.v[k] = Math.max(0, sc.team.v[k] + cfg.ranges[k][1] * pct / 100);
  if (!sc.onDrop) save();
  const fly = fromEl.cloneNode(true); fly.className = fromEl.className.replace('dragging', '') + ' fly'; fly.removeAttribute('aria-pressed'); fly.inert = true;
  paintTray(sc); refresh();
  const land = () => {
    fly.remove(); sc.vs[k].splash(.7 + Math.abs(pct) / 60); sfx.drop();
    const { was, st } = paintVessel(sc, k); paintScore(sc); crown();
    if (cap.hidden) toast(`الكبسولة الغامضة: ${signed(pct)} في ${VITS[k].name}`);
    if (host) toast(`خصم المقدّم ${-pct}% من ${VITS[k].name}، ${sc.team.name}`);
    if (st !== was && st === 'ok') sfx.ok();
    if (st !== was && st === 'tox') { sfx.bad(); if (!REDUCED) gsap.fromTo($('canvas', sc.btns[k]), { x: -7 }, { x: 0, duration: .6, ease: 'elastic.out(1.2,.2)', clearProps: 'transform' }); }
    sc.onDrop?.();
  };
  if (REDUCED) return land();
  document.body.append(fly);
  const c = $('canvas', sc.btns[k]).getBoundingClientRect(), w = box.width, h = box.height;
  const x = c.left + c.width / 2 - w / 2, y = c.top - w * .75, s = Math.min(1, c.width * .4 / h);
  gsap.timeline({ onComplete: land })
    .set(fly, { x: at ? at.x - w / 2 : box.left, y: at ? at.y - h / 2 : box.top })
    .to(fly, { x, y, rotation: 90, scale: s, duration: at ? .28 : .5, ease: 'power3.inOut' })
    .to(fly, { y: c.top + c.height * .3, duration: .24, ease: 'power2.in' })
    .to(fly, { opacity: 0, duration: .06 }, '-=.05');
}

/* pointer: tap to select, or drag onto a vessel */
let drag = null, skipClick = false;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.cap'); if (!b || drag || b.classList.contains('fly') || e.button) return;
  const sc = b.closest('.team')?._sc ?? null; skipClick = false;
  drag = { b, sc, id: e.pointerId, x: e.clientX, y: e.clientY };
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  if (!d.fly) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    const cap = capOf(d.sc, d.b); if (!cap) return drag = null;
    select({ sc: d.sc, cap, el: d.b });
    d.fly = d.b.cloneNode(true); d.fly.classList.add('fly'); d.fly.inert = true; d.w = d.b.offsetWidth; d.h = d.b.offsetHeight;
    d.b.classList.add('dragging'); document.body.append(d.fly);
  }
  d.fly.style.transform = `translate(${e.clientX - d.w / 2}px,${e.clientY - d.h / 2}px) rotate(${Math.max(-18, Math.min(18, e.movementX * 2))}deg)`;
  const v = document.elementFromPoint(e.clientX, e.clientY)?.closest('.vessel');
  targets(sel).forEach(sc => sc.btns.forEach((b, k) => { const on = b === v; b.classList.toggle('over', on); sc.vs[k].ghost = on ? ghost(sc, k, sel.cap) : null; }));
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; if (!d.fly) return;
  skipClick = true; setTimeout(() => skipClick = false);
  d.fly.remove(); d.b.classList.remove('dragging'); $$('.vessel.over').forEach(b => b.classList.remove('over'));
  const v = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.vessel');
  const cap = sel?.cap, to = v && targets(sel).find(sc => sc.btns.includes(v)); select(null);
  if (to && cap) dose(to, +v.dataset.k, cap, d.b, { x: e.clientX, y: e.clientY });
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
document.addEventListener('click', e => {
  if (skipClick) { e.stopPropagation(); e.preventDefault(); return; }
  const b = e.target.closest('.cap');
  if (b) { const sc = b.closest('.team')?._sc ?? null, cap = capOf(sc, b); if (cap) sel?.el === b ? select(null) : select({ sc, cap, el: b }); return; }
  const bonus = e.target.closest('.bonus');
  if (bonus) { const sc = bonus.closest('.team')._sc; commit(); sc.team.caps.push(newCap(true)); save(); select(null); paintTray(sc); refresh(); return; }
  if (sel && !e.target.closest('.vessel')) select(null);
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') select(null);
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && S.phase === 'play' && !$('dialog[open]')) { e.preventDefault(); undo(); }
});

/* ---------- frame loop ---------- */
// physics runs at a fixed 60 steps per second on any display
const stepper = () => { let last = 0, acc = 0; return now => { acc = Math.min(5, acc + (now - (last || now)) * .06); last = now; const n = acc | 0; acc -= n; return n; }; };
const steps = stepper();
function frame(now) {
  const n = steps(now);
  for (const sc of scales) {
    if (!sc.el.offsetParent) continue;
    // torque: how full each vessel is relative to its target, times its arm
    let q = 0; sc.vs.forEach((v, k) => q += Math.min(2.2, v.level / (v.marks?.lo || 1)) * sc.off[k] / sc.half);
    const goal = Math.max(-4.5, Math.min(4.5, q * 3.4));
    if (REDUCED) sc.angle = goal; else for (let i = 0; i < n; i++) { sc.av += (goal - sc.angle) * .012; sc.av *= .94; sc.angle += sc.av; }
    sc.beam.style.transform = `rotate(${sc.angle}deg)`;
    const t = Math.tan(sc.angle * Math.PI / 180);
    sc.btns.forEach((b, k) => b.style.transform = `translateY(${(t * sc.off[k]).toFixed(2)}px)`);
    sc.vs.forEach(v => { for (let i = 0; i < n; i++) v.step(); v.draw(); });
  }
  requestAnimationFrame(frame);
}
new ResizeObserver(() => scales.forEach(measure)).observe(document.body);
addEventListener('resize', () => scales.forEach(measure));

/* ---------- screens ---------- */
let board = [], demo, winScale, rainOn = 0;
function show(phase, live) {
  S.phase = phase; select(null);
  for (const id of ['start', 'play', 'end']) $('#' + id).hidden = id !== phase;
  if (demo) { dropScale(demo); demo = null; }
  if (winScale) { dropScale(winScale); winScale = null; }
  rainOn = 0;
  if (phase === 'start') {
    $('#startTeams').innerHTML = active().map((t, i) => `<input type="text" maxlength="28" required value="${esc(t.name)}" aria-label="اسم الفريق ${i + 1}">`).join('');
    const dt = { name: '', right: 0, caps: [], v: cfg.ranges.map((r, k) => r[1] * [1.2, .85, 1.1, .5][k]) };
    const refill = () => { while (dt.caps.length < 4) dt.caps.push({ id: 'd' + seq++, s: randSize() }); };
    refill();
    demo = makeScale($('#demo'), dt, { before: $('.try'), onDrop() {
      if (dt.v.every((v, k) => statusOf(k, v) === 'tox')) { dt.v = cfg.ranges.map((r, k) => r[1] * [.9, .5, 1.1, .7][k]); paint(demo); }
      refill(); paintTray(demo);
    } });
  }
  if (phase === 'play') buildBoard();
  if (phase === 'end') buildEnd(live);
  save();
}
function buildBoard() {
  board.forEach(dropScale); $('#board').style.setProperty('--n', cfg.teams);
  board = active().map(t => makeScale($('#board'), t)); refresh(); crown();
}
function crown() {
  if (S.phase !== 'play') return;
  const top = Math.max(...active().map(total)), lead = active().filter(t => total(t) === top);
  board.forEach(sc => sc.el.classList.toggle('leader', top > 0 && !hiding() && lead.length === 1 && lead[0] === sc.team));
}
const pending = () => active().reduce((n, t) => n + t.caps.length, 0);
const capsWord = n => n === 1 ? 'كبسولة واحدة' : n === 2 ? 'كبسولتان' : n <= 10 ? `${n} كبسولات` : `${n} كبسولة`;
function refresh() {
  if (S.phase !== 'play') return;
  $('#stages').innerHTML = Array.from({ length: cfg.stages }, (_, i) => `<li class="${i < S.stage ? 'done' : i === S.stage ? 'now' : ''}" ${i === S.stage ? 'aria-current="step"' : ''} data-of="${cfg.stages}">${i < S.stage ? icon('ok') : ''}المرحلة ${ORD[i]}</li>`).join('');
  const h = $('#host'); h.hidden = !cfg.neg; $('.cap', h).textContent = signed(-cfg.negPct);
  const p = pending(), done = S.stage >= cfg.stages, n = $('#next');
  n.textContent = done ? 'أعلن الفائز' : `صحّح المرحلة ${ORD[S.stage]}`;
  n.disabled = p > 0 && (cfg.mustUse || active().some(t => t.caps.some(c => c.s === 'n' && !c.hidden)));
  $('#hint').innerHTML = p ? `بقي للتوزيع: ${capsWord(p)}. <span>اسحبوا الكبسولة إلى القارورة التي تختارونها.</span>`
    : done ? (hiding() ? 'اكتملت المراحل، والنسب مخفية حتى الإعلان.' : 'اكتملت المراحل، والموازين جاهزة للإعلان.') : `الفرق تجيب الآن على أسئلة المرحلة ${ORD[S.stage]}.`;
  $('[data-act=undo]').disabled = !history.length;
}
function undo() {
  if (!history.length) return; S = JSON.parse(history.pop());
  board.forEach((sc, i) => { sc.team = S.teams[i]; paint(sc); }); select(null); refresh(); crown(); save(); toast('تم التراجع عن آخر خطوة');
}

/* ---------- grading ---------- */
let marks;
function openGrade() {
  marks = active().map(() => Array(cfg.questions).fill(false));
  $('#gTitle').textContent = `تصحيح المرحلة ${ORD[S.stage]}`;
  const qs = cfg.qs[S.stage] || []; $('#gTable').style.setProperty('--n', cfg.teams);
  $('#gTable').innerHTML = `<thead><tr><td></td>${active().map(t => `<th scope="col">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>` +
    Array.from({ length: cfg.questions }, (_, q) => `<tr><th scope="row">${q + 1}. ${qs[q] ? esc(qs[q][0]) + `<span class="ans" hidden>${esc(qs[q][1])}</span>` : 'السؤال ' + (q + 1)}</th>` +
      active().map((t, i) => `<td><button type="button" class="tick" data-t="${i}" data-q="${q}" aria-pressed="false" aria-label="${esc(t.name)}، السؤال ${q + 1}: إجابة صحيحة">${icon('ok')}<span>خطأ</span></button></td>`).join('') + '</tr>').join('') + '</tbody>';
  $('#showAns').hidden = !qs.length; $('#showAns').textContent = 'أظهر الإجابات';
  sumGrade(); $('#grade').showModal(); $('.tick').focus();
}
const sumGrade = () => $('#gSum').textContent = active().map((t, i) => `${t.name}: ${marks[i].filter(Boolean).length}`).join('،  ');
$('#gTable').onclick = e => {
  const b = e.target.closest('.tick'); if (!b) return;
  const m = marks[b.dataset.t], q = b.dataset.q; m[q] = !m[q]; b.setAttribute('aria-pressed', m[q]); sfx.pick(); sumGrade();
};
$('#showAns').onclick = e => { const a = $$('.ans'), on = a[0].hidden; a.forEach(x => x.hidden = !on); e.target.textContent = on ? 'أخفِ الإجابات' : 'أظهر الإجابات'; };
$('#gApply').onclick = () => {
  commit(); const notes = [], secret = hiding(); S.told = false;
  active().forEach((t, i) => marks[i].forEach(ok => {
    if (ok) { t.right++; t.caps.push(newCap()); return; }
    if (cfg.neg && cfg.negWrong) { t.caps.push({ id: seq++, s: 'n', hidden: false }); notes[0] = 'كل إجابة خاطئة صارت كبسولة سالبة'; }
    if (cfg.wrong === 'drain') {
      const f = t.v.map((v, k) => v / cfg.ranges[k][1]), k = f.indexOf(Math.max(...f));
      t.v[k] = Math.max(0, t.v[k] - cfg.ranges[k][1] * cfg.wrongPct / 100); notes[1] = 'الإجابات الخاطئة خفّضت أعلى فيتامين';
    } else if (cfg.wrong === 'stray') { const k = Math.random() * 4 | 0; t.v[k] += cfg.ranges[k][1] * cfg.wrongPct / 100; notes[1] = 'الإجابات الخاطئة أسقطت جرعات عشوائية'; }
  }));
  S.stage++; if (!secret && hiding()) notes.push('النسب مخفية الآن حتى الإعلان');
  $('#grade').close(); board.forEach(sc => paint(sc)); refresh(); crown(); save(); resetTimer();
  if (notes.length) toast(notes.filter(Boolean).join('، و'));
  if (!REDUCED) board.forEach((sc, i) => { const c = $$('.cap', sc.el); if (c.length) gsap.from(c, { y: -30, opacity: 0, duration: .45, ease: 'power3.out', stagger: .06, delay: .15 + i * .1, clearProps: 'all' }); });
};
$('#next').onclick = () => S.stage >= cfg.stages ? show('end', true) : openGrade();

/* ---------- results ---------- */
function buildEnd(live) {
  S.told = true;
  const { r, pos, wins } = ranking(), w = r[0];
  $('#winName').textContent = wins.map(t => t.name).join(' و');
  $('#winWhy').textContent = wins.length > 1 ? `تعادل كامل بنسبة ${total(w)}%` : `توازن ${total(w)}%، و${balanced(w)} من 4 فيتامينات موزونة`;
  $('#ranks').innerHTML = r.map(t => `<li><span class="pos">${1 + pos(t)}</span><strong>${esc(t.name)}</strong><span class="pct">${total(t)}%</span><div class="chips">${t.v.map((v, k) => { const s = statusOf(k, v); return `<span class="chip ${s}">${icon(s)}<span><small>فيتامين</small> ${VITS[k].short}: ${STATUS[s]}</span></span>`; }).join('')}</div></li>`).join('');
  winScale = makeScale($('#winBoard'), w, { onDrop() { } });
  // a reload or settings change goes straight to the table; only the announce button plays the show
  if (live) REDUCED ? loadReel().then(() => { paintVoice(); cue('cheer'); }) : ceremony();
}
function finale() {
  winScale.vs.forEach(v => { v.level = 0; }); rain();
  gsap.timeline({ defaults: { ease: 'power3.out' } })
    .from('.winner', { opacity: 0, y: 30, duration: .7, clearProps: 'all' })
    .from('#ranks li', { opacity: 0, x: 40, duration: .5, stagger: .12, clearProps: 'all' }, '<.15');
}
const rain = () => pills($('#rain'), (w, h) => Array.from({ length: 70 }, () => ({ x: Math.random() * w, y: -Math.random() * h * 1.2 - 40, v: 2 + Math.random() * 3.5, a: Math.random() * 6, w: (Math.random() - .5) * .09, s: 8 + Math.random() * 9 })), 0);
// falling capsules; the canvas is capped so 4K screens stay smooth, and the loop ends when the last one lands
function pills(cv, make, gravity) {
  const c = cv.getContext('2d'), me = rainOn = Math.random(), z = Math.min(1, 1600 / cv.clientWidth); cv.width = cv.clientWidth * z; cv.height = cv.clientHeight * z;
  const P = make(cv.width, cv.height).map(p => ({ vx: 0, ...p, c: `oklch(${VITS[Math.random() * 4 | 0].hue.join(' ')})` })), fall = stepper();
  requestAnimationFrame(function go(now) {
    if (rainOn !== me) { if (!rainOn) c.clearRect(0, 0, cv.width, cv.height); return; }
    const n = fall(now); let live = 0; c.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) {
      p.v += gravity * n; p.y += p.v * n; p.x += p.vx * n; p.a += p.w * n; if (p.y > cv.height + 40) continue; live++;
      const cos = Math.cos(p.a), sin = Math.sin(p.a), r = p.s / 2; c.setTransform(cos, sin, -sin, cos, p.x, p.y);
      c.fillStyle = '#f6fbf8'; c.beginPath(); c.roundRect(-p.s * 1.3, -r, p.s * 1.3, p.s, [r, 0, 0, r]); c.fill();
      c.fillStyle = p.c; c.beginPath(); c.roundRect(0, -r, p.s * 1.3, p.s, [0, r, r, 0]); c.fill();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (live) requestAnimationFrame(go);
  });
}

/*SHOW*/
/* ---------- timer ---------- */
let left = 0, endAt = 0, tick = 0;
function drawTimer() {
  const s = Math.ceil(left), t = $('#timer'); t.hidden = !cfg.minutes; t.classList.toggle('over', left <= 0); t.classList.toggle('soon', !!tick && left > 0 && left <= 30);
  $('b', t).textContent = `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('use', t).setAttribute('href', tick ? '#i-pause' : '#i-play');
}
function stopTimer() { clearInterval(tick); tick = 0; }
function resetTimer() { stopTimer(); left = cfg.minutes * 60; drawTimer(); }
function toggleTimer() {
  if (tick) { stopTimer(); return drawTimer(); }
  if (left <= 0) left = cfg.minutes * 60;
  endAt = Date.now() + left * 1000;
  tick = setInterval(() => { left = Math.max(0, (endAt - Date.now()) / 1000); if (!left) { stopTimer(); sfx.time(); toast('انتهى الوقت، سلّموا الأوراق'); } drawTimer(); }, 200);
  drawTimer();
}

/* ---------- settings ---------- */
// سطر لكل سؤال «السؤال | الإجابة»، وسطر فارغ بين المراحل
const qsText = qs => qs.map(st => st.map(q => q.join(' | ')).join('\n')).join('\n\n');
const parseQs = t => t.trim().split(/\n\s*\n/).map(st => st.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.lastIndexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })).filter(st => st.length);
const num = (n, label, val, min, max, step = 1, hint = '') => `<label>${label}<input type="number" name="${n}" value="${val}" min="${min}" max="${max}" step="${step}" required>${hint && `<small>${hint}</small>`}</label>`;
const radio = (n, val, cur, t, h) => `<label><input type="radio" name="${n}" value="${val}" ${val === cur ? 'checked' : ''}>${t}<small>${h}</small></label>`;
const check = (n, on, t, h) => `<label><input type="checkbox" name="${n}" ${on ? 'checked' : ''}>${t}<small>${h}</small></label>`;
function fillSettings(c, names) {
  $('#sErr').textContent = '';
  $('#sBody').innerHTML = `
  <section><h3>المسابقة</h3><div class="fields">${num('teams', 'عدد الفرق', c.teams, 2, 4)}${num('stages', 'عدد المراحل', c.stages, 1, 8)}${num('questions', 'أسئلة كل مرحلة', c.questions, 1, 10)}${num('minutes', 'دقائق المؤقت', c.minutes, 0, 60, .5, 'صفر يخفي المؤقت')}</div></section>
  <section><h3>أسماء الفرق</h3><div class="fields">${names.map((n, i) => `<label>الفريق ${i + 1}<input type="text" name="name${i}" maxlength="28" value="${esc(n)}"></label>`).join('')}</div></section>
  <section><h3>مكافأة الإجابة الصحيحة</h3><div class="opts">
    ${radio('doseMode', 'random', c.doseMode, 'كبسولة بحجم عشوائي', 'الحجم ظاهر، والفريق يقرر أين يضعها')}
    ${radio('doseMode', 'mystery', c.doseMode, 'كبسولة غامضة', 'لا يُكشف حجمها إلا بعد سقوطها في القارورة')}
    ${radio('doseMode', 'choose', c.doseMode, 'الفريق يختار الحجم', 'صغيرة أو متوسطة أو كبيرة لكل إجابة')}
    ${radio('doseMode', 'fixed', c.doseMode, 'كبسولة ثابتة', 'كل الإجابات بالقيمة نفسها')}</div>
    <div class="fields">${num('d0', 'الصغيرة %', c.doses[0], 1, 200)}${num('d1', 'المتوسطة %', c.doses[1], 1, 200)}${num('d2', 'الكبيرة %', c.doses[2], 1, 200)}${num('fixed', 'الثابتة %', c.fixed, 1, 200)}</div>
    <small style="margin-top:.6rem">النسبة من بداية النطاق الموزون: 25% تعني أن أربع كبسولات توصل الفيتامين إلى التوازن.</small></section>
  <section><h3>الكبسولات السالبة</h3><div class="opts">
    ${check('neg', c.neg, 'تفعيل الكبسولات السالبة', 'عند التعطيل تختفي من اللعبة كلها، ومعها كبسولة المقدّم أعلى الشاشة')}
    <div class="opts subs">${check('negRand', c.negRand, 'تظهر ضمن الكبسولات العشوائية', 'قد تأتي بدل الموجبة عند الإجابة الصحيحة، في نظامي الحجم العشوائي والكبسولة الغامضة')}
    ${check('negWrong', c.negWrong, 'مع كل إجابة خاطئة', 'يختار الفريق أي فيتامين تخفضه، ولا تُترك دون استخدام')}</div></div>
    <div class="fields subs">${num('negRate', 'نسبة ظهورها في العشوائي %', c.negRate, 1, 100, 1, '5 نادرة جدًا، 10 نادرة، 30 كثيرة')}${num('negPct', 'مقدار ما تخفضه %', c.negPct, 1, 100)}</div></section>
  <section><h3>عند الإجابة الخاطئة</h3><div class="opts">
    ${radio('wrong', 'none', c.wrong, 'لا شيء', 'لا خصم تلقائي من القوارير')}
    ${radio('wrong', 'drain', c.wrong, 'خصم من أعلى فيتامين', 'ينخفض الفيتامين الأعلى عند الفريق')}
    ${radio('wrong', 'stray', c.wrong, 'جرعة طائشة', 'تسقط جرعة في فيتامين عشوائي، وقد تسبب زيادة')}</div>
    <div class="fields">${num('wrongPct', 'مقدار الخصم أو الجرعة %', c.wrongPct, 1, 200)}</div></section>
  <section><h3>الزيادة والتوازن</h3><div class="opts">
    ${check('mustUse', c.mustUse, 'إلزام الفرق باستخدام كل كبسولاتها', 'يجعل خطر الزيادة حقيقيًا')}
    ${check('preview', c.preview, 'معاينة مستوى السائل قبل الإسقاط', 'خط متقطع يبيّن أين سيصل السائل')}
    ${check('motion', c.motion, 'المؤثرات الحركية', 'أوقفها إن كان الجهاز بطيئًا أو كانت الحركة تزعج الحضور')}</div>
    <div class="fields">${num('start', 'مستوى البداية %', c.start, 0, 100, 1, 'يطبق عند بدء مسابقة جديدة')}${num('penHigh', 'شدة خصم الزيادة', c.penHigh, 0, 5, .1)}${num('penTox', 'شدة خصم السمية', c.penTox, 0, 5, .1)}</div></section>
  <section><h3>إعلان النتائج</h3><div class="fields" style="margin-bottom:.8rem">${num('hideLast', 'إخفاء النسب في آخر كم مرحلة', c.hideLast, 0, 8, 1, 'صفر يُبقي النسب ظاهرة دائمًا')}</div><div class="opts">
    ${radio('pace', 'auto', c.pace, 'تلقائي', 'يمضي المشهد وحده من المركز الأخير إلى البطل')}
    ${radio('pace', 'tap', c.pace, 'بإشارة المقدّم', 'يتوقف قبل كل كشف حتى تضغط على الشاشة أو المسافة أو جهاز التقليب')}
    ${check('voice', c.voice, 'صوت المعلّق والجمهور', 'يعمل في مشهد الإعلان فقط، حتى لو كانت أصوات اللعبة مغلقة')}</div></section>
  <section><h3>الأسئلة والإجابات</h3><details><summary>افتح لتحرير الأسئلة (تظهر الإجابات على الشاشة)</summary>
    <small>سطر لكل سؤال بهذا الشكل: السؤال | الإجابة. واترك سطرًا فارغًا بين كل مرحلة وأخرى. تُحفظ في هذا المتصفح فقط.</small>
    <textarea name="qs" rows="12" aria-label="الأسئلة والإجابات">${esc(qsText(c.qs))}</textarea></details></section>
  <section><h3>نطاقات الفيتامينات</h3><table><thead><tr><th></th><th>آخر النقص الحاد</th><th>بداية الموزون</th><th>نهاية الموزون</th><th>آخر الزيادة</th></tr></thead><tbody>
    ${VITS.map((v, k) => `<tr><th scope="row">${v.name}</th>${c.ranges[k].map((x, j) => `<td><input type="number" name="r${k}${j}" value="${x}" min="0" required aria-label="${v.name}، ${['آخر النقص الحاد', 'بداية الموزون', 'نهاية الموزون', 'آخر الزيادة'][j]}"></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}
const typedNames = () => S.phase === 'start' && $$('#startTeams input').forEach((el, i) => S.teams[i].name = el.value.trim() || S.teams[i].name);
$('#sReset').onclick = () => fillSettings({ ...clone(DEFAULTS), qs: cfg.qs }, S.teams.map(t => t.name));
$('#sForm').onsubmit = e => {
  e.preventDefault(); const f = e.target, err = m => $('#sErr').textContent = m;
  const bad = $$('input', f).find(i => !i.checkValidity());
  if (bad) { bad.focus(); return err(bad.type === 'number' && bad.max ? `اكتب رقمًا من ${bad.min} إلى ${bad.max}` : 'أكمل هذه الخانة برقم صحيح'); }
  const n = k => +f.elements[k].value;
  const ranges = VITS.map((_, k) => [0, 1, 2, 3].map(j => n(`r${k}${j}`)));
  const wrong = ranges.findIndex(r => !(r[0] < r[1] && r[1] < r[2] && r[2] < r[3]));
  if (wrong >= 0) { f.elements[`r${wrong}0`].focus(); return err(`نطاقات ${VITS[wrong].name} يجب أن تكون تصاعدية`); }
  const stages = n('stages');
  if (S.phase === 'play' && stages < S.stage) { f.elements.stages.focus(); return err(`اكتملت ${S.stage} مراحل، فلا يمكن اختيار عدد أقل`); }
  cfg = { teams: n('teams'), stages, questions: n('questions'), minutes: n('minutes'), doseMode: f.elements.doseMode.value, doses: [n('d0'), n('d1'), n('d2')], fixed: n('fixed'), wrong: f.elements.wrong.value, wrongPct: n('wrongPct'), neg: f.elements.neg.checked, negRand: f.elements.negRand.checked, negWrong: f.elements.negWrong.checked, negRate: n('negRate'), negPct: n('negPct'), hideLast: n('hideLast'), start: n('start'), mustUse: f.elements.mustUse.checked, preview: f.elements.preview.checked, motion: f.elements.motion.checked, pace: f.elements.pace.value, voice: f.elements.voice.checked, penHigh: n('penHigh'), penTox: n('penTox'), ranges, qs: parseQs(f.elements.qs.value) };
  if (!cfg.neg) S.teams.forEach(t => t.caps = t.caps.filter(c => c.s !== 'n'));
  S.teams.forEach((t, i) => t.name = f.elements['name' + i].value.trim() || t.name);
  applyMotion(); $('#settings').close(); if (!tick) resetTimer(); show(S.phase); toast('حُفظت الإعدادات');
};

/* ---------- actions ---------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
function ask(title, text, yes) {
  const d = $('#ask'); $('h2', d).textContent = title; $('p', d).textContent = text; $('[value=yes]', d).textContent = yes; d.returnValue = ''; d.showModal();
  return new Promise(r => d.onclose = () => r(d.returnValue === 'yes'));
}
const paintTheme = () => {
  document.documentElement.classList.toggle('light', LIGHT);
  const t = LIGHT ? 'الوضع الداكن' : 'الوضع الفاتح';
  $$('[data-act=theme]').forEach(b => {
    $('use', b).setAttribute('href', LIGHT ? '#i-moon' : '#i-sun'); b.dataset.tip = t; b.setAttribute('aria-label', t); b.title = b.closest('.tools') ? '' : t;
  });
};
const paintSound = () => { $('[data-act=sound] use').setAttribute('href', sound ? '#i-on' : '#i-off'); $('[data-act=sound]').setAttribute('aria-pressed', sound); };
const acts = {
  settings() { typedNames(); fillSettings(cfg, S.teams.map(t => t.name)); $('#settings').showModal(); },
  theme() { LIGHT = !LIGHT; paintTheme(); save(); },
  undo, timer: toggleTimer, timerReset: resetTimer, back: () => show('play'), replay: () => show('end', true), skip: () => closeShow(), voice() { cfg.voice = !cfg.voice; paintVoice(); save(); },
  sound() { sound = !sound; paintSound(); sfx.pick(); save(); toast(sound ? 'الصوت يعمل' : 'الصوت مغلق'); },
  full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => toast('اضغط F11 لملء الشاشة')),
  async new() {
    if (!await ask('بدء مسابقة جديدة؟', 'ستُمسح نتائج هذه المسابقة، وتبقى أسماء الفرق والإعدادات.', 'امسح وابدأ من جديد')) return;
    S = freshState(S.teams.map(t => t.name)); history = []; resetTimer(); show('start');
  },
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (a) acts[a.dataset.act]();
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});
$('#startForm').onsubmit = e => { e.preventDefault(); typedNames(); S = freshState(S.teams.map(t => t.name)); history = []; resetTimer(); show('play'); };

const applyMotion = () => { REDUCED = !cfg.motion; document.documentElement.classList.toggle('calm', REDUCED); };
load(); applyMotion(); paintTheme(); paintSound(); resetTimer(); show(S.phase); requestAnimationFrame(frame);
document.fonts?.ready.then(() => scales.forEach(measure));
