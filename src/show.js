/* ---------- the announcement: last place up, a duel on the great balance, the champion, then second ---------- */
// Only transforms and opacity move, plus one small canvas that sleeps when empty, so weak laptops keep up.
const PLACE = ['الأول', 'الثاني', 'الثالث', 'الرابع'];
let showTl = null;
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
Object.assign(sfx, {
  thump: (v = .3) => { tone(95, 0, .22, 'sine', v, 42); tone(60, .02, .3, 'triangle', v * .7, 34); },
  creak: () => tone(150, 0, .35, 'triangle', .06, 118),
  open: () => { tone(110, 0, .6, 'sine', .3, 45); [392, 523, 659].forEach((f, i) => tone(f, .04 + i * .05, .6, 'triangle', .1)); },
  boom: () => { tone(120, 0, 1.4, 'sine', .4, 28); tone(70, 0, 1, 'triangle', .3, 30); },
});

function ceremony() {
  const box = $('#show'), q = s => $(s, box), rank = ranking(), { r, pos, wins } = rank;
  const hue = t => VITS[S.teams.indexOf(t)].hue, colour = t => `oklch(${hue(t).join(' ')})`;
  const [place, pill, lid, cup, glow, card, name, pct, note, crownEl, rays, duel, beam, flash, cam, cones, title] =
    ['.place', '.pill', '.lid', '.cup', '.glow', '.card', '.card strong', '.card b', '.card p', '.show-crown', '.rays', '.duel', '.g-beam', '.flash', '.cam', '.cones', '.title'].map(q);
  const pans = $$('.pan', box), tap = cfg.pace === 'tap';
  // the winner's side is random, so the audience cannot guess it from the seating
  const side = Math.random() < .5 ? 0 : 1, tilt = { a: 0 };
  const lean = () => {
    beam.style.transform = `rotate(${tilt.a}deg)`; const s = Math.sin(tilt.a * Math.PI / 180) / 2;
    pans.forEach((p, i) => p.style.transform = `translateY(calc(var(--W) * ${(i ? s : -s).toFixed(4)}))`);
  };
  const fit = (el, max, high) => { let f = max; el.style.fontSize = f + 'px'; while (f > 14 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > high)) el.style.fontSize = (f *= .94) + 'px'; };
  const say = t => q('.said').textContent = t;
  const boom = (n, y = .52, power = 1) => pills($('#sparks'), (w, h) => Array.from({ length: n }, () => {
    const a = Math.random() * 6.28, v = (3 + Math.random() * 13) * power * h / 900;
    return { x: w / 2, y: h * y, vx: Math.cos(a) * v * 1.5, v: Math.sin(a) * v - 5 * power * h / 900, a: a, w: (Math.random() - .5) * .3, s: (6 + Math.random() * 9) * Math.max(.6, h / 900) };
  }), .2);

  $('#end').inert = true; box.hidden = false; box.classList.remove('wait'); box.focus();
  q('.shelf').innerHTML = ''; say('');
  gsap.set([place, pill, card, crownEl, rays, duel, flash, glow, title], { opacity: 0 });
  gsap.set(cam, { scale: 1 }); lean();

  const tl = showTl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: closeShow });
  const from = (el, a, b, at) => tl.fromTo(el, a, { ...b, immediateRender: false }, at);
  // presenter-paced mode: the scene holds its breath until a tap or a clicker press
  const hold = () => { if (tap) tl.addPause(tl.duration(), () => box.classList.add('wait')); };
  const shelve = (t, p) => { const li = document.createElement('li'); li.style.order = p; li.innerHTML = `<b>${p + 1}</b><span>${esc(t.name)}</span>`; q('.shelf').append(li); gsap.from(li, { opacity: 0, y: 20, duration: .4 }); };

  const dress = (label, who, tone, text, champ) => {
    const h = box.clientHeight;
    place.textContent = label; pill.style.setProperty('--pc', tone); name.textContent = who; pct.textContent = '0%'; note.textContent = text; note.hidden = !text;
    box.classList.toggle('champ', champ); fit(name, Math.min(h * (champ ? .125 : .1), box.clientWidth * .13), h * (champ ? .16 : .15));
    gsap.set([lid, cup], { yPercent: 0, rotation: 0, opacity: 1 }); gsap.set([card, glow], { opacity: 0 });
  };
  const open = (at, value, by, big) => {
    const n = { v: 0 };
    tl.to(lid, { yPercent: -by, rotation: -6, duration: .8, ease: 'expo.out' }, at).to(cup, { yPercent: by, rotation: 5, duration: .8, ease: 'expo.out' }, at);
    from(glow, { opacity: 0, scale: .2 }, { opacity: 1, scale: 1, duration: .7 }, at);
    from(card, { opacity: 0, scale: .55 }, { opacity: 1, scale: 1, duration: .6, ease: `back.out(${big ? 1.9 : 1.4})` }, at + .06);
    tl.to(n, { v: value, duration: big ? 1.3 : .8, ease: 'power2.out', onUpdate: () => pct.textContent = Math.round(n.v) + '%' }, at + .15);
  };
  const clear = (t, p) => tl.to([card, lid, cup, glow, place, crownEl, rays], { opacity: 0, duration: .35, ease: 'power1.in' }).call(() => { if (t) shelve(t, p); }).to({}, { duration: .25 });

  function reveal(t) {
    const p = pos(t), label = 'المركز ' + PLACE[p];
    tl.call(dress, [label, t.name, colour(t), '', false]).set(crownEl, { opacity: 0 });
    from(place, { opacity: 0, yPercent: 70 }, { opacity: 1, yPercent: 0, duration: .5 });
    from(pill, { opacity: 1, yPercent: -260, rotation: -34, scaleX: 1, scaleY: 1 }, { opacity: 1, yPercent: 0, rotation: 0, duration: .55, ease: 'power2.in' }, '<.15');
    tl.call(() => { sfx.thump(); });
    from(pill, { scaleX: 1.14, scaleY: .82 }, { scaleX: 1, scaleY: 1, duration: .55, ease: 'elastic.out(1.1,.42)' });
    hold();
    // the capsule knocks from inside, each time sooner, then goes silent
    for (const [d, a] of [[.42, 4], [.3, 6], [.2, 8]]) tl.call(sfx.thump, [.16]).to(pill, { keyframes: { rotation: [0, -a, a * .8, 0] }, duration: d, ease: 'none' });
    tl.to({}, { duration: .4 }).call(() => { sfx.open(); boom(26); say(`${label}: ${t.name}، ${total(t)}%`); });
    open(tl.duration(), total(t), 80, false);
    tl.to({}, { duration: 1.7 }); clear(t, p);
  }

  // opening: house lights down, two beams search the dark
  from(cones, { opacity: 0 }, { opacity: 1, duration: .8 });
  from(title, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .8 }, '<.2');
  tl.call(sfx.thump).to({}, { duration: .9 }).to(title, { opacity: 0, scale: 1.08, duration: .4, ease: 'power1.in' });

  r.slice(Math.max(2, wins.length)).reverse().forEach(reveal);

  const two = side ? [r[1], r[0]] : [r[0], r[1]], tie = wins.length > 1, end = side ? 9 : -9;
  if (wins.length < 3) {
    tl.call(() => {
      place.textContent = 'بقي فريقان';
      pans.forEach((p, i) => { p.style.setProperty('--pc', colour(two[i])); const n = $('strong', p); n.textContent = two[i].name; fit(n, Math.min(box.clientHeight * .055, box.clientWidth * .06), box.clientHeight * .13); p.style.opacity = 1; });
      tilt.a = 0; lean(); say(`بقي فريقان: ${r[0].name} و${r[1].name}`);
    });
    from(place, { opacity: 0, yPercent: 70 }, { opacity: 1, yPercent: 0, duration: .5 });
    from(duel, { opacity: 0, yPercent: 12 }, { opacity: 1, yPercent: 0, duration: .8 }, '<.1');
    from(pans.map(p => $('.mini', p)), { opacity: 0, yPercent: -160 }, { opacity: 1, yPercent: 0, duration: .5, ease: 'power2.in', stagger: .35 }, '<.5');
    from(pans.map(p => $('strong', p)), { opacity: 0 }, { opacity: 1, duration: .3, stagger: .35 }, '<.5');
    tl.call(() => { place.textContent = 'من ترجح كفّته؟'; sfx.thump(); });
    // the balance cannot decide: long, shorter, shorter, silence, verdict. The push-in grows with the pressure.
    const swings = [[6, 1.1], [-7, .95], [6, .75], [-5, .6], [4, .45], [-3, .35], [0, .5]];
    tl.to(cam, { scale: 1.1, duration: 4.7, ease: 'power1.in' }, 'swing');
    swings.forEach(([a, d], i) => tl.call(i % 2 ? sfx.creak : sfx.thump, [.2], i ? '>' : 'swing').to(tilt, { a, duration: d, ease: 'sine.inOut', onUpdate: lean }, '<'));
    tl.to(cones, { opacity: .25, duration: .5 }, '<').to({}, { duration: tap ? .1 : 1.2 }); hold();
    if (tie) tl.call(() => { place.textContent = 'تعادل كامل'; sfx.boom(); }).to({}, { duration: 1.6 });
    else {
      tl.call(sfx.boom).to(tilt, { a: end, duration: .9, ease: 'back.out(2.2)', onUpdate: lean })
        .to(pans[1 - side], { opacity: .3, duration: .4 }, '<.1').to({}, { duration: .35 });
    }
  }

  // the champion: a flash hides the cut from the small capsule to the great one
  const all = wins.map(t => t.name).join(' و');
  tl.to(flash, { opacity: 1, duration: .14, ease: 'power2.in' })
    .call(dress, ['', all, colour(r[0]), whyWon(rank), true])
    .set([duel, place], { opacity: 0 }).set(cam, { scale: 1 }).set(cones, { opacity: 1 })
    .set(pill, { opacity: 1, yPercent: 0, rotation: 0, scaleX: 1, scaleY: 1 })
    .call(() => { sfx.win(); boom(90, .5, 1.5); say(`${wins.length > 1 ? 'الأبطال' : 'البطل'}: ${all}، ${total(r[0])}%`); });
  const at = tl.duration();
  tl.to(flash, { opacity: 0, duration: .7 }, at); open(at, total(r[0]), 95, true);
  from(rays, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: 1 }, at);
  tl.to(rays, { rotation: '+=50', duration: 5.4, ease: 'none' }, at);
  from(crownEl, { opacity: 0, yPercent: -320, rotation: -20 }, { opacity: 1, yPercent: 0, rotation: 0, duration: .9, ease: 'bounce.out' }, at + .7);
  tl.call(sfx.thump, [.25], at + 1.03);
  if (wins.length < 2) { hold(); clear(r[0], 0); reveal(r[1]); }
  tl.to(box, { opacity: 0, duration: .45, ease: 'power1.in' });
}
function goOn() { const b = $('#show'); if (showTl?.paused()) { b.classList.remove('wait'); showTl.play(); } }
function closeShow() {
  if (!showTl) return; showTl.kill(); showTl = null; rainOn = 0;
  const b = $('#show'); b.hidden = true; gsap.set(b, { clearProps: 'opacity' }); $('#end').inert = false;
  if (S.phase === 'end') finale();
}
$('#show').onclick = e => { if (!e.target.closest('button')) goOn(); };
document.addEventListener('keydown', e => {
  if (!showTl) return;
  if (e.key === 'Escape') { e.preventDefault(); closeShow(); }
  // presentation clickers send PageDown or an arrow
  else if ([' ', 'Enter', 'PageDown', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(e.key) && !e.target.closest('button')) { e.preventDefault(); goOn(); }
});
