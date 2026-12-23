// node src/build.mjs
// index.html: public build, no questions. If src/questions.local.js exists, also builds the private offline copy with them.
import { existsSync, readdirSync, readFileSync as r, writeFileSync as w } from 'node:fs';
const d = new URL('.', import.meta.url);
const t = f => r(new URL(f, d), 'utf8');
const b = f => r(new URL('assets/' + f, d)).toString('base64');
const au = new URL('assets/audio/', d), clips = existsSync(au) ? Object.fromEntries(readdirSync(au).filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), b('audio/' + f)])) : {};
const css = t('style.css')
  .replace('%AR%', 'data:font/woff2;base64,' + b('alexandria-ar.woff2'))
  .replace('%LA%', 'data:font/woff2;base64,' + b('alexandria-la.woff2'));
const page = questions => t('index.html')
  .replaceAll('%LOGO%', () => 'data:image/png;base64,' + b('logo.png'))
  .replace('%ICON%', 'data:image/svg+xml;base64,' + b('icon.svg'))
  .replace('%ICON180%', 'data:image/png;base64,' + b('icon-180.png'))
  .replace('/*CSS*/', () => css)
  .replace('/*GSAP*/', () => t('assets/gsap.min.js'))
  .replace('/*APP*/', () => t(questions) + '\n' + t('vessel.js') + '\n' + t('app.js').replace('/*SHOW*/', () => t('stage3d.js') + '\n' + t('show.js').replace('/*AUDIO*/{}', () => JSON.stringify(clips))));
w(new URL('../index.html', d), page('questions.js'));
if (existsSync(new URL('questions.local.js', d))) {
  w(new URL('../فيتامينك موزون - النسخة الجديدة.html', d), page('questions.local.js'));
  const qs = new Function(t('questions.local.js') + ';return QUESTIONS')();
  w(new URL('../أسئلة المسابقة للصق.txt', d), qs.map(s => s.map(q => q.join(' | ')).join('\n')).join('\n\n'));
}
console.log('built');
