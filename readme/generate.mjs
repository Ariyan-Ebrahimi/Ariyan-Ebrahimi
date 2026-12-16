// Draws the profile README cards (readme/cards/*.svg) from live GitHub data.
// A README can show images but cannot run scripts, so every card is an SVG that animates itself.
// Run: GITHUB_TOKEN=$(gh auth token) node readme/generate.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const LOGIN = 'Ariyan-Ebrahimi';
const here = new URL('./', import.meta.url);
const outDir = new URL('cards/', here);
const icons = JSON.parse(readFileSync(new URL('icons.json', here), 'utf8'));
// 40x40 avatar, brightest of R/G/B per pixel (keeps coloured details that grayscale flattens); made once from
// ffmpeg -i avatar.png -vf "scale=40:40:flags=area,format=rgb24" -f rawvideo
const avatar = Buffer.from(readFileSync(new URL('avatar.hex', here), 'utf8').replace(/\s/g, ''), 'hex');

const NAME = 'ARIYAN';
const TITLE = 'Computer Engineering Student · Software Developer';
const PLACE = 'Istanbul, Turkey  ·  open to internships & freelance work';

// Newest first; the first line is HEAD.
const LOG = [
  ['freelancing: designing and building apps end to end', 'now'],
  ['release lumo v2.0.0: libVLC video player, offline AI subtitles', 'Dec 2026'],
  ['release sendit: E2E-encrypted file transfer + Node.js relay', 'Nov 2026'],
  ['join Nişantaşı University as technical support engineer', 'May 2026'],
  ['start B.Sc. Computer Engineering in Istanbul', '2024'],
  ['learn Python and front-end, self-taught', '2021'],
  ['init: PC repair technician, Iran', '2020'],
];

const STACK = [
  ['kotlin', 'Kotlin'], ['jetpackcompose', 'Compose'], ['android', 'Android'], ['openjdk', 'Java', 'ED8B00'],
  ['python', 'Python'], ['c', 'C'], ['cplusplus', 'C++'], ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'], ['nodedotjs', 'Node.js'], ['react', 'React'], ['postgresql', 'PostgreSQL'],
  ['sqlite', 'SQLite', '0F80CC'], ['docker', 'Docker'], ['linux', 'Linux'], ['arduino', 'Arduino'],
];

export const PROJECTS = [
  { repo: 'lumo', name: 'Lumo', tech: 'Kotlin · Compose · libVLC',
    desc: 'Android video player powered by libVLC. Gestures, PiP, offline AI subtitles, a downloader and a private vault.' },
  { repo: 'sendit', name: 'Sendit', tech: 'Kotlin · Node.js · PostgreSQL',
    desc: 'Send any file to anyone with a 6-character code. End-to-end encrypted, with a Node.js relay and nearby Wi-Fi mode.' },
  { repo: 'beatly', name: 'Beatly', tech: 'Kotlin · Compose · Media3',
    desc: 'Offline music player: gapless playlists, lyrics, equalizer, SoundCloud downloads, song recognition and widgets.' },
  { repo: 'focus-timer', name: 'Focus Timer', tech: 'Java · Android',
    desc: 'A calm focus app: timers, Pomodoro, stopwatch, alarms with wake-up missions, sounds and stats. 10 languages.' },
];

const LINKS = [['website', 'website'], ['apps', 'my apps'], ['linkedin', 'linkedin'], ['email', 'email']];

const THEMES = {
  dark: { card: '#130b0b', border: '#2c1818', tile: '#1d1111', tileBorder: '#331d1d', empty: '#2b1818',
    text: '#f4eae8', muted: '#8f7d7a', red: '#f23a3a' },
  light: { card: '#fbefe8', border: '#f0d8cb', tile: '#f6e3d9', tileBorder: '#ecd0c1', empty: '#f0dad0',
    text: '#2b1515', muted: '#8f6f68', red: '#dc2328' },
};

const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
};

const W = 840;
const FONT = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r1 = (n) => Math.round(n * 10) / 10;
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const levels = (t) => [0, 0.3, 0.55, 0.78, 1].map((v) => mix(t.empty, t.red, v));
function rng(seed) { // mulberry32: same picture every run, so unchanged data gives an unchanged file
  return () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const wrap = (text, n) => text.split(' ').reduce((lines, w) => {
  const last = lines[lines.length - 1];
  if (last && (last + ' ' + w).length <= n) lines[lines.length - 1] = last + ' ' + w; else lines.push(w);
  return lines;
}, []);

// Every card loops on T seconds: parts appear at their own time, hold, then all clear together at clearAt.
const FX = {
  fade: 'opacity:0', pop: 'opacity:0;transform:scale(.2)', flip: 'opacity:0;transform:scaleX(0)',
  drop: 'opacity:0;transform:translateY(-46px)', slide: 'opacity:0;transform:translateX(-14px)',
};
function timeline(T, clearAt) {
  const rules = new Map();
  const p = (s) => `${Math.min(100, Math.max(0, (s / T) * 100)).toFixed(2)}%`;
  const add = (name, body) => { if (!rules.has(name)) rules.set(name, `@keyframes ${name}{${body}}.${name}{animation-name:${name}}`); return `k ${name}`; };
  return {
    p,
    at(s, fx = 'fade', dur = 0.4) {
      s = Math.round(s * 20) / 20;
      if (fx === 'type') return add(`t${Math.round(s * 20)}`, `0%,${p(s)}{fill-opacity:0}${p(s + 0.01)},${p(clearAt)}{fill-opacity:1}${p(clearAt + 0.5)},100%{fill-opacity:0}`);
      return add(`${fx}${Math.round(s * 20)}_${Math.round(dur * 10)}`,
        `0%,${p(s)}{${FX[fx]}}${p(s + dur)},${p(clearAt)}{opacity:1;transform:none}${p(clearAt + 0.5)},100%{opacity:0;transform:none}`);
    },
    custom: add,
    css: () => `.k{animation:${T}s cubic-bezier(.2,.8,.2,1) infinite;transform-box:fill-box;transform-origin:center}`
      + [...rules.values()].join('') + '@media (prefers-reduced-motion:reduce){.k{animation:none}}',
  };
}

function svg(t, tl, w, h, body, { frame = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
    + `<style>text{font-family:${FONT};fill:${t.text};white-space:pre}.m{fill:${t.muted}}.r{fill:${t.red}}.b{font-weight:700}${tl.css()}</style>`
    + (frame ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.card}" stroke="${t.border}"/>` : '')
    + body.join('') + '</svg>\n';
}
const heading = (t, x, y, label, cmd) => `<rect x="${x}" y="${y - 10}" width="10" height="10" rx="2" fill="${t.red}"/>`
  + `<text x="${x + 18}" y="${y}" font-size="14"><tspan class="b">${esc(label)}</tspan><tspan class="m" font-size="12" dx="10">${esc(cmd)}</tspan></text>`;
const cell = (x, y, s, fill, cls = '', rx = 2) => `<rect x="${r1(x)}" y="${r1(y)}" width="${s}" height="${s}" rx="${rx}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`;

function header(t) {
  const tl = timeline(14, 11.2), out = [];
  // Avatar: 40x40 squares; brighter pixels become stronger red.
  const ax = 24, ay = 20, ap = 6, steps = [38, 62, 95, 135, 180, 225];
  out.push(`<defs><pattern id="g" x="${ax}" y="${ay}" width="${ap}" height="${ap}" patternUnits="userSpaceOnUse">${cell(0, 0, 5, t.empty, '', 1)}</pattern></defs>`,
    `<rect x="${ax}" y="${ay}" width="${40 * ap}" height="${40 * ap}" fill="url(#g)"/>`);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const lvl = steps.filter((s) => avatar[y * 40 + x] >= s).length;
    if (lvl) out.push(cell(ax + x * ap, ay + y * ap, 5, mix(t.empty, t.red, lvl / steps.length), tl.at(0.2 + (x + y) * 0.028, 'pop'), 1));
  }
  // Name: a random contribution graph whose right squares light up to spell it.
  const nx = 292, ny = 20, np = 13, cols = NAME.length * 6 + 3, rows = 11, lit = new Set(), lv = levels(t), rnd = rng(7);
  [...NAME].forEach((ch, i) => GLYPHS[ch].forEach((row, r) => [...row].forEach((c, k) => c === '#' && lit.add(`${2 + i * 6 + k},${r + 2}`))));
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const v = rnd(), lvl = v < 0.42 ? 0 : v < 0.66 ? 1 : v < 0.83 ? 2 : v < 0.94 ? 3 : 4, on = lit.has(`${c},${r}`), x = nx + c * np, y = ny + r * np;
    out.push(cell(x, y, 11, lv[lvl]));
    if (on || lvl) out.push(cell(x, y, 11, on ? t.red : t.empty, tl.at(1.4 + c * 0.05 + rnd() * 0.3, 'fade', 0.3)));
  }
  out.push(`<text x="${nx}" y="203" font-size="16" class="b ${tl.at(3.6, 'slide')}">${esc(TITLE)}</text>`,
    `<g class="${tl.at(3.9, 'slide')}"><rect x="${nx}" y="221" width="8" height="8" rx="2" fill="${t.red}"/><text x="${nx + 16}" y="229" font-size="12.5" class="m">${esc(PLACE)}</text></g>`);
  return svg(t, tl, W, 280, out);
}

function about(t) {
  const tl = timeline(12, 9.4), top = 74, gap = 28, s0 = 0.5, step = 0.45, last = top + (LOG.length - 1) * gap, len = last - top;
  const out = [heading(t, 28, 38, 'about', 'git log --graph --oneline')];
  const branch = tl.custom('branch', `0%,${tl.p(s0)}{stroke-dashoffset:${len}}${tl.p(s0 + step * (LOG.length - 1))},${tl.p(9.4)}{stroke-dashoffset:0;opacity:1}${tl.p(9.9)},100%{stroke-dashoffset:0;opacity:0}`);
  out.push(`<line x1="40" y1="${top}" x2="40" y2="${last}" stroke="${t.red}" stroke-width="2" stroke-dasharray="${len}" class="${branch}" style="animation-timing-function:linear"/>`);
  LOG.forEach(([msg, when], i) => {
    const y = top + i * gap, at = s0 + i * step, hash = createHash('sha1').update(msg).digest('hex').slice(0, 7);
    out.push(i ? `<circle cx="40" cy="${y}" r="5" fill="${t.red}" class="${tl.at(at, 'pop')}"/>`
      : `<circle cx="40" cy="${y}" r="5" fill="${t.card}" stroke="${t.red}" stroke-width="2" class="${tl.at(at, 'pop')}"/>`,
    `<g class="${tl.at(at, 'slide')}"><text x="60" y="${y + 4}" font-size="12"><tspan class="m">${hash}</tspan><tspan dx="12">${i ? '' : '<tspan class="r b">(HEAD → main)</tspan> '}${esc(msg)}</tspan></text>`
      + `<text x="${W - 28}" y="${y + 4}" font-size="11.5" text-anchor="end" class="m">${esc(when)}</text></g>`);
  });
  return svg(t, tl, W, last + 34, out);
}

function stack(t) {
  const tl = timeline(12, 9.6), tw = 88, th = 74, g = 10, x0 = (W - (8 * tw + 7 * g)) / 2, y0 = 60;
  const out = [heading(t, 28, 38, 'stack', `ls ~/stack | wc -l   ${STACK.length}`)];
  STACK.forEach(([slug, label, hex], i) => {
    const x = x0 + (i % 8) * (tw + g), y = y0 + Math.floor(i / 8) * (th + g);
    let color = '#' + (hex ?? icons[slug].hex);
    for (let k = 0; k < 4 && contrast(color, t.tile) < 2.2; k++) color = mix(color, t.text, 0.3);
    out.push(`<g class="${tl.at(0.4 + i * 0.16, 'flip', 0.5)}"><rect x="${r1(x)}" y="${y}" width="${tw}" height="${th}" rx="8" fill="${t.tile}" stroke="${t.tileBorder}"/>`
      + `<path transform="translate(${r1(x + tw / 2 - 13)} ${y + 13}) scale(${(26 / 24).toFixed(4)})" fill="${color}" d="${icons[slug].path}"/>`
      + `<text x="${r1(x + tw / 2)}" y="${y + 60}" font-size="10.5" text-anchor="middle">${esc(label)}</text></g>`);
  });
  return svg(t, tl, W, y0 + 2 * th + g + 24, out);
}

function stats(t, items) {
  const tl = timeline(12, 9.6), cols = 5, rows = 10, p = 13, gy = 96, colW = W / items.length;
  const max = Math.max(1, ...items.map((s) => s[1]));
  const out = [heading(t, 28, 38, 'stats', `gh api users/${LOGIN}`)];
  items.forEach(([label, v], i) => {
    const cx = colW * i + colW / 2, gx = cx - (cols * p - 2) / 2, t0 = 0.4 + i * 0.35;
    const filled = v ? Math.max(1, Math.round(cols * rows * Math.sqrt(v / max))) : 0; // sqrt so small numbers still show
    for (let k = 0; k < cols * rows; k++) {
      const r = rows - 1 - Math.floor(k / cols), x = gx + (k % cols) * p, y = gy + r * p;
      out.push(cell(x, y, 11, t.empty));
      if (k < filled) out.push(cell(x, y, 11, mix(t.empty, t.red, 0.45 + (0.55 * (rows - 1 - r)) / (rows - 1)), tl.at(t0 + k * 0.025, 'drop', 0.45)));
    }
    out.push(`<text x="${r1(cx)}" y="${gy - 14}" font-size="22" text-anchor="middle" class="b ${tl.at(t0 + filled * 0.025 + 0.2, 'pop')}">${v}</text>`,
      `<text x="${r1(cx)}" y="${gy + rows * p + 18}" font-size="12" text-anchor="middle" class="m">${esc(label)}</text>`);
  });
  return svg(t, tl, W, gy + rows * p + 40, out);
}

function languages(t, groups) {
  const tl = timeline(12, 9.6), p = 20, gx = 36, gy = 60, lx = 280, out = [heading(t, 28, 38, 'languages', 'git ls-files | linguist --breakdown')];
  const colors = [1, 0.72, 0.5, 0.32].map((v) => mix(t.empty, t.red, v));
  for (let k = 0; k < 100; k++) out.push(cell(gx + (k % 10) * p, gy + Math.floor(k / 10) * p, 17, t.empty, '', 3));
  let k = 0;
  groups.forEach((g, gi) => {
    const color = colors[gi] ?? mix(t.empty, t.muted, 0.75), at = 0.4 + k * 0.028, y = 82 + gi * 40;
    for (let n = 0; n < g.squares; n++, k++) out.push(cell(gx + (k % 10) * p, gy + Math.floor(k / 10) * p, 17, color, tl.at(0.4 + k * 0.028, 'pop'), 3));
    let bar = '';
    for (let n = 0; n < Math.max(1, Math.round(g.pct / 2)); n++) bar += cell(lx + 210 + n * 6, y - 9, 5, color, '', 1);
    out.push(`<g class="${tl.at(at, 'slide')}">${cell(lx, y - 11, 12, color)}<text x="${lx + 22}" y="${y}" font-size="13" class="b">${esc(g.name)}</text>`
      + `<text x="${lx + 190}" y="${y}" font-size="12" text-anchor="end" class="m">${g.pct.toFixed(1)}%</text>${bar}</g>`);
  });
  return svg(t, tl, W, gy + 10 * p + 22, out);
}

function streak(t, cal) {
  const tl = timeline(14, 11.4), p = 14, lv = levels(t), weeks = cal.weeks, x0 = Math.round((W - (weeks.length * p - 3)) / 2), y0 = 104;
  const out = [heading(t, 28, 38, 'streak', "git log --since='1 year ago'"),
    `<text x="28" y="70" font-size="12.5" class="${tl.at(0.2)}"><tspan class="r b">${cal.total}</tspan> contributions in the last year  ·  longest streak <tspan class="r b">${cal.longest.length}</tspan> days  ·  current streak <tspan class="r b">${cal.current}</tspan> days</text>`];
  const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  const pos = new Map();
  let month = '';
  weeks.forEach((w, wi) => {
    const m = new Date(w.contributionDays[0].date + 'T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' });
    if (m !== month && wi < weeks.length - 2) { out.push(`<text x="${x0 + wi * p}" y="${y0 - 8}" font-size="10" class="m">${m}</text>`); month = m; }
    for (const d of w.contributionDays) {
      const x = x0 + wi * p, y = y0 + new Date(d.date + 'T00:00:00Z').getUTCDay() * p;
      pos.set(d.date, [x, y]);
      out.push(cell(x, y, 11, lv[LEVEL[d.contributionLevel]], tl.at(0.3 + wi * 0.025)));
    }
  });
  const step = Math.min(0.14, 3 / Math.max(1, cal.longest.length));
  cal.longest.forEach((date, j) => { const [x, y] = pos.get(date); out.push(`<rect x="${x}" y="${y}" width="11" height="11" rx="2" fill="${t.red}" stroke="${t.text}" stroke-width="1.2" class="${tl.at(2 + j * step, 'pop', 0.3)}"/>`); });
  const ly = y0 + 7 * p + 18;
  out.push(`<text x="${W - 28 - 5 * p - 36}" y="${ly + 9}" font-size="10" class="m" text-anchor="end">less</text>`,
    ...lv.map((c, i) => cell(W - 28 - 5 * p - 30 + i * p, ly, 11, c)), `<text x="${W - 28}" y="${ly + 9}" font-size="10" class="m" text-anchor="end">more</text>`);
  return svg(t, tl, W, ly + 30, out);
}

function project(t, p, info) {
  const tl = timeline(12, 9.8), w = 412, lv = levels(t), out = [];
  out.push(`<g class="${tl.at(0.2, 'slide')}"><rect x="24" y="27" width="10" height="10" rx="2" fill="${t.red}"/>`
    + `<text x="42" y="37" font-size="15"><tspan class="b">${esc(p.name)}</tspan>${info.latestRelease ? `<tspan class="m" font-size="11.5" dx="10">${esc(info.latestRelease.tagName)}</tspan>` : ''}</text></g>`);
  const bytes = createHash('sha1').update(p.repo).digest();
  for (let k = 0; k < 18; k++) out.push(cell(w - 24 - 6 * 9 + (k % 6) * 9, 20 + Math.floor(k / 6) * 9, 7, lv[bytes[k] % 5], tl.at(0.3 + k * 0.05, 'pop'), 1.5));
  wrap(p.desc, 52).slice(0, 3).forEach((line, i) => out.push(`<text x="24" y="${68 + i * 18}" font-size="12" class="${tl.at(0.6 + i * 0.15, 'slide')}">${esc(line)}</text>`));
  const lang = info.primaryLanguage;
  out.push(`<g class="${tl.at(1.2)}"><rect x="24" y="${128 - 9}" width="9" height="9" rx="2" fill="${lang?.color ?? t.muted}"/><text x="40" y="128" font-size="11.5" class="m">${esc(p.tech)}</text>`
    + `<text x="${w - 24}" y="128" font-size="11.5" text-anchor="end" class="m">★ ${info.stargazerCount}</text></g>`);
  return svg(t, tl, w, 152, out);
}

function link(t, id, label) {
  const tl = timeline(12, 9.8), w = 204, out = [];
  const icon = {
    website: `<circle cx="31" cy="27" r="8.5" fill="none" stroke="${t.red}" stroke-width="1.8"/><ellipse cx="31" cy="27" rx="3.6" ry="8.5" fill="none" stroke="${t.red}" stroke-width="1.5"/><path d="M22.5 27h17" stroke="${t.red}" stroke-width="1.5"/>`,
    apps: `<path transform="translate(21 17) scale(.8333)" fill="${t.red}" d="${icons.android.path}"/>`,
    linkedin: `<rect x="21" y="17" width="20" height="20" rx="4" fill="${t.red}"/><text x="31" y="32" font-size="12.5" text-anchor="middle" class="b" style="fill:${t.card}">in</text>`,
    email: `<path transform="translate(21 17) scale(.8333)" fill="${t.red}" d="${icons.gmail.path}"/>`,
  }[id];
  out.push(`<g class="${tl.at(0.2, 'pop')}">${icon}</g>`, `<text x="54" y="32" font-size="13.5" class="b ${tl.at(0.4, 'slide')}">${esc(label)}</text>`,
    `<text x="${w - 22}" y="32" font-size="14" text-anchor="end" class="r ${tl.at(0.6, 'slide')}">↗</text>`);
  return svg(t, tl, w, 54, out);
}

function section(t, label, cmd) {
  const tl = timeline(12, 12);
  return svg(t, tl, W, 40, [heading(t, 4, 26, label, cmd)], { frame: false });
}

function footer(t) {
  const tl = timeline(12, 9.6), out = [], cmd = 'git push origin main';
  let typed = `<tspan class="r b">$ </tspan>`;
  [...cmd].forEach((ch, i) => { typed += `<tspan class="${tl.at(0.3 + i * 0.06, 'type')}">${esc(ch)}</tspan>`; });
  out.push(`<text x="28" y="40" font-size="13">${typed}</text>`);
  const t1 = 0.3 + cmd.length * 0.06 + 0.3, n = 32;
  out.push(`<text x="28" y="70" font-size="12.5" class="m ${tl.at(t1)}">Writing objects:</text>`);
  for (let k = 0; k < n; k++) out.push(cell(170 + k * 13, 60, 10, t.empty), cell(170 + k * 13, 60, 10, t.red, tl.at(t1 + 0.2 + k * 0.06, 'pop', 0.25)));
  out.push(`<text x="${170 + n * 13 + 8}" y="70" font-size="12.5" class="b ${tl.at(t1 + 0.3 + n * 0.06)}">100%</text>`,
    `<text x="28" y="100" font-size="13" class="r b ${tl.at(t1 + 0.6 + n * 0.06, 'slide')}">Everything up-to-date</text>`);
  return svg(t, tl, W, 124, out);
}

async function github() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Set GITHUB_TOKEN (locally: GITHUB_TOKEN=$(gh auth token) node readme/generate.mjs)');
  const repos = PROJECTS.map((p, i) => `p${i}: repository(owner: $login, name: ${JSON.stringify(p.repo)}) { stargazerCount latestRelease { tagName } primaryLanguage { name color } }`).join('\n');
  const query = `query($login: String!) {
    user(login: $login) {
      pullRequests { totalCount }
      issues { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100) {
        totalCount
        nodes { name stargazerCount languages(first: 20) { edges { size node { name } } } }
      }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
      }
    }
    ${repos}
  }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

export function languageGroups(repos) {
  const bytes = {};
  for (const r of repos) if (r.name !== LOGIN) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] ?? 0) + e.size;
  const total = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
  const sorted = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
  const groups = sorted.slice(0, 4).map(([name, b]) => ({ name, pct: (b / total) * 100 }));
  const rest = sorted.slice(4).reduce((a, [, b]) => a + b, 0);
  if (rest) groups.push({ name: 'Other', pct: (rest / total) * 100 });
  // Largest remainder, so the squares always add up to exactly 100.
  groups.forEach((g) => { g.squares = Math.floor(g.pct); });
  const left = 100 - groups.reduce((a, g) => a + g.squares, 0);
  [...groups].sort((a, b) => (b.pct % 1) - (a.pct % 1)).slice(0, left).forEach((g) => g.squares++);
  return groups;
}

export function streaks(days) { // days oldest first: [{date, contributionCount}]
  let best = [], run = [];
  for (const d of days) {
    run = d.contributionCount ? [...run, d.date] : [];
    if (run.length > best.length) best = run;
  }
  let current = 0, i = days.length - 1;
  if (i >= 0 && !days[i].contributionCount) i--; // today may not have a commit yet
  for (; i >= 0 && days[i].contributionCount; i--) current++;
  return { longest: best, current };
}

async function main() {
  const data = await github(), u = data.user, cal = u.contributionsCollection.contributionCalendar;
  const days = cal.weeks.flatMap((w) => w.contributionDays);
  const items = [
    ['commits · 1y', u.contributionsCollection.totalCommitContributions],
    ['pull requests', u.pullRequests.totalCount],
    ['issues', u.issues.totalCount],
    ['stars', u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0)],
    ['public repos', u.repositories.totalCount],
  ];
  const groups = languageGroups(u.repositories.nodes);
  const calendar = { weeks: cal.weeks, total: cal.totalContributions, ...streaks(days) };
  mkdirSync(outDir, { recursive: true });
  for (const [mode, t] of Object.entries(THEMES)) {
    const cards = {
      header: header(t), about: about(t), stack: stack(t), stats: stats(t, items), languages: languages(t, groups),
      streak: streak(t, calendar), projects: section(t, 'projects', 'ls ~/repos --pinned'), links: section(t, 'links', 'cat ~/.contact'), footer: footer(t),
    };
    PROJECTS.forEach((p, i) => { cards[`project-${p.repo}`] = project(t, p, data[`p${i}`]); });
    LINKS.forEach(([id, label]) => { cards[`link-${id}`] = link(t, id, label); });
    for (const [name, body] of Object.entries(cards)) writeFileSync(new URL(`${name}-${mode}.svg`, outDir), body);
  }
  console.log(`cards written: ${items.map(([l, v]) => `${l} ${v}`).join(', ')}; streak ${calendar.longest.length}/${calendar.current}; ${groups.map((g) => `${g.name} ${g.squares}`).join(' ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
