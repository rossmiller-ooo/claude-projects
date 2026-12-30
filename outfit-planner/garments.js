// Flat drawings of garments, used for any piece that has no photo.
// A piece may carry `art` to match the real thing: {shape, plaid, quilt, c3, c4, stitch, parts: [...]}. Without it the drawing follows the name, type and pattern.
if (typeof KIT === 'undefined' && typeof require !== 'undefined') globalThis.KIT = require('./wardrobe.js').KIT;
const LONG = 'M36 11 21 18Q15 22 14 30L6 72l13 4 10-32v46h42V44l10 32 13-4-8-42q-1-8-7-12l-15-7-14 6Z';
const SHAPES = {
  tee: 'M36 13 15 25l7 20 9-4v48h38V41l9 4 7-20-21-12q-14 9-28 0Z',
  henley: 'M37 11 21 18Q15 22 14 30L7 72l12 4 10-32v45h42V44l10 32 12-4-7-42q-1-8-7-12l-16-7q-13 8-26 0Z',
  shirt: 'M36 11 21 18Q15 22 14 30L6 72l13 4 10-32v46q11 5 21 0 10 5 21 0V44l10 32 13-4-8-42q-1-8-7-12l-15-7-14 6Z', shortshirt: 'M36 11 15 23l6 22 9-3v48h40V42l9 3 6-22-21-12-14 6Z',
  sweater: 'M36 12 21 18Q14 22 13 30L5 70l14 5 9-28v40q22 5 44 0V47l9 28 14-5-8-40q-1-8-8-12l-15-6q-14 8-28 0Z',
  hoodie: 'M36 20Q34 6 50 5t14 15l15 5q7 3 8 11l8 38-14 4-9-26v36H28V52l-9 26-14-4 8-38q1-8 8-11Z',
  jacket: 'M35 10 19 17Q12 21 11 30L4 70l15 5 8-27v32h46V48l8 27 15-5-7-40q-1-9-8-13l-16-7-15 6Z', overshirt: LONG, hoodjacket: 'M36 20Q34 5 50 4t14 16l16 5q7 3 8 11l8 38-15 4-8-26v36H27V52l-8 26-15-4 8-38q1-8 8-11Z', blazer: 'M37 9 21 17Q15 20 14 28L8 76l13 3 7-33-2 46h48l-2-46 7 33 13-3-6-48q-1-8-7-11L63 9 50 20Z',
  vest: 'M35 11 26 16q4 14-2 27v46h52V43q-6-13-2-27l-9-5-15 7Z',
  trousers: 'M29 8h42l6 84H56l-6-56-6 56H23Z', shorts: 'M27 20h46l8 48H54l-4-22-4 22H19Z',
  skirt: 'M33 20h34l15 58q-32 9-64 0Z', dress: 'M36 8v10q-4 12-1 24L18 88q32 8 64 0L65 42q3-12-1-24V8l-6 12H42Z',
  jeans: 'M29 8h42l6 84H56l-6-56-6 56H23Z',
  bag: 'M20 38h60l7 50H13ZM36 38q0-24 14-24t14 24h-6q0-17-8-17t-8 17Z',
  cap: 'M20 60q-2-34 30-34 26 0 27 26 19 4 20 14-20-8-42-4-20 4-35-2Z', scarf: 'M34 14h32v18L56 42l8 46H48l-4-34-6 32H24l10-50Z',
  belt: 'M50 24c30 0 42 12 42 25S78 76 50 76 8 62 8 49s12-25 42-25Zm0 12c-20 0-30 6-30 13s10 14 30 14 30-7 30-14-10-13-30-13Z',
  glasses: 'M8 40h84v5l-4 1q-2 20-18 20-14 0-16-19h-8Q44 66 30 66 14 66 12 46l-4-1Z',
  watch: 'M41 8h18l3 24q9 7 9 18t-9 18l-3 24H41l-3-24q-9-7-9-18t9-18Z',
  swim: 'M36 10v14l-5 16 5 14-6 16q14 4 16 20h8q2-16 16-20l-6-16 5-14-5-16V10h-5v14H41V10Z',
  sock: 'M30 44h26v14l24 12q8 5 4 12-3 4-10 4H42q-12 0-12-14Z'
};
const COLLAR = 'M36 11l8 14 6-8 6 8 8-14', SLEEVE = 'M29 44V34M71 44V34';
const DETAIL = {
  tee: 'M36 13q14 14 28 0M31 41v-7M69 41v-7', henley: `M37 11q13 13 26 0M50 18v15M47 33h6${SLEEVE}`, shirt: `${COLLAR}M50 17v73${SLEEVE}M57 38h9v10h-9Z`, shortshirt: `${COLLAR}M50 17v73M30 42v-8M70 42v-8M57 38h9v10h-9Z`,
  overshirt: `${COLLAR}M50 17v73${SLEEVE}M34 38h11v13H34ZM55 38h11v13H55ZM34 42h11M55 42h11`, jacket: `${COLLAR}M50 17v63M27 72h46M27 47V35M73 47V35M32 37h13v3l-6.5 5-6.5-5ZM55 37h13v3l-6.5 5-6.5-5ZM37 50l4 21M63 50l-4 21M8 66l13 4M92 66l-13 4`, hoodjacket: 'M38 21q12 14 24 0M38 21q3-10 12-10t12 10M50 30v58M54 38h.1M54 50h.1M54 62h.1M54 74h.1M32 62h10v14M68 62H58v14M27 52v-8M73 52v-8', jeans: 'M29 15h42M50 15v22M33 15q0 9-6 11M67 15q0 9 6 11M31 15v-7M69 15v-7M31 20h5v5',
  blazer: 'M37 9 41 34l9 18 9-18 4-25M50 52v40M37 26l-5 5 8 4M63 26l5 5-8 4M31 66h12M57 66h12M60 40h8', vest: 'M35 11l6 10 9-3 9 3 6-10M50 18v71M31 62h11M58 62h11',
  sweater: `M36 12q14 13 28 0M28 81q22 5 44 0${SLEEVE}M7 65l13 5M93 65l-13 5`, hoodie: 'M37 20q13 16 26 0M37 20q3-9 13-9t13 9M45 28v14M55 28v14M28 81h44M36 66h28l5 13H31Z',
  trousers: 'M29 15h42M50 15v21M33 15q0 9-6 11M67 15q0 9 6 11', shorts: 'M26 27h48M50 27v19M47 27l-3 9M53 27l3 9', skirt: 'M32 27h36', dress: 'M35 42h30',
  bag: 'M19 46h62', cap: 'M20 60q18-7 57-8M50 26q-9 12-8 30M50 26v-3',
  scarf: 'M34 32q14 8 32 0', belt: 'M42 60h16v18H42ZM50 60v11', glasses: '', watch: 'M50 40v11l7 4', swim: '', sock: 'M30 52h26M66 66q-6 8-2 20'
};
// Shapes without their usual pockets, for pieces whose parts are listed one by one.
const BARE = { shirt: `${COLLAR}M50 17v73${SLEEVE}`, shortshirt: `${COLLAR}M50 17v73M30 42v-8M70 42v-8`, overshirt: `${COLLAR}M50 17v73${SLEEVE}`, hoodie: 'M37 20q13 16 26 0M37 20q3-9 13-9t13 9M28 86h44', hoodjacket: 'M38 21q12 14 24 0M38 21q3-10 12-10t12 10M50 30v58', trousers: 'M29 15h42M50 15v21', shorts: 'M50 27v19M47 27l-3 9M53 27l3 9' };
const L = d => ({ line: d }), pocket = (x, y = 38, w = 13, h = 15) => `M${x} ${y}h${w}v${h - 3}l-${w / 2} 3-${w / 2}-3Z`, flap = x => `${pocket(x, 37)}M${x} 37v5l6.5 3 6.5-3v-5`;
const dots = (x, ys, r = 1.2) => ys.map(y => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`).join(''), YS = [29, 40, 51, 62, 73, 84];
const YOKE = 'M27 25l8 7 5-4 8 4M73 25l-8 7-5-4-8 4';
const PARTS = { // line: drawn in the outline color; c3/c4: drawn in that extra color; fill: filled with it
  pocketL: L(pocket(31)), pocketR: L(pocket(56)), flapL: L(flap(31)), flapR: L(flap(56)), flapSquareR: L('M55 36h15v15H55ZM55 41h15'),
  buttons: { fill4: dots(50, YS) }, snaps: { fill4: dots(50, YS, 1.6) }, tips: { fill4: dots(41, [24], 1) + dots(59, [24], 1) }, pocketButtons: { fill4: dots(37.5, [41]) + dots(62.5, [41]) },
  yoke: L(YOKE), piping: { c3: `${YOKE}M36 11l8 14 6-8 6 8 8-14M47.5 20v70M52.5 20v70M31 46q6 4 12 0M57 46q6 4 12 0` }, rider: { fill3: 'M29 43l2-5 4-1.500 1-3 2 0 .5 3 2.500-2 2 1.500-1.500 2 1 5-1.500 0-1.500-3.500-3.500.5-2 4-1.500 0 1-4.500-1.500 1Z', c3: 'M38 33q3-7 6-4 1 4-3 3' },
  emblem: { c3: 'M62 36v5M59.5 38.5h5M60.3 36.8l3.4 3.4M63.7 36.8l-3.4 3.4' }, raglan: L('M37 14 28 45M63 14 72 45'), notch: L('M44 20l6 8 6-8'), sweatPocket: L(pocket(57, 38, 12, 14)),
  cords: L('M45 26q-1 8 0 15M55 26q1 7 0 13'), logo: { fill4: 'M62 82a2.6 1.6 0 1 0 5.200 0a2.600 1.600 0 1 0-5.200 0' }, roll: L('M6 67l14 4M94 67l-14 4M28 83q22 4 44 0'),
  lining: { fill: 'M39 13 50 28 61 13Q50 18 39 13ZM48 27h4v60h-4ZM29 87q21 9 42 0v5H29Z', c4: 'M43 15v5M50 17v10M57 15v5M42 19h16M48 36h4M48 47h4M48 58h4M48 69h4M48 80h4M35 88v4M43 88v5M57 88v5M65 88v4' },
  sides: { fill: 'M0 0H37L33 40V100H0ZM100 0H63L67 40V100H100Z' }, studs: L('M29 11h42M49 10.500h2'), slant: L('M33 15q-1 9-7 12M67 15q1 9 7 12'), fivePocket: L('M33 15q0 9-6 11M67 15q0 9 6 11M31 15v-7M69 15v-7M31 20h5v5M50 15v22'),
  tie: { line: 'M27 24h46M31 20v7M36 20v7M41 20v7M46 20v7M54 20v7M59 20v7M64 20v7M69 20v7M49 27q-4 6-3 11M51 27q4 5 3 12' }, slit: L('M27 32l7 14M73 32l-7 14M27 27h46'), henleyButtons: { line: 'M46.500 22v18h7V22', fill4: dots(50, [23, 28, 33, 38]) },
  brass: { c3: 'M42 60h16v18H42ZM50 60v11' }, tab: { c3: 'M72 40v3' }
};
function plaid(kind, c2, c3, c4) {
  const one = (d, c, w, o) => `<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`, v = (xs, c, w, o) => one(xs.map(x => `M${x} 0v100`).join(''), c, w, o) + one(xs.map(x => `M0 ${x}h100`).join(''), c, w, o);
  if (kind === 'buffalo') return (c3 ? v([3.5, 31.5, 59.5, 87.5], c3, 7, .7) : '') + v([10.5, 24.5, 38.5, 52.5, 66.5, 80.5, 94.5], c2, 7, .5);
  if (kind === 'shadow') return v([8, 26, 44, 62, 80, 98], c2, 7, .48) + v([17, 35, 53, 71, 89], c2, .8, .8) + v([5, 11, 23, 29, 41, 47, 59, 65, 77, 83], c2, .7, .5);
  if (kind === 'tartan') return v([12, 37, 62, 87], c2, 6.500, .8) + v([8, 16, 33, 41, 58, 66, 83, 91], c4, 1.200, .75) + v([24, 50, 75, 99], c3, 1.500, .85) + v([27, 47, 78], c4, 1, .5);
  if (kind === 'madras') return v([15, 37, 59, 81], c3, 5, .6) + v([4, 26, 48, 70, 92], c2, 5, .55) + v([9, 20, 31, 42, 53, 64, 75, 86], c4, .9, .7);
  return '';
}
// Shoes, side on with the toe to the right. Each layer is [path, paint]: main = the piece's color, c3 = second material, c4 = trim or stitching, sole, lace, dark = shading, line = seam.
const SWOOSH = ['M21 45Q46 53 58 53.500 67 53.500 68.500 47.500 75 59 62 60.500 47 61 21 45Z', 'c4'];
const SOLE = 'M8 61Q50 65 94 60 97 67 92 71H13Q7 70 8 61Z';
const LACES = 'M47 38l8-5M51 42.500l8-5M56 46l7-5M61.500 49l6-4.500';
const SHOES = {
  // plain pull-on western work boot: V-cut top seen slightly from the front, wide square toe, low rubber sole
  workboot: [['M25 15Q33 5 46 5 57 7 58.500 21L55 36Z', 'inside'], ['M46 5.200 51.500 6 53 19 49 21Z', 'shade'],
    ['M18 11Q21 8 25 14 41 21 54 35L58.500 21Q58 40 57 51 60 57 69 60L85 64.500Q88.500 65.500 90 68.500L95.500 80Q97 84 93 84H22Q19 76 21 66 25 52 23 36Z', 'main'],
    ['M28 25Q37 24 46 35 49 40 46 41 36 34 29 33ZM58 74Q68 77 78 76 72 81 60 80ZM83 67Q87 67 88.500 70L93 79Q94 82 91 81 86 75 83 67Z', 'hi'], ['M50 50Q54 44 55.500 36L57.500 30Q57.500 42 56 50Z', 'shade0'],
    ['M26 18Q41 25 53 38.500', 'st'], ['M24 30Q28 46 30 58 31 68 27 83', 'line'], ['M28 64Q35 73 42 71 49 68 46 61 45 54 51 51L57 51', 'line2'], ['M28 67Q35 76.500 43.500 74 52.500 70 49 62 48 56 53 54', 'st'], ['M23 66l4 2M22.500 70l5 2M22 74l5.500 2M22 78l5 2', 'st'],
    ['M63 62.500q3 3 1 7M66 63.300q3 3.200 1 7.500M69 64.100q3 3.400 1 8M72 64.900q3 3.400 1 8M75 65.700q3 3.200 1 7.500M78 66.500q3 3 1 6.500', 'fold'],
    ['M17 11Q19 7.500 23 11.500L28 26 26.500 32 22.500 30Z', 'shade'], ['M21 13 26 27', 'inside2'],
    ['M20 83H92Q95.500 83 94.500 80L91.500 73 94 71 98.500 79.500Q100 84 99 88L97.500 91H52L50 88H43L42 92H21Q18.500 88 20 83Z', 'sole'], ['M22 85.300H94Q97.500 85 96.500 81L93.500 74', 'welt']],
  // retro runner: cloth body, suede toe band and lace panel, wide sculpted heel
  runner: [['M40 37 41 25Q47 18 53 27L54 35Z', 'cream'], ['M12 63Q8 46 10 29 11 24 16 26 20 36 27 39 35 41 40 37L49 29Q61 43 77 47.500 92 51 95 65Z', 'c3'], ['M12.500 29Q17 40 27 42.500 33 43 37 41', 'st2'], ['M37 45Q31 47 24 48', 'st2'],
    ['M9.600 38 13.500 38Q19 51 29 64H12Q9 50 9.600 38Z', 'main'], ['M35.500 40.500 41 36.500 49 29Q61 43 73 46.500 78 49 75 53.500 70 58 61 55 52 51 47 46.500L39 44.500Z', 'main'], ['M41 43Q49 45 54 49 63 55 72 53', 'st'],
    ['M21 47Q29 52.500 35.500 53 43 53 43.500 46 51 55 45 60.500 34 64 21 47Z', 'c4', 'swoosh'], ['M50 65Q54 57.500 62 58.500 80 61 90.500 54 95 59 95.500 66Z', 'main'], ['M55 60Q60 60 66 61 82 62.500 91.500 56.500', 'st'], ['M65 62.500h3.500', 'dot'],
    ['M20 71H60V74.500H22Z', 'c4'], ['M60 71H67V74.500H61ZM70 71H76V74.500H70ZM79 71H86V74H79Z', 'trim'],
    ['M7 57Q10 63 28 63.500 60 66 95.500 64.500L96 68Q92 72.500 84 72.500H16Q8 72 6.500 64Z', 'sole'], ['M8 47Q4.500 50 6.500 54 3.500 57 5.500 61 5 65 9 67 20 69 31 67.500L29 64Q16 62 11 55Z', 'cream'], ['M6.500 54Q13 61 27 64.500M5.500 60.500Q13 66 29 66.500', 'line'], ['M91.500 60Q98 58 98 65 97 70 92 72.500L91 68Z', 'trim'],
    ['M46 40l11-3M51 44.500l10-4M57 48.500l8-4.500M63 51.500l6-4.500M49 36l9 10M55 41l9 8', 'lace'], ['M49 33Q56 21 66 26 69 32 50 34.500M48 33Q40 33 40.500 47', 'lace']],
  sneaker: [['M46 32 47 22Q53 20 57 25L60 40Z', 'c3'], ['M12 64Q8 48 12 34 13 30 18 32 21 39 29 40 38 40 43 31L48 27Q51 26 54 30 62 43 76 47 91 50 93 63Z', 'c3'],
    ['M73 46.200Q91 50 93 63L66 64Q66 54 73 46.200Z', 'main'], ['M12 64Q8 48 12 34 13 30 18 32 20 37 25 39.500 30 52 25 64Z', 'main'], ['M43 31 48 27Q51 26 54 30 62 43 74 46.500L69 53Q50 49 41 34.500Z', 'main'], ['M25 57 67 58V64H24Z', 'main'],
    [SOLE, 'sole'], ['M10 66Q50 69 95 65', 'line'], [LACES, 'lace'], ['M80 51h.1M84 53h.1M80 55h.1M84 57h.1M88 56h.1', 'line'], ['M12.500 40q6-1 11 2', 'line']],
  slipon: [['M11 63Q8 50 12 40 14 37 18 39 27 45 38 41L48 34Q53 33 57 38 67 48 80 50 92 52 94 63Z', 'main'], ['M38 41 47 35 54 48 47 52Z', 'c3'], ['M41 40l7 11M44 38l7.500 11.500', 'line'], ['M57 38Q67 48 80 50', 'line'], ['M53 47.500Q60 51 63 61M12 45q7 4 9 16', 'line'],
    ['M8 60H95Q97 66 94 72H11Q7 67 8 60Z', 'sole'], ['M8 64H95.500', 'line']],
  derby: [['M12 64Q8 51 13 40 15 37 19 39 29 43 38 36L46 30Q50 29 53 33 63 46 77 49 92 52 94 64Z', 'main'], ['M38 36 46 30Q50 29 53 33L62 43.500Q59 54 47 54 40 47 38 36Z', 'shade'], ['M44 39l8-6M48 43.500l8-5.500M52 48l8-5', 'lace'], ['M77 49Q72 56 74 64M79.500 50Q75 57 76.500 64', 'line'], ['M47 54Q40 58 38 64M13 47q9 1 12 17', 'line'],
    ['M10 63H95Q97 67 94 70H45L42 69V74H12Z', 'sole']],
  loafer: [['M12 64Q8 52 13 42 15 39 19 41 30 46 42 41L50 36Q54 36 58 40 68 49 80 51 92 54 94 64Z', 'main'], ['M47 38Q54 34 60 41.500L78 51Q66 55 55 49Z', 'shade'], ['M43 41 58 39 63 50 50 55Z', 'main'], ['M50 47l7-2.500', 'dark'], ['M13 48q9 2 11 16', 'line'], ['M10 63H95Q97 67 94 70H45L42 69V73.500H12Z', 'sole']],
  western: [['M21 10Q30 7 39 16 48 7 58 10 54 28 55 46 57 55 68 60L86 65Q93 67 94 74V85H62Q52 84 45 79L20 78Q17 66 21 54 25 38 21 10Z', 'main'], ['M20 58Q30 50 34 58 44 48 55.500 49 58 56 68 60L86 65Q93 67 94 74V85H62Q52 84 45 79L20 78Q18 67 20 58Z', 'shade'],
    ['M26 16Q34 14 38 25 44 14 53 16M27 24Q34 22 38 33 44 22 51.500 24M27 32Q34 30 38 41 44 30 51 32M27 40Q33 38 37.500 48 44 38 50 40', 'c4'], ['M22 60Q30 53 34 61 44 51 54 52', 'c4'], ['M68 63Q77 63 80 69M66 67Q74 67 77 73', 'c4'], ['M21 71q12 0 22 6', 'c4'],
    ['M24 9V21H29V8.500ZM50 9.500V21H55V9.500Z', 'shade'], ['M19 77.500 45 79Q52 84 62 85H95V90H62Q49 88 44 82.500L42 91H22Z', 'sole'], ['M46 81Q53 86 62 86.800H94', 'welt']],
  chelsea: [['M22 25V17H28V25ZM50 25V17H56V25Z', 'c3'], ['M22 25Q39 21 57 25 54 40 56 49 60 57 73 60 92 64 94 77V83H21Q18 70 22 58 26 44 22 25Z', 'main'], ['M33 23.500Q40 22.500 47 23.500L45 51Q40 57 36 51Z', 'c3'], ['M36 25l2 27M40 24.500V54M44 25l-2 27', 'line'], ['M21 66Q34 60 40 57 50 60 60 57M56 49Q50 54 42 55', 'line'], ['M19 81H95.500Q97 85 94 90H50L47 87H42L41 90H20Z', 'sole']],
  laceboot: [['M44 22 46 14Q54 12 58 18L58 46Z', 'shade'], ['M22 20Q34 23 44 19L55 18Q53 34 56 46 61 56 74 59 92 63 94 76V83H21Q18 70 22 58 26 44 22 20Z', 'main'], ['M46 20 55 18Q53 34 56 46 60 53 68 57L60 62Q46 56 46 20Z', 'shade'], ['M47 25l7-1M47 31l7-1M47.500 37l7-1M49 43l7-2M52 49l6-3M56 54l6-4', 'lace'], ['M76 59.500Q70 68 73 82M21 62q12 4 14 20', 'line'], ['M19 81H95.500Q97 85 94 90H50L47 87H42L41 90H20Z', 'sole'], ['M20 83H95', 'welt']],
  hightop: [['M42 24 44 14Q52 12 55 18L58 40Z', 'c3'], ['M16 24Q18 20 24 22 34 26 43 21L50 19Q53 34 58 42 65 49 78 52 92 55 94 66V72H12Q9 58 14 46 18 36 16 24Z', 'main'], ['M44 21 50 19Q53 34 58 42 63 47 70 50L64 56Q47 46 44 21Z', 'c3'], ['M45 27l8-3M46.500 33l8-3M49 39l8-4M53 45l7-5M59 50l6-5', 'lace'], ['M79 52Q91 55 94 66V72H74Q72 60 79 52Z', 'c3'], ['M11 70H95.500Q97 75 94 80H13Q9 76 11 70Z', 'sole'], ['M11 74H96', 'line']],
  slide: [['M8 63Q30 67 50 65 74 60 94 63 97 69 92 74H12Q6 71 8 63Z', 'sole'], ['M46 65Q50 42 68 44 84 48 88 62 70 59 46 65Z', 'main'], ['M50 57Q62 49 84 56', 'line']],
  heel: [['M10 34Q18 32 24 38 40 56 62 62L88 68Q95 71 94 76H66Q46 74 30 58L20 50Q12 46 10 34Z', 'main'], ['M11 44Q18 50 22 54L18 82H13Z', 'main'], ['M22 54Q44 76 66 78H95V75H66Q46 73 30 58Z', 'sole']],
  flat: [['M9 58Q10 48 16 50 34 62 58 56 78 54 92 64 95 70 90 72H14Q8 68 9 58Z', 'main'], ['M58 56l5 5M66 54l-2 7', 'line'], ['M10 70H93V74H12Z', 'sole']],
  clog: [['M12 58Q10 48 18 48L46 42Q54 32 68 38 90 46 94 66H12Z', 'main'], ['M46 42Q42 54 48 65', 'line'], ['M12 52Q10 44 18 45 34 46 50 45', 'strap2'], ['M8 64H96Q97 72 92 76H14Q7 73 8 64Z', 'sole']],
  sandal: [['M12 58Q8 42 16 40 22 40 24 50L30 62ZM50 62Q56 42 68 46 80 50 84 62H74Q68 53 62 62Z', 'main'], ['M16 44Q36 34 54 52', 'strap'], ['M8 61Q30 66 48 63 70 58 94 62 96 68 92 72H12Q7 69 8 61Z', 'sole']]
};
function shoe(it, k) {
  const a = it.art || {}, h = (v, d) => isHex(v) ? v : d, main = h(it.color, '#8a8f9c'), lum = lumOf;
  const boot = ['western', 'workboot', 'chelsea', 'laceboot', 'derby', 'loafer'].includes(k), dark = lum(main) < 70, line = dark ? '#ffffff80' : '#1c0a1f70', shade = mix(main, dark ? '#ffffff' : '#1c0a1f', .13);
  const C = { main, shade, line, c3: h(a.c3, boot ? '#3a3034' : k === 'slipon' ? mix(main, '#1c0a1f', .1) : mix(main, '#ffffff', .3)), c4: h(a.c4, h(it.color2, mix(main, '#ffe2b0', .5))), sole: h(a.sole, boot ? '#35241f' : '#f5f3ec'), lace: h(a.lace, boot ? '#2a1c1a' : '#ffffff'), dark: '#4a4348', strap: main, strap2: shade, welt: k === 'workboot' ? '#a08a72' : '#d9b98a', inside: mix(main, '#1c0a1f', .5), inside2: mix(main, '#1c0a1f', .6), hi: mix(main, '#f0d9b5', .13), shade0: mix(main, '#1c0a1f', .1), fold: mix(main, '#1c0a1f', .28), line2: mix(main, '#1c0a1f', .55), st: mix(main, k === 'runner' ? '#ffffff' : '#1c0a1f', .5), st2: '#a9b0ae', dot: '#ffffff', cream: h(a.trim, '#eadfc6'), trim: '#cdd6cf' };
  const logo = Array.isArray(a.parts) && a.parts.includes('swoosh') || /\bnike\b/i.test(it.name || ''), layers = SHOES[k].filter(l => !l[2] || logo); if ((Array.isArray(a.parts) ? a.parts : []).includes('swoosh') || (!a.shape && /\bnike\b/i.test(it.name || ''))) if (['sneaker', 'slipon'].includes(k)) layers.splice(-(k === 'sneaker' ? 5 : 2), 0, k === 'slipon' ? [SWOOSH[0], isHex(a.c4) || isHex(it.color2) ? 'c4' : 'mark'] : SWOOSH); C.mark = lum(main) > 150 ? '#3a3540' : '#f5f3ec';
  const wide = { line: 1.1, c4: 1.2, lace: 2.4, welt: 1, strap: 6, strap2: 4, st: .8, st2: .8, fold: .7, line2: 1.500, inside2: 1.800, dot: 2.600 }, dash = { st: '1.800 1.200', st2: '1.500 1.200', welt: k === 'workboot' ? '1.500 1.300' : '' }, stroke = ([d, t]) => ['line', 'lace', 'welt', 'strap', 'strap2', 'st', 'st2', 'fold', 'line2', 'inside2', 'dot'].includes(t) || (t === 'c4' && !d.endsWith('Z')) || (t === 'dark' && !d.endsWith('Z'));
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(${k === 'workboot' ? '-5 1' : '0 0'})"><g transform="translate(2.5 3)" fill="#1c0a1f" opacity=".22">${layers.filter(l => !stroke(l)).map(l => `<path d="${l[0]}"/>`).join('')}</g><g stroke-linecap="round" stroke-linejoin="round">${layers.map(l => stroke(l) ? (l[1] === 'lace' && lum(C.lace) > 140 ? `<path d="${l[0]}" fill="none" stroke="#1c0a1f70" stroke-width="3.600"/>` : '') + `<path d="${l[0]}" fill="none" stroke="${C[l[1]]}" stroke-width="${wide[l[1]] || 1.4}"${dash[l[1]] ? ` stroke-dasharray="${dash[l[1]]}"` : ''}/>` : `<path d="${l[0]}" fill="${C[l[1]]}" stroke="${['hi', 'shade0'].includes(l[1]) ? 'none' : line}" stroke-width="1.100"/>`).join('')}</g></g></svg>`;
}
const BASIC = ['tee', 'henley', 'shirt', 'shortshirt', 'sweater', 'hoodie', 'jacket', 'overshirt', 'blazer', 'vest', 'trousers', 'jeans', 'shorts', 'skirt', 'dress', 'cap', 'scarf', 'belt', 'glasses', 'watch', 'bag', 'sock', 'swim'];
// What Claude may ask for when it draws a piece from a photo.
const ARTSPEC = `"art" makes the app's drawing match the photo: {"plaid":"buffalo|shadow|tartan|madras" for plaids (even checks; soft ombre plaid; crossing bands with thin accent lines; multicolor summer plaid), "quilt":"box" for square or sideways quilting, "knit":"rib" for ribbed knits, "stripe":"pin" for thin stripes, "fleck":"fine" for marled or speckled cloth, "c3":"third color as hex", "c4":"button, snap or thin-line color as hex", "stitch":"jeans stitching as hex", "parts":[]}. "parts" lists only what you can see, from: pocketL, pocketR, flapL, flapR (chest pockets as seen in the photo, flap = with a flap), buttons, snaps, tips (button-down collar), yoke (western), piping (in c3), emblem (small chest logo in c3), raglan, notch (V stitch under a sweatshirt collar), sweatPocket, cords (hood drawstrings), roll (rolled hem), lining (contrast lining in c3), sides (sleeves and sides in c3), henleyButtons, fivePocket (pants with jeans pockets), slant (chino pockets), tie (drawstring waist), slit (shorts pockets), brass (belt buckle in c3). For shoes, give "shape" (one of ${Object.keys(SHOES).join(', ')}; derby = any low leather lace-up, chelsea = elastic-sided boot; western = cowboy boot with decorative stitching on the shaft; workboot = pull-on western work boot with a plain shaft and square toe; runner = retro running shoe with suede panels and a wide heel; sneaker = other low sneakers), "c3" (second material, or the elastic), "c4" (stitching or logo stripe), "sole" and "lace" as hex, and the part swoosh if that logo is on the side. For everything except shoes, also give "shape" when one of these fits: ${Object.keys(KIT).map(k => `${k} (${KIT[k].d})`).join('; ')}; or a plain ${BASIC.join(', ')} (jacket = denim or trucker jacket, bag = tote, sock = tall sock, swim = one-piece swimsuit). For these, "c3" is the contrast color (trim, cuff, band, strap, fur) and "c4" the zip or buttons. Add the part label for a small brand tab on a hat. Pick the closest shape even if it is not exact. Leave out what doesn't apply. Correct colors for warm indoor light.`;
function cleanArt(a) {
  if (!a || typeof a !== 'object') return null; const o = {}, pick = (k, l) => { if (l.includes(a[k])) o[k] = a[k]; };
  pick('plaid', ['buffalo', 'shadow', 'tartan', 'madras']); pick('quilt', ['box']); pick('knit', ['rib']); pick('stripe', ['pin']); pick('fleck', ['fine']); pick('shape', [...Object.keys(SHOES), ...Object.keys(KIT), ...BASIC]); for (const k of ['c3', 'c4', 'stitch', 'sole', 'lace']) if (isHex(a[k])) o[k] = a[k];
  const p = Array.isArray(a.parts) ? [...new Set(a.parts)].filter(k => k === 'swoosh' || k === 'label' || typeof k === 'string' && Object.hasOwn(PARTS, k)).slice(0, 8) : []; if (p.length) o.parts = p; return Object.keys(o).length ? o : null;
}
function shapeFor(it) {
  const want = it.art?.shape || '';
  if (it.cat === 'shoes' ? Object.hasOwn(SHOES, want) : Object.hasOwn(KIT, want) ? KIT[want].c.split(' ').includes(it.cat) : Object.hasOwn(SHAPES, want)) return want;
  const n = (it.name || '').toLowerCase(), has = (...w) => w.some(x => n.includes(x));
  const k = it.cat !== 'shoes' && Object.keys(KIT).find(k => KIT[k].c.split(' ').includes(it.cat) && KIT[k].w.test(n)); if (k) return k;
  switch (it.cat) {
    case 'tee': return has('henley', 'long sleeve') ? 'henley' : 'tee';
    case 'knit': return has('hoodie', 'hooded') ? 'hoodie' : 'sweater';
    case 'bottom': return has('shorts') ? 'shorts' : has('skirt') ? 'skirt' : has('jean', '501', '502', '505', '511', 'denim') ? 'jeans' : 'trousers';
    case 'dress': return has('suit', 'tux') ? 'blazer' : 'dress';
    case 'layer': return has('vest') ? 'vest' : has('blazer', 'sport coat', 'suit jacket', 'suit coat', 'tuxedo') ? 'blazer' : has('overshirt') ? 'overshirt' : has('hood') ? 'hoodjacket' : 'jacket';
    case 'shoes': return has('square-toe', 'square toe', 'roper') ? 'workboot' : has('western', 'cowboy') ? 'western' : has('chelsea', 'blundstone') ? 'chelsea' : has('boot') ? 'laceboot' : has('loafer', 'moccasin') ? 'loafer' : has('slipper') ? 'clog' : has('slip') ? 'slipon' : has('waffle') ? 'runner' : has('slide', 'flip') ? 'slide' : has('clog', 'slipper', 'mule') ? 'clog' : has('heel', 'pump', 'stiletto') ? 'heel' : has('ballet', 'flats') ? 'flat' : has('sandal') ? 'sandal' : has('high-top', 'high top', 'hi-top') ? 'hightop' : has('sneaker', 'trainer', 'runner', 'running', 'nike', 'adidas', 'vans', 'new balance') || it.dressiness === 1 ? 'sneaker' : 'derby';
    case 'bag': return 'bag';
    case 'basic': return has('sock', 'tights') ? 'sock' : has('boxer', 'brief', 'underwear') ? 'shorts' : 'tee';
    case 'active': return has('trunk', 'short') ? 'shorts' : has('swim', 'bikini') ? 'swim' : has('legging', 'pant', 'jogger', 'tight') ? 'trousers' : 'tee';
    case 'accessory': return has('scarf', 'tie') ? 'scarf' : has('belt') ? 'belt' : has('glass', 'shade') ? 'glasses' : has('watch', 'bracelet') ? 'watch' : 'cap';
    default: return has('short sleeve', 'short-sleeve', 'camp') ? 'shortshirt' : 'shirt';
  }
}
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
const bodyPath = p => p[0] === '@' ? SHAPES[p.slice(1)] : p;
// One shared set of clip shapes, so drawings are identical text each time and stay light.
const clipDefs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.keys(SHAPES).map(k => `<clipPath id="g-${k}"><path d="${SHAPES[k]}" ${k === 'belt' ? 'clip-rule="evenodd"' : ''}/></clipPath>`).join('')}${Object.keys(KIT).map(k => `<clipPath id="g-${k}">${KIT[k].l.filter(l => l[1] === 'main' && !l[2]).map(l => `<path d="${bodyPath(l[0])}"/>`).join('')}</clipPath>`).join('')}</svg>`;
function patternOf(it, { c2, c3, c4, line }) {
  const art = it.art || {}, P = it.pattern;
  return P === 'plaid' && plaid(art.plaid, c2, isHex(art.c3) ? c3 : '', c4) || (P === 'quilt' && art.quilt === 'box' ? `<path d="${[22, 29, 36, 43, 50, 57, 64, 71, 78, 85].map(y => `M0 ${y}q12 1.500 25 0t25 0 25 0 25 0`).join('')}M20 0v100M40 0v100M60 0v100M80 0v100" stroke="#000" stroke-width="1" opacity=".34"/>`
    : P === 'fleck' && art.fleck === 'fine' ? `<path d="${Array.from({ length: 150 }, (_, i) => `M${(i * 37.7) % 100 | 0} ${8 + (i * 23.3) % 86 | 0}h.1`).join('')}" stroke="${c2}" stroke-width="1.100" stroke-linecap="round" opacity=".7"/>`
    : P === 'knit' && art.knit === 'rib' ? `<path d="${Array.from({ length: 24 }, (_, i) => `M${4 + i * 4} 0v100`).join('')}" stroke="${line}" stroke-width="1.300" opacity=".55"/>`
    : P === 'stripe' && art.stripe === 'pin' ? `<path d="${Array.from({ length: 16 }, (_, i) => `M${5 + i * 6} 0v100`).join('')}" stroke="${c2}" stroke-width=".9" stroke-dasharray="2.500 1.500" opacity=".75"/><path d="${Array.from({ length: 16 }, (_, i) => `M${8 + i * 6} 0v100`).join('')}" stroke="${c3}" stroke-width=".9" opacity=".7"/>`
    : P === 'plaid' ? `<path d="M16 0v100M38 0v100M62 0v100M84 0v100M0 14h100M0 36h100M0 58h100M0 80h100" stroke="${c2}" stroke-width="8" opacity=".5"/><path d="M27 0v100M50 0v100M73 0v100M0 25h100M0 47h100M0 69h100M0 91h100" stroke="${c2}" stroke-width="1.6" opacity=".75"/>`
    : P === 'windowpane' ? `<path d="M14 0v100M32 0v100M50 0v100M68 0v100M86 0v100M0 16h100M0 36h100M0 56h100M0 76h100" stroke="${c2}" stroke-width="1" opacity=".6"/>`
    : P === 'stripe' ? `<path d="M10 0v100M18 0v100M26 0v100M34 0v100M42 0v100M50 0v100M58 0v100M66 0v100M74 0v100M82 0v100M90 0v100" stroke="${c2}" stroke-width="1.8" opacity=".55"/>`
    : P === 'quilt' ? `<path d="M-20 40 60-40M-20 58 78-40M-20 76 96-40M-20 94 114-40M-20 112 132-40M-2 112 132-22M16 112 132-4M34 112 132 14M52 112 132 32M120 40 40-40M120 58 22-40M120 76 4-40M120 94-14-40M120 112-32-40M102 112-32-22M84 112-32-4M66 112-32 14M48 112-32 32" stroke="${line}" stroke-width=".7" opacity=".6"/>`
    : P === 'knit' ? `<path d="M34 26v60M40 26v60M46 26v60M52 26v60M58 26v60M64 26v60M70 26v60M12 40l8 4M10 48l8 4M9 56l8 4M88 40l-8 4M90 48l-8 4M91 56l-8 4" stroke="${line}" stroke-width="2.4" stroke-dasharray="3 3"/>`
    : P === 'fleck' ? `<path d="M22 30h1M36 32h1M46 40h1M60 34h1M66 46h1M40 54h1M54 58h1M34 66h1M62 68h1M46 76h1M58 82h1M36 82h1M76 30h1M52 28h1" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>` : '');
}
const mix = (c, t, n) => '#' + rgb(c).map((v, i) => Math.round(v + (rgb(t)[i] - v) * n).toString(16).padStart(2, '0')).join(''), lumOf = c => { const [r, g, b] = rgb(c); return r * .3 + g * .59 + b * .11; };
function kit(it, k) { // one piece from the standard wardrobe, in this item's colors
  const a = it.art || {}, main = isHex(it.color) ? it.color : '#8a8f9c', dark = lumOf(main) < 90, line = dark ? '#ffffff80' : '#1c0a1f70', shade = mix(main, dark ? '#ffffff' : '#1c0a1f', .13);
  const c2 = isHex(it.color2) ? it.color2 : lumOf(main) < 110 ? '#e9e2d6' : '#2f3444', c3 = isHex(a.c3) ? a.c3 : shade, c4 = isHex(a.c4) ? a.c4 : dark ? '#c9c5cc' : '#4a4048';
  const C = { main, shade, line, c3, c4, line2: mix(main, '#1c0a1f', .55), st: line, st0: line, inside: mix(main, '#1c0a1f', .45), hi: '#ffffff90', lens: isHex(a.c3) ? a.c3 : '#3b3f4a', shirt: '#f7f5f0' };
  const layers = KIT[k].l.map(l => [bodyPath(l[0]), ...l.slice(1)]).filter(l => !l[3] || (a.parts || []).includes(l[3])), last = layers.findLastIndex(l => l[1] === 'main' && !l[2]);
  const drawn = k.endsWith('beanie') ? 'knit' : k.startsWith('puffer') ? 'quilt' : null, pat = drawn && it.pattern === drawn ? '' : patternOf(it, { c2, c3: isHex(a.c3) ? c3 : c2, c4, line });
  const one = ([d, t, w]) => w ? `<path d="${d}" fill="none" stroke="${C[t]}" stroke-width="${w}"${t === 'st' ? ' stroke-dasharray="2.200 1.600"' : ''}/>` : `<path d="${d}" fill="${C[t]}" stroke="${line}" stroke-width="1.200"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(2.5 3.5)" opacity=".22" fill="#1c0a1f">${layers.filter(l => !l[2]).map(l => `<path d="${l[0]}"/>`).join('')}</g><g stroke-linecap="round" stroke-linejoin="round">${layers.slice(0, last + 1).map(one).join('')}<g clip-path="url(#g-${k})" fill="none">${pat}<path d="M62 0h50v100H56Z" fill="#1c0a1f" opacity=".08"/></g>${pat ? layers.slice(0, last).filter(l => l[2]).map(one).join('') + layers.slice(0, last + 1).filter(l => l[1] === 'main' && !l[2]).map(l => `<path d="${l[0]}" fill="none" stroke="${line}" stroke-width="1.200"/>`).join('') : ''}${layers.slice(last + 1).map(one).join('')}</g></svg>`;
}
/* ---------- drawings made for one piece ---------- */
// `draw` is a list of layers, back to front: {d: path, f: fill, s: stroke, w: stroke width, dash, cloth}. Paints are hex, or a tone of the piece's own color, so changing its color recolors it.
const TONES = ['main', 'shade', 'deep', 'light', 'line'], paint = v => TONES.includes(v) || isHex(v);
function pathBox(d) { // rough bounds from every point in the path, control points included; null when it isn't a path
  const t = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)/gi) || [], N = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7 }; let x = 0, y = 0, x0 = 0, y0 = 0, c = '', i = 0; const b = [1e9, 1e9, -1e9, -1e9];
  const see = (u, v) => { b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); };
  while (i < t.length) {
    if (/[a-z]/i.test(t[i])) { c = t[i++]; if (/z/i.test(c)) { x = x0; y = y0; continue; } }
    const k = c.toLowerCase(), n = N[k], rel = c === k; if (!n) return null; const v = t.slice(i, i + n).map(Number); i += n; if (v.length < n || v.some(Number.isNaN)) return null;
    if (k === 'h') x = v[0] + (rel ? x : 0); else if (k === 'v') y = v[0] + (rel ? y : 0); else { const q = k === 'a' ? v.slice(5) : v, X = rel ? x : 0, Y = rel ? y : 0; for (let j = 0; j < q.length; j += 2) see(q[j] + X, q[j + 1] + Y); x = q.at(-2) + X; y = q.at(-1) + Y; }
    see(x, y); if (k === 'm') { x0 = x; y0 = y; c = rel ? 'l' : 'L'; }
  }
  return b[0] > b[2] ? null : b;
}
const boxOf = l => l.map(x => pathBox(x.d)).filter(Boolean).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
function cleanDraw(l) { // only plain paths and colors get through, whoever wrote them; null when what is left isn't a drawing
  if (!Array.isArray(l)) return null; const out = []; let size = 0;
  for (const x of l.slice(0, 70)) {
    const d = typeof x?.d === 'string' ? x.d.trim() : ''; if (!d || d.length > 1500 || !/^[Mm][MmLlHhVvCcSsQqTtAaZz\d\s.,-]*$/.test(d)) continue;
    const b = pathBox(d); if (!b || b[0] < -4 || b[1] < -4 || b[2] > 104 || b[3] > 104) continue;
    const o = { d }; if (paint(x.f)) o.f = x.f; if (paint(x.s)) o.s = x.s; if (!o.f && !o.s) continue; const w = Number(x.w); if (x.w != null && w >= 0 && w <= 8) o.w = w; if (x.dash) o.dash = true; if (x.cloth && o.f) o.cloth = true;
    size += d.length; if (size > 14000) break; out.push(o);
  }
  const solid = out.filter(x => x.f), b = boxOf(solid); return out.length > 3 && solid.length && Math.max(b[2] - b[0], b[3] - b[1]) > 45 ? out : null;
}
const drawSeen = new WeakMap(); // checking a drawing takes a moment, and tiles redraw often
function drawn(it) {
  if (!Array.isArray(it.draw)) return ''; if (!drawSeen.has(it.draw)) drawSeen.set(it.draw, cleanDraw(it.draw)); const l = drawSeen.get(it.draw); if (!l) return ''; const main = isHex(it.color) ? it.color : '#8a8f9c', dark = lumOf(main) < 75, art = it.art || {};
  const C = { main, shade: mix(main, '#1c0a1f', dark ? .3 : .16), deep: mix(main, '#1c0a1f', .45), light: mix(main, '#ffffff', dark ? .1 : .2), line: dark ? '#ffffff78' : '#1c0a1f78' }, P = v => C[v] || v;
  const c2 = isHex(it.color2) ? it.color2 : dark ? '#e9e2d6' : '#2f3444', cloth = l.some(x => x.cloth) ? patternOf(it, { c2, c3: isHex(art.c3) ? art.c3 : c2, c4: isHex(art.c4) ? art.c4 : C.line, line: C.line }) : '';
  const id = d => 'd' + [...d].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(2.5 3)" fill="#1c0a1f" opacity=".22">${l.filter(x => x.f).slice(0, 12).map(x => `<path d="${x.d}"/>`).join('')}</g><g stroke-linecap="round" stroke-linejoin="round">${l.map(x => {
    const w = x.w ?? (x.f ? 1.1 : 1.3), edge = w ? `stroke="${P(x.s || 'line')}" stroke-width="${w}"${x.dash ? ' stroke-dasharray="1.800 1.400"' : ''}` : '';
    return x.cloth && cloth ? `<path d="${x.d}" fill="${P(x.f)}"/><clipPath id="${id(x.d)}"><path d="${x.d}"/></clipPath><g clip-path="url(#${id(x.d)})" fill="none">${cloth}</g><path d="${x.d}" fill="none" ${edge}/>` : `<path d="${x.d}" fill="${x.f ? P(x.f) : 'none'}" ${edge}/>`;
  }).join('')}</g></svg>`;
}
// The standard drawing as layers: what Claude starts from, so a piece keeps the size and place every other drawing has.
function startDraw(it) {
  const main = isHex(it.color) ? it.color.toLowerCase() : '#8a8f9c', at = (t, k) => (t.match(new RegExp(` ${k}="([^"]*)"`)) || [])[1], tone = v => !v || v === 'none' ? '' : v.toLowerCase() === main ? 'main' : isHex(v) ? v : 'line';
  const svg = garment({ ...it, draw: null }).replace(/<g [^>]*opacity="\.22"[^>]*>[\s\S]*?<\/g>/g, '').replace(/<g clip-path[\s\S]*?<\/g>/g, '');
  return (svg.match(/<path [^>]*>/g) || []).filter(t => at(t, 'opacity') !== '.22').map(t => { const f = tone(at(t, 'fill')), s = tone(at(t, 'stroke')), w = +at(t, 'stroke-width'); return { d: at(t, 'd'), ...(f ? { f } : {}), ...(s && !f ? { s, w } : {}) }; }).filter(x => x.f || x.s);
}
const DRAWRULES = `The drawing is a list of layers, back to front, on a 100 by 100 canvas (y goes down). Each layer is {"d":"SVG path","f":"fill","s":"stroke","w":1.3,"dash":true}.
- Paints are hex, or a tone of the piece's own color: "main", "shade" (a bit darker), "deep" (much darker), "light" (a bit lighter), "line" (the outline). Use the tones for its main material and hex for everything else. A filled layer gets a thin outline by itself; "w":0 turns that off. "dash" is for stitching. A line has "s" and "w" and no "f".
- "cloth":true on a filled layer covers it with the piece's pattern (plaid, stripe, fleck, knit or quilt), so don't draw that pattern yourself.
- Path commands M L H V C S Q T A Z only, no text, points between 0 and 100. Use 15 to 45 layers.
- Flat and clean, like a well-made icon: a true silhouette, then the seams, panels, soles, collars, pockets, buttons, laces, logos and worn-in color that make this one recognizable. It is seen small, so make telling details big enough to read, and leave out wrinkles, hands, hangers and background.
- Clothes face front and keep the start drawing's shoulders, collar height, cuffs and hem, because outfits are assembled from them. Shoes are side on, one shoe, toe to the right (mirror the photo if needed), filling the width, at their real height for that kind of shoe.`;
function garment(it) {
  if (it.draw) { const own = drawn(it); if (own) return own; }
  if (it.cat === 'shoes') return shoe(it, shapeFor(it));
  const s = shapeFor(it); if (Object.hasOwn(KIT, s)) return kit(it, s);
  const c = isHex(it.color) ? it.color : '#8a8f9c', id = 'g-' + s, [r, g, b] = rgb(c), lum = r * .3 + g * .59 + b * .11;
  const c2 = isHex(it.color2) ? it.color2 : lum < 110 ? '#e9e2d6' : '#2f3444', line = lum < 90 ? '#ffffff80' : '#1c0a1f66', p = SHAPES[s], P = it.pattern;
  const art = it.art || {}, c3 = isHex(art.c3) ? art.c3 : c2, c4 = isHex(art.c4) ? art.c4 : line, parts = (Array.isArray(art.parts) ? art.parts : []).filter(k => Object.hasOwn(PARTS, k)).map(k => PARTS[k]);
  const pat = patternOf(it, { c2, c3, c4, line });
  const under = parts.map(p => (p.fill ? `<path d="${p.fill}" fill="${c3}"/>` : '') + (p.fill && p.c4 ? `<path d="${p.c4}" stroke="${c4}" stroke-width="1.200"/>` : '')).join('');
  const over = parts.map(p => (p.line ? `<path d="${p.line}" stroke="${line}" stroke-width="1.300"/>` : '') + (p.c3 ? `<path d="${p.c3}" stroke="${c3}" stroke-width="1.400"/>` : '') + (p.fill3 ? `<path d="${p.fill3}" fill="${c3}"/>` : '') + (p.fill4 ? `<path d="${p.fill4}" fill="${c4}"/>` : '')).join('');
  const er = s === 'belt' ? 'fill-rule="evenodd"' : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${p}" ${er} transform="translate(2.5 3.5)" fill="#1c0a1f" opacity=".22"/><path d="${p}" ${er} fill="${c}"/><g clip-path="url(#${id})" fill="none">${pat}${under}<path d="M62 0h50v100H56Z" fill="#1c0a1f" opacity=".1"/></g><path d="${parts.length && BARE[s] || DETAIL[s]}" fill="none" stroke="${s === 'jeans' ? isHex(art.stitch) ? art.stitch : '#e0a458' : line}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>${over && `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${over}</g>`}<path d="${p}" fill="none" stroke="${line}" stroke-width="1.3"/></svg>`;
}
if (typeof module !== 'undefined') module.exports = { cleanDraw, startDraw, pathBox, boxOf, SHOES, cleanArt, clipDefs, shapeFor, garment, SHAPES, DETAIL };
