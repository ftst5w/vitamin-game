/* ---------- the announcement: a 3D ride from last place, through a capsule race, to the champion, then second ---------- */
const PLACE = ['الأول', 'الثاني', 'الثالث', 'الرابع'];
const GOLD = rgbOf([.83, .12, 86]), PALE = [.8, .95, .87];
let showTl = null, stage = null;
const ranking = () => {
  const r = [...active()].sort(cmp), pos = t => r.findIndex(x => cmp(x, t) === 0);
  return { r, pos, wins: r.filter(t => pos(t) === 0) };
};
function whyWon({ r, wins }) {
  const [w, x] = r, base = `${balanced(w)} من 4 فيتامينات موزونة`;
  if (wins.length > 1) return 'تعادل كامل في كل شيء';
  if (total(w) !== total(x)) return base;
  return balanced(w) !== balanced(x) ? `حسمها التوازن: ${base}` : w.right !== x.right ? `حسمتها الإجابات الصحيحة: ${w.right} مقابل ${x.right}` : 'حسمها جزء من الواحد بالمئة';
}

/* recorded commentator, crowd and impacts. No music. */
const CLIPS = /*AUDIO*/{};
const reel = { buf: {}, live: new Set() };
async function loadReel() {
  ac ??= new AudioContext(); ac.resume();
  if (!reel.out) { reel.out = ac.createDynamicsCompressor(); reel.gain = ac.createGain(); reel.out.connect(reel.gain).connect(ac.destination); reel.bed = ac.createGain(); reel.bed.connect(reel.out); }
  await Promise.all(Object.keys(CLIPS).filter(k => !reel.buf[k]).map(async k => {
    try { reel.buf[k] = await ac.decodeAudioData(Uint8Array.from(atob(CLIPS[k]), c => c.charCodeAt(0)).buffer); } catch { }
  }));
}
function cue(k, v = 1, rate = 1, bed) {
  if (!reel.buf[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = reel.buf[k]; s.playbackRate.value = rate; g.gain.value = v;
  s.connect(g).connect(bed ? reel.bed : reel.out); s.loop = !!bed; s.start(); reel.live.add(s); s.onended = () => reel.live.delete(s);
  // the crowd drops under the commentator
  if (k.startsWith('v_')) { const t = ac.currentTime, b = reel.bed.gain; b.cancelScheduledValues(t); b.setTargetAtTime(.35, t, .06); b.setTargetAtTime(1, t + s.buffer.duration, .3); }
}
const lasts = k => reel.buf[k]?.duration ?? 1.2;
const hush = () => { reel.live.forEach(s => { try { s.stop(); } catch { } }); reel.live.clear(); };
const paintVoice = () => { const b = $('[data-act=voice]'); $('use', b).setAttribute('href', cfg.voice ? '#i-on' : '#i-off'); b.setAttribute('aria-pressed', cfg.voice); if (reel.gain) reel.gain.gain.value = cfg.voice ? 1 : 0; };

async function ceremony() {
  const box = $('#show'), q = s => $(s, box);
  try { stage ??= new Stage3D($('#sky')); } catch { return finale(); } // no 3D here: go straight to the table
  const token = showTl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' }, onComplete: closeShow }), tl = token;
  $('#end').inert = true; box.hidden = false; box.className = ''; box.focus();
  await loadReel(); if (showTl !== token) return; paintVoice();

  const rank = ranking(), { r, pos, wins } = rank, tap = cfg.pace === 'tap', tall = box.clientHeight > box.clientWidth * 1.2 ? 1.3 : 1, cam = stage.cam, rnd = (a, b) => a + Math.random() * (b - a);
  const col = new Map(r.map(t => [t, rgbOf(VITS[S.teams.indexOf(t)].hue)]));
  const [place, card, name, pct, note, crownEl, flash, title, count, ring, shelf, aura] = ['.place', '.card', '.card strong', '.card b', '.card p', '.show-crown', '.flash', '.title', '.count', '.ring', '.shelf', '.aura'].map(q);
  const words = $$('.title span', box), tags = $$('.tag', box);

  /* --- world --- */
  const actors = [], bits = [], w = { v: 14, axis: 2, slow: 1, spin: 0, gate: 0, gateY: 30, gateX: 0, gateR: 6.6, halo: 0, haloR: 7, swirl: 0, swirlR: 9, sx: 0 };
  const actor = (t, o) => { const a = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, open: 0, glow: 0, a: 1, vib: 0, turn: 0, jet: 0, c: t ? col.get(t) : GOLD, ...o }; actors.push(a); return a; };
  const field = Array.from({ length: 150 }, (_, i) => ({ x: rnd(-32, 32), y: rnd(-32, 32), z: rnd(-32, 32), thin: i % 3 > 0, c: i % 3 ? PALE : rgbOf(VITS[i % 4].hue), r: rnd(0, 6), k: rnd(.7, 1.3) }));
  const burst = (x, y, z, n, c, power = 1, up = 3) => { for (let i = 0; i < n && bits.length < 300; i++) { const a = rnd(0, 6.28), e = rnd(-1, 1), p = rnd(5, 19) * power, f = Math.sqrt(1 - e * e); bits.push({ x, y, z, vx: Math.cos(a) * f * p, vy: e * p + up, vz: Math.sin(a) * f * p, r: a, vr: rnd(-7, 7), s: rnd(.07, .2), c: i % 3 ? c : GOLD, t: rnd(1.6, 3) }); } };
  const wrap = (v, c) => ((v - c + 32) % 64 + 64) % 64 - 32 + c;
  const haloC = VITS.map(v => rgbOf(v.hue));
  let last = performance.now(), clock = 0;
  function draw(now) {
    if (showTl !== token) return; requestAnimationFrame(draw);
    const ms = now - last, dt = Math.min(.05, ms / 1000) * w.slow; last = now; clock += dt; if (clock > .6) stage.pace(ms);
    stage.begin();
    for (const f of field) { // streaks stretch with speed, along the direction of travel
      const d = w.v * dt * f.k; if (w.axis === 2) f.z += d; else if (w.axis === 1) f.y -= d; else f.x -= d; f.r += dt * f.k;
      const x = wrap(f.x, cam.x), y = wrap(f.y, cam.y), z = wrap(f.z, cam.z - 14);
      if (Math.hypot(x - cam.tx, y - cam.ty) < 4.5 && z > -9) continue; // keep the subject clear
      if (f.thin) stage.put(x, y, z, .035, f.c, w.axis === 2 ? 1.571 : 0, 0, w.axis ? 0 : 1.571, 3 + Math.min(60, Math.abs(w.v) * 1.1), 0, 1, Math.min(.75, .12 + Math.abs(w.v) / 70));
      else stage.put(x, y, z, .3, f.c, f.r, f.r * .7, 0, 1);
    }
    for (const a of actors) {
      a.ry += a.turn * dt; const j = a.vib * w.slow;
      stage.put(a.x + rnd(-j, j), a.y + rnd(-j, j), a.z, a.s, a.c, a.rx, a.ry, a.rz + rnd(-j, j) * .5, 1, a.open, a.glow, a.a);
      if (a.jet > 0 && bits.length < 300) for (let i = 0; i < 2; i++) if (Math.random() < a.jet * w.slow * 1.2) bits.push({ x: a.x + rnd(-.4, .4), y: a.y - 2.5 * a.s, z: a.z + rnd(-.4, .4), vx: rnd(-1.5, 1.5), vy: rnd(-26, -15), vz: rnd(-1.5, 1.5), r: 0, vr: 5, s: rnd(.12, .3), c: Math.random() < .5 ? GOLD : a.c, t: .55, hot: 1 });
    }
    for (let i = bits.length; i--;) {
      const p = bits[i]; p.t -= dt; if (p.t <= 0) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; }
      if (!p.hot) { p.vy -= 13 * dt; p.vx *= 1 - .7 * dt; p.vz *= 1 - .7 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      stage.put(p.x, p.y, p.z, p.hot ? p.s * (.35 + p.t * 1.4) : p.s, p.c, p.r, p.r * .6, p.r * .3, 1, 0, p.hot ? 1 : 0, Math.min(1, p.t * 2.5));
    }
    w.spin += dt;
    if (w.gate) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283 + w.spin * .8; stage.put(w.gateX + Math.cos(a) * w.gateR, w.gateY, Math.sin(a) * w.gateR, .28, i % 2 ? GOLD : [1, 1, 1], 1.571, -a, 0, 1, 0, .55, w.gate); }
    if (w.halo) for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283 + w.spin * .7, R = w.haloR + Math.sin(a * 5 + w.spin * 3) * .16; stage.put(w.sx + Math.cos(a) * R, Math.sin(a) * R, Math.sin(a * 2 + w.spin) * 1.2 - 1, .19, haloC[i % 4], 0, w.spin * 3, a, 1, 0, .12, w.halo); }
    if (w.swirl) for (let i = 0; i < 48; i++) { const a = i * 2.4 + w.spin * 5, k = i / 48 * 2 - 1, R = w.swirlR * (.6 + .4 * Math.cos(k)); stage.put(w.sx + Math.cos(a) * R, k * w.swirlR * .6, Math.sin(a) * R, .17, i % 2 ? PALE : GOLD, a, a, 0, 1.4, 0, .3, w.swirl); }
    stage.end();
    const W = box.clientWidth, H = box.clientHeight;
    tags.forEach((g, i) => { const a = racers[i]; if (!a) return; const [x, y] = stage.project(a.x, a.y + 2.9 * a.s, a.z); g.style.transform = `translate(${(x * W).toFixed(1)}px,${(y * H).toFixed(1)}px) translate(-50%,-100%)`; });
    if (champ) { const [x, y] = stage.project(champ.x, champ.y + (champ.open + 2.2) * champ.s, champ.z); crownEl.style.left = x * 100 + '%'; crownEl.style.top = y * 100 + '%'; }
  }
  let racers = [], champ = null;

  /* --- helpers --- */
  const say = t => q('.said').textContent = t;
  const fit = (el, max, high) => { let f = max; el.style.fontSize = f + 'px'; while (f > 14 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > high)) el.style.fontSize = (f *= .94) + 'px'; };
  const from = (el, a, b, at) => tl.fromTo(el, a, { ...b, immediateRender: false }, at);
  const at = () => tl.duration();
  const sound = (k, t = at(), v, rate) => tl.call(cue, [k, v, rate], Math.max(0, t));
  const hold = () => { if (tap) tl.addPause(at(), () => box.classList.add('wait')); };
  const shelve = (t, p) => { const li = document.createElement('li'); li.style.order = p; li.innerHTML = `<b>${p + 1}</b><span>${esc(t.name)}</span>`; shelf.append(li); gsap.from(li, { opacity: 0, y: 24, scale: .8, duration: .45, ease: 'back.out(2)' }); };
  const shock = (big = 1) => { gsap.fromTo(ring, { scale: .1, opacity: .9 }, { scale: 2.6 * big, opacity: 0, duration: .75, ease: 'expo.out' }); gsap.fromTo(cam, { shake: 1.1 * big }, { shake: 0, duration: .7, ease: 'power2.out' }); };
  // the arena takes the team's colour
  const light = (t, k, to = .85) => tl.call(() => aura.style.setProperty('--tc', t ? `oklch(${VITS[S.teams.indexOf(t)].hue.join(' ')})` : 'var(--brass)'), null, k).to(aura, { opacity: to, duration: .12 }, k).to(aura, { opacity: to * .45, duration: 1.2 }, k + .14);
  const slam = (el, t, big = 2.6) => from(el, { opacity: 0, scale: big, rotation: rnd(-4, 4) }, { opacity: 1, scale: 1, rotation: 0, duration: .32, ease: 'power4.in' }, t);
  const dress = (who, text, isChamp) => {
    const h = box.clientHeight; name.textContent = who; pct.textContent = '0%'; note.textContent = text; note.hidden = !text;
    fit(name, Math.min(h * (isChamp ? .15 : .125), box.clientWidth * .14), h * (isChamp ? .19 : .17)); gsap.set(card, { opacity: 0, x: 0, scale: 1 });
  };
  const tally = (v, t, d) => { const n = { v: 0 }; tl.to(n, { v, duration: d, ease: 'power2.out', onUpdate: () => pct.textContent = Math.round(n.v) + '%' }, t); };
  // the camera whips to the next stop; everything streaks sideways and text is thrown off with it
  const whip = (X, d = .5) => {
    const t = at(); sound('whoosh', t, .9);
    tl.set(w, { axis: 0 }, t).to(w, { v: 190, duration: d * .5, ease: 'power2.in' }, t).to(w, { v: 8, duration: d * .6 }, t + d * .5)
      .to(aura, { opacity: 0, duration: .3 }, t).to([card, place, crownEl], { x: () => box.clientWidth * .7, opacity: 0, duration: d * .5, ease: 'power3.in' }, t)
      .to(cam, { x: X, tx: X, y: 0, ty: 0, z: 11, tz: 0, duration: d, ease: 'power3.inOut' }, t).to(cam, { roll: -.22, duration: d * .5, ease: 'power2.in' }, t).to(cam, { roll: 0, duration: d * .8, ease: 'back.out(2)' }, t + d * .5)
      .set([card, place, crownEl], { x: 0 }, t + d);
    return t + d;
  };

  /* --- reveals: three different entrances so no two places feel the same --- */
  let X = 0;
  function reveal(t, how) {
    const p = pos(t), label = 'المركز ' + PLACE[p], k = 'v_p' + (p + 1), a = actor(t, { a: 0 }); X += 60; const here = X;
    const t0 = whip(here); tl.set(a, { x: here, a: 1 }, t0 - .25).set(w, { axis: 2, v: 26 }, t0);
    tl.call(() => { place.textContent = label; w.sx = here; }, null, t0 - .1); sound(k, t0 - .1, 1.25);
    let hit;
    if (how === 0) { // meteor: tumbles in from the distance and stops in our face
      hit = t0 + 1; from(a, { z: -90, y: 14, rx: -19, rz: 1.2 }, { z: 1.5, y: 0, rx: 0, rz: 0, duration: 1, ease: 'power2.in' }, t0);
      tl.to(a, { z: 0, duration: .5, ease: 'back.out(3)' }, hit);
    } else if (how === 1) { // the camera spirals down around it while capsules are sucked in
      hit = t0 + 1.25; const o = { k: 0 }; tl.set(a, { turn: 9 }, t0).set(w, { swirl: 1, swirlR: 15 }, t0).to(w, { swirlR: .8, duration: 1.25, ease: 'power2.in' }, t0).set(w, { swirl: 0 }, hit);
      from(o, { k: 0 }, { k: 1, duration: 1.25, ease: 'power1.inOut', onUpdate: () => { const g = o.k * 6.283, b = Math.sin(o.k * 3.1416), R = 11 + 13 * b; cam.x = here + Math.sin(g) * R; cam.z = Math.cos(g) * R; cam.y = 11 * b; } }, t0);
      tl.to(a, { turn: 1, duration: .5 }, hit);
    } else { // chases into frame from below, rolls once, salutes
      hit = t0 + .8; from(a, { x: here - 16, y: -14, rz: -5.4 }, { x: here, y: 0, rz: 0, duration: .8, ease: 'back.out(1.3)' }, t0);
    }
    sound(how === 2 ? 'whoosh' : 'hit', how === 2 ? t0 : hit - .02, .9); if (how < 2) tl.call(() => { shock(.8); burst(here, 0, 0, 22, a.c, .6); }, null, hit);
    slam(place, hit - .3);
    hold();
    // pressure: it trembles and heats up, we lean in
    const c0 = Math.max(at(), hit + .35), dur = how === 2 ? .35 : .6;
    tl.to(a, { vib: .13, glow: .5, duration: dur, ease: 'power2.in' }, c0).to(cam, { z: 8.6, duration: dur, ease: 'power2.in' }, c0);
    const o0 = c0 + dur; tl.call(dress, [t.name, '', false], o0 - .02);
    tl.set(a, { vib: 0 }, o0).to(a, { open: 2.35 * tall, glow: 0, duration: .5, ease: 'back.out(1.8)' }, o0).to(cam, { z: 14, duration: .5, ease: 'expo.out' }, o0);
    tl.call(() => { shock(); burst(here, 0, 1, 80, a.c); say(`${label}: ${t.name}، ${total(t)}%`); }, null, o0);
    light(t, o0); sound('pop', o0, 1); sound('clap', o0 + .15, how === 2 ? .9 : .6);
    from(card, { opacity: 0, scale: 3 }, { opacity: 1, scale: 1, duration: .38, ease: 'power4.out' }, o0 + .03); tally(total(t), o0 + .15, .7);
    // never a frozen frame: the camera drifts and the halves turn while the name is read
    tl.to(a, { turn: 1.4, duration: .3 }, o0).to(cam, { x: here + (how ? -2.2 : 2.2), y: .8, z: 13.4, duration: 2.1, ease: 'sine.inOut' }, o0 + .5);
    tl.call(shelve, [t, p], o0 + 2.5).to({}, { duration: .1 }, o0 + 2.5);
  }

  /* --- opening: we fly through a storm of capsules --- */
  shelf.innerHTML = ''; say(''); Object.assign(cam, { x: 0, y: 0, z: 10, tx: 0, ty: 0, tz: 0, roll: 0, fov: 72, shake: 0 });
  gsap.set(shelf, { opacity: 1 }); gsap.set([aura, place, card, crownEl, flash, count, ring, ...words, ...tags], { opacity: 0, x: 0 }); gsap.set(title, { opacity: 1, scale: 1 });
  tl.call(cue, ['crowd', .5, 1, true], 0); sound('whoosh', 0, .8, .7); sound('v_intro', .25, 1.25);
  from(flash, { opacity: 1 }, { opacity: 0, duration: .5 }, 0);
  from(w, { v: 6 }, { v: 95, duration: 1.6, ease: 'power2.in' }, 0); from(cam, { roll: -.7, fov: 95 }, { roll: 0, fov: 60, duration: 1.8, ease: 'power2.inOut' }, 0);
  words.forEach((e, i) => { slam(e, .3 + i * .45, 5); tl.call(shock, [.6], .62 + i * .45); sound('hit', .6 + i * .45, .5, 1.3); });
  const t1 = Math.max(2.1, .2 + lasts('v_intro'));
  tl.to(title, { opacity: 0, scale: 4, duration: .35, ease: 'power3.in' }, t1).to(cam, { fov: 50, duration: .4 }, t1).to(w, { v: 14, duration: .4 }, t1);

  r.slice(Math.max(2, wins.length)).reverse().forEach((t, i) => reveal(t, i % 2));

  /* --- the race: two capsules left, one finish ring --- */
  const tie = wins.length > 1, two = Math.random() < .5 ? [r[0], r[1]] : [r[1], r[0]], W = two.indexOf(r[0]), side = W ? 1 : -1; // side -1: winner on the left
  if (wins.length < 3) {
    X += 60; const R = X, N = box.clientWidth > box.clientHeight * 1.2 ? 1.65 : 1, A = actor(two[0], { a: 0, s: .85 }), B = actor(two[1], { a: 0, s: .85 }), win = W ? B : A, lose = W ? A : B;
    const t0 = whip(R, .55);
    tl.call(() => {
      racers = [A, B]; w.gateX = R; w.gateR = 4.4 + 3 * N; two.forEach((t, i) => { tags[i].textContent = t.name; fit(tags[i], Math.min(box.clientHeight * .06, box.clientWidth * .062), box.clientHeight * .14); tags[i].style.setProperty('--tc', `oklch(${VITS[S.teams.indexOf(t)].hue.join(' ')})`); });
      place.textContent = 'بقي فريقان'; say(`بقي فريقان: ${two[0].name} و${two[1].name}`);
    }, null, t0 - .1);
    tl.set([A, B], { a: 1, y: -1, z: 0 }, t0 - .2).set(w, { axis: 1, v: 3 }, t0).to(cam, { z: 15, duration: .5 }, t0); sound('v_two', t0, 1.25);
    slam(place, t0 + .1);
    from(A, { x: R - 26, rz: -2 }, { x: R - 3.4 * N, rz: 0, duration: .55, ease: 'back.out(1.6)' }, t0 + .15); from(B, { x: R + 26, rz: 2 }, { x: R + 3.4 * N, rz: 0, duration: .55, ease: 'back.out(1.6)' }, t0 + .5);
    [0, 1].forEach(i => { slam(tags[i], t0 + .3 + i * .35); sound('whoosh', t0 + .1 + i * .35, .5, 1.3); }); tl.set([A, B], { turn: 1.5 }, t0);
    // the hall counts down with the commentator
    let c = Math.max(at(), t0 + .1 + lasts('v_two')) + .1; tl.to(place, { opacity: 0, duration: .2 }, c - .1);
    ['3', '2', '1'].forEach((n, i) => {
      tl.call(() => { count.textContent = n; shock(.35); }, null, c); sound('v_' + n, c, 1.3);
      from(count, { opacity: 0, scale: 3.4 }, { opacity: 1, scale: 1, duration: .22, ease: 'power3.out' }, c); tl.to(count, { opacity: 0, scale: .4, duration: .2, ease: 'power2.in' }, c + .55);
      tl.to([A, B], { vib: .03 + i * .03, glow: i * .12, duration: .3 }, c).to(cam, { z: 14 - i * 1.4, y: -i * 1.1, duration: .5 }, c); c += .8;
    });
    // lift-off
    const g = c; tl.to(shelf, { opacity: 0, duration: .3 }, g); light(null, g, .5); sound('v_go', g, 1.35); sound('hit', g, 1); sound('cheer', g + .1, .55);
    tl.call(() => { shock(1.3); burst(R, -3, 0, 60, PALE, .9, -2); }, null, g).set([A, B], { jet: 1, vib: .05, glow: 0, turn: 4 }, g)
      .to(w, { v: 120, duration: .9, ease: 'power2.in' }, g).to(cam, { z: 16.5, y: -5, fov: 58, duration: .8 }, g);
    // [seconds, winner height, loser height, winner x, loser x, camera roll]: lead changes, a bump, another change
    const leg = [[.9, -2.6, 1.9, 3.4, 3.4, .1], [1, 2.2, -1.8, 3.2, 3.4, -.12], [.55, .3, .1, 1.05, 1.05, .05], [.5, -1.8, .9, 4, 4, -.06], [.95, 1.6, -.6, 3.3, 3.3, .13], [.85, -1.5, 2.2, 3.4, 3.4, -.08]];
    let s = g + .35;
    leg.forEach(([d, wy, ly, wx, lx, roll], i) => {
      tl.to(win, { y: wy, x: R + side * wx * (wx < 2 ? 1 : N), rz: -side * (wx < 2 ? .25 : 0), duration: d, ease: i === 2 ? 'power2.in' : 'sine.inOut' }, s).to(lose, { y: ly, x: R - side * lx * (lx < 2 ? 1 : N), rz: side * (lx < 2 ? .25 : 0), duration: d, ease: i === 2 ? 'power2.in' : 'sine.inOut' }, s).to(cam, { roll, duration: d, ease: 'sine.inOut' }, s);
      if (i === 2) { sound('hit', s + d - .03, .9, 1.2); tl.call(() => { shock(.9); burst(R, .5, .5, 45, GOLD, .9); }, null, s + d); } else if (i) sound('whoosh', s + .1, .55, 1.15);
      s += d;
    });
    sound('v_lead', g + 1.15, 1.25); sound('gasp', g + 3.25, .7);
    // the ring comes into sight, time almost stops, the loser still in front
    tl.set(w, { gate: 1, gateY: 34 }, s - .7).to(w, { gateY: 7.2, duration: 1, ease: 'power2.out' }, s - .7);
    tl.to(w, { slow: .1, duration: .45, ease: 'power2.out' }, s).to(cam, { z: 11.5, y: -1, ty: 2, fov: 50, roll: .05, duration: 1.7, ease: 'power1.inOut' }, s).call(() => { reel.bed.gain.setTargetAtTime(.12, ac.currentTime, .1); }, null, s);
    sound('v_close', s + .15, 1.2); tl.to(win, { y: 1.8, duration: 1.8, ease: 'power1.inOut' }, s).to(lose, { y: 2, duration: 1.8, ease: 'power1.inOut' }, s);
    tl.call(() => { place.textContent = 'من سيصل أولًا؟'; }, null, s + .1); slam(place, s + .1); tl.to({}, { duration: .1 }, s + 1.9); hold();
    const f = at(); tl.set(w, { slow: 1 }, f).call(() => reel.bed.gain.setTargetAtTime(1, ac.currentTime, .1), null, f); sound('whoosh', f, 1, .8); tl.to(place, { opacity: 0, duration: .15 }, f);
    if (tie) tl.to([A, B], { y: 24, duration: .5, ease: 'power2.in' }, f).to(cam, { ty: 9, duration: .5, ease: 'power2.in' }, f);
    else tl.to(win, { y: 26, duration: .5, ease: 'power2.in' }, f).set(lose, { jet: 0 }, f).to(lose, { y: -9, rz: side * 1.4, duration: .55, ease: 'power2.in' }, f).to(cam, { ty: 9, duration: .5, ease: 'power2.in' }, f).to(tags[1 - W], { opacity: .25, duration: .3 }, f);
    tl.call(() => burst(R, 7, 0, 90, GOLD, 1.2), null, f + .3);
  }

  /* --- the champion --- */
  const all = wins.map(t => t.name).join(' و'), C = X += 60, hero = actor(r[0], { x: C, a: 0, s: 1.05 }), z0 = at();
  tl.to(flash, { opacity: 1, duration: .1, ease: 'power2.in' }, z0 - .08);
  const z = z0 + .04;
  tl.call(() => { racers = []; champ = hero; w.sx = C; bits.length = 0; dress(all, whyWon(rank), true); say(`${wins.length > 1 ? 'الأبطال' : 'البطل'}: ${all}، ${total(r[0])}%`); }, null, z)
    .set([place, ...tags], { opacity: 0 }, z).set(shelf, { opacity: 1 }, z).set(actors.filter(a => a !== hero), { a: 0 }, z).set(hero, { a: 1, open: 0, turn: 2.2 }, z).set(w, { axis: 2, v: 22, gate: 0, slow: 1, halo: 1, haloR: 2 }, z)
    .set(cam, { x: C - 9, y: -9, z: 9, tx: C, ty: 0, tz: 0, roll: .5, fov: 62 }, z).to(flash, { opacity: 0, duration: .6 }, z);
  light(r[0], z + .45, 1); sound(tie ? 'v_tie' : 'v_win', z + .1, 1.4); sound('hit', z, 1, .8); sound('cheer', z + .1, 1); sound('roar', z + .25, .9);
  tl.to(cam, { x: C, y: 0, z: 15.4, roll: 0, fov: 50, duration: 1.1, ease: 'expo.out' }, z).to(w, { haloR: 6.3, duration: 1.2, ease: 'expo.out' }, z)
    .to(hero, { open: 2.65 * tall, duration: .7, ease: 'back.out(1.7)' }, z + .45);
  [.45, 1.5, 2.6].forEach((d, i) => tl.call(() => { shock(i ? .3 : 1.4); burst(C + (i ? (i > 1 ? 6 : -6) : 0), i ? -4 : 0, i ? -3 : 1, i ? 70 : 150, GOLD, i ? .9 : 1.3, i ? 12 : 4); }, null, z + d)); sound('pop', z + .45, 1);
  from(card, { opacity: 0, scale: 5 }, { opacity: 1, scale: 1, duration: .5, ease: 'power4.out' }, z + .5); tally(total(r[0]), z + .7, 1.2);
  from(crownEl, { opacity: 0, yPercent: -420, rotation: -200, xPercent: -50 }, { opacity: 1, yPercent: -80, rotation: 0, xPercent: -50, duration: .75, ease: 'bounce.out' }, z + 1.2);
  sound('v_congrats', z + .3 + lasts(tie ? 'v_tie' : 'v_win'), 1.3);
  tl.to(cam, { x: C + 3.4, y: 1.4, z: 14.6, duration: 2.2, ease: 'sine.inOut' }, z + 1.2).to(cam, { x: C - 2.6, y: -.8, duration: 2.4, ease: 'sine.inOut' }, z + 3.4).to({}, { duration: .1 }, z + 5.6);

  if (!tie) { hold(); tl.call(shelve, [r[0], 0]).set(w, { halo: 0 }, '+=.3'); reveal(r[1], 2); }
  const end = at(); tl.to(flash, { opacity: 1, duration: .3, ease: 'power2.in' }, end).call(() => {
    // the crowd carries over into the table instead of being cut
    reel.live.forEach(s => s.loop && s.stop(ac.currentTime + .3));
  }, null, end + .1);
  requestAnimationFrame(n => { last = n; draw(n); }); tl.play();
}
function goOn() { const b = $('#show'); if (showTl?.paused() && b.classList.contains('wait')) { b.classList.remove('wait'); showTl.play(); } }
function closeShow() {
  if (!showTl) return; const done = showTl.progress() === 1; showTl.kill(); showTl = null; if (!done) hush();
  $('#show').hidden = true; $('#end').inert = false;
  if (S.phase === 'end') finale();
}
$('#sky').addEventListener('webglcontextlost', () => { stage = null; closeShow(); });
$('#show').onclick = e => { if (!e.target.closest('button')) goOn(); };
document.addEventListener('keydown', e => {
  if (!showTl) return;
  if (e.key === 'Escape') { e.preventDefault(); closeShow(); }
  // presentation clickers send PageDown or an arrow
  else if ([' ', 'Enter', 'PageDown', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(e.key) && !e.target.closest('button')) { e.preventDefault(); goOn(); }
});
