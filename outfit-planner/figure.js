// The cartoon of the person wearing an outfit. He is dressed in the closet's own drawings (garments.js), which all share one set of
// proportions: collar at y 11, hem near 90, cuffs near (13, 74) and (87, 74), trouser waist at 8 and hems at 92.
const LOOKS = {
  hair: { short: 'Short', swept: 'Swept back', curly: 'Curly', long: 'Long', bald: 'Bald' },
  glasses: { none: 'No glasses', round: 'Round', square: 'Square' },
  skin: { fair: '#f6cdb2', light: '#eab691', tan: '#cf9468', brown: '#a16a45', deep: '#6e452e' },
  tone: { red: '#c64f1e', ginger: '#dd7a30', auburn: '#8f3519', brown: '#5b3a28', gray: '#a9a5a3' } // hair; the beard is red unless hair and beard are set alike
};
const LOOK0 = { hair: 'short', glasses: 'none', skin: 'fair', tone: 'red', beard: 'red' };
const LOWER = ['trousers', 'jeans', 'shorts', 'skirt', 'joggers', 'cargopants', 'leggings', 'cargoshorts', 'athleticshorts', 'swimtrunks', 'boxerbriefs', 'briefs', 'pleatedskirt'];
const WHOLE = ['dress', 'overalls', 'suit', 'jumpsuit', 'maxidress', 'robe', 'pajamas', 'swim', 'bikini'], SHORTS = /short|trunk|brief/;
const SHORTSLEEVE = ['tee', 'vneck', 'tank', 'polo', 'shortshirt', 'campshirt', 'vest', 'puffervest', 'sweatervest'], HOODED = ['hoodie', 'hoodjacket', 'ziphoodie'];
const HATS = ['cap', 'beanie', 'pombeanie', 'buckethat', 'brimhat', 'cowboyhat'];
function zone(it) { // where on the body a piece goes, or '' when it isn't drawn
  const s = shapeFor(it); if (it.cat === 'shoes') return 'feet'; if (it.cat === 'bag') return 'bag';
  if (it.cat === 'accessory') return HATS.includes(s) ? 'hat' : ['glasses', 'sunglasses'].includes(s) ? 'eyes' : ['belt', 'watch', 'scarf', 'necktie', 'bowtie'].includes(s) ? s : '';
  if (['sock', 'noshowsocks', 'boxerbriefs', 'briefs'].includes(s)) return ''; return it.cat === 'dress' && s === 'blazer' ? 'whole' : WHOLE.includes(s) ? 'whole' : LOWER.includes(s) ? 'legs' : 'body';
}
const fullOutfit = l => { const z = l.map(zone); return z.includes('whole') || (z.includes('legs') && z.includes('body')); };
const notDrawn = l => l.filter(i => !zone(i));
const inner = it => garment(it).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
function figure(items, look) {
  const k = { ...LOOK0, ...look }, skin = LOOKS.skin[k.skin] || LOOKS.skin.fair, hair = LOOKS.tone[k.tone] || LOOKS.tone.red, beard = LOOKS.tone[k.beard] || LOOKS.tone.red, dk = (c, n = .3) => mix(c, '#2b0f12', n), lt = (c, n = .3) => mix(c, '#ffe0b0', n), P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, ln = (d, c, w = 1.6, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const list = items.flatMap(i => zone(i) === 'whole' && ['suit', 'blazer'].includes(shapeFor(i)) ? [{ ...i, cat: 'layer', name: 'Blazer', art: { ...i.art, shape: 'blazer' } }, { ...i, cat: 'bottom', name: 'Trousers', art: { shape: 'trousers' } }] : [i]), at = z => list.find(i => zone(i) === z);
  const over = i => { const s = shapeFor(i); return i.cat === 'layer' ? (['blazer', 'overshirt', 'shirt', 'vest'].includes(s) ? 4 : 5) : ['cardigan', 'ziphoodie'].includes(s) ? 3.5 : { active: 0, basic: 0, tee: 1, top: 2, knit: 3 }[i.cat] ?? 2; };
  const body = list.filter(i => zone(i) === 'body').sort((a, b) => over(a) - over(b)), legs = at('legs'), whole = at('whole'), belt = at('belt'), shoe1 = at('feet');
  const long = i => !SHORTSLEEVE.includes(shapeFor(i)), sleeved = body.some(long);
  const SK = dk(skin, .22), WAIST = 226, LEG = 1.42, FLOOR = 370, HEAD = 'translate(26 39.500) scale(.74)', tuck = belt && legs && body.length && over(body[0]) < 3;
  const bodyArt = (i, n) => {
    const s = shapeFor(i), open = n > 0 && s !== 'quarterzip' && s !== 'fleece' && (i.cat === 'layer' || i.cat === 'top' || over(i) === 3.5), w = 8 + n * 1.5, id = 'open-' + n;
    const cut = s === 'blazer' || s === 'suit' ? 'M36 0 37 9 41 34 50 53 59 34 63 9 64 0Z' : `M${50 - w} 0 ${50 - w + 1} 30 ${50 - w - 2} 110H${50 + w + 2}L${50 + w - 1} 30 ${50 + w} 0Z`, clip = !n && tuck, hood = HOODED.includes(s), under = body.slice(n + 1).some(long);
    return `<g ${clip ? 'clip-path="url(#tuck)"' : ''}><g ${under ? 'clip-path="url(#trunk)"' : ''} transform="translate(25 ${hood ? 104 : 118}) scale(1.5 ${hood ? 1.62 : 1.5})">${open ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="-5" y="-5" width="112" height="112"><path d="M-5-5H107V107H-5Z" fill="#fff"/><path d="${cut}" fill="#000"/></mask><g mask="url(#${id})">${inner(i)}${ln(cut, '#1c0a1f', 2.4, 'opacity=".35"')}</g>` : inner(i)}</g></g>`;
  };
  const legsArt = i => { const s = shapeFor(i), y = SHORTS.test(s) || /skirt/.test(s) ? 20 : 8; return `<g transform="translate(25 ${WAIST - y * LEG}) scale(1.5 ${LEG})">${inner(i)}</g>`; };
  const bare = legs ? SHORTS.test(shapeFor(legs)) || /skirt/.test(shapeFor(legs)) : true;
  const leg = x => ln(`M${x} 250V356`, SK, 20) + ln(`M${x} 250V356`, skin, 17.500) + ln(`M${x - 4} 312l-2 4M${x + 3} 318l2 4M${x - 2} 330l-2 4M${x + 4} 336l2 3`, beard, 1, 'opacity=".6"');
  const foot = shoe1 ? (() => { const s = shapeFor(shoe1), base = ['western', 'chelsea', 'laceboot'].includes(s) ? 85 : s === 'workboot' ? 90 : 73, g = `<g transform="translate(110 ${FLOOR - base * .52}) scale(.52)">${inner(shoe1)}</g>`; return `<g transform="matrix(-1 0 0 1 200 0)">${g}</g>${g}`; })()
    : [-1, 1].map(d => `<path d="M${100 + d * 16} 352q${d * 2} -8 ${d * 14} -6 ${d * 6} 8 ${d * 22} 12 ${d * 8} 8 -${d * 4} 9H${100 + d * 18}Z" fill="${skin}" stroke="${SK}" stroke-width="1.400"/>`.replace(/-(-\d)/g, (m, x) => x.slice(1)).replace(/--/g, '')).join('');
  const arm = d => { const X = x => 100 + d * x; return ln(`M${X(41)} 158 ${X(56)} 228`, SK, 17.500) + ln(`M${X(41)} 158 ${X(56)} 228`, skin, 15); };
  const hand = d => { const X = x => 100 + d * x; return `<path d="M${X(49)} 229Q${X(47)} 240 ${X(51)} 246 ${X(57)} 252 ${X(63)} 246 ${X(67)} 238 ${X(64)} 228Z" fill="${skin}" stroke="${SK}" stroke-width="1.400" stroke-linejoin="round"/>` + ln(`M${X(50)} 233Q${X(43)} 238 ${X(46)} 244M${X(56)} 249v-7M${X(60)} 248l1-7`, SK, 1.400); };
  const watch = at('watch'), bag = at('bag'), scarf = at('scarf'), tie = at('necktie') || at('bowtie'), hat = at('hat'), shades = at('eyes'), hs = hat && shapeFor(hat);
  const wrist = watch ? `<g transform="rotate(-12 155 222)"><rect x="145" y="216" width="19" height="8" rx="2" fill="${isHex(watch.color) ? watch.color : '#4a3a30'}"/><circle cx="154.500" cy="220" r="6" fill="#f7f5f0" stroke="#3b3540" stroke-width="1.600"/></g>` + ln('M154.500 220v-3.500M154.500 220l2.500 1', '#3b3540', 1) : '';
  // head
  const cover = !!hat, H = hair, crown = {
    short: P('M65 66Q60 26 100 23 140 26 135 66 131 52 124 46 102 50 80 44 70 50 65 66Z', H) + ln('M78 41q8-9 20-10M106 31q12 1 18 10M90 43q6-6 14-6', dk(H), 1.500),
    swept: P('M64 68Q56 36 78 22 104 8 128 22 144 36 136 68 132 50 124 42 100 34 77 43 68 52 64 68Z', H) + ln('M78 38Q84 24 102 20M90 37q8-12 24-13M106 36q8-6 16-5', dk(H), 1.500),
    curly: P('M66 68q-9-5-5-14-6-9 3-15 0-11 11-12 4-10 14-7 8-8 16-1 10-5 15 3 11-1 12 10 10 5 5 15 5 9-3 21-3-17-12-22-20 6-42 0-11 6-14 22Z', H) + ln('M74 36q4-6 9-2M92 30q4-6 9-1M110 32q5-5 9 1M84 41q4-4 8 0M102 41q5-5 9 0', dk(H), 1.500),
    long: P('M66 70Q60 26 100 22 140 26 134 70 134 48 122 42 98 46 78 43 66 50 66 70Z', H) + ln('M80 40q8-10 20-11M108 30q10 2 16 12', dk(H), 1.500), bald: ln('M80 44q5-7 14-9', lt(skin, .6), 2.600)
  };
  const behind = k.hair === 'long' ? P('M64 56Q50 90 54 136 60 152 74 148L126 148Q142 152 146 136 150 90 136 56Z', dk(H, .16)) : '';
  const sideHair = k.hair === 'bald' ? '' : P('M66 58q-3 10 0 22l5-1V56ZM134 58q3 10 0 22l-5-1V56Z', H);
  const B = beard, beardArt = P('M67 74Q62 84 60 98 54 108 59 118 57 130 66 137 70 149 82 150 90 162 100 158 110 162 118 150 130 149 134 137 143 130 141 118 146 108 140 98 138 84 133 74 131 86 122 89 112 85 100 86 88 85 78 89 69 86 67 74Z', B, `stroke="${dk(B)}" stroke-width="1.600" stroke-linejoin="round"`)
    + P('M72 98q-6 12 2 25 6 14 17 20-10-20-8-40Z', lt(B, .22), 'opacity=".75"') + ln('M70 108q0 14 9 24M80 112q2 18 12 30M100 118v32M120 112q-2 18-12 30M130 108q0 14-9 24M90 116q1 12 5 20M110 116q-1 12-5 20M66 96q-2 6 0 11M134 96q2 6 0 11', dk(B, .26), 1.500)
    + P('M86 103Q100 109 114 103 112 115 100 115 88 115 86 103Z', '#5a1d1c') + P('M88 104.500Q100 109 112 104.500L111 108Q100 111 89 108Z', '#fffaf2')
    + P('M100 93Q91 88 82 95 75 101 68 98 72 109 85 107 95 106 100 100 105 106 115 107 128 109 132 98 125 101 118 95 109 88 100 93Z', lt(B, .1), `stroke="${dk(B)}" stroke-width="1.400" stroke-linejoin="round"`) + ln('M80 101q6 0 12-5M120 101q-6 0-12-5', dk(B, .26), 1.200);
  const eye = x => `<ellipse cx="${x}" cy="67" rx="6.200" ry="6.600" fill="#fff" stroke="${SK}" stroke-width="1.100"/><circle cx="${x + .6}" cy="68" r="3.300" fill="#4d7a94"/><circle cx="${x + .6}" cy="68" r="1.700" fill="#1c1420"/><circle cx="${x + 1.800}" cy="66.600" r=".9" fill="#fff"/>` + ln(`M${x - 6} 65q6-6 12 0`, dk(skin, .5), 1.600);
  const glass = (g, fill, c) => (g === 'round' ? `<circle cx="87" cy="68" r="10.500" fill="${fill}"/><circle cx="113" cy="68" r="10.500" fill="${fill}"/>` : `<rect x="75.500" y="59.500" width="22" height="17" rx="4.500" fill="${fill}"/><rect x="102.500" y="59.500" width="22" height="17" rx="4.500" fill="${fill}"/>`).replace(/\/>/g, ` stroke="${c}" stroke-width="2.200"/>`) + ln('M97.500 66q2.500-2 5 0M75.500 65l-8-2M124.500 65l8-2', c, 2);
  const eyewear = shades ? glass('square', shapeFor(shades) === 'sunglasses' || /sun|shade/i.test(shades.name || '') ? '#26222de8' : '#ffffff30', isHex(shades.color) ? shades.color : '#2b2530') : k.glasses !== 'none' ? glass(k.glasses, '#ffffff38', '#3a2b2b') : '';
  const tall = !hat || hs === 'cap' ? 0 : /beanie/.test(hs) ? 12 : 28; const hc = hat && isHex(hat.color) ? hat.color : '#333', hl = lumOf(hc) < 90 ? '#ffffff70' : '#1c0a1f70';
  const hatArt = !hat ? '' : hs === 'cap' ? P('M65 52Q62 18 100 16 138 18 135 52 100 44 65 52Z', hc, `stroke="${hl}" stroke-width="1.300"`) + ln('M100 16v29M82 20q-6 12-5 27M118 20q6 12 5 27', hl, 1.200) + `<circle cx="100" cy="16.500" r="2.600" fill="${dk(hc, .25)}"/>` + P('M64 51Q100 39 136 51 142 60 133 60 100 50 67 60 58 60 64 51Z', dk(hc, .18), `stroke="${hl}" stroke-width="1.300"`)
    : /beanie/.test(hs) ? `<g transform="translate(51 -20) scale(.98 1)">${inner(hat)}</g>` : `<g transform="translate(${hs === 'buckethat' ? '47 -24' : '34 -42'}) scale(${hs === 'buckethat' ? 1.060 : 1.320})">${inner(hat)}</g>`;
  const head = `<g transform="${HEAD}">${P('M81 100h38v46H81Z', dk(skin, .14))}${P('M66 66q-9-5-9 4 1 11 10 11ZM134 66q9-5 9 4-1 11-10 11Z', skin, `stroke="${SK}" stroke-width="1.400"`)}${P('M66 62Q66 30 100 30 134 30 134 62V84Q132 112 100 114 68 112 66 84Z', skin, `stroke="${SK}" stroke-width="1.400"`)}
    ${`<ellipse cx="77" cy="80" rx="6.500" ry="4.500" fill="#e8624a" opacity=".3"/><ellipse cx="123" cy="80" rx="6.500" ry="4.500" fill="#e8624a" opacity=".3"/>`}${eye(87)}${eye(113)}${sideHair}${cover ? '' : crown[k.hair] || crown.short}${beardArt}${P('M95 70Q93 80 91 84 91 91 100 91 109 91 109 84 107 80 105 70Z', mix(skin, '#e8624a', .16))}${ln('M95.500 72Q93 80 91 84 91 91 100 91 109 91 109 84 107 80 104.500 72', SK, 1.400)}
    ${P('M77 58Q84 50 97 56L96 60Q86 56 78 61ZM123 58Q116 50 103 56L104 60Q114 56 122 61Z', dk(B, .1))}${eyewear}${hatArt}</g>`;
  const scarfArt = scarf ? `<g transform="translate(62 124) scale(.76 .8)">${inner(scarf)}</g>` : '', tieArt = tie ? `<g transform="translate(72 132) scale(.56 .72)">${inner(tie)}</g>` : '';
  const beltArt = belt && legs ? `<rect x="68" y="${WAIST}" width="64" height="8.500" rx="1.500" fill="${isHex(belt.color) ? belt.color : '#5a3020'}" stroke="#1c0a1f66"/><rect x="93.500" y="${WAIST - 1.500}" width="13" height="11.500" rx="2" fill="none" stroke="${(belt.art?.parts || []).includes('brass') ? '#d9b25a' : '#c9ccd2'}" stroke-width="2.200"/>` : '';
  const wholeArt = whole && list.includes(whole) ? `<g transform="translate(25 116) scale(1.5 ${/dress|suit|over|robe|paj/.test(shapeFor(whole)) ? 2.4 : 1.8})">${inner(whole)}</g>` : '';
  const torso = body.length || wholeArt ? '' : P('M62 142Q100 128 138 142L132 236H68Z', skin), tops = body.map(bodyArt), knots = scarfArt + tieArt;
  return `<svg class="me" viewBox="0 ${46 - tall} 200 ${332 + tall}" role="img" aria-label="Cartoon of you with a big red beard, wearing this outfit"><clipPath id="trunk"><path d="M28 0H72V120H28Z"/></clipPath><clipPath id="tuck"><path d="M0 0H200V${WAIST + 3}H0Z"/></clipPath><ellipse cx="100" cy="${FLOOR}" rx="74" ry="6" fill="#1c0a1f" opacity=".18"/>${behind && `<g transform="${HEAD}">${behind}</g>`}${bare && !wholeArt ? leg(76) + leg(124) : ''}${foot}${sleeved ? '' : arm(-1) + arm(1)}${hand(-1)}${bag ? '' : hand(1)}${torso}${tuck ? tops[0] + legsArt(legs) + beltArt + tops.slice(1).join('') : (legs ? legsArt(legs) + beltArt : '') + wholeArt + tops.join('')}${knots}${wrist}${bag ? `<g transform="translate(122 234) scale(.7)">${inner(bag)}</g>${hand(1)}` : ''}${head}</svg>`;
}
if (typeof module !== 'undefined') module.exports = { figure, zone, fullOutfit };
