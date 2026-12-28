// Seçilebilir avatarları çizer: node scripts/avatars.mjs
// Dosyalar public/avatars altına yazılır, seçim sırası src/lib/avatars.ts içindedir.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('../public/avatars/', import.meta.url))

const INK = '#2a2030'
const BG = {
  coral: '#ee8a6a',
  sky: '#6fb7e6',
  sun: '#e9bd55',
  lilac: '#a992ea',
  mint: '#63c79b',
  pink: '#e88fb6',
  teal: '#6cc7cf',
  olive: '#b9b765',
}
const SKIN = {
  light: ['#f8d3b4', '#e6b08c'],
  peach: ['#f0bd97', '#d79a72'],
  tan: ['#dca077', '#bf7f56'],
  brown: ['#a86f49', '#875334'],
  dark: ['#7c4d34', '#5f3824'],
}
const HAIR = {
  black: '#2b2430',
  dark: '#4b3029',
  brown: '#7d4c2e',
  red: '#bd5530',
  blond: '#e0ad58',
  gray: '#a9a6b3',
  white: '#ecebf0',
}

const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`
const line = (d, color, width = 2.6) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const oval = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`

const HEAD = 'M39 52c0-14 8-22 21-22s21 8 21 22v11c0 13-9 23-21 23S39 76 39 63z'

function body(color, collar, [skin, shade]) {
  const torso = p('M14 122c0-20 17-29 46-29s46 9 46 29z', color)
  const neck = p('M51 76h18v17c0 6-4 9-9 9s-9-3-9-9z', shade)
  switch (collar) {
    case 'shirt':
      return torso + neck + p('M50 91l10 11-9 9-9-15zM70 91l-10 11 9 9 9-15z', '#ffffff')
    case 'vneck':
      return torso + p('M48 92h24L60 113z', shade) + neck
    case 'turtle':
      return torso + neck + p('M48 86c4 3 20 3 24 0l2 11c-7 5-21 5-28 0z', color) + line('M47 96c7 5 19 5 26 0', 'rgba(0,0,0,.18)', 2)
    case 'hood':
      return p('M34 98c2-12 14-15 26-15s24 3 26 15l-26 12z', color) + torso + neck + line('M52 104v9M68 104v9', '#ffffff', 2.4)
    default:
      return torso + neck + line('M49 95c3 9 19 9 22 0', 'rgba(0,0,0,.16)', 2.6)
  }
}

const ears = ([skin, shade]) => oval(38.5, 61, 5, 6, skin) + oval(81.5, 61, 5, 6, skin) + oval(38.5, 61.5, 2.2, 3, shade) + oval(81.5, 61.5, 2.2, 3, shade)
const head = ([skin]) => p(HEAD, skin)

const EYES = {
  dots: dot(51, 60, 2.7, INK) + dot(69, 60, 2.7, INK),
  happy: line('M47.5 61q3.5-4.5 7 0M65.5 61q3.5-4.5 7 0', INK, 2.8),
  wink: dot(51, 60, 2.7, INK) + line('M65.5 61q3.5-4 7 0', INK, 2.8),
  lashes:
    dot(51, 60, 2.8, INK) + dot(69, 60, 2.8, INK) + line('M48.6 58.2l-2.6-1.7M71.4 58.2l2.6-1.7', INK, 1.9),
}
const brows = (color, y = 52.5) => line(`M46.5 ${y}q4.5-3 8.5-.6M65 ${y - 0.6}q4-2.4 8.5 .6`, color, 2.6)
const nose = ([, shade]) => line('M60 62.5v4.5q0 1.6-2.4 1.4', shade, 2.2)
const MOUTH = {
  smile: line('M53 74q7 6 14 0', INK, 2.6),
  grin: p('M51.5 73h17c0 6-3.6 9-8.5 9s-8.5-3-8.5-9z', '#7d2437') + p('M52.6 73h14.8c0 1.8-.8 2.8-2 2.8H54.6c-1.200 0-2-1-2-2.800z', '#ffffff'),
  smirk: line('M54 75.500q7 2.500 12-2.500', INK, 2.6),
  lips: p('M53 74q3.600-3.200 7-1.200 3.400-2 7 1.200-3 5.200-7 5.200t-7-5.200z', '#c8405a'),
}
const cheeks = (color = '#f07f77') =>
  `<g opacity=".45">${oval(46, 69, 4, 2.600, color)}${oval(74, 69, 4, 2.600, color)}</g>`

const beard = (color, moustache = true) =>
  p('M39 58c1.500 5 3 8 6.500 9.500 4 1.500 7-1 14.500-1s10.500 2.500 14.500 1c3.500-1.500 5-4.500 6.500-9.500v7c0 14-9 24-21 24S39 79 39 65z', color) +
  p('M52.500 73.500q7.500 6.500 15 0-1.500 6-7.500 6t-7.500-6z', moustache ? '#f3c3b0' : '#ffffff')
const moustache = (color) => p('M60 69.500c-3.500-2.500-9-1.500-13 3.500 4.500 2.500 10 2 13-.500 3 2.500 8.500 3 13 .500-4-5-9.500-6-13-3.500z', color)
const roundGlasses = (color = INK) =>
  `<g fill="rgba(255,255,255,.28)" stroke="${color}" stroke-width="2.400"><circle cx="50.500" cy="60" r="7.600"/><circle cx="69.500" cy="60" r="7.600"/></g>` +
  line('M58 59q2-1.500 4 0M43 58l-4-1.500M77 58l4-1.500', color, 2.400)
const squareGlasses = (color = INK) =>
  `<g fill="rgba(255,255,255,.28)" stroke="${color}" stroke-width="2.600"><rect x="42.500" y="53.500" width="15" height="12" rx="3.500"/><rect x="62.500" y="53.500" width="15" height="12" rx="3.500"/></g>` +
  line('M57.500 58.500h5M42.500 57.500l-3.500-1M77.500 57.500l3.500-1', color, 2.600)
const sunglasses = () =>
  p('M41 54h17.500v5c0 5-3.500 8.500-8.500 8.500S41 64 41 59zM61.500 54H79v5c0 5-4 8.500-9 8.500s-8.500-3.500-8.500-8.500z', '#20202c') +
  line('M58 55.500h4', '#20202c', 3) +
  line('M45.500 58l3.500-2M66 58l3.500-2', 'rgba(255,255,255,.55)', 2)

const FRONT = {
  short: (c) => p('M37 58c-3-19 6-32 23-32s26 13 23 32c-2-1-3-3-3.500-6-.700-4-2.500-6.500-5.500-8-9 2.500-20 2-28-1-3 2-4.500 5-5.500 9-.700 3-1.500 5-3.500 6z', c),
  side: (c) => p('M37 58c-4-20 6-33 24-33 9 0 14 3 17 7 6 5 7 15 5 26-2-1-3-3-3.500-6-.800-5-3-8.500-7-10.500-9 1-18-1-24-5.500-1.500 6-5 9-7 14-.700 3-2.500 7-4.500 8z', c),
  quiff: (c) => p('M37 58c-3-12-2-20 3-25 1-9 13-14 24-12 11 1.500 18 8 17 16 3 6 3.500 13 2 21-2-1-3-3-3.500-6-.700-5-3-8-6.500-9.500-9 3-20 3-27-.500-3.500 2-5 6-5.500 10-.400 3-1.500 5-3.500 6z', c),
  buzz: (c) => p('M39 55c-2-17 6-27 21-27s23 10 21 27c-2-4-3-7-3.500-10-11-4-24-4-35 0-.500 3-1.500 6-3.500 10z', c),
  receding: (c) => p('M38 60c-3-8-3-16 0-21 1 3 2 6 5 7-1.500 4-1.500 9-5 14zM82 60c3-8 3-16 0-21-1 3-2 6-5 7 1.500 4 1.500 9 5 14z', c),
  curls: (c) =>
    [[41, 46, 8], [44, 36, 9], [53, 29, 9.500], [64, 28, 9.500], [74, 34, 9.500], [79, 45, 8], [38.500, 54, 5], [81.500, 54, 5], [60, 37, 9]]
      .map(([x, y, r]) => dot(x, y, r, c)).join(''),
  fringe: (c) => p('M38 60c-4-21 5-34 22-34s26 13 22 34c-2-3-3-6-3.500-10H41.500c-.500 4-1.500 7-3.500 10z', c),
  part: (c) => p('M38 62c-5-23 5-36 22-36s27 13 22 36c-2-9-6-18-20-25-3 8-13 14-20 15-2 3-3 6-4 10z', c),
  swept: (c) => p('M38 61c-5-22 5-35 22-35s27 13 22 35c-1.500-6-3-10-6-13-13 1-24-3-30-10-1 8-6 13-8 23z', c),
}
const BACK = {
  long: (c) => p('M60 24c-22 0-30 15-29 37 .400 15-2 26-6 34 8 5 17 5 23 2h24c6 3 15 3 23-2-4-8-6.400-19-6-34 1-22-7-37-29-37z', c),
  bob: (c) => p('M60 24c-21 0-29 14-28 34 .400 10-.500 18-3 24 6 4 14 4 19 1h24c5 3 13 3 19-1-2.500-6-3.400-14-3-24 1-20-7-34-28-34z', c),
  wavy: (c) => p('M60 23c-21 0-31 12-30 28-5 5-5 11-2 16-4 5-4 11 0 16-2 6 2 12 9 13h46c7-1 11-7 9-13 4-5 4-11 0-16 3-5 3-11-2-16 1-16-9-28-30-28z', c),
  afro: (c) =>
    [[60, 40, 27], [38, 46, 14], [82, 46, 14], [36, 60, 12], [84, 60, 12], [40, 72, 9], [80, 72, 9]]
      .map(([x, y, r]) => dot(x, y, r, c)).join(''),
  bun: (c) => dot(60, 20, 11, c) + p('M60 25c-19 0-27 12-26 30h52c1-18-7-30-26-30z', c),
  sideBuns: (c) => dot(35, 32, 11, c) + dot(85, 32, 11, c),
  braids: (c) =>
    [[31, 68, 7], [29, 79, 6.500], [28, 89, 6], [89, 68, 7], [91, 79, 6.500], [92, 89, 6]].map(([x, y, r]) => dot(x, y, r, c)).join('') +
    p('M60 25c-20 0-28 13-27 33l54 0c1-20-7-33-27-33z', c),
  ponytail: (c) => p('M76 30c16-4 24 8 21 24-2 11-1 17 4 23-11 3-19-3-20-14z', c),
}

const person = ({ bg, skin, shirt, collar, back = '', front = '', face = '', eyes = 'dots', mouth = 'smile', brow, over = '', earless }) => {
  const s = SKIN[skin]
  // Yüz küçük boyda da seçilsin diye kişi kareyi doldurur
  return [
    `<rect width="120" height="120" fill="${BG[bg]}"/>`,
    '<g transform="translate(60 65) scale(1.17) translate(-60 -60)">',
    back,
    body(shirt, collar, s),
    earless ? '' : ears(s),
    head(s),
    EYES[eyes],
    brow ? brows(brow) : '',
    nose(s),
    MOUTH[mouth] ?? '',
    face,
    front,
    over,
    '</g>',
  ].join('')
}

// Başörtüsü yüzü çerçeveler, omuza iner
const scarf = (color, shade) =>
  `<path fill-rule="evenodd" d="M60 21c-23 0-31 16-30 38 .500 14-4 24-9 33 10 14 68 14 78 0-5-9-9.500-19-9-33 1-22-7-38-30-38zM60 34c12 0 19 8 19 20v9c0 12-8 21-19 21s-19-9-19-21v-9c0-12 7-20 19-20z" fill="${color}"/>` +
  line('M42 78c5 9 11 13 18 13s14-3 20-10M34 97c10-1 20-3 27-8', shade, 2.400)

const animal = (bg, art) => `<rect width="120" height="120" fill="${BG[bg]}"/>${art}`

const AVATARS = {
  // Erkekler
  'e-kisa': person({ bg: 'sky', skin: 'light', shirt: '#33518f', front: FRONT.side(HAIR.dark), brow: HAIR.dark }),
  'e-sakal': person({ bg: 'coral', skin: 'peach', shirt: '#2c5f56', front: FRONT.quiff(HAIR.black), face: beard(HAIR.black), brow: HAIR.black, mouth: 'none' }),
  'e-biyik': person({ bg: 'mint', skin: 'tan', shirt: '#7b3347', collar: 'shirt', front: FRONT.short(HAIR.black), face: moustache(HAIR.black), brow: HAIR.black, mouth: 'none' }),
  'e-gozluk': person({ bg: 'sun', skin: 'light', shirt: '#5a4a9c', collar: 'hood', front: FRONT.quiff(HAIR.red), face: squareGlasses(), brow: HAIR.red }),
  'e-kivircik': person({ bg: 'lilac', skin: 'brown', shirt: '#f0b43f', front: FRONT.curls(HAIR.black), mouth: 'grin', brow: HAIR.black }),
  'e-kel': person({ bg: 'teal', skin: 'peach', shirt: '#33333f', collar: 'turtle', face: beard(HAIR.brown), brow: HAIR.brown, mouth: 'none' }),
  'e-kasket': person({
    bg: 'olive', skin: 'tan', shirt: '#4d5a3c', collar: 'shirt', front: FRONT.receding(HAIR.gray), face: moustache(HAIR.gray), brow: HAIR.gray, mouth: 'none', eyes: 'happy',
    over: p('M35 44c-3-14 9-23 26-23 16 0 27 8 25 21-6 2-12 3-18 3z', '#6d5740') + p('M33 45c6-6 20-9 36-6 3 .600 4 3 2 5-10 3.500-22 6-34 6-5 0-6.500-2.500-4-5z', '#54412f') + dot(61, 21.500, 2.600, '#54412f'),
  }),
  'e-dede': person({ bg: 'sky', skin: 'light', shirt: '#7a5c44', collar: 'vneck', front: FRONT.receding(HAIR.white), face: beard(HAIR.white) + roundGlasses('#5b5566'), brow: HAIR.white, mouth: 'none' }),
  'e-sapka': person({
    bg: 'coral', skin: 'dark', shirt: '#f4f1ea', collar: 'hood', front: '', mouth: 'grin', brow: HAIR.black,
    over: p('M37 48c-2-17 8-26 23-26s25 9 23 26z', '#2f6fb0') + p('M36 45h50c10 0 15 3 15 6 0 2-3 3-8 3-7-3-14-4-22-4H37z', '#245a92') + dot(60, 22.500, 2.600, '#245a92'),
  }),
  'e-bere': person({
    bg: 'pink', skin: 'peach', shirt: '#3a3f5c', front: '', face: beard(HAIR.brown), brow: HAIR.brown, mouth: 'none',
    over: p('M37 47c-3-19 8-28 23-28s26 9 23 28z', '#c8433f') + `<rect x="34" y="40" width="52" height="11" rx="5.500" fill="#a83430"/>` + line('M46 42.500v6M53 42.500v6M60 42.500v6M67 42.500v6M74 42.500v6', 'rgba(255,255,255,.28)', 2),
  }),
  'e-gunes': person({ bg: 'sun', skin: 'tan', shirt: '#1f7a6d', collar: 'vneck', front: FRONT.quiff(HAIR.dark), face: sunglasses(), mouth: 'smirk', eyes: 'dots' }),
  'e-topuz': person({ bg: 'mint', skin: 'light', shirt: '#b5503c', back: dot(60, 19, 9, HAIR.blond), front: FRONT.buzz(HAIR.blond), face: beard(HAIR.blond), brow: HAIR.brown, mouth: 'none', eyes: 'wink' }),

  // Kadınlar
  'k-uzun': person({ bg: 'pink', skin: 'light', shirt: '#6a3b86', collar: 'vneck', back: BACK.long(HAIR.dark), front: FRONT.part(HAIR.dark), eyes: 'lashes', brow: HAIR.dark, face: cheeks() }),
  'k-kut': person({ bg: 'teal', skin: 'peach', shirt: '#c8433f', back: BACK.bob(HAIR.black), front: FRONT.fringe(HAIR.black), eyes: 'lashes', mouth: 'lips', earless: true }),
  'k-dalgali': person({ bg: 'olive', skin: 'light', shirt: '#26675f', collar: 'vneck', back: BACK.wavy(HAIR.red), front: FRONT.swept(HAIR.red), eyes: 'lashes', brow: HAIR.red, face: cheeks(), mouth: 'grin' }),
  'k-ortu': person({ bg: 'sun', skin: 'light', shirt: '#a23b5e', eyes: 'lashes', brow: HAIR.dark, face: cheeks(), over: scarf('#c65478', '#a23b5e'), earless: true }),
  'k-ortu-mavi': person({ bg: 'coral', skin: 'tan', shirt: '#22566f', eyes: 'lashes', brow: HAIR.black, mouth: 'lips', over: scarf('#2f7899', '#22566f') + roundGlasses(), earless: true }),
  'k-topuz': person({ bg: 'lilac', skin: 'tan', shirt: '#f4f1ea', collar: 'turtle', back: BACK.bun(HAIR.brown), front: FRONT.swept(HAIR.brown), eyes: 'lashes', brow: HAIR.brown, over: dot(38, 69, 2.600, '#f3d27a') + dot(82, 69, 2.600, '#f3d27a') }),
  'k-kivircik': person({ bg: 'mint', skin: 'dark', shirt: '#eab244', collar: 'vneck', back: BACK.afro(HAIR.black), front: FRONT.buzz(HAIR.black), eyes: 'lashes', mouth: 'grin', over: line('M37 45q23-13 46 0', '#d8324f', 6) }),
  'k-sari': person({ bg: 'sky', skin: 'light', shirt: '#d95f7c', back: BACK.long(HAIR.blond), front: FRONT.fringe(HAIR.blond), eyes: 'wink', face: cheeks(), earless: true }),
  'k-teyze': person({ bg: 'lilac', skin: 'peach', shirt: '#4c6b45', collar: 'shirt', back: BACK.bun(HAIR.gray), front: FRONT.swept(HAIR.gray), face: roundGlasses('#8d3b52'), brow: HAIR.gray, eyes: 'happy' }),
  'k-orgu': person({ bg: 'coral', skin: 'peach', shirt: '#3b5f9d', back: BACK.braids(HAIR.brown), front: FRONT.part(HAIR.brown), eyes: 'lashes', brow: HAIR.brown, face: cheeks(), over: dot(28, 95, 3.400, '#f3d27a') + dot(92, 95, 3.400, '#f3d27a') }),
  'k-atkuyrugu': person({ bg: 'pink', skin: 'brown', shirt: '#2b7f74', back: BACK.ponytail(HAIR.black), front: FRONT.swept(HAIR.black), eyes: 'lashes', brow: HAIR.black, mouth: 'grin' }),
  'k-pembe': person({ bg: 'teal', skin: 'light', shirt: '#33333f', back: BACK.sideBuns('#e76fa1'), front: FRONT.fringe('#e76fa1'), eyes: 'happy', face: cheeks() }),

  // Hayvanlar ve taş
  't-okey': animal(
    'coral',
    `<g transform="rotate(-6 60 60)"><rect x="33" y="21" width="54" height="80" rx="10" fill="#cbbd9b"/><rect x="33" y="16" width="54" height="80" rx="10" fill="#f6eedd"/></g>` +
      `<g transform="rotate(-6 60 60)">${dot(48, 44, 4.600, INK)}${line('M66 45q5-6 10 0', INK, 4)}${line('M45 60q15 20 30 0', '#d8324f', 6)}</g>`
  ),
  'h-kedi': animal(
    'sun',
    p('M30 60l-2-34 22 13h20l22-13-2 34c0 24-14 38-30 38S30 84 30 60z', '#6b6577') +
      p('M33 34l1 14 9-8zM87 34l-1 14-9-8z', '#f3a7b4') +
      oval(60, 78, 15, 12, '#f4f1ea') +
      dot(47, 60, 4, INK) + dot(73, 60, 4, INK) + dot(48.400, 58.600, 1.300, '#fff') + dot(74.400, 58.600, 1.300, '#fff') +
      p('M56 71h8l-4 5z', '#f08a9b') + line('M60 76q-4 6-8 3M60 76q4 6 8 3', INK, 2.200) +
      line('M27 70l14 3M27 80l14-1M93 70l-14 3M93 80l-14-1', '#f4f1ea', 1.800)
  ),
  'h-tilki': animal(
    'teal',
    p('M27 24l22 14h22l22-14 1 32c0 10-6 18-34 46-28-28-34-36-34-46z', '#e8742f') +
      p('M26 57c12 0 24 6 34 20 10-14 22-20 34-20-1 10-8 18-34 45-26-27-33-35-34-45z', '#fbf3e6') +
      p('M31 32l2 14 10-6zM89 32l-2 14-10-6z', '#5a2c1c') +
      dot(46, 61, 3.800, INK) + dot(74, 61, 3.800, INK) + dot(60, 96, 5.500, INK)
  ),
  'h-ayi': animal(
    'mint',
    dot(33, 35, 13, '#8a5a3c') + dot(87, 35, 13, '#8a5a3c') + dot(33, 35, 6.500, '#d9a57e') + dot(87, 35, 6.500, '#d9a57e') +
      oval(60, 62, 35, 34, '#8a5a3c') + oval(60, 76, 16, 13, '#e6bd9a') +
      dot(46, 57, 3.800, INK) + dot(74, 57, 3.800, INK) + oval(60, 69, 5.500, 4, INK) + line('M60 73v4M53 78q7 6 14 0', INK, 2.400)
  ),
  'h-baykus': animal(
    'lilac',
    p('M27 24c10 6 18 7 33 7s23-1 33-7c1 10 0 16-3 20 4 34-8 56-30 56S26 78 30 44c-3-4-4-10-3-20z', '#6a4a86') +
      p('M44 84q16-14 32 0 0 14-16 16-16-2-16-16z', '#a583c4') +
      dot(45, 55, 14.500, '#fbf3e6') + dot(75, 55, 14.500, '#fbf3e6') + dot(46, 56, 6.500, INK) + dot(74, 56, 6.500, INK) +
      dot(48, 54, 2, '#fff') + dot(76, 54, 2, '#fff') + p('M55 64h10l-5 9z', '#f0a63c')
  ),
  'h-panda': animal(
    'pink',
    dot(32, 34, 13, INK) + dot(88, 34, 13, INK) + oval(60, 62, 36, 34, '#fbfaf7') +
      `<g transform="rotate(24 45 59)">${oval(45, 59, 9, 11.500, INK)}</g><g transform="rotate(-24 75 59)">${oval(75, 59, 9, 11.500, INK)}</g>` +
      dot(47, 58, 3, '#fff') + dot(73, 58, 3, '#fff') + oval(60, 73, 5, 3.600, INK) + line('M60 77v3M53 81q7 5.500 14 0', INK, 2.400)
  ),
  'h-aslan': animal(
    'sky',
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2
      return dot((60 + Math.cos(a) * 31).toFixed(1), (60 + Math.sin(a) * 31).toFixed(1), 13, '#b8602a')
    }).join('') +
      oval(60, 61, 29, 29, '#f2b950') + oval(60, 74, 13, 10, '#fbe6bd') +
      dot(48, 57, 3.600, INK) + dot(72, 57, 3.600, INK) + p('M54.500 66h11l-5.500 6z', '#7a3a22') + line('M60 72q-3 6-8 4M60 72q3 6 8 4', INK, 2.200)
  ),
  't-robot': animal(
    'olive',
    line('M60 32V20', '#55607a', 4) + dot(60, 17, 5.500, '#d8324f') +
      `<rect x="21" y="52" width="10" height="22" rx="5" fill="#55607a"/><rect x="89" y="52" width="10" height="22" rx="5" fill="#55607a"/>` +
      `<rect x="28" y="31" width="64" height="62" rx="17" fill="#e4e8f0"/><rect x="36" y="42" width="48" height="26" rx="12" fill="#2a3146"/>` +
      dot(49, 55, 4.600, '#6fe0c0') + dot(71, 55, 4.600, '#6fe0c0') + line('M48 79q12 8 24 0', '#55607a', 4)
  ),
}

mkdirSync(OUT, { recursive: true })
for (const [id, art] of Object.entries(AVATARS)) {
  writeFileSync(
    `${OUT}${id}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120">${art}</svg>\n`
  )
}
console.log(`${Object.keys(AVATARS).length} avatar yazıldı`)
console.log(Object.keys(AVATARS).join(' '))
