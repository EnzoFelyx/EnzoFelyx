// Desenha cada card duas vezes (claro e escuro) em profile/cards/ e escreve o README.md.
// Tudo é feito de quadradinhos, como o gráfico de contribuições do GitHub.
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cardsDir = join(here, 'cards');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));

// ---------- cores ----------
// Azul da casa (#30A3DC) com um toque de rosa (#E94D5F), herdados do README antigo.
const THEMES = {
  dark: {
    card: '#0B1020',
    border: '#1E2A44',
    text: '#EAF2FB',
    sub: '#8C9BB5',
    // vazio -> cheio
    sq: ['#151D31', '#0F3554', '#145F8C', '#1E86BF', '#30A3DC', '#8AD8FF'],
    face: ['#151D31', '#0E2C47', '#124566', '#165F88', '#1C7DB0', '#30A3DC', '#62C1EE', '#A8E3FF'],
    pink: '#FF6B7D',
    star: '#CFE9FF',
  },
  light: {
    card: '#F5F9FD',
    border: '#D5E3F0',
    text: '#0D1B2A',
    sub: '#5C6E82',
    sq: ['#E4EDF6', '#BFE0F3', '#86C8EC', '#30A3DC', '#1B76AD', '#0E4C75'],
    face: ['#E4EDF6', '#C9E6F6', '#9DD2EF', '#63B8E5', '#30A3DC', '#1F86BF', '#155F8C', '#0B3A5A'],
    pink: '#E94D5F',
    star: '#86C8EC',
  },
};

// ---------- utilitários ----------
const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => n.toLocaleString('pt-BR');

const fontFiles = {
  400: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};
const fontBuffers = {
  400: await readFile(fontFiles[400]),
  700: await readFile(fontFiles[700]),
};

async function fontFace(text) {
  const chars = [...new Set(text + ' ')].join('');
  let css = '';
  for (const weight of [400, 700]) {
    const buf = await subsetFont(fontBuffers[weight], chars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JBM';font-weight:${weight};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2');}`;
  }
  return css;
}

// Guarda todo texto que entra no card, para cortar a fonte só com essas letras.
class Card {
  constructor(name, width, height, theme, period = 12) {
    Object.assign(this, { name, width, height, theme, period });
    this.text = '';
    this.body = [];
    this.css = [];
  }
  t(s) {
    this.text += s;
    return esc(s);
  }
  add(s) {
    this.body.push(s);
  }
  async svg(title) {
    const { width: w, height: h, theme: c, period: p } = this;
    const font = await fontFace(this.text + title);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
${font}
text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,monospace;}
.pop,.drop,.flip,.fade,.noise,.lit,.tw{transform-box:fill-box;transform-origin:center;animation-duration:${p}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:cubic-bezier(.2,.8,.3,1);}
.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}.fade{animation-name:fade}.noise{animation-name:noise}.lit{animation-name:lit}
.tw{animation-name:tw;animation-duration:3.2s;animation-timing-function:ease-in-out;}
@keyframes pop{0%{opacity:0;transform:scale(.2)}5%{opacity:1;transform:scale(1)}86%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.2)}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}6%{opacity:1;transform:translateY(0)}86%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}6%{opacity:1;transform:scaleX(1)}86%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}
@keyframes fade{0%{opacity:0}6%{opacity:1}86%{opacity:1}92%,100%{opacity:0}}
@keyframes noise{0%,4%{opacity:1}14%,92%{opacity:0}97%,100%{opacity:1}}
@keyframes lit{0%{opacity:0}3%{opacity:1}86%{opacity:1}92%,100%{opacity:0}}
@keyframes tw{0%,100%{opacity:.25}50%{opacity:1}}
${this.css.join('\n')}
@media (prefers-reduced-motion:reduce){*{animation:none!important;}.noise{opacity:0}.sweep{display:none}}
</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>
${this.body.join('\n')}
</svg>`;
  }
}

// atraso da animação em segundos, como estilo inline
const d = (s) => `style="animation-delay:${s.toFixed(2)}s"`;

// ---------- 1. Header ----------
// Fonte 5x7 só com as letras que a gente precisa (dá pra adicionar mais).
const PIXEL = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};

// Céu noturno de São Paulo em quadradinhos: lua, estrelas e prédios com janelas acesas.
// Cada célula vira { lv: 0-7, tw: pisca? }
function skyCells() {
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cells = Array.from({ length: 1600 }, () => ({ lv: 0, tw: false }));
  const set = (x, y, lv, tw = false) => {
    if (x >= 0 && x < 40 && y >= 0 && y < 40) cells[y * 40 + x] = { lv, tw };
  };
  // lua crescente
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const inMoon = (x - 25) ** 2 + (y - 12) ** 2 <= 81;
      const inBite = (x - 29) ** 2 + (y - 9) ** 2 <= 64;
      if (inMoon && !inBite) set(x, y, (x + y) % 5 === 0 ? 6 : 7);
    }
  }
  // brilho em volta da lua
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const dist = Math.sqrt((x - 25) ** 2 + (y - 12) ** 2);
      if (dist > 9 && dist <= 11.5 && cells[y * 40 + x].lv === 0 && !((x - 29) ** 2 + (y - 9) ** 2 <= 64)) set(x, y, 1);
    }
  }
  // estrelas grandes (cruzinha) e pequenas
  for (const [x, y] of [[6, 5], [14, 15], [36, 27], [4, 20]]) {
    set(x, y, 7, true);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + dx, y + dy, 4, true);
  }
  for (let k = 0; k < 34; k++) {
    const x = Math.floor(rand() * 40), y = Math.floor(rand() * 27);
    if (cells[y * 40 + x].lv === 0) set(x, y, 3 + Math.floor(rand() * 4), rand() < 0.6);
  }
  // prédios
  let x = 0;
  while (x < 40) {
    const w = 3 + Math.floor(rand() * 4);
    const h = 4 + Math.floor(rand() * 9);
    for (let bx = x; bx < Math.min(40, x + w); bx++) {
      for (let by = 40 - h; by < 40; by++) {
        const inner = bx > x && bx < x + w - 1 && by > 40 - h && by < 39;
        const win = inner && (bx - x) % 2 === 1 && (by % 2 === 0);
        set(bx, by, win && rand() < 0.45 ? 6 : 2, win && rand() < 0.3);
      }
    }
    // antena de vez em quando
    if (rand() < 0.35) set(x + Math.floor(w / 2), 39 - h, 3, true);
    x += w + (rand() < 0.3 ? 1 : 0);
  }
  return cells;
}

async function header(c, mode) {
  const card = new Card('header', 1280, 420, c);
  const cells = skyCells();
  const fx = 44, fy = 30, pitch = 9, size = 7.6;
  const face = [];
  cells.forEach(({ lv, tw }, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    const px = fx + x * pitch, py = fy + y * pitch;
    face.push(`<rect x="${px}" y="${py}" width="${size}" height="${size}" rx="1.6" fill="${c.face[0]}"/>`);
    if (lv === 0) return;
    const delay = (39 - y) * 0.03 + (x % 4) * 0.02;
    const rect = `<rect class="pop" ${d(delay)} x="${px}" y="${py}" width="${size}" height="${size}" rx="1.6" fill="${c.face[lv]}"/>`;
    face.push(tw ? `<g class="tw" style="animation-delay:${((x * 7 + y * 3) % 30 / 10).toFixed(1)}s">${rect}</g>` : rect);
  });
  card.add(`<g>${face.join('')}</g>`);

  // nome em pixels
  const name = config.name.toUpperCase();
  const cols = name.length * 6 - 1 + 4;
  const rows = 11;
  const gx = 470, gy = 46, gp = 18, gs = 14;
  let seed = 11;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const on = new Set();
  [...name].forEach((ch, k) => {
    (PIXEL[ch] ?? PIXEL.O).forEach((row, ry) =>
      [...row].forEach((b, rx) => b === '1' && on.add(`${2 + k * 6 + rx},${2 + ry}`)),
    );
  });
  const grid = [];
  const lit = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = gx + x * gp, py = gy + y * gp;
      grid.push(`<rect x="${px}" y="${py}" width="${gs}" height="${gs}" rx="3" fill="${c.sq[0]}"/>`);
      const r = rand();
      const lv = r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.88 ? 2 : r < 0.97 ? 3 : 4;
      if (lv > 0) grid.push(`<rect class="noise" x="${px}" y="${py}" width="${gs}" height="${gs}" rx="3" fill="${c.sq[lv]}"/>`);
      if (on.has(`${x},${y}`)) {
        lit.push(`<rect class="lit" ${d(1.1 + x * 0.05 + y * 0.012)} x="${px}" y="${py}" width="${gs}" height="${gs}" rx="3" fill="${c.sq[mode === 'dark' ? 5 : 5]}"/>`);
      }
    }
  }
  const sweepW = cols * gp;
  card.css.push(`.sweep{animation:sweep ${card.period}s infinite linear;} @keyframes sweep{0%,14%{transform:translateX(-200px)}30%,100%{transform:translateX(${sweepW + 200}px)}}`);
  card.add(`<defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="nm">${[...on].map((k) => { const [x, y] = k.split(',').map(Number); return `<rect x="${gx + x * gp}" y="${gy + y * gp}" width="${gs}" height="${gs}" rx="3"/>`; }).join('')}</clipPath></defs>`);
  card.add(`<g>${grid.join('')}</g><g>${lit.join('')}</g>`);
  card.add(`<g clip-path="url(#nm)"><rect class="sweep" x="${gx}" y="${gy}" width="160" height="${rows * gp}" fill="url(#sw)"/></g>`);

  const ty = gy + rows * gp + 48;
  card.add(`<text class="fade" ${d(1.6)} x="${gx}" y="${ty}" font-size="30" font-weight="700" fill="${c.text}">${card.t(config.role)}</text>`);
  card.add(`<text class="fade" ${d(1.8)} x="${gx}" y="${ty + 40}" font-size="20" fill="${c.sub}">${card.t(`${config.location}  ·  @${config.username}`)}</text>`);
  card.add(`<text class="fade" ${d(2.0)} x="${gx}" y="${ty + 72}" font-size="18" fill="${c.sq[4]}">${card.t(`// ${config.tagline}`)}</text>`);

  // estrelinhas: o Enzo curte olhar o céu à noite
  const stars = [];
  let s2 = 5;
  const r2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = 470 + r2() * 770, y = 14 + r2() * 26;
    const y2 = r2() < 0.5 ? y : 395 + r2() * 14;
    const rr = 0.8 + r2() * 1.6;
    stars.push(`<circle class="tw" style="animation-delay:${(r2() * 3).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y2.toFixed(1)}" r="${rr.toFixed(1)}" fill="${c.star}"/>`);
  }
  card.add(`<g>${stars.join('')}</g>`);
  return card.svg(`${config.fullName}: ${config.role}, ${config.location}`);
}

// ---------- 2. About (git log) ----------
async function about(c) {
  const lines = config.about;
  const lh = 58;
  const h = 120 + lines.length * lh + 20;
  const card = new Card('about', 1280, h, c);
  terminalBar(card, c, 'git log --graph --oneline');
  const x0 = 70, y0 = 128;
  const lineLen = (lines.length - 1) * lh;
  card.css.push(`.branch{stroke-dasharray:${lineLen};animation:branch ${card.period}s infinite both;} @keyframes branch{0%{stroke-dashoffset:${lineLen}}${Math.round((0.3 + lines.length * 0.35) / card.period * 100)}%,86%{stroke-dashoffset:0}92%,100%{stroke-dashoffset:${lineLen}}}`);
  card.add(`<line class="branch" x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 + lineLen}" stroke="${c.sq[3]}" stroke-width="3"/>`);
  lines.forEach((l, i) => {
    const y = y0 + i * lh;
    const delay = 0.3 + i * 0.35;
    const hash = createHash('sha1').update(l.message).digest('hex').slice(0, 7);
    card.add(`<rect class="pop" ${d(delay)} x="${x0 - 8}" y="${y - 8}" width="16" height="16" rx="4" fill="${i === 0 ? c.pink : c.sq[4]}"/>`);
    let tx = x0 + 34;
    const parts = [`<tspan fill="${c.sq[4]}">${card.t(hash)}</tspan>`];
    let len = hash.length + 1;
    if (i === 0) {
      parts.push(` <tspan fill="${c.pink}" font-weight="700">${card.t('(HEAD -> main)')}</tspan>`);
      len += 14;
    }
    parts.push(` <tspan fill="${c.text}">${card.t(l.message)}</tspan>`);
    card.add(`<text class="fade" ${d(delay + 0.1)} x="${tx}" y="${y + 7}" font-size="20">${parts.join('')}</text>`);
    card.add(`<text class="fade" ${d(delay + 0.2)} x="1236" y="${y + 7}" font-size="17" text-anchor="end" fill="${c.sub}">${card.t(l.date)}</text>`);
  });
  return card.svg(`Sobre mim: ${lines.map((l) => l.message).join('; ')}`);
}

function terminalBar(card, c, cmd, title = '') {
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) =>
    card.add(`<rect x="${32 + i * 22}" y="30" width="13" height="13" rx="3" fill="${col}"/>`),
  );
  card.add(`<text x="110" y="42" font-size="15" fill="${c.sub}">${card.t(title || '~/enzofelyx')}</text>`);
  card.add(`<text x="40" y="86" font-size="20" fill="${c.text}"><tspan fill="${c.sq[4]}" font-weight="700">${card.t('$')}</tspan> ${card.t(cmd)}</text>`);
}

// ---------- 3. Stack ----------
const ICONS = {
  TypeScript: 'siTypescript',
  JavaScript: 'siJavascript',
  'React Native': 'siReact',
  React: 'siReact',
  Expo: 'siExpo',
  NativeWind: 'siTailwindcss',
  'TanStack Query': 'siReactquery',
  'React Hook Form': 'siReacthookform',
  Zod: 'siZod',
  Drizzle: 'siDrizzle',
  SQLite: 'siSqlite',
  Supabase: 'siSupabase',
  Jest: 'siJest',
  ESLint: 'siEslint',
  Git: 'siGit',
  Prettier: 'siPrettier',
  'Node.js': 'siNodedotjs',
  'Claude Code': 'siClaude',
  Python: 'siPython',
  github: 'siGithub',
  instagram: 'siInstagram',
  gmail: 'siGmail',
};

// Ícones de linha para o que o simple-icons não tem (24x24, só traço).
const LINE_ICONS = {
  Reanimated: '<path d="M3 17c3-8 5-8 7-4s4 4 7-4" /><circle cx="19" cy="7" r="2"/>',
  Zustand: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8l-8 6h8"/>',
  portfolio: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-7M12 13a3 3 0 0 1 6 0v4"/>',
};

function icon(name, x, y, s, color) {
  const key = ICONS[name];
  const si = key && icons[key];
  if (si) {
    return `<g transform="translate(${x} ${y}) scale(${s / 24})"><path d="${si.path}" fill="${color ?? '#' + si.hex}"/></g>`;
  }
  const line = LINE_ICONS[name] ?? '<rect x="4" y="4" width="16" height="16" rx="3"/>';
  return `<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${line}</g>`;
}

// Algumas marcas são escuras demais para o fundo escuro (ou claras demais no claro).
function brandColor(name, c, mode) {
  const si = ICONS[name] && icons[ICONS[name]];
  if (!si) return c.sq[4];
  const hex = si.hex;
  const lum = (parseInt(hex.slice(0, 2), 16) * 299 + parseInt(hex.slice(2, 4), 16) * 587 + parseInt(hex.slice(4, 6), 16) * 114) / 255000;
  if (mode === 'dark' && lum < 0.25) return c.text;
  if (mode === 'light' && lum > 0.85) return c.text;
  return '#' + hex;
}

async function stack(c, mode) {
  const items = config.stack.slice(0, 8);
  const perRow = 8;
  const rowsN = Math.ceil(items.length / perRow);
  const tw = 136, th = 118, gap = 15;
  const h = 100 + rowsN * (th + gap) + 25;
  const card = new Card('stack', 1280, h, c);
  card.add(`<text x="40" y="58" font-size="26" font-weight="700" fill="${c.text}">${card.t('stack')}<tspan fill="${c.sub}" font-weight="400">${card.t(' // o que eu uso no dia a dia')}</tspan></text>`);
  items.forEach((name, i) => {
    const col = i % perRow, row = Math.floor(i / perRow);
    const x = 40 + col * (tw + gap), y = 90 + row * (th + gap);
    const delay = 0.2 + i * 0.12;
    const label = name.length > 13 ? name.replace('React Hook Form', 'Hook Form') : name;
    card.add(`<g class="flip" ${d(delay)}><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="12" fill="${c.sq[0]}" stroke="${c.border}"/>
${icon(name, x + tw / 2 - 20, y + 20, 40, brandColor(name, c, mode))}
<text x="${x + tw / 2}" y="${y + 94}" font-size="15" text-anchor="middle" fill="${c.text}">${card.t(label)}</text></g>`);
  });
  return card.svg(`Stack: ${items.join(', ')}`);
}

// ---------- 7. Projetos ----------
function wrap(text, max) {
  const out = [''];
  for (const w of text.split(' ')) {
    const cur = out[out.length - 1];
    if ((cur + ' ' + w).trim().length > max) out.push(w);
    else out[out.length - 1] = (cur + ' ' + w).trim();
  }
  return out;
}

const LANG_COLORS = { TypeScript: '#3178c6', JavaScript: '#f1e05a', Kotlin: '#A97BFF', Swift: '#F05138', Python: '#3572A5' };

async function project(c, pr, i) {
  const card = new Card(`project-${i + 1}`, 630, 210, c);
  card.add(`<text class="fade" ${d(0.1)} x="32" y="56" font-size="24" font-weight="700" fill="${c.text}">${card.t(pr.name)}</text>`);
  if (pr.badge) {
    const bw = pr.badge.length * 8.4 + 24;
    card.add(`<g class="fade" ${d(0.3)}><rect x="${598 - bw}" y="34" width="${bw}" height="28" rx="7" fill="${c.pink}" opacity=".16"/><text x="${598 - bw / 2}" y="53" font-size="14" text-anchor="middle" fill="${c.pink}">${card.t(pr.badge)}</text></g>`);
  }
  wrap(pr.description, 54).slice(0, 2).forEach((line, k) =>
    card.add(`<text class="fade" ${d(0.3 + k * 0.1)} x="32" y="${94 + k * 26}" font-size="17" fill="${c.sub}">${card.t(line)}</text>`),
  );
  const y = 172;
  card.add(`<g class="fade" ${d(0.6)}><circle cx="40" cy="${y - 5}" r="7" fill="${LANG_COLORS[pr.language] ?? c.sq[4]}"/><text x="56" y="${y}" font-size="15" fill="${c.text}">${card.t(pr.language)}</text></g>`);
  let tx = 70 + pr.language.length * 9 + 18;
  pr.tags.slice(0, 3).forEach((tag, k) => {
    const w = tag.length * 9 + 22;
    card.add(`<g class="pop" ${d(0.7 + k * 0.12)}><rect x="${tx}" y="${y - 20}" width="${w}" height="28" rx="7" fill="${c.sq[0]}" stroke="${c.border}"/><text x="${tx + w / 2}" y="${y - 1}" font-size="15" text-anchor="middle" fill="${c.sq[4]}">${card.t(tag)}</text></g>`);
    tx += w + 10;
  });
  // fileira de quadradinhos no canto
  for (let k = 0; k < 5; k++) {
    card.add(`<rect class="pop" ${d(0.9 + k * 0.08)} x="${520 + k * 16}" y="${y - 13}" width="12" height="12" rx="2.5" fill="${c.sq[1 + k]}"/>`);
  }
  return card.svg(`${pr.name}: ${pr.description}`);
}

// ---------- 8. Links ----------
async function link(c, l, mode) {
  const card = new Card(`link-${l.icon}`, 400, 84, c);
  const col = l.icon === 'github' ? c.text : l.icon === 'linkedin' ? (mode === 'dark' ? '#4FA3E0' : '#0A66C2') : brandColor(l.icon, c, mode);
  card.add(`<g class="pop" ${d(0.2)}>${icon(l.icon, 34, 26, 32, col)}</g>`);
  card.add(`<text class="fade" ${d(0.35)} x="84" y="50" font-size="21" font-weight="700" fill="${c.text}">${card.t(l.label)}</text>`);
  card.add(`<text x="362" y="50" font-size="20" fill="${c.sq[4]}">${card.t('↗')}</text>`);
  return card.svg(l.label);
}

// ---------- render ----------
await rm(cardsDir, { recursive: true, force: true });
await mkdir(cardsDir, { recursive: true });

const cards = {};
for (const mode of ['light', 'dark']) {
  const c = THEMES[mode];
  const out = {
    header: await header(c, mode),
    about: await about(c),
    stack: await stack(c, mode),
  };
  for (const [i, pr] of config.projects.entries()) out[`project-${i + 1}`] = await project(c, pr, i);
  for (const l of config.links) out[`link-${l.icon}`] = await link(c, l, mode);
  for (const [name, svg] of Object.entries(out)) {
    await writeFile(join(cardsDir, `${name}-${mode}.svg`), svg);
    cards[name] = true;
  }
}

// ---------- README ----------
const pic = (name, alt, width, href) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}"></picture>`;
  return href ? `<a href="${href}">${img}</a>` : img;
};

const projectPics = config.projects.map((pr, i) => pic(`project-${i + 1}`, `${pr.name}: ${pr.description}`, '49%', pr.link));

const linkPics = config.links.map((l) => pic(`link-${l.icon}`, l.label, '49%', l.url));

// Dois cards por linha, cada linha no seu parágrafo.
const inPairs = (pics) => {
  const rows = [];
  for (let i = 0; i < pics.length; i += 2) rows.push(pics.slice(i, i + 2).join('\n'));
  return rows.join('\n</p>\n<p align="center">\n');
};

const readme = `<!-- Gerado por profile/render.mjs. Para mudar o conteúdo, edite profile/config.json e rode npm run render. -->
<p align="center">
${pic('header', `${config.fullName}: ${config.role}, ${config.location}`, '100%')}
</p>

<p align="center">
${inPairs(projectPics)}
</p>

<p align="center">
${pic('about', 'Sobre mim, em formato de git log', '100%')}
</p>

<p align="center">
${pic('stack', `Stack: ${config.stack.join(', ')}`, '100%')}
</p>

<p align="center">
${inPairs(linkPics)}
</p>

`;
await writeFile(join(root, 'README.md'), readme);
console.log(`${Object.keys(cards).length} cards x 2 temas em ${cardsDir}`);
