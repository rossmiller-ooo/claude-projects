// Pure helpers: no page or storage access, so they can be tested on their own.
const CATS = { top: 'Shirts', tee: 'T-shirts and henleys', knit: 'Sweaters and hoodies', layer: 'Jackets and overshirts', bottom: 'Pants and shorts', dress: 'Dresses and suits', shoes: 'Shoes', accessory: 'Accessories', bag: 'Bags', active: 'Swim and sport', basic: 'Socks, underwear, sleep' };
const STATE = { ready: 'Ready to wear', order: 'On order', wish: 'Shopping list' };
const PATTERN = { solid: 'Solid', plaid: 'Plaid', windowpane: 'Windowpane', stripe: 'Stripe', quilt: 'Quilted', knit: 'Chunky knit', fleck: 'Flecked' };
const WARM = { 1: 'Light', 2: 'Medium', 3: 'Warm' };
const DRESS = { 1: 'Casual', 2: 'Smart', 3: 'Dressy' };
const LAZY = 'Lazy day', OCC = ['Everyday', LAZY, 'Work', 'Dinner out', 'Exercise', 'Dressy'];
const GROUPS = ['Basics', 'Toiletries', 'Health', 'Tech', 'Documents', 'Other'];
const COLORS = { oatmeal: '#ddd0b8', taupe: '#9a8a7c', plum: '#4a2440', 'army green': '#5d6040', 'slate blue': '#56708c', 'dusty blue': '#8ba3ba', 'faded blue': '#7d97b3', 'medium blue': '#4c719f', 'light gray': '#c3c6ca', 'light grey': '#c3c6ca', slate: '#525b68', 'light brown': '#a27d58', 'rustic brown': '#70482f', 'muted purple': '#75667f', black: '#1f1f24', white: '#f7f7f5', cream: '#f0e6cf', ivory: '#f4eedd', beige: '#d8c4a0', tan: '#c39a6b', khaki: '#b7a57a', camel: '#b98a52', brown: '#6b4630', grey: '#8d9199', gray: '#8d9199', charcoal: '#44474f', silver: '#bfc4cc', navy: '#1f2d52', 'light blue': '#a9c9ee', blue: '#3a68b5', denim: '#4a6a94', indigo: '#33416e', teal: '#1f7378', turquoise: '#3fb5b5', olive: '#6a6c3c', 'dark green': '#24472f', green: '#3f7f4e', mint: '#a9dcc0', yellow: '#edc53f', mustard: '#c9982b', gold: '#c9a24a', orange: '#e07b2e', rust: '#a4502c', coral: '#ef7c68', red: '#c22f33', burgundy: '#6b1f33', maroon: '#6b1f2b', pink: '#eb9db4', purple: '#6d4a99', lavender: '#b9a6dc' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const span = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = s => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d]; };
const fmt = (s, o = { weekday: 'long', month: 'long', day: 'numeric' }) => day(s).toLocaleDateString('en-US', o);
const range = (a, b) => Array.from({ length: Math.max(0, span(a, b) + 1) }, (_, i) => addDays(a, i));
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x';
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const clampInt = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

function colorHex(hex, name) {
  if (/^#[0-9a-f]{6}$/i.test(hex || '')) return hex.toLowerCase();
  const n = String(name || '').toLowerCase();
  const k = Object.keys(COLORS).filter(c => new RegExp(`\\b${c}\\b`).test(n)).sort((a, b) => b.length - a.length)[0];
  return k ? COLORS[k] : '#8a8f9c';
}
function guessCat(s) {
  const t = String(s || '').toLowerCase(), m = (r, c) => r.test(t) && c;
  return m(/\bswim|bikini|\btrunks|\bgym\b|\byoga|\brunning (shorts|tights|top)|activewear|^active|sportswear|track pants/, 'active') || m(/underwear|\bsocks?\b|boxer|\bbriefs|\bbra\b|pajama|pyjama|sleepwear|lingerie|\brobe\b|bathrobe|kimono/, 'basic')
    || m(/\bshoes?\b|sneaker|\bboots?\b|sandal|loafer|\bheels?\b|\bflats\b|slipper|footwear|trainers|\bclogs?\b|flip.?flops?|\bslides\b|\bmules?\b|\bpumps\b|moccasin|slip-ons?\b|lace-ups?\b/, 'shoes')
    || m(/t-shirt|\btees?\b|henley|\btank\b/, 'tee') || m(/sport coat|jacket|\bcoat|blazer|parka|raincoat|overcoat|topcoat|peacoat|windbreaker|anorak|\bpuffer|\bvest\b|outerwear|overshirt/, 'layer')
    || m(/sweater|sweatshirt|hoodie|cardigan|fleece|pullover|jumper|knitwear/, 'knit') || m(/\bjeans?\b|\bpants?\b|trouser|chino|\bshorts\b|skirt|legging|jogger|bottoms?\b|slacks|overalls|dungarees/, 'bottom')
    || m(/\bbags?\b|backpack|\btote|purse|clutch|duffel|luggage|suitcase|briefcase|satchel|fanny pack|messenger/, 'bag') || m(/\bdresses\b|\bdress\b(?! shirt)|jumpsuit|romper|\bsuits?\b|tuxedo|gown/, 'dress')
    || m(/\bhats?\b|\bcaps?\b|beanie|\bbelts?\b|scarf|glasses|\bwatch|\bties?\b|jewel|necklace|bracelet|earring|\brings?\b|\bgloves?\b|mitten|bandana|necktie|bow ?tie|fedora|wallet|umbrella|pendant|bangle|accessor/, 'accessory') || m(/shirt|\btops?\b|blouse|flannel|polo|button-(down|up)/, 'top') || null;
}
const level = (v, words, d) => { if (+v >= 1 && +v <= 3) return Math.round(+v); const t = String(v || '').toLowerCase(); const i = words.findIndex(r => r.test(t)); return i < 0 ? d : i + 1; };
// Pulls "$399" out of the notes so prices can be shown and added up.
function splitPrice(price, notes) {
  const n = clip(notes, 300), m = n.match(/(?:about |around )?\$\s?([\d,]+(?:\.\d+)?)/i), p = Number(price) || (m ? Number(m[1].replace(/,/g, '')) : 0);
  return { price: p > 0 ? p : null, notes: m ? n.replace(m[0], '').replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/,\s*,/g, ',') : n };
}
// Drops notes that stop being true when a piece changes status: "due Jan 4", "too tight", "stained, replace".
// Things to buy are pieces with the status "wish".
/* Sizes. Each kind of piece has its own scale, and trousers and dress shirts have a second measure, saved together as "32x30". */
const steps = (a, b, by = 1) => Array.from({ length: Math.round((b - a) / by) + 1 }, (_, n) => String(a + n * by)), LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const SUITS = steps(34, 52, 2).flatMap(n => ['S', 'R', 'L'].map(x => n + x)), LET = ['Letter sizes', LETTERS], ONE = ['Other', ['One size']];
const SIZES = {
  clothes: { groups: [LET] }, shirt: { groups: [LET, ['Collar, for dress shirts', steps(14, 18.5, .5)]], more: ['Sleeve', steps(30, 38)] }, jacket: { groups: [['Jacket sizes', SUITS], LET] },
  pants: { groups: [['Waist', steps(26, 46)], LET], more: ['Length', steps(26, 38)] }, shorts: { groups: [['Waist', steps(26, 46)], LET] }, dress: { groups: [['Dress sizes', ['0', ...steps(2, 24, 2)]], LET] },
  shoes: { groups: [['US sizes', steps(5, 16, .5)]] }, belt: { groups: [['Belt sizes', steps(28, 50, 2)], LET] }, hat: { groups: [ONE, ['Letter sizes', ['S', 'S/M', 'M', 'M/L', 'L', 'L/XL', 'XL']], ['Fitted', ['6 3/4', '6 7/8', '7', '7 1/8', '7 1/4', '7 3/8', '7 1/2', '7 5/8', '7 3/4', '7 7/8', '8']]] },
  ring: { groups: [['Ring sizes', steps(4, 15, .5)]] }, other: { groups: [ONE, LET] }
};
function sizeKind(i) {
  const n = String(i.name || '').toLowerCase(), suit = /blazer|\bsuits?\b|sport ?coat|tuxedo/.test(n);
  return { shoes: 'shoes', bag: 'other', top: 'shirt', bottom: /\bshorts\b|skirt/.test(n) ? 'shorts' : 'pants', layer: suit ? 'jacket' : 'clothes', dress: suit ? 'jacket' : 'dress', accessory: /\bbelt/.test(n) ? 'belt' : /\b(hat|cap|beanie|fedora|beret)s?\b/.test(n) ? 'hat' : /\brings?\b/.test(n) ? 'ring' : 'other' }[i.cat] || 'clothes';
}
const LETTER = { 'extra small': 'XS', small: 'S', medium: 'M', large: 'L', 'extra large': 'XL', 'x-small': 'XS', 'x-large': 'XL', xsmall: 'XS', xlarge: 'XL', '2xl': 'XXL', 'xx-large': 'XXL', '2x': 'XXL', xxxl: '3XL', '3x': '3XL', med: 'M' };
function normSize(v) { // one way to write each size, however it was typed
  const t = clip(v, 30).replace(/^(us )?(size|sz)\.?\s+/i, '').trim(), l = t.toLowerCase(), m = l.match(/^w?(\d\d(?:\.5)?)\s*(?:x|×|\/|by|(?=l))\s*l?(\d\d)$/);
  return LETTER[l] || (m ? `${m[1]}x${m[2]}` : /^(xxs|xs|s|m|l|xl|xxl|3xl)$/.test(l) || /^\d\d[srl]$/.test(l) ? l.toUpperCase() : /^\d{1,2}(\.\d)?$/.test(l) ? String(+l) : l === 'one size' || l === 'os' ? 'One size' : t);
}
function stepSize(i, size, by) { // the next size up or down on the same scale, or '' when it isn't on one
  const [a, b] = String(size || '').split(/x(?=\d)/), g = SIZES[sizeKind(i)].groups.find(([, l]) => l.includes(a))?.[1], k = g === SUITS ? 3 : 1, to = g?.[g.indexOf(a) + by * k]; return to ? to + (b ? 'x' + b : '') : '';
}
// Sizes used to be written in the notes, as "size M", "try M", or a bare "32x30".
const SIZENOTE = /(^|[\s,.;(])(?:size|try) (xxl|xl|xs|x-large|x-small|small|medium|large|[sml]|\d\dx\d\d|\d\d[srl]|\d{1,2}(?:\.5)?)(?![\w.]*\w|\s*\/|, then| more| pairs?| pieces?)(?: (?:on|visible on) (?:the |its )?[\w ]*(?:label|tag|shaft|tongue))?/i, BARESIZE = /(^|,\s*)(\d\dx\d\d)(?=\s*(?:,|$))/;
const MANY = /(^|[,.;]\s*)(?:you )?(?:have|own) (two|three|four|five|six|\d{1,2})(?=\s*(?:[,.;]|$))/i, COUNT = { two: 2, three: 3, four: 4, five: 5, six: 6 };
function sizeOut(i) { // moves a size or a quantity found in the notes to its own place
  const q = !i.qty && String(i.notes || '').match(MANY); if (q) i = { ...i, qty: COUNT[q[2].toLowerCase()] || +q[2] || 1, notes: (i.notes.slice(0, q.index) + i.notes.slice(q.index + q[0].length)).replace(/^[\s,.;]+/, '') };
  if (i.size) { const z = normSize(i.size); return z === i.size ? i : { ...i, size: z }; } if (!i.notes) return i; const n = String(i.notes), m = n.match(SIZENOTE) || n.match(BARESIZE), then = !m && /\btry (xxl|xl|xs|[sml]), then/i.exec(n); if (then) return { ...i, size: then[1].toUpperCase() }; if (!m) return i;
  const left = (n.slice(0, m.index) + (/[\s(]/.test(m[1]) || m[1] ? m[1].replace(/[,;]/, '') : '') + n.slice(m.index + m[0].length)).replace(/\s*,\s*(?=[,.;]|$)/g, '').replace(/\.\s*\./g, '.').replace(/^[\s,.;]+/, '').replace(/\s{2,}/g, ' ').trim();
  return { ...i, size: normSize(m[2]), notes: left };
}
const WHY = { small: 'Too small or tight', big: 'Too big', worn: 'Worn out', stain: 'Stained', torn: 'Torn or broken', style: 'Not my style now', other: 'Other' };
const whyOf = i => i.why === 'other' ? i.whyText || WHY.other : WHY[i.why] || '';
// Statuses that no longer exist (in the wash, doesn't fit, needs replacing) count as ready: a piece in the closet is one that gets worn.
const fixState = i => sizeOut(['wash', 'nofit', 'replace'].includes(i.state) ? { ...i, state: 'ready' } : i);
const httpsUrl = u => { try { const x = new URL(String(u || '').trim().replace(/^http:/i, 'https:')); return x.protocol === 'https:' && x.hostname.includes('.') ? x.href : ''; } catch { return ''; } };
// One thing found in a shop, checked before it is saved.
function cleanFind(f) {
  const name = clip(f?.name, 90); if (!name) return null; const price = Number(String(f.price ?? '').replace(/[^\d.]/g, ''));
  return { name, shop: clip(f.shop, 40), price: price > 0 && price < 1e5 ? price : null, link: httpsUrl(f.link), why: clip(f.why, 160), colorName: clip(f.colorName, 40), color: /^#[\da-f]{6}$/i.test(f.color) ? f.color : '' };
}
const STALE = { replace: /\btoo (tight|small|big|large|short|long|loose)|doesn.t fit|wear open|replac|stained|worn out/i }, ARRIVE = /^(on order|due\b|arriv|sold out|watching|on hold|try |then )/i;
const arrived = (notes, from = 'order') => String(notes || '').replace(/\b(try on|due|arrives?|arriving) (\w+), (\w+ \d)/gi, '$1 $2 $3').split(/,\s*/).filter(p => !(STALE[from] ? STALE[from].test(p) : ['order', 'wish'].includes(from) && ARRIVE.test(p))).join(', ');
const money = n => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const FAMS = { black: ['Black', '#1f1f24'], gray: ['Gray', '#8d9199'], white: ['White, cream', '#f0e6cf'], brown: ['Brown, tan', '#a9794a'], blue: ['Blue', '#3a68b5'], green: ['Green', '#3f6b41'], red: ['Red, rust', '#b23a30'], purple: ['Purple', '#6a4470'], yellow: ['Yellow, orange', '#e0a02e'] };
function family(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (l < .16 && d < .1) return 'black'; const h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  if (l > .8 && (s < .15 || (h > 25 && h < 70))) return 'white'; if (d < .09 || (s < .12 && l > .2)) return 'gray';
  if (h >= 260 && h < 325) return 'purple'; if (h >= 185 && h < 260) return 'blue'; if (h >= 60 && h < 185) return 'green';
  if (h >= 325 || h < 20) return 'red'; return s > .65 && l > .42 ? 'yellow' : 'brown';
}
// The color a piece is called wins over its exact shade, so a grayish olive still counts as green.
const FWORDS = { black: /\bblack\b/, gray: /\b(gr[ae]y|charcoal|silver|slate(?! blue))\b/, white: /\b(white|cream|ivory|ecru|oatmeal)\b/, brown: /\b(brown|tan|khaki|beige|camel|taupe|chocolate)\b/, blue: /\b(blue|navy|denim|indigo|teal)\b/, green: /\b(green|olive|sage|khaki green)\b/, red: /\b(red|rust|burgundy|maroon|pink)\b/, purple: /\b(purple|plum|lavender|violet)\b/, yellow: /\b(yellow|gold|orange|mustard)\b/ };
const famsOf = i => { const t = String(i.colorName || '').toLowerCase(), w = Object.keys(FWORDS).filter(k => FWORDS[k].test(t)); return w.length ? w : [family(i.color), ...(i.color2 && i.pattern !== 'solid' ? [family(i.color2)] : [])]; };
const SYN = [[/50\d|jean|denim/i, 'jeans denim'], [/janoski|slip-on|sneaker/i, 'sneakers trainers'], [/cap\b|beanie|fedora/i, 'hat'], [/beanie/i, 'knit cap'], [/lace-up/i, 'dress shoes'], [/crew tee|pocket tee|flecked tee/i, 't-shirt']];
const CATSYN = { layer: 'coat outerwear', top: 'button-down shirt', bottom: 'pants', knit: 'jumper', tee: 't-shirt', shoes: 'footwear' };
const searchText = i => norm([i.name, i.colorName, i.notes, i.size, CATS[i.cat], CATSYN[i.cat], STATE[i.state], WARM[i.warmth], DRESS[i.dressiness], PATTERN[i.pattern], ...famsOf(i).map(f => FAMS[f][0]), ...SYN.filter(x => x[0].test(i.name)).map(x => x[1])].join(' '));
function guessState(notes) {
  const t = String(notes || '').toLowerCase();
  return /(?<!not )\btoo (tight|small|big|large|short)|doesn.t fit/.test(t) ? 'replace' : /\breplac(e|ing|ement)\b|stained|worn out/.test(t) ? 'replace' : /(^|, )on order/.test(t) ? 'order' : 'ready';
}
function guessPattern(s) {
  const t = String(s || '').toLowerCase();
  return /windowpane/.test(t) ? 'windowpane' : /plaid|check|flannel|tartan/.test(t) ? 'plaid' : /strip/.test(t) ? 'stripe' : /quilt|down (sweater )?vest|cotton down|puffer/.test(t) ? 'quilt' : /chunky|cable/.test(t) ? 'knit' : /fleck/.test(t) ? 'fleck' : 'solid';
}
// The state can come back as "replace", for a listed piece that is worn out or doesn't fit. The caller decides where that goes.
function cleanItem(r) {
  const name = clip(r?.name, 80); if (!name) return null;
  const c = String(r.cat || r.category || '').toLowerCase();
  const own = sizeOut({ size: normSize(r.size), notes: clip(r.notes, 300) }); r = { ...r, notes: own.notes };
  return {
    name, cat: CATS[c] && c !== 'top' ? c : (guessCat(c) !== 'top' && guessCat(c)) || guessCat(name) || 'top', colorName: clip(r.colorName, 40), color: colorHex(r.color, (r.colorName || name).split('/')[0]), color2: r.color2 || /\//.test(r.colorName || '') ? colorHex(r.color2, (r.colorName || '').split('/')[1]) : '', pattern: PATTERN[r.pattern] ? r.pattern : guessPattern(name + ' ' + (r.colorName || '')),
    warmth: level(r.warmth, [/light|cool|summer/, /medium|mid/, /warm|heavy|winter/], 2), dressiness: level(r.dressiness, [/casual/, /smart|business/, /dressy|formal/], 1),
    state: ['nofit', 'replace'].includes(r.state) ? 'replace' : STATE[r.state] ? r.state : r.own === false ? 'wish' : guessState(r.notes), ...splitPrice(r.price, r.notes), ...(own.size ? { size: own.size } : {}), ...(own.qty > 1 ? { qty: own.qty } : {})
  };
}
// Reads "name | category | color | warmth | dressiness | owned/want to buy | notes" lines. Returns null when the text isn't in that shape.
function parsePiped(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), full = lines.filter(l => (l.match(/\|/g) || []).length >= 3);
  if (!full.length || full.length < lines.length * .5) return null;
  const rows = lines.filter(l => l.includes('|'));
  const items = [];
  for (const l of rows) {
    const p = l.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)?\|?\s*/, '').replace(/\|\s*$/, '').split('|').map(x => x.trim().replace(/\*\*/g, ''));
    if (/^:?-{2,}/.test(p[0]) || /^(name|item|piece)$/i.test(p[0]) || /^(category|type)$/i.test(p[1] || '') || !p[0]) continue;
    const it = cleanItem({ name: p[0], category: p[1], colorName: p[2], warmth: p[3], dressiness: p[4], own: !/consider|wish|want|thinking|not own/i.test(p[5] || ''), notes: p.slice(6).filter(Boolean).join(', ') });
    if (it && it.state === 'ready' && guessState(p[5]) !== 'ready') it.state = guessState(p[5]);
    if (it) items.push(it);
  }
  const extra = lines.filter(l => !rows.includes(l) && !/^```/.test(l)).join('\n');
  return items.length ? { items, extra } : null;
}
// Many pieces share a name (nine crew tees), so the color is part of the label.
const label = i => i.colorName && !norm(i.name).includes(norm(i.colorName)) ? `${i.name}, ${i.colorName}` : i.name;
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sameItem = (a, b) => (a.state === 'wish') === (b.state === 'wish') && a.cat === b.cat && norm(a.name) === norm(b.name) && (!a.colorName || !b.colorName || norm(a.colorName) === norm(b.colorName));

// Short keys keep prompts small and make made-up ids easy to reject.
function catalog(items, note = () => '') {
  const key = new Map(), back = new Map();
  items.forEach((it, i) => { key.set(it.id, 'c' + (i + 1)); back.set('c' + (i + 1), it.id); });
  const text = items.map(it => [key.get(it.id), it.name, it.cat, it.colorName || it.color, WARM[it.warmth], DRESS[it.dressiness], it.qty > 1 && `owns ${it.qty}`, it.notes, note(it)].filter(Boolean).join(' | ')).join('\n');
  return { text, key, ids: ks => [...new Set((Array.isArray(ks) ? ks : []).map(k => back.get(String(k).trim())).filter(Boolean))] };
}
// How many days a piece rests between wears before it is suggested again. Types not listed can be worn any day.
const REST = { top: 7, tee: 7, dress: 7, knit: 3, bottom: 3, active: 2 };
// Says when each piece is worn closest to date d, counting trip days that have no outfit of their own.
function wearNotes(days, trips, d) {
  const by = {}, near = {}; for (const t of Object.values(trips)) for (const x of t.days || []) by[x.date] = x.items; for (const k in days) if (days[k].items?.length) by[k] = days[k].items;
  for (const k in by) { const n = span(k, d); if (n) for (const id of by[k] || []) if (!(id in near) || Math.abs(n) < Math.abs(near[id])) near[id] = n; }
  return i => { const n = near[i.id], a = Math.abs(n), s = a === 1 ? '' : 's'; return !n ? '' : (n > 0 ? `worn ${a} day${s} before` : `planned ${a} day${s} after`) + (a < (REST[i.cat] || 0) ? ', give it a rest' : ''); };
}
function wearStats(days, today) {
  const m = {};
  for (const [d, v] of Object.entries(days)) if (d <= today) for (const id of v.items || []) { const s = m[id] ||= { n: 0, last: '' }; s.n++; if (d > s.last) s.last = d; }
  return m;
}
const ORDER = ['dress', 'layer', 'knit', 'top', 'tee', 'bottom', 'active', 'basic', 'shoes', 'bag', 'accessory'];
const sortItems = l => [...l].sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat) || label(a).localeCompare(label(b)));
function packIds(trip, has) { return [...new Set([...(trip.travel || []), ...(trip.days || []).flatMap(d => d.items || [])])].filter(has); }
function packProgress(trip, has) {
  const keys = [...packIds(trip, has), ...(trip.extras || []).map(e => e.id)];
  return { done: keys.filter(k => trip.packed?.[k]).length, all: keys.length };
}
function cropBox(b, w, h) {
  if (!Array.isArray(b) || b.length !== 4 || !b.every(n => Number.isFinite(+n))) return null;
  let [l, t, r, d] = b.map(Number); if (r - l < 6 || d - t < 6) return null;
  l = Math.max(0, l - 4); t = Math.max(0, t - 4); r = Math.min(100, r + 4); d = Math.min(100, d + 4);
  if (r <= l || d <= t || (r - l) * (d - t) > 8800) return null;
  return [l / 100 * w, t / 100 * h, (r - l) / 100 * w, (d - t) / 100 * h].map(Math.round);
}
// The same pieces are the same outfit, whatever it is called and in whatever order.
const outfitKey = ids => { let a = 7, b = 11; for (const c of [...new Set(ids || [])].sort().join('|')) { a = (a * 31 + c.charCodeAt(0)) >>> 0; b = (b * 131 + c.charCodeAt(0)) >>> 0; } return 'o' + a.toString(36) + b.toString(36); };
const uniqOutfits = (l, skip = []) => { const seen = new Set(skip); return l.filter(o => o?.items?.length && !seen.has(outfitKey(o.items)) && seen.add(outfitKey(o.items))); };
const FAVEODDS = .5; // how often a new set of ideas holds a favorite, when one is free to wear
// Favorites that could come round again: every piece ready and rested, not worn as a whole within ten days, longest unseen first.
function faveChoices(faves, days, d, ready, resting, skip) {
  const near = new Set(Object.entries(days).filter(([k, v]) => k !== d && Math.abs(span(k, d)) <= 10 && v.items?.length).map(([, v]) => outfitKey(v.items)));
  return Object.values(faves).filter(f => f.items?.length > 1 && f.items.every(i => ready.has(i) && !resting(i)) && !near.has(outfitKey(f.items)) && !skip.has(outfitKey(f.items))).sort((a, b) => (a.seen || 0) - (b.seen || 0)).slice(0, 4);
}
if (typeof module !== 'undefined') module.exports = { LAZY, OCC, SIZES, sizeKind, normSize, stepSize, sizeOut, outfitKey, uniqOutfits, faveChoices, famsOf, CATS, STATE, family, arrived, searchText, guessState, label, cleanItem, parsePiped, guessCat, catalog, wearStats, wearNotes, fixState, packIds, packProgress, cropBox, span, addDays, range, iso, day, colorHex, sameItem, esc };
