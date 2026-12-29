// Flat drawings of garments, used for any piece that has no photo yet.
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
  shoe: 'M9 42q14 7 22-5l24 19 26 5q12 3 11 13H9Z', jeans: 'M29 8h42l6 84H56l-6-56-6 56H23Z', slipon: 'M8 46q14-10 30-7 14 10 32 13 22 2 22 20H8Z',
  boot: 'M28 14h28v38l22 11q12 5 11 20H28Z', bag: 'M20 38h60l7 50H13ZM36 38q0-24 14-24t14 24h-6q0-17-8-17t-8 17Z',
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
  shoe: 'M9 68h83M36 46l7-6M43 51l7-6M50 56l7-6M10 60q12 0 18 6', slipon: 'M8 66h84M38 39q-4 12-2 27M44 43l-2 8', boot: 'M28 76h61M38 14q-4 20 4 36M44 50h12', bag: 'M19 46h62', cap: 'M20 60q18-7 57-8M50 26q-9 12-8 30M50 26v-3',
  scarf: 'M34 32q14 8 32 0', belt: 'M42 60h16v18H42ZM50 60v11', glasses: '', watch: 'M50 40v11l7 4', swim: '', sock: 'M30 52h26M66 66q-6 8-2 20'
};
function shapeFor(it) {
  const n = (it.name || '').toLowerCase(), has = (...w) => w.some(x => n.includes(x));
  switch (it.cat) {
    case 'tee': return has('henley', 'long sleeve') ? 'henley' : 'tee';
    case 'knit': return has('hoodie', 'hooded') ? 'hoodie' : 'sweater';
    case 'bottom': return has('shorts') ? 'shorts' : has('skirt') ? 'skirt' : has('jean', '501', '502', '505', '511', 'denim') ? 'jeans' : 'trousers';
    case 'dress': return has('suit', 'tux') ? 'blazer' : 'dress';
    case 'layer': return has('vest') ? 'vest' : has('blazer', 'sport coat') ? 'blazer' : has('overshirt') ? 'overshirt' : has('hood') ? 'hoodjacket' : 'jacket';
    case 'shoes': return has('boot') ? 'boot' : has('slip') || has('loafer') ? 'slipon' : 'shoe';
    case 'bag': return 'bag';
    case 'basic': return has('sock', 'tights') ? 'sock' : has('boxer', 'brief', 'underwear') ? 'shorts' : 'tee';
    case 'active': return has('trunk', 'short') ? 'shorts' : has('swim', 'bikini') ? 'swim' : has('legging', 'pant', 'jogger', 'tight') ? 'trousers' : 'tee';
    case 'accessory': return has('scarf', 'tie') ? 'scarf' : has('belt') ? 'belt' : has('glass', 'shade') ? 'glasses' : has('watch', 'bracelet') ? 'watch' : 'cap';
    default: return has('short sleeve', 'short-sleeve', 'camp') ? 'shortshirt' : 'shirt';
  }
}
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
// One shared set of clip shapes, so drawings are identical text each time and stay light.
const clipDefs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.keys(SHAPES).map(k => `<clipPath id="g-${k}"><path d="${SHAPES[k]}" ${k === 'belt' ? 'clip-rule="evenodd"' : ''}/></clipPath>`).join('')}</svg>`;
function garment(it) {
  const s = shapeFor(it), c = isHex(it.color) ? it.color : '#8a8f9c', id = 'g-' + s, [r, g, b] = rgb(c), lum = r * .3 + g * .59 + b * .11;
  const c2 = isHex(it.color2) ? it.color2 : lum < 110 ? '#e9e2d6' : '#2f3444', line = lum < 90 ? '#ffffff80' : '#1c0a1f66', p = SHAPES[s], P = it.pattern;
  const pat = P === 'plaid' ? `<path d="M16 0v100M38 0v100M62 0v100M84 0v100M0 14h100M0 36h100M0 58h100M0 80h100" stroke="${c2}" stroke-width="8" opacity=".5"/><path d="M27 0v100M50 0v100M73 0v100M0 25h100M0 47h100M0 69h100M0 91h100" stroke="${c2}" stroke-width="1.6" opacity=".75"/>`
    : P === 'windowpane' ? `<path d="M14 0v100M32 0v100M50 0v100M68 0v100M86 0v100M0 16h100M0 36h100M0 56h100M0 76h100" stroke="${c2}" stroke-width="1" opacity=".6"/>`
    : P === 'stripe' ? `<path d="M10 0v100M18 0v100M26 0v100M34 0v100M42 0v100M50 0v100M58 0v100M66 0v100M74 0v100M82 0v100M90 0v100" stroke="${c2}" stroke-width="1.8" opacity=".55"/>`
    : P === 'quilt' ? `<path d="M-20 40 60-40M-20 58 78-40M-20 76 96-40M-20 94 114-40M-20 112 132-40M-2 112 132-22M16 112 132-4M34 112 132 14M52 112 132 32M120 40 40-40M120 58 22-40M120 76 4-40M120 94-14-40M120 112-32-40M102 112-32-22M84 112-32-4M66 112-32 14M48 112-32 32" stroke="${line}" stroke-width=".7" opacity=".6"/>`
    : P === 'knit' ? `<path d="M34 26v60M40 26v60M46 26v60M52 26v60M58 26v60M64 26v60M70 26v60M12 40l8 4M10 48l8 4M9 56l8 4M88 40l-8 4M90 48l-8 4M91 56l-8 4" stroke="${line}" stroke-width="2.4" stroke-dasharray="3 3"/>`
    : P === 'fleck' ? `<path d="M22 30h1M36 32h1M46 40h1M60 34h1M66 46h1M40 54h1M54 58h1M34 66h1M62 68h1M46 76h1M58 82h1M36 82h1M76 30h1M52 28h1" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>` : '';
  const er = s === 'belt' ? 'fill-rule="evenodd"' : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${p}" ${er} transform="translate(2.5 3.5)" fill="#1c0a1f" opacity=".22"/><path d="${p}" ${er} fill="${c}"/><g clip-path="url(#${id})" fill="none">${pat}<path d="M62 0h50v100H56Z" fill="#1c0a1f" opacity=".1"/></g><path d="${DETAIL[s]}" fill="none" stroke="${s === 'jeans' ? '#e0a458' : line}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${line}" stroke-width="1.3"/></svg>`;
}
if (typeof module !== 'undefined') module.exports = { shapeFor, garment, SHAPES, DETAIL };
