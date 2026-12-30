{
const $ = id => document.getElementById(id), main = $('main'), page = $('page'), dlg = $('dlg');
const S = {
  view: 'today', tripId: null, date: iso(new Date()), day: iso(new Date()), occ: 'Everyday', plan: '', wx: {}, ideas: {},
  st: 'all', cat: 'all', f: { warm: [], dress: [], color: [] }, q: '', sort: 'type', open: false, tab: 'pack', editList: false,
  items: {}, days: {}, trips: {}, prefs: {}, shop: {}, trash: {}, faves: {}, op: null, hist: 'days', histN: 14, histOpen: {}, bin: 'all', more: {}, pane: {}, past: {}, ready: false, late: false, noDb: false, jobs: {}, errs: {}, dlg: null, queue: null, tail: 0
};
let db, assets, sample, limits = {}, connected;

/* ---------- storage ---------- */
// Changes show at once and are written in the background: in order per document, a few at a time, retried, and rolled back if they fail.
const chains = {}, server = { items: {}, days: {}, trips: {}, prefs: {}, ideas: {}, shop: {}, trash: {}, faves: {} }, waiting = []; let active = 0, ops = [];
const pause = ms => new Promise(r => setTimeout(r, ms));
async function slot(fn) { while (active >= 4) await new Promise(r => waiting.push(r)); active++; try { return await fn(); } finally { active--; waiting.shift()?.(); } }
function write(path, op, data) {
  const run = async n => { try { return await slot(() => db.doc(path)[op](data)); } catch (e) { if (n < 4 && ['unavailable', 'resource_exhausted'].includes(e?.code)) { await pause(500 * 2 ** n + Math.random() * 300); return run(n + 1); } throw e; } };
  return chains[path] = (chains[path] || Promise.resolve()).catch(() => {}).then(() => run(0));
}
// What is shown is always the stored copy with every unfinished change applied in order, so one failure never carries another with it.
const isObj = v => v && typeof v === 'object' && !Array.isArray(v), merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o; };
const apply = (m, p) => { if (p.op === 'delete') delete m[p.id]; else if (p.op === 'set') m[p.id] = { ...p.data, id: p.id }; else if (m[p.id]) m[p.id] = merge(m[p.id], p.data); };
function rebuild(kind) { const m = { ...server[kind] }; for (const p of ops) if (p.kind === kind) apply(m, p); if (kind === 'items') for (const k in m) m[k] = fixState(m[k]); S[kind] = m; render(); }
function change(kind, id, op, data) {
  const p = { kind, id, op, data }; ops.push(p); rebuild(kind); const end = () => { ops = ops.filter(x => x !== p); rebuild(kind); };
  return write(kind + '/' + id, op, data).then(() => { apply(server[kind], p); end(); return true; }, e => {
    end(); toast(e?.code === 'quota_exceeded' ? 'Storage is full. Delete some pieces or trips, then try again.' : 'That change was not saved, so it was undone. Check your connection and try again.'); return false;
  });
}
const canSave = () => { if (db && S.ready) return true; toast(S.noDb ? 'Open this page signed in to Claude to save changes.' : 'Your closet is still loading. Try again in a moment.'); return false; };
const bare = o => { const { id, ...r } = o; return r; };
const put = (kind, id, data) => change(kind, id, 'set', bare(data));
const patch = (kind, id, data) => S[kind][id] ? change(kind, id, 'update', data) : Promise.resolve(false);
const del = (kind, id) => change(kind, id, 'delete');

function subscribe() {
  const got = new Set(), t = setTimeout(() => { S.late = true; render(); }, 10000);
  for (const k of ['items', 'days', 'trips', 'prefs', 'ideas', 'shop', 'trash', 'faves']) db.collection(k).onSnapshot(snap => {
    const m = {}; for (const d of snap.docs) m[d.id] = { ...d.data(), id: d.id };
    server[k] = m; rebuild(k);
    if (!snap.metadata.fromCache) got.add(k);
    if (got.size === 8 && !S.ready) { S.ready = true; S.late = false; clearTimeout(t); }
    render();
  }, () => { clearTimeout(t); S.late = true; render(); });
}

/* ---------- small things ---------- */
const all = () => Object.values(S.items), stateOf = i => i.state || 'ready', own = () => all().filter(i => i.state !== 'wish'), wearable = () => own().filter(i => stateOf(i) === 'ready');
const tripReady = t => own().filter(i => stateOf(i) === 'ready' || (i.state === 'order' && i.due && i.due < t.start));
const has = id => !!S.items[id], off = i => stateOf(i) !== 'ready', style = () => S.prefs.main?.style || '', home = () => S.prefs.main?.home || '';
const today = () => iso(new Date()), pieces = ids => sortItems((ids || []).map(i => S.items[i]).filter(Boolean));
const img = it => garment(it); // drawings everywhere; the real photo shows only on the piece's own page
const pic = it => `<span class="pic">${img(it)}</span>`, thumb = it => `<span class="thumb">${img(it)}</span>`;
const STAG = { order: 'On order', wish: 'Shopping list', new: 'New' };
const dropPhoto = id => { if (id && assets) assets.delete(id).catch(() => {}); };
const toastEl = $('toast'); let toastT, toastAt = 0;
const quiet = () => { if (Date.now() - toastAt > 800 && !toastEl.querySelector('button')) toastEl.hidden = true; };
const seatToast = () => { const head = S.dlg && dlg.querySelector('.dhead'); if (head) head.after(toastEl); else document.body.append(toastEl); toastEl.classList.toggle('indlg', !!head); };
function toast(msg, undo) {
  toastAt = Date.now(); const t = toastEl; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`; t.hidden = false;
  seatToast();
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 8000 : 5000);
}
const ERR = {
  not_granted: 'Claude was not allowed for this page. Reload and choose Allow to get suggestions. You can still pick outfits yourself.',
  sampling_disabled: 'Claude is not available on this account right now. You can still pick outfits yourself.',
  rate_limited: 'You have reached your Claude limit for now. Try again later, or choose the pieces yourself.',
  session_expired: 'Your Claude sign-in has expired. Sign in again, then retry.',
  images_unavailable: 'Claude can’t look at photos in this view.', empty_completion: 'Claude had no answer. Try again with different plans.', prompt_too_large: 'That is too much text at once. Paste a shorter part.', image_rejected: 'Claude could not read these photos.',
  quota_or_state: 'Photo storage is full. Remove some photos, then try again.', quota_exceeded: 'Photo storage is full. Remove some photos, then try again.', invalid_json: 'Claude’s answer came back incomplete. Try again.', refused: 'Claude could not answer that. Change your plans text and try again.'
};
const say = e => ERR[e?.code] || (e?.msg) || 'Claude could not be reached. Try again.';
// One job per key at a time. Resolves true only if it finished.
async function work(key, text, fn) {
  if (S.jobs[key]) return false; const ctl = new AbortController(); S.jobs[key] = { text, ctl }; delete S.errs[key]; render(); syncDlg();
  try { await fn(ctl.signal, l => { S.jobs[key].text = l; render(); syncDlg(); }); return true; }
  catch (e) { if (e?.code !== 'cancelled') { S.errs[key] = say(e); if (!e?.code && !e?.msg) console.error(e); } return false; }
  finally { delete S.jobs[key]; render(); syncDlg(); }
}
const busyHtml = key => S.jobs[key] ? `<div class="busy" role="status"><span>${esc(S.jobs[key].text)}</span><button type="button" class="link" data-a="stop" data-id="${key}">Stop</button></div>` : '';
const errHtml = key => S.errs[key] ? `<p class="note bad" role="alert">${esc(S.errs[key])}</p>` : '';
const syncDlg = () => { if (['paste', 'opinion'].includes(S.dlg?.name)) drawDlg(); };

/* ---------- Claude ---------- */
const WXK = 'outfit-wx2', FRESH = 6 * 36e5;
try { S.wx = JSON.parse(localStorage.getItem(WXK) || '{}') || {}; } catch {}
const saveWx = () => { for (const d in S.wx) if (d < today()) delete S.wx[d]; try { localStorage.setItem(WXK, JSON.stringify(S.wx)); } catch {} };
async function getWeather(place, from, to, signal) { // only place and dates leave in this prompt: it may search the web
  if (!sample || !limits.webSearch || !place) return null;
  const r = await sample.json(`Find the weather forecast for ${place} from ${from} to ${to} (today is ${today()}). For dates too far ahead to forecast, give what is typical there at that time of year and set "typical" to true. Fahrenheit. Reply with only JSON: {"days":[{"date":"YYYY-MM-DD","hi":61,"lo":48,"rain":20,"sky":"Cloudy, breezy","typical":false}],"source":"https://..."} with one entry per date. "rain" is percent chance. "source" is the page you used, or "".`, { webSearch: true, signal });
  const out = {};
  for (const d of r?.days || []) if (/^\d{4}-\d\d-\d\d$/.test(d.date) && Number.isFinite(+d.hi) && Number.isFinite(+d.lo)) out[d.date] = { hi: Math.round(+d.hi), lo: Math.round(+d.lo), rain: clampInt(d.rain, 0, 100, 0), sky: clip(d.sky, 60), typical: !!d.typical, source: /^https:\/\//.test(r.source) ? r.source : '', place };
  return Object.keys(out).length ? out : null;
}
const wxText = w => w ? `high ${w.hi}°F, low ${w.lo}°F, ${w.rain}% chance of rain${w.sky ? ', ' + w.sky : ''}${w.typical ? ' (typical, not a forecast)' : ''}` : 'unknown';
// Pages can't read a phone's location, so a day's place is the trip that covers it, or the saved city.
const tripOn = d => Object.values(S.trips).find(t => t.dest && d >= t.start && d <= t.end), placeFor = d => tripOn(d)?.dest || home();
const wxFor = d => { const w = S.wx[d]; return w && (w.manual || w.place === placeFor(d)) ? w : null; };
const wxStale = d => { const w = wxFor(d); return !w || (!w.manual && Date.now() - w.at > FRESH); };
async function dayWeather(signal, d = S.date) { // fetches every day this week spent in the same place as d
  const place = placeFor(d), days = range(today(), addDays(today(), 6)).filter(x => placeFor(x) === place);
  const w = await getWeather(place, days[0], days[days.length - 1], signal);
  if (!w) throw { msg: `No forecast found for ${place}. Check the city name, or enter the temperatures yourself.` };
  for (const x of days) if (w[x] && !S.wx[x]?.manual) S.wx[x] = { ...w[x], at: Date.now() };
  saveWx();
}
const wxTried = {}; // place -> when it was last fetched without being asked, so a failure is not retried over and over
function autoWeather() {
  const d = S.date, p = S.ready && S.view === 'today' && !document.hidden && placeFor(d);
  if (!p || S.dlg || !sample || !limits.webSearch || S.jobs.wx || S.jobs['suggest-' + d] || span(today(), d) > 6 || !wxStale(d) || Date.now() - (wxTried[p] || 0) < 36e5) return;
  wxTried[p] = Date.now(); work('wx', 'Checking the weather…', sig => dayWeather(sig, d).catch(e => { if (e?.code === 'not_granted') for (const x of [p, home()]) wxTried[x] = Infinity; }));
}

/* ---------- shopping ---------- */
let shopLine = Promise.resolve(); // one shop search at a time, so tapping Replace down the list doesn't send them all at once
const FIND = '{"name":"brand and model","shop":"","price":98,"link":"https://...","colorName":"navy","color":"#1f2d52","why":"under 15 words"}';
const SHOPRULES = 'Search the web. Only list things on sale new right now in US shops, each with the address of its own product page exactly as the search showed it. Never make up a product, price or link: use "" or null for what you could not see. Prefer the maker’s own shop.';
// A new wish starts as the person's own words, a picture or both. Claude turns that into a piece it can draw, and a plain description to search with.
// The picture goes only to this step, which doesn't search the web.
const NONAME = 'Like my picture', wishPics = new Map();
async function readWish(id, signal, step) {
  const i = S.items[id], text = i.ask || (i.name === NONAME ? '' : i.name); let pic = wishPics.get(id);
  step(i.photo || pic ? 'Looking at your picture…' : 'Reading your description…');
  if (!pic && i.photo) try { const r = await fetch('/_blob/' + i.photo); if (r.ok) pic = await r.blob(); } catch {}
  const read = withPic => sample.json(`Someone wants to buy a piece of clothing${withPic ? ' like the one in this picture' : ''}. Work out what to shop for.
${text ? `In their words: ${text}` : ''}${withPic && text ? '\nWhere their words and the picture differ, their words win: they may want the same thing in another color or fabric.' : ''}
- ${withPic ? 'Describe only the piece, never the person. If the picture shows several pieces, choose the one their words point to, or else the most prominent. ' : ''}If there is no piece of clothing, shoes, bag or accessory to go on, reply {"name":""}.
- "name" is specific and short, like "Olive waxed jacket". Include a brand only if it is named or plainly visible.
- "look" is under 40 words for searching shops: type, cut, fabric, color and the details that matter, with nothing personal.
- "budget" is the most they want to pay, as a number, or null. "size" is a size they gave, or "".
- ${FIELDS}
- ${ARTSPEC}
Reply with only JSON: {"name":"","look":"","budget":null,"size":"","cat":"layer","colorName":"olive","color":"#5d6040","color2":"","pattern":"solid","warmth":2,"dressiness":1,"art":{"parts":["buttons"]}}`, { ...(withPic ? { images: [pic] } : {}), signal, cache: false });
  let r; try { r = await read(!!(pic && limits.images)); } catch (e) { if (!text || !pic || !['refused', 'image_rejected'].includes(e?.code)) throw e; r = await read(false); }
  const it = cleanItem({ ...r, notes: '', price: null }); if (!it) throw { msg: 'Claude couldn’t tell what to look for. Tap Edit, give it a clearer name, then try again.' };
  const { state, notes, price, ...d } = it, art = cleanArt(r.art), budget = Number(r.budget), size = normSize(S.items[id]?.size || r.size);
  if (signal.aborted) throw { code: 'cancelled' };
  if (await patch('items', id, { ...d, look: clip(r.look, 400), unread: false, ...(art ? { art } : {}), ...(budget > 0 && budget < 1e5 ? { budget } : {}), ...(size ? { size } : {}) })) wishPics.delete(id);
}
async function addWish(text, size, pic) {
  const id = uid(), d = cleanItem({ name: text ? text.split(/[\n.;]/)[0].trim().slice(0, 60) || text.slice(0, 60) : NONAME });
  if (pic) wishPics.set(id, pic); closeDlg(); goShop(); S.more[id] = true; S.pane[id] = 'similar';
  if (!await put('items', id, { ...d, state: 'wish', price: null, ask: text, unread: true, ...(size ? { size } : {}), at: Date.now() })) return;
  after(() => main.querySelector(`[data-a=shop-open][data-id="${id}"]`)?.closest('article').scrollIntoView({ block: 'start' }));
  if (pic && assets) upload(pic).then(async photo => { if (!await patch('items', id, { photo })) dropPhoto(photo); }).catch(() => toast('Your picture couldn’t be saved with the piece, but Claude can still use it now.'));
  if (sample && limits.webSearch) shopFor(id, 'similar'); else toast('Added to your shopping list.');
}
function shopFor(id, mode) {
  return work('shop-' + id, 'Waiting for the search before it…', async (signal, step) => {
    const before = shopLine; let free; shopLine = new Promise(r => free = r);
    try {
      await Promise.race([before, new Promise((_, no) => signal.addEventListener('abort', () => no({ code: 'cancelled' })))]);
      if (S.items[id]?.unread && entry(id)?.want) await readWish(id, signal, step);
      const e = entry(id); if (!e) return; const i = e.item, why = e.want ? '' : whyOf(i), size = sizeOf(e), had = [...Object.values(e.got || {}).flatMap(g => g.list), ...(e.no || [])].map(f => f.name).join('; '), shops = [...(e.got?.same?.list || []), ...(e.no || []).filter(f => f.k === 'same')].map(f => f.shop || siteOf(f.link)).filter(Boolean).join('; ');
      // Search terms can reach outside search engines, so these prompts hold the piece itself and nothing else about the closet.
      const about = `The piece: ${[i.name, /not chosen/.test(i.colorName) ? 'any color' : i.colorName || i.color, CATS[i.cat], PATTERN[i.pattern], WARM[i.warmth], DRESS[i.dressiness], i.price && 'cost ' + money(i.price)].filter(Boolean).join(', ')}.${i.look ? ` In detail: ${i.look}` : ''}${i.budget ? ` It must cost no more than ${money(i.budget)}.` : ''}${why ? ` It needs replacing because: ${why}.${i.why === 'small' ? ' A larger size is wanted, so check that bigger sizes are offered.' : i.why === 'big' ? ' A smaller size is wanted.' : ''}` : ''}${size ? ` Size wanted: ${size}.` : ''}`;
      const tidy = l => (Array.isArray(l) ? l : []).map(cleanFind).filter(Boolean).slice(0, 3), save = sets => addFinds(id, sets), none = msg => { throw { msg }; };
      if (mode === 'same') {
        step('Looking for the same one… this can take a minute.');
        const r = await sample.json(`${e.want ? 'Find where to buy' : 'Find a replacement for'} a piece of clothing. ${about}\n${SHOPRULES}\nFirst look for the very same piece: same brand, model and color. Put up to 3 places that sell it in "same". If it is no longer sold, or not in that color, leave "same" empty and put 3 pieces that are close in look, feel and price in "similar". ${shops ? `Shops already seen, so leave these out: ${shops}. ` : ''}Reply with only JSON: {"same":[${FIND}],"similar":[]}`, { webSearch: true, signal });
        const same = tidy(r?.same), similar = tidy(r?.similar); const n = await save({ same, ...(similar.length ? { similar } : {}) }); if (!same.length && similar.length) delete S.pane[id]; if (!n && shops) none('No other shops turned up.');
      } else if (mode === 'similar') {
        step('Looking for similar pieces… this can take a minute.');
        const list = tidy((await sample.json(`${i.ask !== undefined ? 'Find 3 pieces to buy that match this description closely, from different brands.' : 'Find 3 alternatives to a piece of clothing, close to it in look, feel and price, from different brands.'} ${about}\n${SHOPRULES}${had ? `\nAlready seen, so leave these out: ${had}.` : ''}\nReply with only JSON: {"finds":[${FIND}]}`, { webSearch: true, signal }))?.finds);
        if (!list.length) none('Nothing similar turned up. Try again, or look in New ideas.'); if (!await save({ similar: list })) none('Nothing turned up that you haven’t already seen.');
      } else {
        step('Thinking about what would suit your closet…');
        const ideas = await sample.json(`Someone is ${e.want ? 'thinking of buying' : 'replacing'} a piece of clothing and wants a different idea, not the same again. ${about}${had ? ` Already seen: ${had}.` : ''}\nTheir style notes: ${style() || 'none'}\nTheir closet:\n${catalog(wearable()).text}\n\nThink of 3 different pieces to buy that would do the same job, go with what they own and add something they don't have. Reply with only JSON: {"ideas":[{"look":"a generic description to search shops for, with no personal details","why":"under 15 words, naming what it goes with"}]}`, { signal, cache: false });
        const l = (ideas?.ideas || []).map(x => ({ look: clip(x?.look, 120), why: clip(x?.why, 160) })).filter(x => x.look).slice(0, 3); if (!l.length) throw { code: 'invalid_json' };
        step('Finding those in shops… this can take a minute.');
        const r = await sample.json(`Find one real product for each of these ${l.length} descriptions.${size ? ` Size wanted: ${size}.` : ''}\n${l.map((x, n) => `${n + 1}. ${x.look}`).join('\n')}\n${SHOPRULES}\nReply with only JSON: {"finds":[{"n":1,${FIND.slice(1)}]}`, { webSearch: true, signal });
        const list = tidy((Array.isArray(r?.finds) ? r.finds : []).map(f => ({ ...f, why: l[f?.n - 1]?.why || f?.why }))); if (!list.length) none('Nothing turned up in shops. Try again.'); if (!await save({ fresh: list })) none('Nothing turned up that you haven’t already seen.');
      }
    } finally { before.then(free); }
  });
}

/* ---------- an opinion before buying ---------- */
// Lives in S.op while the page is open. Nothing is stored unless the piece is added to the shopping list.
const VERDICT = { yes: 'Yes, it works', maybe: 'Maybe', no: 'I’d skip it' };
const opNew = o => ({ ...o.item, id: 'new', state: 'new' }), opList = (o, f) => [opNew(o), ...pieces(f.items)];
async function getOpinion() {
  const o = S.op, list = own().filter(i => ['ready', 'order'].includes(stateOf(i))), going = Object.values(S.shop).map(e => e.item); if (!o) return;
  const ok = await work('opinion', 'Checking it against your closet… this can take up to a minute.', async signal => {
    const c = catalog(list), r = await sample.json(`Give an honest opinion: should this person buy the piece in the picture? Judge how well it works with the clothes they already own.
${o.text ? `What they said about it: ${o.text}\n` : ''}${style() ? 'Their style notes: ' + style() + '\n' : ''}
- Judge only the piece, never a person in the picture. If the picture shows several pieces, choose the one their words point to, or else the most prominent. If there is no clothing, shoes, bag or accessory to judge, reply {"name":""}.
- "verdict" is "yes" when it goes with plenty they own and adds something, "maybe" when it depends on something you can name, "no" when it clashes, repeats what they have or would rarely be worn. Don't flatter: a "no" is as useful as a "yes".
- "why" is two or three short, plain sentences to them as "you". Name the pieces it goes with or fights with, by name and never by key, and anything it repeats. Say nothing about fit or quality that a picture can't show.
- "similar" is the keys of up to three pieces they own that do the same job. Use [] if none.
- "outfits" is two or three complete outfits, clearly different from each other, that use this piece with pieces from their closet. Put only the closet keys in "items": the new piece is added for you, so don't include another piece that does its job. Give the best ones you can even when the verdict is "no". There is no particular day, so pick layers for the season the piece suits.
- "name" is specific and short. Include a brand only if their words give it or it is plainly visible. "look" is under 40 words for searching shops: type, cut, fabric, color and the details that matter, with nothing personal.
- ${FIELDS}
- ${ARTSPEC}

${RULES}

Closet (key | name | type | color | warmth | dressiness | notes):
${c.text}
${going.length ? `\nThey are looking for replacements for these, so a piece that could take the place of one is worth more to them:\n${going.map(i => `${label(i)} (${CATS[i.cat]})`).join('\n')}\n` : ''}
Reply with only JSON: {"name":"","look":"","cat":"layer","colorName":"olive","color":"#5d6040","color2":"","pattern":"solid","warmth":2,"dressiness":1,"art":{"parts":["buttons"]},"verdict":"yes","why":"","similar":["c1"],"outfits":[{"name":"two to four plain words","items":["c1","c2"],"why":"one short sentence"}]}`, { images: [o.blob], signal, cache: false });
    const it = cleanItem({ ...r, notes: '', price: null }); if (!it) throw { msg: 'Claude couldn’t find a piece of clothing in that picture. Try a clearer one.' };
    const { state, notes, price, ...d } = it, art = cleanArt(r.art), outfits = uniqOutfits((Array.isArray(r.outfits) ? r.outfits : []).map(f => ({ name: clip(f?.name, 50) || 'Outfit', why: clip(f?.why, 240), items: c.ids(f?.items) }))).slice(0, 3);
    if (!VERDICT[r.verdict] || !clip(r.why, 600)) throw { code: 'invalid_json' };
    if (S.op === o) Object.assign(o, { item: { ...d, ...(art ? { art } : {}), look: clip(r.look, 400) }, verdict: r.verdict, why: clip(r.why, 600), similar: c.ids(r.similar).slice(0, 3), outfits });
  });
  if (!ok || S.op !== o) return; if (S.dlg?.name === 'opinion') dlg.scrollTop = 0; else toast(`Your opinion on the ${o.item.name} is ready. Tap Get an opinion to read it.`);
  o.drawing = true; syncDlg(); // the standard drawing shows until this one is made from the picture
  try { const draw = await drawPiece(o.item, o.blob); o.item.draw = draw; if (o.saved && S.items[o.saved] && !S.items[o.saved].draw) patch('items', o.saved, { draw }); } catch (e) { console.warn('opinion not drawn', e?.code || e); }
  o.drawing = false; if (S.op === o) syncDlg();
}
function takeOpinion(file) {
  const D = S.dlg, text = clip($('opText')?.value, 400); if (D?.name !== 'opinion') return;
  shrink(file).then(blob => { if (S.dlg !== D) return; if (S.op?.url) URL.revokeObjectURL(S.op.url); D.fresh = false; S.op = { blob, url: URL.createObjectURL(blob), text }; delete S.errs.opinion; drawDlg(); dlg.scrollTop = 0; getOpinion(); }).catch(() => toast('That picture couldn’t be opened. Try another one.'));
}
async function keepOpinion() { // the piece goes on the shopping list with its picture and drawing
  const o = S.op, id = uid(); if (!o?.item || S.items[o.saved]) return; o.saved = id;
  if (!await put('items', id, { ...o.item, state: 'wish', price: null, notes: '', at: Date.now() })) { o.saved = ''; return syncDlg(); }
  syncDlg(); toast('Added to your shopping list.', () => { del('items', id); o.saved = ''; syncDlg(); });
  if (assets) upload(o.blob).then(async photo => { if (!S.items[id] || !await patch('items', id, { photo })) dropPhoto(photo); }).catch(() => toast('It’s on your list, but its picture couldn’t be saved.'));
}

const RULES = `Rules for outfits:
- Use only the keys listed. Never invent a piece.
- Each outfit is complete: a top and bottom, or a dress or suit, plus shoes and a belt if it suits. Add a layer when the low is under 62°F or rain is likely. Add at most two accessories or bags when they help.
- Read the notes and follow them. "Wear open" means that piece only works unbuttoned over a top. Tattered or worn pieces are for casual days at home, not for work, dinner or dressy plans.
- A sweater, overshirt or jacket goes over a tee or shirt. Avoid putting two plaids together.
- Match dressiness to the plan and warmth to the weather. Combine colors deliberately.`;
const LAZYRULES = `
This is a lazy day spent at home, so these come before the rules above:
- Comfort first: soft, loose, easy pieces such as sweatshirts, hoodies, tees, joggers, drawstring or athletic shorts and cozy knits. No belts, stiff shirts, blazers or anything dressy.
- Leave out shoes, bags, hats and outdoor layers. Socks are fine. An outfit is complete with just a top and a bottom.
- Tattered or worn pieces are welcome. Save the nicest pieces for going out.
- Dress for being indoors, with a warm knit or hoodie when it is cold out.
- If their note about the day mentions going out, even briefly, add easy shoes and whatever layer the weather needs.`;
let touched = 0; for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, () => touched = Date.now(), { passive: true, capture: true });
const typing = e => !!e?.matches?.('textarea, input:not([type=checkbox]):not([type=color]):not([type=file])');
const sugKey = o => o.k || o.name, ideasFor = d => (S.ideas[d]?.list || []).filter(o => o.items?.length && o.items.every(has));
// `past` keeps what was offered for a day and then replaced, so the day can be looked back on.
const setIdeas = (d, list, gone = []) => put('ideas', d, { list, past: uniqOutfits([...gone.filter(o => o?.items?.length).map(o => ({ k: sugKey(o) || uid(), name: o.name || 'Outfit', why: o.why || '', items: o.items })), ...(S.ideas[d]?.past || [])]).slice(0, 40) });
async function suggest() {
  const began = Date.now(), d = S.date, list = wearable(), old = ideasFor(d), occ = S.occ, plan = clip(S.plan, 400);
  const ok = await work('suggest-' + d, 'Putting outfits together…', async (signal, step) => {
    if (placeFor(d) && wxStale(d) && d >= today() && span(today(), d) < 7) { step('Checking the weather…'); try { await dayWeather(signal, d); } catch (e) { if (e?.code === 'cancelled' || e?.code === 'not_granted') throw e; } }
    step('Putting outfits together… this can take up to a minute.');
    const c = catalog(list, wearNotes(S.days, S.trips, d)), names = ids => ids.map(i => c.key.get(i)).filter(Boolean).join('+');
    const recent = Object.entries(S.days).filter(([k]) => k !== d && Math.abs(span(k, d)) <= 10).map(([k, v]) => `${k}: ${names(v.items || [])}`).filter(l => !l.endsWith(': ')).join('\n');
    const had = [...old, ...(S.ideas[d]?.past || []).slice(0, 12)], avoid = had.map(o => names(o.items)).join('\n');
    const note = wearNotes(S.days, S.trips, d), choices = Math.random() < FAVEODDS ? faveChoices(S.faves, S.days, d, new Set(list.map(i => i.id)), i => note(S.items[i]).includes('give it a rest'), new Set([...had, S.days[d]].filter(Boolean).map(o => outfitKey(o.items)))) : [];
    const loved = Object.values(S.faves).filter(f => f.items?.every(has)).slice(-8).map(f => names(f.items)).filter(x => x.includes('+'));
    const r = await sample.json(`Suggest three different outfits from this person's own closet for ${fmt(d)}.
Plan: ${occ}${plan ? '. ' + plan : ''}
Weather: ${wxText(wxFor(d))}
${style() ? 'Their style notes: ' + style() + '\n' : ''}
${RULES}${occ === LAZY ? LAZYRULES : ''}
- Make the three clearly different from each other, and don't repeat a whole outfit worn or planned within ten days.
- Leave out pieces marked "give it a rest" unless nothing else suits. Between pieces that suit equally well, choose the one not worn for longest.

Closet (key | name | type | color | warmth | dressiness | notes | nearest wear):
${c.text}

Worn or planned nearby:
${recent || 'none'}
${avoid ? 'Already suggested, so do something else:\n' + avoid + '\n' : ''}${choices.length ? `Favorites of theirs to bring back. Make one of the three exactly one of these, whichever suits the weather and plan best, and give its key as "fav". If none suits, leave them all out:\n${choices.map((f, n) => `f${n + 1}: ${f.name} = ${names(f.items)}`).join('\n')}\n` : loved.length ? `Outfits they love, as a guide to their taste. Don't repeat them this time:\n${loved.join('\n')}\n` : ''}
Reply with only JSON: [{"name":"two to four plain words","items":["c1","c2"],"why":"one short sentence on why it suits the day"${choices.length ? ',"fav":""' : ''}}]`, { signal, cache: false });
    const back = o => choices[/^f[1-4]$/.test(o?.fav) ? o.fav[1] - 1 : -1]; // a favorite comes back exactly as it was saved
    const out = (Array.isArray(r) ? r : r?.outfits || []).map(o => ({ k: uid(), name: back(o)?.name || clip(o?.name, 50) || 'Outfit', why: clip(o?.why, 240), items: back(o)?.items || c.ids(o?.items).filter(has) })).filter(o => o.items.length > 1).slice(0, 3);
    if (!out.length) throw { msg: list.length < 4 ? 'There are too few pieces ready to make an outfit. Add more clothes first.' : 'No complete outfit came back. Try again, or change the plan.' };
    setIdeas(d, uniqOutfits(out), old); for (const o of out) { const k = outfitKey(o.items); if (S.faves[k]) patch('faves', k, { seen: Date.now() }); }
  });
  if (ok && S.view === 'today' && S.date === d && !S.dlg && touched <= began && !typing(document.activeElement)) after(() => { const s = main.querySelector('.sugs'); if (s) { s.scrollLeft = 0; s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'start' }); } });
}
const BAG = { personal: 'one small personal-item bag', carry: 'one carry-on', checked: 'one checked suitcase', car: 'a car, so space is not tight' };
function restorePlan(id) { // swaps the two plans, so nothing is lost either way; things added by hand stay
  const t = S.trips[id], p = t?.prev; if (!p) return; const cur = { days: t.days, travel: t.travel || [], extras: t.extras || [], gaps: t.gaps || [] };
  patch('trips', id, { ...p, extras: [...p.extras, ...cur.extras.filter(e => e.mine && !p.extras.some(u => u.id === e.id))], prev: cur });
}
async function planTrip(id) {
  const t = S.trips[id], c = catalog(tripReady(t)), dates = range(t.start, t.end); let undo = null;
  const ok = await work('trip-' + id, 'Checking the weather there…', async (signal, step) => {
    let wx = null;
    try { wx = await getWeather(t.dest, t.start, t.end, signal); } catch (e) { if (e?.code === 'cancelled' || e?.code === 'not_granted') throw e; }
    step('Choosing outfits and packing your bag… this can take a couple of minutes.');
    const r = await sample.json(`Plan what this person wears and packs for a trip, from their own closet.
Trip: ${t.dest}, ${t.start} to ${t.end} (${dates.length} days).
Plans: ${t.plans || 'not given, assume relaxed sightseeing'}
Bag: ${BAG[t.bag] || BAG.carry}. Laundry on the trip: ${t.laundry ? 'yes' : 'no'}.
Weather:
${wx ? dates.map(d => `${d}: ${wxText(wx[d])}`).join('\n') : 'No forecast available. Use what is typical there at that time of year.'}
${style() ? 'Their style notes: ' + style() : ''}

${RULES}
- Pack light: build a small set of pieces that recombine. Rewear bottoms, layers and shoes. Two pairs of shoes at most unless an activity needs a third. Don't rewear a top two days running.
- "travel" is what they wear on the way there, ideally the bulkiest layer and shoes, and it can be the first day's outfit.
- "extras" are things not in the closet list: counts of socks and underwear, sleepwear, toiletries, chargers, documents and anything the plans need. Leave out anything already chosen from the closet. "group" is one of ${GROUPS.join(', ')}.
- "gaps" are up to four things the trip calls for that the closet lacks. Use [] if none.

Closet (key | name | type | color | warmth | dressiness | notes):
${c.text || '(empty)'}

Reply with only JSON: {"travel":["c1"],"days":[{"date":"YYYY-MM-DD","plan":"three to six words","items":["c1","c2"],"note":"optional short tip"}],"extras":[{"name":"Socks","qty":5,"group":"Basics"}],"gaps":["Rain shell"]}. Include every date.`, { signal, cache: false });
    const byDate = Object.fromEntries((r?.days || []).map(d => [d?.date, d])), mine = (S.trips[id]?.extras || []).filter(e => e.mine), seen = new Set(mine.map(e => e.id));
    const extras = (r?.extras || []).map(e => ({ id: 'x-' + slug(e?.name), name: clip(e?.name, 80), qty: clampInt(e?.qty, 1, 99, 1), group: GROUPS.includes(e?.group) ? e.group : 'Other' })).filter(e => e.name && !seen.has(e.id) && seen.add(e.id));
    const cur = S.trips[id]; if (!cur) return; if (cur.start !== t.start || cur.end !== t.end) throw { msg: 'The dates changed while this was being planned. Plan it again.' };
    if (cur.planned) undo = { days: cur.days, travel: cur.travel || [], extras: cur.extras || [], gaps: cur.gaps || [] };
    if (!extras.length && !Object.keys(byDate).length) throw { msg: 'No plan came back. Try again.' };
    patch('trips', id, { days: dates.map(d => ({ date: d, plan: clip(byDate[d]?.plan, 80), note: clip(byDate[d]?.note, 200), items: c.ids(byDate[d]?.items), wx: wx?.[d] || null })), travel: c.ids(r.travel), extras: [...extras, ...mine], gaps: (r.gaps || []).map(g => clip(g, 80)).filter(Boolean).slice(0, 4), planned: Date.now(), prev: undo });
  });
  if (ok) { if (undo) toast('New plan made. Your last one is kept.', () => restorePlan(id)); else if (S.view !== 'trip') toast(`Your ${t.dest} plan is ready.`); }
}

/* ---------- drawing a piece from its own photo ---------- */
// A piece saved with a new photo carries `redraw` until Claude has drawn it, so a closed page picks up where it stopped. The standard drawing shows meanwhile.
let drawing = '', drawHold = false; const drawTries = {}, drawAsked = new Set();
const canDraw = () => !!(sample && limits.images && assets), toDraw = () => all().filter(i => i.redraw && i.photo && i.state !== 'wish').sort((a, b) => (b.at || 0) - (a.at || 0));
const drawMsg = i => !i?.redraw || !i.photo || i.state === 'wish' || !canDraw() ? '' : drawing === i.id ? '<div class="busy" role="status"><span>Drawing this one from your photo…</span></div>' : drawHold ? `<p class="note">The drawing from your photo isn’t done yet. <button type="button" class="link" data-a="redraw" data-id="${i.id}">Try now</button></p>` : '<div class="busy" role="status"><span>Waiting to be drawn from your photo…</span></div>';
function showDraw(id) { render(); if (S.dlg?.name === 'item' && S.dlg.arg.id === id) { itemRows(); $('drawMsg').innerHTML = drawMsg(S.items[id]); $('redrawBtn').hidden = !!S.items[id]?.redraw; } }
const raster = (svg, size = 640) => new Promise((ok, no) => { // the drawing as a picture, so Claude can look at what it made
  const im = new Image(), url = URL.createObjectURL(new Blob([svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `)], { type: 'image/svg+xml' })), end = f => v => { URL.revokeObjectURL(url); f(v); };
  im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#bcd5ff'; g.fillRect(0, 0, size, size); g.drawImage(im, 0, 0, size, size); c.toBlob(b => b ? end(ok)(b) : end(no)(new Error('blob')), 'image/jpeg', .9); }; im.onerror = () => end(no)(new Error('svg')); im.src = url;
});
async function drawPiece(i, shot, signal = new AbortController().signal) { // two looks at the photo: one to draw it, one to compare the drawing with it and put it right
  let photo = shot; if (!photo) { const res = await fetch('/_blob/' + i.photo); if (!res.ok) throw { code: res.status === 404 ? 'image_rejected' : 'unavailable' }; photo = await res.blob(); }
  const opt = { signal, cache: false, modelTier: 'complex' };
  const what = `${i.name}${i.colorName ? ', ' + i.colorName : ''} (${CATS[i.cat]}${i.pattern && i.pattern !== 'solid' ? ', ' + PATTERN[i.pattern] : ''}). "main" is ${i.color}.`, ask = 'Reply with only JSON: {"layers":[{"d":"M9 23...Z","f":"main"},{"d":"M20 30L40 50","s":"deep","w":1,"dash":true}]}';
  const first = await sample.json(`Draw this exact piece of clothing for a closet app, from its photo: ${what} Draw only that piece, not a generic one of its kind.
${DRAWRULES}
Before drawing, look for what sets this piece apart: its proportions, collar or opening, panels and seams, pockets, fastenings, sole and toe shape, logos and where they sit, lining, contrast stitching, second colors.
The standard drawing for this kind of piece is below, for size and place. Change every part of it that differs from the photo, and add what is missing:
${JSON.stringify(startDraw(i)).slice(0, 5000)}
${ask}`, { ...opt, images: [photo] });
  let draw = cleanDraw(first?.layers || first); if (!draw) throw { code: 'invalid_json' };
  if ((limits.images.maxCount || 1) > 1) try {
    const look = await raster(garment({ ...i, draw })), again = await sample.json(`The first picture is the photo of a piece of clothing: ${what} The second is a drawing of it for a closet app. Compare them closely: silhouette and proportions first, then each part's place and size, then colors, then missing or wrong details, and lines that stick out or don't meet.
If someone who owns it would know it at a glance and nothing is off, reply {"good":true}. Otherwise put it right and send the whole drawing again.
${DRAWRULES}
The drawing's layers now:
${JSON.stringify(draw)}
${ask}, or {"good":true}`, { ...opt, images: [photo, look] });
    draw = cleanDraw(again?.layers) || draw;
  } catch (e) { console.warn('drawing not compared', e?.code || e); } // the first drawing is still made from the photo
  return draw;
}
async function drawNext() {
  if (drawing || drawHold || !S.ready || !canDraw()) return; const i = toDraw()[0]; if (!i) return; const id = i.id, prev = i.draw || null; drawing = id; showDraw(id);
  try {
    const draw = await drawPiece(i), now = S.items[id];
    if (now && now.photo === i.photo && now.cat === i.cat && now.pattern === i.pattern && now.redraw && await patch('items', id, { draw, redraw: false }) && drawAsked.delete(id)) toast('Redrawn from your photo.', () => { patch('items', id, { draw: prev }); showDraw(id); });
  } catch (e) {
    if (['refused', 'image_rejected'].includes(e?.code) || ['invalid_json', 'truncated'].includes(e?.code) && (drawTries[id] = (drawTries[id] || 0) + 1) > 1) { delete drawTries[id]; await patch('items', id, { redraw: false }); if (drawAsked.delete(id)) toast('Claude couldn’t draw this one from its photo, so the drawing stays as it was. A clearer photo may help.'); }
    else if (!['invalid_json', 'truncated'].includes(e?.code)) { drawHold = true; if (drawAsked.delete(id)) toast(say(e)); if (!e?.code) console.error(e); } // a limit or a lost connection: it waits for the next visit
  }
  drawing = ''; showDraw(id); drawNext();
}

/* ---------- adding clothes ---------- */
async function shrink(src, box, max = 1100) {
  const bmp = await createImageBitmap(src), b = box ? cropBox(box, bmp.width, bmp.height) : null, [x, y, w, h] = b || [0, 0, bmp.width, bmp.height];
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, x, y, w, h, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, no) => c.toBlob(v => v ? ok(v) : no(new Error('blob')), 'image/jpeg', .84));
}
const upload = async (blob, box) => (await assets.upload(await shrink(blob, box, 800))).id;
const FIELDS = `"cat" is one of ${Object.keys(CATS).join(', ')} (top = button-up shirts and other tops; tee = t-shirts and henleys; knit = sweaters, sweatshirts, hoodies; layer = jackets, overshirts, blazers, vests; basic = underwear, socks, sleepwear; active = swim and sport). "pattern" is one of ${Object.keys(PATTERN).join(', ')}; "color2" is the second color of a pattern as hex, or "". "warmth" and "dressiness" are 1, 2 or 3 (light to warm; casual to dressy). "color" is a hex value, "colorName" is plain words.`;
const fromCamera = new WeakSet(); // pictures taken on the spot: the piece is in their hands, so an ordered match has arrived
async function addPhotos(files, camera) {
  files = [...files]; if (!files.length || !canSave()) return; if (camera) files.forEach(f => fromCamera.add(f));
  toast(camera ? 'Looking at your picture…' : `Getting ${files.length} photo${files.length > 1 ? 's' : ''} ready…`); await connected;
  if (S.queue && (S.queue.files.length || S.queue.rows.length || S.queue.running)) { S.queue.files.push(...files); S.queue.total += files.length; S.queue.camera = false; if (!S.queue.running) runQueue(); return drawQueue(); }
  S.queue = { files, rows: [], total: files.length, done: 0, added: 0, matched: 0, wished: 0, arrived: 0, bad: 0, stop: false, paused: '', camera: !!camera, last: null };
  runQueue();
}
async function readBatch(q) {
  const batch = q.files.slice(0, Math.max(1, Math.min(4, limits.images?.maxCount || 1))), blobs = [], cam = []; let bad = 0, rows = [];
  for (const f of batch) try { blobs.push(await shrink(f)); cam.push(fromCamera.has(f)); } catch { bad++; }
  if (q.stop) throw { code: 'cancelled' };
  const known = all(), c = catalog(known); q.ctl = new AbortController();
  if (blobs.length && sample && limits.images) try {
    const r = await sample.json(`These are ${blobs.length} photo(s) someone is adding to their digital closet. List the clothes, shoes, bags and accessories in them. Describe only the items, never the person.
- One entry per separate item. If an item appears in several photos, list it once using the clearest photo. In a photo of a full outfit, list each clearly visible piece.
- "photo" is the photo number, starting at 1. "box" is [left, top, right, bottom] around that item in percent of the photo. Ignore things in the background that aren't being shown.
- "own" is false only when the photo is plainly a shop page, ad or product listing.
- If an item is clearly the same as one already in the closet list below, set "match" to its key. Look for matches first, above all among pieces on order. Same brand and type in another color is not a match.
- ${FIELDS}
- "name" is specific and short, like "Navy linen shirt". "notes" holds useful detail such as fabric, or "". "size" is only a size you can read on a label in the photo, or "": never guess it, and leave it out of "notes".
- ${ARTSPEC}
Already in the closet (key | name | type | color | warmth | dressiness | notes):
${known.length ? c.text : 'nothing yet'}
Reply with only a JSON array: [{"photo":1,"box":[10,5,90,60],"name":"","cat":"top","colorName":"navy","color":"#1f2d52","color2":"","pattern":"solid","warmth":1,"dressiness":2,"own":true,"size":"","notes":"","art":{"parts":["buttons"]},"match":""}]. Use [] if there are no clothes.`, { images: blobs, signal: q.ctl.signal, cache: false });
    rows = (Array.isArray(r) ? r : r?.items || []).map(x => ({ id: uid(), it: cleanItem(x), art: cleanArt(x?.art), cam: cam[clampInt(x?.photo, 1, blobs.length, 1) - 1], match: c.ids([x?.match])[0], n: clampInt(x?.photo, 1, blobs.length, 1) - 1, box: x?.box })).filter(x => x.it);
    for (const x of rows) { x.blob = blobs[x.n]; if (rows.filter(y => y.n === x.n).length < 2) x.box = null; } // crop only when one photo shows several pieces
    if (!rows.length) bad = batch.length;
  } catch (e) { if (!['refused', 'image_rejected'].includes(e?.code)) throw e; bad = batch.length; }
  else rows = blobs.map(blob => ({ id: uid(), it: cleanItem({ name: 'New piece', cat: 'top', dressiness: 1 }), blob }));
  q.rows.push(...rows); q.bad += bad; q.files.splice(0, batch.length); q.done += batch.length;
}
async function runQueue() { // each piece leaves the queue only once it is saved, so resuming never repeats one
  const q = S.queue; Object.assign(q, { paused: '', stop: false, running: true }); drawQueue();
  try {
    while ((q.rows.length || q.files.length) && !q.stop) {
      if (!q.rows.length) { await readBatch(q); drawQueue(); continue; }
      const x = q.rows[0], old = x.match && S.items[x.match];
      const come = old && x.cam && ['order', 'wish'].includes(old.state), anew = come && old.ask !== undefined; // its earlier picture was only of something like it
      if (x.blob && assets && (!old?.photo || anew)) x.photo ||= await upload(x.blob, x.box);
      if (old) { // redraw it from the photo unless it was drawn from one before; a new picture of something ordered means it is here
        const here = come, d = { ...(old.art && !anew ? {} : { color: x.it.color, color2: x.it.color2, pattern: x.it.pattern, ...(x.art ? { art: x.art } : {}) }), ...(here ? { state: 'ready', due: '', notes: arrived(old.notes, old.state) } : {}), ...(x.it.size && !old.size ? { size: x.it.size } : {}), ...(x.photo ? { photo: x.photo, redraw: true } : {}) };
        if (anew && old.photo && x.photo) put('trash', uid(), { kind: 'photo', ref: old.id, data: bare(old), at: Date.now() });
        if (Object.keys(d).length && !await patch('items', old.id, d)) throw { code: 'unavailable' }; here ? q.arrived++ : q.matched++; if (old.state === 'wish' && !here) q.wished++; q.last = old.id;
      } else { q.last = x.id; if (!await put('items', x.id, { ...fixState(x.it), ...(x.art ? { art: x.art } : {}), ...(x.photo ? { photo: x.photo, redraw: true } : {}), at: Date.now() })) throw { code: 'unavailable' }; q.added++; reveal(x.it, true); }
      q.rows.shift(); drawQueue();
    }
    if (q.stop) q.paused = 'Stopped.';
  } catch (e) { q.paused = e?.code === 'cancelled' ? 'Stopped.' : ERR[e?.code] || 'The connection dropped.'; }
  q.running = false; drawQueue();
  if (q.camera && !q.paused && q.added + q.matched + q.arrived === 1 && !S.dlg && has(q.last)) { // one piece: show it at once to check
    S.queue = null; drawQueue(); if (location.hash !== '#closet') { location.hash = 'closet'; await pause(150); }
    openDlg('item', { id: q.last }); if (q.arrived) offerOld(q.last); toast(q.added ? canDraw() ? 'Added to your closet. Check the details while Claude draws it.' : 'Added to your closet. Check the details below.' : q.arrived ? 'This was on your list, so it’s now marked ready to wear.' : 'You already have this one in your closet.');
  }
}
function drawQueue() {
  const q = S.queue, el = $('queue'); if (!q) { el.hidden = true; return; }
  const got = [`${q.added} added`, q.arrived && `${q.arrived} marked as arrived`, q.matched && `${q.matched} matched to pieces you had`, q.wished && `${q.wished} still on your shopping list`, q.bad && `${q.bad} photo${q.bad > 1 ? 's' : ''} couldn’t be read`].filter(Boolean).join(', ');
  const msg = !q.running && q.camera && !q.paused && !q.added && !q.matched && !q.arrived ? 'Claude couldn’t make out a piece in that picture. Lay it flat in good light and try again.' : q.running ? q.camera ? 'Looking at your new piece. This can take up to a minute. Keep this page open.' : `Sorting photos, ${q.done} of ${q.total} read. ${got}. Keep this page open.` : q.files.length || q.rows.length ? `${q.paused} ${got}. ${q.files.length ? q.files.length + ' left.' : 'A few pieces left.'}` : `Photos done: ${got}.`;
  el.hidden = false; el.innerHTML = `<div class="row"><span>${esc(msg)}</span><span class="row">${q.running ? '<button class="link" data-a="q-stop">Stop</button>' : (q.files.length || q.rows.length ? '<button class="link" data-a="q-go">Resume</button>' : '') + '<button class="link" data-a="q-close">Close</button>'}</span></div>`;
}
async function addList(text) {
  let found = [], extra = '';
  const ok = await work('paste', 'Reading your list…', async signal => {
    const p = parsePiped(text);
    if (p) { found = p.items; extra = p.extra; }
    else {
      await connected; if (!sample) throw { msg: 'Claude isn’t available here, so use one line per piece: name | category | color | warmth | dressiness | owned.' };
      const parts = ['']; for (const l of text.split('\n').flatMap(l => l.match(/.{1,6000}(?:\s|$)|.{1,6000}/g) || [''])) { if (parts.at(-1).length + l.length > 8000 || parts.at(-1).split('\n').length > 60) parts.push(''); parts[parts.length - 1] += l + '\n'; }
      for (const part of parts) {
        const r = await sample.json(`Turn this text about someone's clothes into a list. One entry per garment, shoe, bag or accessory. "own" is false for things they were only considering buying. ${FIELDS} Infer warmth and dressiness when they aren't stated. "name" is specific and short. Leave out anything that isn't clothing. "size" is the size given for the piece, or "", and stays out of "notes". "state" is one of ready, order (bought, not arrived), replace (doesn't fit, worn out or stained), wish.\nReply with only a JSON array: [{"name":"","cat":"top","colorName":"","color":"#1f2d52","warmth":1,"dressiness":2,"own":true,"state":"ready","size":"M","notes":""}]\n\nText:\n${part}`, { signal, cache: false });
        found.push(...(Array.isArray(r) ? r : r?.items || []).map(cleanItem).filter(Boolean));
      }
    }
    if (!found.length) throw { msg: 'No clothes found in that text. Paste the list itself, one piece per line.' };
  });
  if (!ok) return;
  const fresh = []; for (const f of found) if (!all().some(o => sameItem(o, f)) && !fresh.some(o => sameItem(o, f))) fresh.push(f);
  if (S.dlg?.name === 'paste') closeDlg(); clearFilters(); location.hash = 'closet';
  const before = style(), note = clip(extra, 1500), keep = note && !before.includes(note); if (keep) savePrefs({ style: clip(before ? before + '\n' + note : note, 3000) });
  const ids = fresh.map(() => uid()), dup = found.length - fresh.length, worn = fresh.filter(f => f.state === 'replace').length, done = Promise.all(fresh.map((f, i) => put('items', ids[i], { ...f, ...(f.state === 'replace' ? { state: 'wish' } : {}), at: Date.now() + i })));
  toast('Adding…'); const n = (await done).filter(Boolean).length;
  toast(`${n} added${dup ? `, ${dup} already there` : ''}.${worn ? ` ${worn} that need${worn > 1 ? '' : 's'} replacing went to your shopping list.` : ''}${keep ? ' The other lines went into your style notes.' : ''}`, n || keep ? () => { ids.forEach(i => has(i) && del('items', i)); if (keep) savePrefs({ style: before }); } : null);
}
const savePrefs = p => put('prefs', 'main', { ...bare(S.prefs.main || {}), ...p });

/* ---------- screens ---------- */
const piece = (it, act, extra, big) => `<button class="piece ${big ? 'big' : 'mini'}${big === null ? ' one' : ''}" data-a="${act}" data-id="${it.id}" ${extra || ''} aria-label="${act === 'none' ? '' : 'Swap '}${esc(label(it))}${off(it) ? ', ' + STAG[it.state] : ''}">${pic(it)}<span>${esc(label(it))}${off(it) ? ` <b>${STAG[it.state]}</b>` : ''}</span></button>`;
const SMALL = ['shoes', 'accessory', 'bag', 'basic'];
const meBtn = (ids, where, cls = '') => fullOutfit(pieces(ids)) ? `<button class="btn ${cls}" data-a="see-me" data-id="${esc(where)}">See it on me</button>` : '';
const lay = (ids, act, extra) => layOut(pieces(ids), act, extra), layOut = (l, act, extra) => { return `<div class="pieces">${l.map(i => piece(i, act, extra, SMALL.includes(i.cat) ? (l.filter(x => SMALL.includes(x.cat)).length === 1 ? null : false) : true)).join('')}</div>`; };
const HERO = [{ name: 'jacket', cat: 'layer', color: '#33416e' }, { name: 'tee', cat: 'top', color: '#f7f7f5' }, { name: 'trousers', cat: 'bottom', color: '#c9982b' }, { name: 'crew', cat: 'knit', color: '#c22f33' }, { name: 'shoe', cat: 'shoes', color: '#6b4630' }, { name: 'hat', cat: 'accessory', color: '#2b0f2e' }, { name: 'bag', cat: 'bag', color: '#ef7c68' }];
const emptyCloset = () => `<section class="lay wide"><div class="in"><h1>Fill your closet first</h1><p>Add photos and Claude sorts them into separate pieces. Or paste the list Duet writes for you. You can do both: photos attach to pieces already on the list.</p><div class="row"><button class="btn go" data-a="photos">Add photos</button><button class="btn on-sky" data-a="paste">Paste a list</button><button class="btn on-sky" data-a="new-item">Add one by hand</button></div><div class="pieces" aria-hidden="true">${HERO.map((h, i) => `<span class="piece ${i < 4 ? 'big' : ''}">${pic(h)}</span>`).join('')}</div></div></section>`;

const binLink = () => { const n = Object.keys(S.trash).length; return `<a class="btn fold trash" id="binLink" href="#trash">Donation bin${n ? ` <span class="dim">${n}</span>` : ''}</a>`; };
const STARS = '<svg viewBox="0 0 24 24" width="26" height="26" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.700 5.900 6.300.8-4.700 4.300 1.300 6.300-5.600-3.200-5.600 3.200 1.300-6.300L3 9.700l6.300-.8Z"/></svg>';
const starBtn = (o, where) => { const on = !!S.faves[outfitKey(o.items)]; return `<button class="star" data-a="star" data-id="${esc(where)}" aria-pressed="${on}" aria-label="Favorite: ${esc(o.name || 'this outfit')}">${STARS}</button>`; };
const histBtn = () => `<button data-a="hist" class="ago" aria-label="Past outfits and favorites"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5v5h5M4.500 10A8 8 0 1 1 4 14M12 8v4.500l3 2"/></svg><b>Past</b></button>`;
// Everything known about a day gone by: what was worn, from the day itself or a trip, and what else was offered.
function dayPast(d) {
  const trip = Object.values(S.trips).find(t => t.days?.some(x => x.date === d && x.items?.length)), td = trip?.days.find(x => x.date === d), own = S.days[d]?.items?.length ? S.days[d] : null, worn = own || (td && { items: td.items, name: td.plan || `${trip.dest} trip`, why: '' }), I = S.ideas[d] || {};
  return { worn, trip: !own && td ? trip.dest : '', others: uniqOutfits([...(d < today() ? I.list || [] : []), ...(I.past || [])], worn ? [outfitKey(worn.items)] : []) };
}
const pastDays = () => [...new Set([...Object.keys(S.days), ...Object.keys(S.ideas), ...Object.values(S.trips).flatMap(t => (t.days || []).map(x => x.date))])].filter(d => d <= today() && (x => x.others.length || x.worn && d < today())(dayPast(d))).sort().reverse();
function oldOutfit(o, where, big) { // a past or favorite outfit: look, star, wear again
  const l = pieces(o.items), gone = o.items.length - l.length, bad = l.filter(off), stop = gone ? `${gone} piece${gone > 1 ? 's have' : ' has'} left your closet.` : bad.length ? `${bad.map(i => `${esc(label(i))} (${STAG[i.state].toLowerCase()})`).join(', ')} can’t be worn right now.` : '';
  return `<div class="ohead"><div><h3>${esc(o.name || 'Your outfit')}</h3>${o.sub ? `<p class="small">${esc(o.sub)}</p>` : ''}</div>${starBtn(o, where)}</div>${big ? (l.length ? lay(o.items, 'none') : '') : `<div class="strip">${l.map(i => `<span class="thumb" title="${esc(label(i))}">${img(i)}</span>`).join('')}</div>`}${big ? '' : `<p class="small">${l.map(i => esc(label(i))).join('; ')}</p>`}${stop ? `<p class="small"><b>${stop}</b></p>` : ''}<div class="row">${stop ? '' : `<button class="btn ${big ? 'on-sky' : ''}" data-a="again" data-id="${esc(where)}">Wear today</button>`}${meBtn(o.items, where, big ? 'on-sky' : '')}</div>`;
}
function vPast() {
  const days = pastDays(), faves = Object.values(S.faves).sort((a, b) => b.at - a.at), show = days.slice(0, S.histN), fav = S.hist === 'faves';
  const name = d => d === today() ? 'Today' : d === addDays(today(), -1) ? 'Yesterday' : fmt(d, d.slice(0, 4) === today().slice(0, 4) || span(d, today()) < 60 ? { weekday: 'long', month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const times = f => { const k = outfitKey(f.items), w = Object.keys(S.days).filter(d => d <= today() && S.days[d].items && outfitKey(S.days[d].items) === k).sort(); return w.length ? `Worn ${w.length} time${w.length > 1 ? 's' : ''}, last on ${short(w.at(-1))}` : 'Not worn yet'; };
  const dayCard = d => { const { worn, trip, others } = dayPast(d), open = !!S.histOpen[d]; return `<section class="pday"><h2>${name(d)}</h2>${worn && d < today() ? `<article class="lay">${oldOutfit({ ...worn, sub: trip ? `Planned for your ${trip} trip` : worn.why }, `past:${d}:${outfitKey(worn.items)}`, true)}</article>` : d < today() ? '<p class="dim">No outfit chosen.</p>' : ''}${others.length ? `<button class="btn fold" data-a="hist-open" data-id="${d}" aria-expanded="${open}">${d === today() ? 'Earlier ideas' : worn ? 'Other options' : 'Options that day'} <span class="dim">${others.length}</span></button>${open ? others.map(o => `<article class="panel">${oldOutfit(o, `past:${d}:${outfitKey(o.items)}`)}</article>`).join('') : ''}` : ''}</section>`; };
  return `<section class="band tight"><div class="in"><div><a class="back" href="#today">Back to Today</a></div><h1>Past outfits</h1><div class="places" role="group" aria-label="Show">${[['days', 'By day', days.length], ['faves', 'Favorites', faves.length]].map(([k, v, c]) => `<button data-a="hist-tab" data-id="${k}" aria-pressed="${S.hist === k}">${v} <span>${c}</span></button>`).join('')}</div>
  ${fav ? (faves.length ? `<p class="dim">These come up more often when you ask for outfits, once their pieces have had a rest.</p>${faves.map(f => `<article class="lay">${oldOutfit({ ...f, sub: times(f) }, 'fave:' + f.id, true)}</article>`).join('')}` : '<p class="note">No favorites yet. Tap the star on any outfit, and it will come up more often in your ideas.</p>') : show.length ? show.map(dayCard).join('') + (days.length > show.length ? '<div><button class="btn" data-a="hist-more">Show earlier days</button></div>' : '') : '<p class="note">Nothing here yet. Each day’s outfit, and the other options you had, will be kept here.</p>'}</div></section>`;
}
function vToday() {
  const d = S.date, chosen = S.days[d], sug = ideasFor(d), w = wxFor(d), key = 'suggest-' + d, on = chosen?.items?.some(has), trip = Object.values(S.trips).find(t => d >= t.start && d <= t.end && t.days?.some(x => x.date === d && x.items?.some(has))), tripDay = trip?.days.find(x => x.date === d);
  const strip = `<div class="days" role="group" aria-label="Choose a day">${histBtn()}${range(today(), addDays(today(), 6)).map(x => `<button data-a="day" data-id="${x}" id="d-${x}" aria-pressed="${x === d}" class="${S.days[x]?.items?.some(has) ? 'set' : ''}" aria-label="${fmt(x)}${S.days[x] ? ', outfit chosen' : ''}">${fmt(x, { weekday: 'short' })}<b>${day(x).getDate()}</b><i></i></button>`).join('')}</div>`;
  const title = d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : fmt(d, { weekday: 'long' });
  const wx = busyHtml('wx') || `<button class="wx" data-a="wx-edit" aria-label="Edit weather">${w ? `<b>${w.hi}° / ${w.lo}°</b> ${esc(w.sky || '')}${w.rain ? `${w.sky ? ', ' : ''}${w.rain}% rain` : ''}${tripOn(d) && !w.manual ? ` in ${esc(tripOn(d).dest)}` : ''}` : placeFor(d) ? `<u>Get the weather</u>` : '<u>Set your city for weather</u>'}</button>`;
  const pick = on ? `<section class="lay" aria-label="Chosen outfit"><div class="ohead"><div><h2>${esc(chosen.name || 'Your outfit')}</h2>${chosen.why ? `<p>${esc(chosen.why)}</p>` : ''}</div>${starBtn(chosen, 'day')}</div>${lay(chosen.items, 'swap-day')}<div class="row">${meBtn(chosen.items, 'day', 'on-sky')}<button class="btn on-sky" data-a="edit-day">Change</button><button class="btn on-sky" data-a="clear-day">Clear</button></div></section>` : '';
  const fromTrip = !on && tripDay ? `<section class="lay"><div><h2>From your ${esc(trip.dest)} trip</h2><p>${esc(tripDay.plan)}</p></div>${lay(tripDay.items, 'none')}<div class="row"><button class="btn go" data-a="use-trip" data-id="${trip.id}">Wear this</button>${meBtn(tripDay.items, `trip:${trip.id}:${trip.days.indexOf(tripDay)}`, 'on-sky')}</div></section>` : '';
  const cards = sug.length ? `${on ? '<h2>Other ideas</h2>' : ''}<div class="sugs" tabindex="0" role="group" aria-label="Outfit ideas">${sug.map(o => { const bad = pieces(o.items).filter(off); return `<article class="lay"><div class="ohead"><div><h3>${esc(o.name)}</h3><p>${esc(o.why)}</p></div>${starBtn(o, 'idea:' + sugKey(o))}</div>${lay(o.items, 'swap-sug', `data-n="${esc(sugKey(o))}"`)}<div class="acts">${bad.length ? `<p><b>Swap ${bad.map(i => esc(label(i))).join(' and ')} first.</b></p>` : `<button class="btn go" data-a="wear" data-id="${esc(sugKey(o))}">Wear this</button>`}${meBtn(o.items, 'idea:' + sugKey(o), 'on-sky')}</div></article>`; }).join('')}</div>` : '';
  const ask = `<section class="panel"><h2>${on || sug.length ? 'Want something else?' : 'What’s the plan?'}</h2><div class="chips">${OCC.map(o => `<button class="chip" data-a="occ" data-id="${o}" aria-pressed="${o === S.occ}">${o}</button>`).join('')}</div><label for="planText">Anything else about the day<input id="planText" value="${esc(S.plan)}" placeholder="${S.occ === LAZY ? 'Movies, cooking, a quick coffee run' : 'Lots of walking, drinks outside'}" autocomplete="off" enterkeyhint="done"></label>${busyHtml(key) || `<div class="row">${sample ? `<button class="btn go" data-a="suggest">${sug.length ? 'Suggest three more' : 'Suggest outfits'}</button>` : ''}<button class="btn alt" data-a="edit-day">Pick it myself</button></div>`}${errHtml(key)}<div><button class="link" data-a="style">Sizes and style notes</button></div></section>`;
  return `<section class="band tight"><div class="in">${strip}<div class="row between title"><h1>${title}</h1>${wx}</div>${errHtml('wx')}${pick}${fromTrip}${cards}${ask}</div></section>`;
}
const CATSHORT = { top: 'Shirts', tee: 'Tees', knit: 'Sweaters', layer: 'Jackets', bottom: 'Pants', dress: 'Dresses, suits', shoes: 'Shoes', accessory: 'Accessories', bag: 'Bags', active: 'Sport', basic: 'Socks, basics' };
const fits = (i, skip) => {
  const f = S.f, q = norm(S.q);
  return (skip === 'st' || (S.st === 'all' ? i.state !== 'wish' || !!q : S.st === stateOf(i))) && (skip === 'cat' || S.cat === 'all' || i.cat === S.cat)
    && (!f.warm.length || f.warm.includes(+i.warmth)) && (!f.dress.length || f.dress.includes(+i.dressiness)) && (!f.color.length || famsOf(i).some(x => f.color.includes(x)))
    && (!q || q.split(' ').every(w => (' ' + searchText(i)).includes(' ' + w)));
};
const clearFilters = () => Object.assign(S, { st: 'all', cat: 'all', q: '', f: { warm: [], dress: [], color: [] } });
// Closet holds what can be worn or is on its way. The Shopping list tab holds what to buy, whether new or to replace something.
function goShop() { clearFilters(); if (S.view === 'shopping') render(); else location.hash = 'shopping'; }
const reveal = (i, stay) => { if (i.state === 'wish') { if (!stay && S.view === 'closet') goShop(); } else if (S.view === 'shopping') { if (!stay) location.hash = 'closet'; } else if (!fits(i)) clearFilters(); };
function closetSort(l, st) {
  if (S.sort === 'least') return [...l].sort((a, b) => (st[a.id]?.last || '').localeCompare(st[b.id]?.last || '')); if (S.sort === 'new') return [...l].sort((a, b) => (b.at || 0) - (a.at || 0)); return sortItems(l);
}
const short = d => fmt(d, { month: 'short', day: 'numeric' });
const sizeText = i => !i.size ? '' : i.size === 'One size' ? i.size : 'Size ' + i.size;
function tile(i, act, st, pressed) { // size on the left, how many on the right. Notes stay on the piece's own page.
  const wore = st?.[i.id], many = i.qty > 1 ? i.qty + '×' : '', more = i.state === 'wish' ? [i.price && money(i.price), i.notes].filter(Boolean).join(', ') : i.state === 'order' && i.due ? `Due ${short(i.due)}` : S.sort === 'least' && !act.startsWith('pick') && !off(i) ? (wore ? `Worn ${short(wore.last)}` : 'Not worn yet') : '', line = [sizeText(i), i.qty > 1 && 'quantity ' + i.qty, more].filter(Boolean).join(', ');
  return `<button class="tile ${off(i) && i.state !== 'wish' ? 'off' : ''}" data-a="${act}" data-id="${i.id}" ${pressed === undefined ? '' : `aria-pressed="${pressed}"`} aria-label="${esc(label(i))}${off(i) ? ', ' + STAG[i.state] : ''}${line ? ', ' + esc(line) : ''}"><span class="frame">${pic(i)}${drawing === i.id ? '<span class="tag">Drawing…</span>' : off(i) && !(S.st === i.state && act === 'item') ? `<span class="tag">${STAG[i.state]}</span>` : ''}</span><span class="nm">${esc(label(i))}</span>${i.size || many ? `<small class="sq"><span>${esc(sizeText(i))}</span>${many ? `<b>${many}</b>` : ''}</small>` : ''}${more ? `<small>${esc(more)}</small>` : ''}</button>`;
}
const WAND = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20 14 10M12 8l4 4"/><path d="M18 2v4M16 4h4M20 13v3M18.500 14.500h3M8 3v3M6.500 4.500h3"/></svg>';
const coming = id => all().find(i => i.replaces === id && i.state === 'order'); // the replacement bought for a piece
const PANES = { same: 'The same', similar: 'Similar', fresh: 'New ideas' }, MAXFINDS = 12;
const webFor = o => 'https://www.google.com/search?q=' + encodeURIComponent('buy ' + [/not chosen/.test(o.colorName) ? '' : o.colorName, o.name].filter(Boolean).join(' '));
// The list holds pieces being replaced (kept in shop/) and things not owned yet (closet pieces with the status wish).
const asWant = i => ({ id: i.id, want: true, item: i, size: i.size, got: i.got, no: i.no, at: i.at });
const entry = id => S.shop[id] || (S.items[id]?.state === 'wish' ? asWant(S.items[id]) : null), saveEntry = (id, d) => S.shop[id] ? patch('shop', id, d) : patch('items', id, d);
const shopList = () => [...Object.values(S.shop), ...all().filter(i => i.state === 'wish' && !S.shop[i.id]).map(asWant)].sort((a, b) => !!a.want - !!b.want || (b.at || 0) - (a.at || 0) || label(a.item).localeCompare(label(b.item)));
const sizeOf = e => normSize(e.size);
// The size menu for a piece, by its type. A saved size that isn't on the scale stays in the menu as it was written.
function sizeMenu(id, i, size, none = 'Not set', data = '', name = 'Size') {
  const K = SIZES[sizeKind(i)], whole = K.groups.some(([, l]) => l.includes(size)), [a, b = ''] = K.more && !whole && /^[\d.]+x\d+$/.test(size) ? size.split('x') : [size || ''], known = !a || K.groups.some(([, l]) => l.includes(a)), num = K.more && K.groups.some(([, l]) => l !== LETTERS && l.includes(a));
  const o = v => `<option ${v === a ? 'selected' : ''}>${esc(v)}</option>`, first = K.more ? (K.more[0] === 'Length' ? 'Waist or size' : name) : name;
  return `<label for="${id}">${first}<select id="${id}" ${data}><option value="">${none}</option>${known ? '' : o(a)}${K.groups.map(([t, l]) => K.groups.length > 1 ? `<optgroup label="${t}">${l.map(o).join('')}</optgroup>` : l.map(o).join('')).join('')}</select></label>${num ? `<label for="${id}2">${K.more[0]}<select id="${id}2" ${data}><option value="">${none}</option>${(!b || K.more[1].includes(b) ? K.more[1] : [b, ...K.more[1]]).map(v => `<option ${v === b ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}`;
}
const readSize = id => { const a = $(id)?.value || '', b = /^[\d.]+$/.test(a) && $(id + '2')?.value; return b ? `${a}x${b}` : a; };
const wanted = (i, why) => i.size ? why === 'small' ? stepSize(i, i.size, 1) : why === 'big' ? stepSize(i, i.size, -1) : i.size : ''; // the size to look for when replacing a piece
// Nothing can send Duet a message from here, so the order is copied and Duet is opened for the person to paste it.
function duetOrder(id, k, n) {
  const e = entry(id), i = e?.item, f = e?.got?.[k]?.list[n]; if (!i || (!f && k !== 'own')) return '';
  const o = f || { name: i.name, colorName: i.colorName, price: i.price, link: httpsUrl(i.link) }, size = sizeOf(e), col = o.colorName || (k === 'same' ? i.colorName : ''), any = !col || /not chosen/.test(col), old = e.want ? '' : { small: 'My old one was too small.', big: 'My old one was too big.' }[i.why] || '';
  return ['Please order this for me:', '', `Item: ${o.name}`, any ? 'Color: ask me' : `Color: ${col}`, `Size: ${size || 'ask me'}${old ? `. ${old}` : ''}`, 'Quantity: 1', f?.shop && `Shop: ${f.shop}`, o.link ? `Link: ${o.link}` : 'Link: none saved. Look at the maker’s own shop first.', o.price && `Price I saw: ${money(o.price)}`, '',
    'Before you pay, check that it is the right item, color and size and in stock, then show me the total with shipping and the return policy and wait for my OK. If it is sold out or costs more than the price above, ask me before choosing anything else.'].filter(x => x || x === '').join('\n');
}
const siteOf = u => httpsUrl(u) ? new URL(u).hostname.replace(/^www\./, '') : '';
const findKey = (k, f) => (f.link || (k === 'same' ? f.shop + '|' : '') + f.name).toLowerCase();
const paneOf = e => { const n = k => e.got?.[k]?.list.length; return S.pane[e.id] || (n('same') && e.item.ask === undefined || e.want && e.item.ask === undefined && !n('similar') && !n('fresh') ? 'same' : n('similar') ? 'similar' : n('fresh') ? 'fresh' : e.item.ask !== undefined ? 'similar' : 'same'); };
// Adds what a search found to what is already there. Anything passed on stays away.
async function addFinds(id, sets) {
  const e = entry(id); if (!e) return 0; const got = { ...e.got }, no = new Set((e.no || []).map(f => findKey(f.k, f))); let added = 0;
  for (const k in sets) {
    const list = [...(got[k]?.list || [])];
    for (const f of sets[k]) { const at = list.findIndex(o => findKey(k, o) === findKey(k, f)); if (at >= 0) list[at] = { ...list[at], price: f.price ?? list[at].price }; else if (!no.has(findKey(k, f))) { list.push(f); added++; } }
    got[k] = { list };
  }
  await saveEntry(id, { got }); return added;
}
function passOn(id, k, which) { // which: one place in the list, or null for all of them
  const e = entry(id), list = e?.got?.[k]?.list || [], gone = list.map((f, n) => ({ ...f, k, n })).filter(f => which === null || f.n === which); if (!gone.length) return;
  S.pane[id] = k; S.past[id] = ''; saveEntry(id, { got: { ...e.got, [k]: { list: list.filter((f, n) => which !== null && n !== which) } }, no: [...(e.no || []), ...gone].slice(-40) });
  toast(gone.length > 1 ? `${gone.length} suggestions cleared.` : `${gone[0].name} won’t be suggested again.`, () => unpass(id, k, gone.map(f => findKey(k, f))));
}
function unpass(id, k, keys) {
  const e = entry(id); if (!e) return; const hit = f => f.k === k && keys.includes(findKey(k, f)), list = [...(e.got?.[k]?.list || [])];
  for (const { k: _, n, ...f } of (e.no || []).filter(hit).sort((a, b) => a.n - b.n)) if (!list.some(o => findKey(k, o) === findKey(k, f))) list.splice(Math.min(n, list.length), 0, f);
  saveEntry(id, { got: { ...e.got, [k]: { list } }, no: (e.no || []).filter(f => !hit(f)) });
}
function shopRow(e, can) {
  const i = e.item, id = e.id, name = esc(label(i)), key = 'shop-' + id, got = e.got || {}, busy = S.jobs[key], open = !!S.more[id], pane = paneOf(e), count = k => got[k]?.list.length || 0, total = count('same') + count('similar') + count('fresh');
  const sub = e.want ? [i.price ? money(i.price) : i.budget && `up to ${money(i.budget)}`, i.size && 'size ' + i.size, i.notes].filter(Boolean).join(', ') : [whyOf(i), has(id) && 'still in your closet'].filter(Boolean).join(', '), state = busy ? 'Looking…' : S.errs[key] ? 'The last search didn’t work' : total ? `${total} to look at` : '';
  const head = `<div class="shead"><button class="sopen" data-a="shop-open" data-id="${id}" aria-expanded="${open}">${thumb(i)}<span><b>${name}</b>${sub ? `<span class="dim">${esc(sub)}</span>` : ''}${state ? `<span class="cnt">${state}</span>` : ''}</span></button>${can && !open ? `<button class="wand" data-a="shop-wand" data-id="${id}" aria-label="Recommend something new instead of ${name}" title="Recommend something new">${WAND}</button>` : ''}</div>`;
  if (!open) return `<article class="panel">${head}</article>`;
  const line = (title, more, n, x, f) => `<li><div><b>${esc(title)}</b>${more.map(t => t ? `<span class="dim">${esc(t)}</span>` : '').join('')}</div><span class="vb"><a class="btn" href="${esc(httpsUrl(f.link) || webFor(f))}" target="_blank" rel="noopener" aria-label="${f.link ? 'View' : 'Search the web for'} ${esc(title)}">${f.link ? 'View' : 'Search'}</a><button class="btn" data-a="buy" data-id="${id}" data-n="${n}" aria-label="Buy ${esc(title)}">Buy</button></span>${x ? `<button class="x" data-a="shop-pass" data-id="${id}" data-n="${n}" aria-label="Not for me: ${esc(title)}" title="Not for me">×</button>` : ''}</li>`;
  const cost = (t, f) => t + (f.price ? `, ${money(f.price)}` : ''), list = got[pane]?.list || [];
  const lines = (pane === 'same' && e.want && (i.ask === undefined || siteOf(i.link)) ? line(cost(siteOf(i.link) || 'No shop saved', i), [siteOf(i.link) ? 'The link you saved' : ''], 'own:0', false, i) : '') + list.map((f, n) => pane === 'same' ? line(cost(f.shop || siteOf(f.link) || f.name, f), [f.shop || siteOf(f.link) ? f.name : '', f.why], `${pane}:${n}`, true, f) : line(cost(f.name, f), [[f.shop, f.why].filter(Boolean).join('. ')], `${pane}:${n}`, true, f)).join('');
  const past = (e.no || []).filter(f => f.k === pane), showPast = S.past[id] === pane && past.length, full = list.length >= MAXFINDS;
  const ask = { same: list.length ? 'Look for more shops' : e.want ? 'Find shops' : 'Find the same', similar: list.length ? 'Find more' : 'Find similar', fresh: list.length ? 'Find more' : 'Suggest something new' }[pane];
  return `<article class="panel open">${head}
    <div class="panes" role="group" aria-label="Kinds of options">${Object.keys(PANES).map(k => `<button data-a="shop-pane" data-id="${id}" data-n="${k}" aria-pressed="${k === pane}">${k === 'same' && e.want ? 'This one' : PANES[k]}${count(k) ? ` <span>${count(k)}</span>` : ''}</button>`).join('')}</div>
    ${i.ask ? `<p class="dim">You asked for: ${esc(i.ask)}</p>` : ''}${pane !== 'fresh' && got.same && !count('same') && !past.some(f => f.k === 'same') ? `<p class="dim">${e.want ? 'No shops turned up for this one.' : 'The same piece wasn’t found for sale.'}</p>` : ''}${lines ? `<ul>${lines}</ul>` : ''}
    ${busyHtml(key)}${errHtml(key)}
    <div class="row between">${busy ? '' : !can ? `<a class="btn" href="${esc(webFor(i))}" target="_blank" rel="noopener">Search the web</a>` : full ? '<p class="small dim">Clear a few to look for more.</p>' : `<button class="btn" data-a="shop-find" data-id="${id}" data-n="${pane}">${ask}</button>`}${list.length > 1 ? `<button class="link" data-a="shop-clear" data-id="${id}" data-n="${pane}">Clear all ${list.length}</button>` : ''}</div>
    ${past.length ? `<div class="past"><button class="link" data-a="shop-past" data-id="${id}" data-n="${pane}" aria-expanded="${!!showPast}">${showPast ? 'Hide' : 'Show'} ${past.length} you passed on</button>${showPast ? `<ul>${past.map(f => `<li><div><b>${esc(f.name)}</b>${f.shop ? `<span class="dim">${esc(f.shop)}</span>` : ''}</div><button class="btn" data-a="shop-unpass" data-id="${id}" data-n="${esc(pane + ':' + findKey(pane, f))}" aria-label="Bring back ${esc(f.name)}">Bring back</button></li>`).join('')}</ul>` : ''}</div>` : ''}
    <div class="sfoot">${sizeMenu('size-' + id, i, sizeOf(e), 'Any', `data-size="${id}"`)}${e.want ? `<button class="link" data-a="item" data-id="${id}" aria-label="Edit ${name}">Edit</button>` : ''}<button class="link" data-a="shop-del" data-id="${id}" aria-label="Remove ${name} from the list">Remove</button></div></article>`;
}
function vShop() {
  const l = shopList(), can = sample && limits.webSearch;
  if (!l.length) return '<p class="note">Nothing to shop for yet. When you remove a piece from your closet and want another, it goes here. You can also tap Add something new.</p>';
  const group = (title, g) => { const sum = g.reduce((n, e) => n + (e.want && e.item.price || 0), 0); return g.length ? `<section class="sgroup"><div class="row between"><h2>${title}</h2>${sum ? `<p class="dim">${money(sum)} for the ${g.filter(e => e.item.price).length} with prices</p>` : ''}</div><div class="shop">${g.map(e => shopRow(e, can)).join('')}</div></section>` : ''; };
  return group('Replacing', l.filter(e => !e.want)) + group('Want to buy', l.filter(e => e.want)) + '<p class="small dim">Prices and stock come from a web search and can be out of date. Check the shop’s page before you buy.</p>';
}
function closetGrid() {
  const st = wearStats(S.days, today()), l = closetSort(all().filter(i => fits(i)), st), T = g => `<div class="tiles">${g.map(i => tile(i, 'item', st)).join('')}</div>`;
  if (!l.length) return `<p class="note">${S.q || S.cat !== 'all' || S.f.warm.length + S.f.dress.length + S.f.color.length ? 'Nothing matches. <button class="link" data-a="f-clear">Clear filters</button>' : 'Nothing here yet.'}</p>`;
  const groups = g => S.sort !== 'type' ? T(g) : Object.keys(CATS).map(c => { const x = g.filter(i => i.cat === c); return x.length ? `<section class="grp"><h2>${CATS[c]} <span class="dim">${x.length}</span></h2>${T(x)}</section>` : ''; }).join('');
  if (S.st !== 'all' || S.q) return groups(l);
  const on = l.filter(i => !off(i)), no = l.filter(off);
  return groups(on) + (no.length ? `<section class="grp"><button class="btn fold" data-a="fold" aria-expanded="${S.open}">Can’t wear right now <span class="dim">${no.length}</span></button>${S.open ? T(no) : ''}</section>` : '');
}
const SLIDERS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/></svg>';
function findBar() { // type, search and filter, with a chip for each filter that is on
  const act = [...(['ready', 'order'].includes(S.st) ? [['st', S.st, STATE[S.st]]] : []), ...S.f.warm.map(v => ['warm', v, WARM[v]]), ...S.f.dress.map(v => ['dress', v, DRESS[v]]), ...S.f.color.map(v => ['color', v, FAMS[v][0]])];
  return { bar: `<div class="stick"><div class="in"><div class="find"><button data-a="types" aria-haspopup="dialog" aria-label="Type: ${S.cat === 'all' ? 'all' : CATSHORT[S.cat]}">${S.cat === 'all' ? 'All types' : CATSHORT[S.cat]}</button><input id="q" type="search" value="${esc(S.q)}" placeholder="Search" aria-label="Search your clothes" enterkeyhint="search" autocomplete="off"><button data-a="filters" aria-haspopup="dialog" aria-label="Filter and sort${act.length ? `, ${act.length} on` : ''}">${SLIDERS}${act.length ? `<b>${act.length}</b>` : ''}</button></div></div></div>`,
    chips: act.length ? `<div class="chips">${act.map(([k, v, t]) => `<button class="chip sm" data-a="f-off" data-id="${k}:${v}" aria-label="Remove filter ${t}">${t} ×</button>`).join('')}</div>` : '' };
}
const BOX = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v7h16v-7M2 14h20M12 10.500C9.500 8.700 7.800 7.200 7.800 5.200A2.200 2.200 0 0 1 12 4.200 2.200 2.200 0 0 1 16.200 5.200C16.200 7.200 14.500 8.700 12 10.500Z"/></svg>'; // a heart over a donation box
function vCloset() {
  if (S.st !== 'all' && !all().some(i => stateOf(i) === S.st)) S.st = 'all';
  const { bar, chips } = findBar(), n = Object.keys(S.trash).length;
  return `<section class="band tight ctop"><div class="in"><div class="row between"><h1>Closet <span class="dim" id="many">${all().filter(i => fits(i)).length}</span></h1><div class="acts2"><a class="btn icon" id="binLink" href="#trash" aria-label="Donation bin${n ? `, ${n} inside` : ''}" title="Donation bin">${BOX}</a><button class="btn go" data-a="add">Add clothes</button></div></div></div></section>
  ${bar}
  <section class="band tight"><div class="in">${chips}<div id="grid">${closetGrid()}</div></div></section>`;
}
function vShopping() {
  return `<section class="band tight ctop"><div class="in"><h1>Shopping list</h1>
  <div class="duo"><button class="btn" data-a="opinion"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4Z"/><circle cx="12" cy="13" r="3.300"/></svg>Get an opinion</button><button class="btn go" data-a="wish-new"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add something new</button></div></div></section>
  <section class="band tight"><div class="in"><div id="grid">${vShop()}</div></div></section>`;
}
const tripDates = t => `${fmt(t.start, { month: 'short', day: 'numeric' })} to ${fmt(t.end, { month: 'short', day: 'numeric', year: 'numeric' })}`;
/* ---------- trash ---------- */
// Everything deleted is copied to trash/ first and leaves its place only once that copy is stored. It stays there until the person empties it.
const PLACES = { closet: 'Closet', shop: 'Shopping list', trips: 'Trips', days: 'Outfits', photo: 'Photos' };
const placeOf = t => t.kind === 'items' ? (t.data.state === 'wish' ? 'shop' : 'closet') : t.kind;
const binning = new Set();
async function toBin(kind, id, data, why = '') { // resolves to an undo, or null if nothing was deleted
  const key = kind + '/' + id, old = data || (S[kind][id] && bare(S[kind][id])), tid = uid(); if (!old || binning.has(key)) return null;
  binning.add(key); try { if (!await put('trash', tid, { kind, ref: id, data: old, at: Date.now(), ...(why ? { why } : {}) })) return null; } finally { binning.delete(key); }
  if (kind === 'photo') patch('items', id, { photo: null }); else del(kind, id);
  return () => restore(tid);
}
async function restore(tid) { // copies back first, so a failure leaves it in the trash
  const t = S.trash[tid]; if (!t) return false;
  if (t.kind === 'photo') { if (!has(t.ref)) { toast('That piece isn’t in your closet. Restore the piece first, then its photo.'); return false; } const now = S.items[t.ref].photo; if (now && now !== t.data.photo) await toBin('photo', t.ref, { ...t.data, photo: now }); if (!await patch('items', t.ref, { photo: t.data.photo })) return false; }
  else { if (S[t.kind][t.ref] && !await toBin(t.kind, t.ref)) return false; if (!await put(t.kind, t.ref, t.kind === 'items' ? fixState(t.data) : t.data)) return false; }
  return del('trash', tid);
}
function purge(list) {
  const old = list.map(t => [t.id, bare(t)]); let kept = false; old.forEach(([id]) => del('trash', id));
  toast(old.length > 1 ? `${old.length} things deleted for good.` : `${binName(list[0])} deleted for good.`, () => { kept = true; old.forEach(([id, t]) => put('trash', id, t)); });
  setTimeout(() => { if (!kept) for (const p of new Set(old.map(([, t]) => t.data.photo).filter(Boolean))) if (![...all(), ...Object.values(S.trash).map(t => t.data)].some(x => x.photo === p)) dropPhoto(p); }, 9000);
}
const binName = t => t.kind === 'trips' ? `${t.data.dest} trip` : t.kind === 'days' ? `Outfit for ${fmt(t.ref, { weekday: 'short', month: 'short', day: 'numeric' })}` : t.kind === 'photo' ? `Photo of ${label(t.data)}` : label(t.kind === 'shop' ? t.data.item : t.data);
function vTrash() {
  const l = Object.values(S.trash).sort((a, b) => b.at - a.at), here = Object.keys(PLACES).filter(k => l.some(t => placeOf(t) === k)); if (S.bin !== 'all' && !here.includes(S.bin)) S.bin = 'all';
  const show = l.filter(t => S.bin === 'all' || placeOf(t) === S.bin), pick = t => t.kind === 'shop' ? t.data.item : t.kind === 'days' ? pieces((t.data.items || []).filter(has))[0] : t.kind === 'trips' ? { name: 'bag', cat: 'bag', color: '#ef7c68' } : t.data;
  return `<section class="band tight"><div class="in"><div><a class="back" href="#closet">Back to Closet</a></div><div class="row between"><h1>Donation bin</h1>${show.length ? `<button class="btn" data-a="bin-empty">Empty bin</button>` : ''}</div>${l.length ? '<p>Anything you remove waits here until you empty it.</p>' : '<p class="note">Nothing here. Clothes, shopping list entries, trips, outfits and photos you remove will wait here in case you want them back.</p>'}
  ${here.length > 1 ? `<div class="chips scroll" role="group" aria-label="Where it was">${[['all', 'All'], ...here.map(k => [k, PLACES[k]])].map(([k, v]) => `<button class="chip" data-a="bin" data-id="${k}" aria-pressed="${S.bin === k}">${v} <span>${k === 'all' ? l.length : l.filter(t => placeOf(t) === k).length}</span></button>`).join('')}</div>` : ''}
  <ul class="bin">${show.map(t => `<li>${pick(t) ? thumb(pick(t)) : '<span class="thumb"></span>'}<div><b>${esc(binName(t))}</b><p class="dim small">${PLACES[placeOf(t)]}, removed ${short(iso(new Date(t.at)))}${t.why ? `. ${esc(t.why)}` : ''}</p><button class="link" data-a="bin-del" data-id="${t.id}" aria-label="Delete ${esc(binName(t))} for good">Delete for good</button></div><button class="btn go" data-a="restore" data-id="${t.id}" aria-label="Restore ${esc(binName(t))}">Restore</button></li>`).join('')}</ul></div></section>`;
}
function vTrips() {
  const l = Object.values(S.trips).sort((a, b) => a.start.localeCompare(b.start)), up = l.filter(t => t.end >= today()), past = l.filter(t => t.end < today()).reverse();
  const card = t => { const p = packProgress(t, has); return `<a class="lay trip" href="#trip-${t.id}"><h2>${esc(t.dest)}</h2><p>${tripDates(t)}</p>${p.all ? `<div class="bar"><i style="width:${p.done / p.all * 100}%"></i></div><p>${p.done} of ${p.all} packed</p>` : '<p>Not planned yet</p>'}</a>`; };
  if (!l.length) return `<section class="lay wide"><div class="in"><h1>Where are you going?</h1><p>Give a place, dates and plans. You get an outfit for each day and one packing list, with as few pieces as will do the job.</p><div><button class="btn go" data-a="new-trip">Plan a trip</button></div><div class="hero"><span class="pic">${garment({ name: 'bag', cat: 'bag', color: '#ef7c68' })}</span></div></div></section>`;
  return `<section class="band"><div class="in"><div class="row between"><h1>Trips</h1><button class="btn go" data-a="new-trip">Plan a trip</button></div>${up.map(card).join('')}${past.length ? `<h2>Past trips</h2>${past.map(card).join('')}` : ''}</div></section>`;
}
function vTrip() {
  const t = S.trips[S.tripId]; if (!t) return `<section class="band"><div class="in"><h1>Trip not found</h1><p>It may have been deleted.</p><div><a class="btn" href="#trips">All trips</a></div></div></section>`;
  const ids = packIds(t, has), p = packProgress(t, has), trav = new Set(t.travel || []), key = 'trip-' + t.id, busy = busyHtml(key);
  const lock = !!S.jobs[key], line = (k, text, im, act) => `<li><label class="check" for="k-${k}"><input type="checkbox" id="k-${k}" data-c="pack" data-id="${k}" ${t.packed?.[k] ? 'checked' : ''}>${im || ''}<span class="${t.packed?.[k] ? 'done' : ''}">${text}</span></label>${S.editList && !lock ? act : ''}</li>`;
  const cl = (title, l) => l.length ? `<section><h3>${title}</h3><ul class="list">${pieces(l).map(i => line(i.id, esc(label(i)) + (off(i) ? ` <span class="dim">(${STAG[i.state].toLowerCase()})</span>` : ''), thumb(i), `<button class="x" data-a="unpack" data-id="${i.id}" aria-label="Take ${esc(label(i))} out of this trip">×</button>`)).join('')}</ul></section>` : '';
  const ex = GROUPS.map(g => { const l = (t.extras || []).filter(e => e.group === g); return l.length ? `<section><h3>${g}</h3><ul class="list">${l.map(e => line(e.id, esc(e.name) + (e.qty > 1 ? ` × ${e.qty}` : ''), '', `<button class="x" data-a="unextra" data-id="${e.id}" aria-label="Remove ${esc(e.name)}">×</button>`)).join('')}</ul></section>` : ''; }).join('');
  const head = `<section class="lay wide"><div class="in"><div><a class="back" href="#trips">All trips</a><h1>${esc(t.dest)}</h1></div><p>${tripDates(t)}${t.plans ? '. ' + esc(t.plans) : ''}</p>${busy || `<div class="row">${sample ? `<button class="btn ${t.planned ? 'on-sky' : 'go'}" data-a="plan-trip">${t.planned ? 'Plan again' : 'Plan outfits and packing'}</button>` : ''}<button class="btn on-sky" data-a="edit-trip">Edit trip</button>${t.prev ? '<button class="btn on-sky" data-a="swap-plan">Use the other plan</button>' : ''}</div>`}${errHtml(key)}</div></section>`;
  const packUi = `<div class="grp" data-pane="pack"><h2 class="wideonly">Packing list${p.all ? ` <span class="dim">${p.done} of ${p.all}</span>` : ''}</h2>${(t.gaps || []).length ? `<div class="note"><b>Not in your closet</b><br>${t.gaps.map(esc).join(', ')}</div>` : ''}${p.all ? '' : `<p>${lock ? 'Your packing list will appear here.' : 'Clothes appear here as you choose outfits. Add anything else below.'}</p>`}${cl('Wear on the way', ids.filter(i => trav.has(i)))}${cl('Clothes', ids.filter(i => !trav.has(i)))}${ex}${addExtra()}${p.all ? `<div class="row"><button class="link" data-a="edit-list">${S.editList ? 'Done removing' : 'Remove things'}</button><button class="link" data-a="copy-list">Copy list</button>${p.done ? '<button class="link" data-a="untick">Untick everything</button>' : ''}</div>` : ''}</div>`;
  const wear = `<div data-pane="wear"><h2 class="wideonly">Outfits</h2>${(t.days || []).map((d, n) => { const l = pieces(d.items); return `<div class="dayrow"><div class="row between"><div><h3>${fmt(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>${d.plan ? `<p>${esc(d.plan)}</p>` : ''}${d.wx ? `<p class="small dim">${d.wx.hi}° / ${d.wx.lo}°${d.wx.rain ? `, ${d.wx.rain}% rain` : ''}${d.wx.typical ? ', typical' : ''}</p>` : ''}</div>${lock ? '' : `<button class="btn" data-a="edit-tripday" data-n="${n}">${l.length ? 'Change' : 'Choose outfit'}</button>`}</div>${l.length ? `<div class="strip">${l.map(i => `<button class="thumb" data-a="edit-tripday" data-n="${n}" data-id="${i.id}" ${lock ? 'disabled' : ''} aria-label="Swap ${esc(label(i))}">${img(i)}</button>`).join('')}</div><p class="small">${l.map(i => esc(label(i))).join('; ')}</p>${fullOutfit(l) ? `<div>${meBtn(d.items, `trip:${t.id}:${n}`)}</div>` : ''}` : ''}${d.note ? `<p class="small dim">${esc(d.note)}</p>` : ''}</div>`; }).join('')}</div>`;
  const seg = `<div class="seg" role="group" aria-label="Show"><button data-a="tab" data-id="pack" aria-pressed="${S.tab === 'pack'}">Pack${p.all ? ` <b>${p.done} of ${p.all}</b>` : ''}</button><button data-a="tab" data-id="wear" aria-pressed="${S.tab === 'wear'}">Outfits</button>${p.all ? `<div class="bar"><i style="width:${p.done / p.all * 100}%"></i></div>` : ''}</div>`;
  return head + seg + `<section class="band"><div class="in two show-${S.tab}">${packUi}${wear}</div></section>`;
}
const addExtra = () => `<form data-f="extra" class="row" style="flex-wrap:nowrap"><input id="extraName" aria-label="Add something to pack" placeholder="Add something to pack" autocomplete="off" value="${esc(S.extra || '')}"><button class="btn">Add</button></form>`;

let queued = false, lastHtml = ''; const later = [];
const after = fn => { later.push(fn); render(); };
function render() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); later.splice(0).forEach(f => f()); }); } }
function draw() {
  rollover();
  for (const a of document.querySelectorAll('#tabs a')) a.dataset.tab === ({ trip: 'trips', trash: 'closet', past: 'today' }[S.view] || S.view) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  let h;
  if (S.noDb) h = `<section class="band"><div class="in"><h1>Sign in to open your closet</h1><p>Your clothes are saved privately with this page. Open it from your Claude account to see them.</p></div></section>`;
  else if (!S.ready) h = `<section class="band"><p>${S.late ? 'Your closet can’t be reached yet. Check your connection. This page keeps trying.' : 'Opening your closet…'}</p></section>`;
  else if (S.view === 'trash') h = vTrash(); else if (S.view === 'past') h = vPast(); else if (S.view === 'trips') h = vTrips(); else if (S.view === 'trip') h = vTrip(); else if (S.view === 'shopping') h = vShopping(); else if (!all().length) h = emptyCloset() + (Object.keys(S.trash).length ? `<section class="band"><div class="in">${binLink()}</div></section>` : ''); else h = S.view === 'closet' ? vCloset() : vToday();
  autoWeather(); drawNext();
  if (h === lastHtml) return; lastHtml = h;
  const f = document.activeElement, inMain = main.contains(f), fid = inMain ? f.id : '', fa = inMain && f.dataset.a ? [f.dataset.a, f.dataset.id, f.dataset.n] : null, sel = fid && 'selectionStart' in f ? [f.selectionStart, f.selectionEnd] : null;
  const X = ['.sugs'].map(q => [q, main.querySelector(q)?.scrollLeft]);
  if (!graft(main, h)) main.innerHTML = h;
  for (const [q, x] of X) if (x && main.querySelector(q)) main.querySelector(q).scrollLeft = x;
  if (fid && $(fid)) { if ($(fid) !== document.activeElement) $(fid).focus({ preventScroll: true }); if (f !== $(fid) && sel?.[0] != null) try { $(fid).setSelectionRange(...sel); } catch {} } else if (fa) refocus(fa);
}
// Replaces everything around the text field being typed in, and never the field itself: rebuilding it breaks dictation and predictive text.
function graft(root, html) {
  const f = document.activeElement; if (!root.contains(f) || !f.id || !typing(f)) return false;
  const next = document.createElement(root.tagName); next.innerHTML = html; const mate = next.querySelector('#' + f.id); if (!mate || mate.tagName !== f.tagName) return false;
  const depth = (e, top) => { let n = 0; while (e !== top) { e = e.parentNode; n++; } return n; }; if (depth(f, root) !== depth(mate, next)) return false;
  for (let o = root, n = next; o !== f;) {
    const ok = [...o.children].find(c => c.contains(f)), nk = [...n.children].find(c => c.contains(mate));
    for (const c of [...o.childNodes]) if (c !== ok) c.remove();
    let before = true; for (const c of [...n.childNodes]) { if (c === nk) before = false; else before ? ok.before(c) : o.append(c); }
    if (ok !== f) for (const a of nk.attributes) if (ok.getAttribute(a.name) !== a.value) ok.setAttribute(a.name, a.value);
    o = ok; n = nk;
  }
  return true;
}
const refocus = ([a, id, n]) => [...main.querySelectorAll('[data-a]')].find(e => e.dataset.a === a && e.dataset.id === id && e.dataset.n === n)?.focus({ preventScroll: true });
function rollover() { const t = today(); if (t !== S.day) { S.day = t; if (S.date < t) S.date = t; } }

/* ---------- dialogs ---------- */
const DUET = `List every piece of clothing, shoes, bags and accessories you've seen in my photos or that we've discussed. One per line, nothing else on the line:
name | category | color | warmth (light/medium/warm) | dressiness (casual/smart/dressy) | owned or want to buy | notes
Then add my sizes, style preferences, and anything I said I dislike.`;
const opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`).join('');
const outfitAt = w => { const [k, a, ...b] = w.split(':'), key = w.slice(5); return k === 'day' ? S.days[S.date] : k === 'fave' ? S.faves[a] : k === 'past' ? (({ worn, others }) => [worn, ...others].find(o => o && outfitKey(o.items) === b[0]))(dayPast(a)) : k === 'idea' ? ideasFor(S.date).find(o => sugKey(o) === key) : (d => d && { ...d, name: fmt(d.date) })(S.trips[a]?.days?.[+b[0]]); };
const headD = t => `<div class="dhead"><h2 id="dlgTitle">${esc(t)}</h2><button class="x" type="button" data-a="close" aria-label="Close">×</button></div>`;
const DLG = {
  add: () => headD('Add clothes') + `<div class="box"><button class="btn go" data-a="camera">Take a picture</button><p class="dim">Lay the piece flat or hang it up. Claude names it and draws it for your closet. Your picture is kept on the piece’s own page.</p><button class="btn" data-a="photos">Choose photos you have</button><button class="btn" data-a="new-item">Type one in</button><button class="btn" data-a="paste">Paste a list</button></div>`,
  types: () => {
    const l = closetSort(all().filter(i => fits(i, 'cat')), wearStats(S.days, today())), k = Object.keys(CATS).map(c => [c, l.filter(i => i.cat === c)]).filter(([c, x]) => x.length || c === S.cat);
    return headD('Type of clothes') + `<div class="box"><button class="btn ${S.cat === 'all' ? 'on' : ''}" data-a="cat" data-id="all" aria-pressed="${S.cat === 'all'}">All types <span class="dim">${l.length}</span></button><div class="types">${k.map(([c, x]) => `<button data-a="cat" data-id="${c}" aria-pressed="${S.cat === c}">${x.length ? pic(x.find(i => !off(i) && !/short/i.test(i.name)) || x.find(i => !off(i)) || x[0]) : '<span class="pic"></span>'}<b>${CATSHORT[c]}</b><span class="dim">${x.length}</span></button>`).join('')}</div></div>`;
  },
  filters: () => { const c = (k, v, t, sw) => `<button type="button" class="chip" data-a="f-tog" data-id="${k}:${v}" aria-pressed="${S.f[k].includes(k === 'color' ? v : +v)}">${sw ? `<i class="sw" style="background:${sw}"></i>` : ''}${t}</button>`; return headD('Filter and sort') + `<div class="box"><div class="lab">Show<div class="chips">${[['all', 'Everything'], ['ready', STATE.ready], ['order', STATE.order]].filter(([k]) => k === 'all' || k === S.st || all().some(i => stateOf(i) === k)).map(([k, t]) => `<button type="button" class="chip" data-a="f-st" data-id="${k}" aria-pressed="${S.st === k}">${t}</button>`).join('')}</div></div><div class="lab">Warmth<div class="chips">${Object.entries(WARM).map(([v, t]) => c('warm', v, t)).join('')}</div></div><div class="lab">Dressiness<div class="chips">${Object.entries(DRESS).map(([v, t]) => c('dress', v, t)).join('')}</div></div><div class="lab">Color<div class="chips">${Object.entries(FAMS).filter(([v]) => all().some(i => famsOf(i).includes(v))).map(([v, [t, x]]) => c('color', v, t, x)).join('')}</div></div><label for="sort">Sort<select id="sort">${opt({ type: 'By type', least: 'Least recently worn', new: 'Newest first' }, S.sort)}</select></label><div class="dfoot"><button class="btn go" data-a="close">Show ${all().filter(i => fits(i)).length}</button><button class="btn" data-a="f-clear">Clear</button></div></div>`; },
  wish() {
    const p = S.dlg.pic;
    return headD('Add something new') + `<form data-f="wish" novalidate><p>Describe it, add a picture, or do both. Claude finds similar pieces to buy.</p><label for="nText">What are you looking for?<textarea id="nText" rows="4" maxlength="600" placeholder="Olive waxed jacket with a corduroy collar, under $300"></textarea></label>
    ${p ? `<div class="wpic"><img src="${p.url}" alt="Your picture"><div><button type="button" class="btn" data-a="wish-pic">Change picture</button><button type="button" class="link" data-a="wish-nopic">Remove picture</button></div></div>` : '<button type="button" class="btn" data-a="wish-pic">Add a picture</button>'}
    <label for="nSize">Size (optional)<input id="nSize" maxlength="30" placeholder="Any" autocomplete="off"></label><p id="nErr" class="danger" role="alert" hidden></p>
    <div class="dfoot"><button class="btn go">Find options</button></div><button type="button" class="link" data-a="new-item">Fill in the details myself</button></form>`;
  },
  opinion() {
    const o = S.op, busy = busyHtml('opinion'), head = headD('Get an opinion');
    if (!sample || !limits.images) return head + '<div class="box"><p class="note">Claude can’t look at photos in this view.</p></div>';
    if (!own().some(i => ['ready', 'order'].includes(stateOf(i)))) return head + '<div class="box"><p class="note">Add some clothes to your closet first, so there is something to compare with.</p></div>';
    if (!o || S.dlg.fresh) return head + `<div class="box"><p>Thinking of buying something? Show Claude a picture to hear whether it works with your closet, and how you’d wear it.</p><label for="opText">Anything Claude should know (optional)<input id="opText" maxlength="400" placeholder="The jacket, for work, $180" autocomplete="off" enterkeyhint="done"></label><button class="btn go" data-a="op-camera">Take a picture</button><button class="btn" data-a="op-photo">Choose a photo</button>${o ? '<button class="link" data-a="op-back">Back to the last opinion</button>' : ''}</div>`;
    const top = t => `<div class="wpic"><img src="${o.url}" alt="Your picture"><div>${t}</div></div>`, other = '<button class="btn" data-a="op-new">Ask about something else</button>';
    if (!o.item) return head + `<div class="box">${top(o.text ? `<p>${esc(o.text)}</p>` : '')}${busy || `${errHtml('opinion')}<button class="btn go" data-a="op-ask">${S.errs.opinion ? 'Try again' : 'Get the opinion'}</button>${other}`}</div>`;
    const kept = S.items[o.saved], same = pieces(o.similar), look = { ...LOOK0, ...S.prefs.main?.look };
    return head + `<div class="box">${top(`<h3>${esc(label(o.item))}</h3><p class="verdict ${o.verdict}">${VERDICT[o.verdict]}</p>`)}<p>${esc(o.why)}</p>${same.length ? `<div><h3>Close to what you own</h3><ul class="list">${same.map(i => `<li class="same">${thumb(i)}<span>${esc(label(i))}</span></li>`).join('')}</ul></div>` : ''}
    ${o.outfits.length ? `<h3>How you could wear it</h3>${o.outfits.map((f, n) => { const l = opList(o, f), me = o.me === n; return `<article class="lay"><div><h3>${esc(f.name)}</h3><p>${esc(f.why)}</p></div>${me ? `<div class="stage">${figure(l, look)}</div><p class="small">${l.map(i => esc(label(i))).join('; ')}</p>` : layOut(l, 'none')}${fullOutfit(l) ? `<div class="row"><button class="btn on-sky" data-a="op-me" data-id="${n}" aria-pressed="${me}">${me ? 'See the pieces' : 'See it on me'}</button></div>` : ''}</article>`; }).join('')}` : '<p class="note">No outfit in your closet works with this one.</p>'}${o.drawing ? '<p class="small dim" role="status">Drawing it from your picture…</p>' : ''}
    ${other}<div class="dfoot">${kept ? '<p class="dim">On your shopping list</p>' : '<button class="btn go" data-a="op-keep">Add to shopping list</button>'}</div></div>`;
  },
  item({ id }) {
    const i = S.items[id] || { cat: S.cat !== 'all' ? S.cat : 'top', warmth: 2, dressiness: 1, state: S.view === 'shopping' ? 'wish' : S.st === 'all' ? 'ready' : S.st, pattern: 'solid', color: '#3a68b5' }, st = id && wearStats(S.days, today())[id], s = stateOf(i), ph = id ? i.photo : S.dlg.photo;
    const quick = !id || s === 'ready' ? '' : `<div class="row quick">${{ order: '<button type="button" class="btn go" data-a="quick" data-id="ready">It arrived</button>', wish: '<button type="button" class="btn go" data-a="quick" data-id="ready">I bought it</button><button type="button" class="btn" data-a="quick" data-id="order">It’s on order</button>' }[s]}</div>`;
    return headD(id ? label(i) : 'Add a piece') + `<form data-f="item" novalidate><div class="looks"><div class="hero" id="prev">${pic(i)}</div>${ph ? `<button type="button" class="real" data-a="photo-big" aria-expanded="false" aria-label="Your photo. Tap to see it larger"><img src="/_blob/${esc(ph)}" alt=""></button>` : ''}</div><div id="drawMsg">${id ? drawMsg(i) : ''}</div>${quick}
    <label for="iName">Name<input id="iName" required maxlength="80" value="${esc(i.name || '')}" placeholder="Navy linen shirt" autocomplete="off"></label>
    <div class="g2"><label for="iCat">Type<select id="iCat">${opt(CATS, i.cat)}</select></label><label for="iState">Status<select id="iState">${opt(id && s !== 'wish' ? Object.fromEntries(Object.entries(STATE).filter(([k]) => k !== 'wish')) : STATE, s)}</select></label></div>
    <div class="g2"><div class="szs" id="sizeRow" data-kind="${sizeKind(i)}">${sizeMenu('iSize', i, i.size || '')}</div><label for="iQty">Quantity<select id="iQty">${[...new Set([...steps(1, 12), String(i.qty || 1)])].map(n => `<option ${+n === (i.qty || 1) ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <label for="iDue" id="dueRow" ${s === 'order' ? '' : 'hidden'}>Expected by<input type="date" id="iDue" value="${esc(i.due || '')}"></label>
    <div class="g2" id="wishRow" ${s === 'wish' ? '' : 'hidden'}><label for="iPrice">Price<input id="iPrice" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(i.price || '')}"></label><label for="iLink">Link<input id="iLink" inputmode="url" autocapitalize="none" value="${esc(i.link || '')}" placeholder="https://" autocomplete="off"></label></div>${s === 'wish' && /^https:\/\//.test(i.link || '') ? `<div><a class="link" href="${esc(i.link)}" target="_blank" rel="noopener">Open the shop page</a></div>` : ''}
    <div class="g2 color"><label for="iColorName">Color<input id="iColorName" maxlength="40" value="${esc(i.colorName || '')}" placeholder="Navy" autocomplete="off"></label><label for="iColor">Swatch<input type="color" id="iColor" value="${esc(i.color)}"></label></div>
    <div class="g2"><label for="iWarm">Warmth<select id="iWarm">${opt(WARM, i.warmth)}</select></label><label for="iDress">Dressiness<select id="iDress">${opt(DRESS, i.dressiness)}</select></label></div>
    <div class="g2"><label for="iPat">Pattern<select id="iPat">${opt(PATTERN, i.pattern || 'solid')}</select></label><label for="iColor2" id="c2Row" ${(i.pattern || 'solid') === 'solid' ? 'hidden' : ''}>Pattern color<input type="color" id="iColor2" value="${esc(i.color2 || '#2f3444')}"></label></div>
    <label for="iNotes">Notes<textarea id="iNotes" rows="2" maxlength="300" placeholder="Fit, fabric, how you wear it">${esc(i.notes || '')}</textarea></label>
    ${id && s !== 'wish' && (S.shop[id] || coming(id)) ? `<p class="dim">${S.shop[id] ? 'You’re looking for a replacement. It’s on your shopping list.' : 'Its replacement is on order.'}</p>` : ''}${st ? `<p class="dim">Worn ${st.n} time${st.n > 1 ? 's' : ''}, last on ${fmt(st.last)}</p>` : ''}
    <div class="row">${assets ? `<button type="button" class="btn" data-a="item-photo" ${S.dlg.busy ? 'disabled' : ''}>${S.dlg.busy ? 'Saving photo…' : ph ? 'Replace photo' : 'Add a photo'}</button>` : ''}${ph ? '<button type="button" class="link" data-a="item-nophoto">Remove photo</button>' : ''}${id && ph && s !== 'wish' && canDraw() ? `<button type="button" class="link" id="redrawBtn" data-a="redraw" data-id="${id}" ${i.redraw ? 'hidden' : ''}>Redraw from photo</button>` : '<span id="redrawBtn" hidden></span>'}</div>
    <div class="dfoot"><button class="btn go">${id ? 'Save changes' : 'Add to closet'}</button>${id ? `<button type="button" class="btn danger" data-a="item-del">Remove from ${s === 'wish' ? 'list' : 'closet'}</button>` : ''}</div></form>`;
  },
  remove: a => { // why a piece is going, and whether to look for another
    const i = S.items[a.id]; if (!i) return headD('Remove') + '<div class="box"><p>This piece is no longer in your closet.</p></div>';
    const on = S.shop[a.id], way = coming(a.id), chip = (act, v, t, is) => `<button type="button" class="chip" data-a="${act}" data-id="${v}" aria-pressed="${is}">${t}</button>`;
    return headD(`Remove ${label(i)}?`) + `<form data-f="remove" novalidate><div class="lab">Why are you removing it? (optional)<div class="chips">${Object.entries(WHY).map(([k, t]) => chip('rm-why', k, t, a.why === k)).join('')}</div></div>${a.why === 'other' ? '<label for="rWhy">Reason<input id="rWhy" maxlength="60" autocomplete="off" enterkeyhint="done"></label>' : ''}
    ${on || way ? `<p class="note">${on ? 'You’re already looking for its replacement. That stays on your shopping list.' : 'Its replacement is on order.'}</p>` : `<div class="lab">Does it need replacing?<div class="places" role="group" aria-label="Does it need replacing?"><button type="button" data-a="rm-swap" data-id="no" aria-pressed="${!a.swap}">No</button><button type="button" data-a="rm-swap" data-id="yes" aria-pressed="${!!a.swap}">Yes</button></div></div>
    ${a.swap ? `<p class="dim">It goes on your shopping list${sample && limits.webSearch ? ', and Claude looks for the same one right away' : ''}.</p><div class="szs">${sizeMenu('rSize', i, wanted(i, a.why), 'Any', '', 'Size to look for')}</div><label class="check"><input type="checkbox" id="rKeep" ${a.keep ? 'checked' : ''}>Keep wearing it until I find one</label>` : ''}`}
    ${i.qty > 1 && !(a.keep && a.swap) ? `<p class="note">You have ${i.qty} of these, and this removes ${i.qty === 2 ? 'both' : 'them all'}. To let some go, tap Cancel and lower the quantity instead.</p>` : ''}
    ${a.keep && a.swap ? '' : '<p class="small dim">It moves to the donation bin, where you can restore it.</p>'}<div class="dfoot"><button class="btn go">${a.swap ? a.keep ? 'Find a replacement' : 'Remove and replace' : 'Remove from closet'}</button><button type="button" class="btn" data-a="item" data-id="${a.id}">Cancel</button></div></form>`;
  },
  me: ({ where }) => {
    const o = outfitAt(where), l = o ? pieces(o.items) : [], look = { ...LOOK0, ...S.prefs.main?.look }, un = notDrawn(l), ch = (k, opts, name) => `<div class="lab">${name}<div class="chips">${Object.entries(opts).map(([v, t]) => `<button type="button" class="chip sm" data-a="look" data-id="${k}:${v}" aria-pressed="${look[k] === v}" ${t[0] === '#' ? `aria-label="${name}: ${v}"` : ''}>${t[0] === '#' ? `<i class="sw" style="background:${t};margin:0"></i>` : t}</button>`).join('')}</div></div>`;
    if (!fullOutfit(l)) return headD('See it on me') + '<p class="note">This outfit has changed. Close this and open it again.</p>';
    return headD(o.name || 'See it on me') + `<div class="box"><div class="stage">${figure(l, look)}</div><p>${l.map(i => esc(label(i))).join('; ')}</p>${un.length ? `<p class="small dim">Not in the drawing: ${un.map(i => esc(label(i))).join(', ')}.</p>` : ''}<button type="button" class="btn fold" data-a="look-open" aria-expanded="${!!S.lookOpen}">Make it look more like me</button>${S.lookOpen ? `${ch('hair', LOOKS.hair, 'Hair')}${ch('tone', LOOKS.tone, 'Hair color')}${ch('beard', LOOKS.tone, 'Beard color')}${ch('glasses', LOOKS.glasses, 'Glasses')}${ch('skin', LOOKS.skin, 'Skin')}` : ''}</div>`;
  },
  buy: ({ id, n }) => {
    const e = entry(id), [k, at] = n.split(':'), f = k === 'own' ? null : e?.got?.[k]?.list[at]; if (!e || (!f && k !== 'own')) return headD('Buy') + '<div class="box"><p>This is no longer on your list.</p></div>';
    const i = e.item, name = f ? f.name : label(i), link = httpsUrl(f ? f.link : i.link), price = f ? f.price : i.price, shop = f?.shop || siteOf(link), size = sizeOf(e);
    return headD(name) + `<div class="box buy"><p>${esc([shop, price && money(price), size && 'size ' + size].filter(Boolean).join(', ')) || 'No shop or price saved.'}</p><a class="btn go" href="${esc(link || webFor(f || i))}" target="_blank" rel="noopener">${link ? `Open ${esc(shop)}` : 'Search for it'}</a><button class="btn" data-a="duet" data-id="${id}" data-n="${n}">Order with Duet</button><button class="btn" data-a="shop-buy" data-id="${id}" data-n="${n}">I’ve ordered it</button><p class="small dim">Tap “I’ve ordered it” once it’s bought, and it moves to On order.</p></div>`;
  },
  duet: ({ id, n }) => headD('Order with Duet') + `<div class="box"><p>Check the order, then paste it into Duet. Duet should ask you before it pays.</p><label for="duetText">Message for Duet<textarea id="duetText" rows="13">${esc(duetOrder(id, ...n.split(':')))}</textarea></label><div class="dfoot"><a class="btn go" href="https://claude.ai/duet" target="_blank" rel="noopener" data-a="duet-go">Copy and open Duet</a><button type="button" class="btn" data-a="duet-copy">Just copy</button></div><p class="small dim">Once it’s ordered, come back and tap I ordered it.</p></div>`,
  paste: () => headD('Paste a list') + `<form data-f="paste"><p>To bring in what Duet knows, send it this message, then paste its answer below. Any other list works too.</p><div class="note small" id="duetMsg" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(DUET)}</div><div><button type="button" class="btn" data-a="copy-duet">Copy message for Duet</button></div><label for="pText">Your list<textarea id="pText" rows="8" required placeholder="Navy linen shirt | top | navy | light | smart | owned"></textarea></label><div class="dfoot">${busyHtml('paste')}${errHtml('paste')}<button class="btn go" ${S.jobs.paste ? 'disabled' : ''}>Add these clothes</button></div></form>`,
  wx: () => {
    const d = S.dlg.arg.date, w = wxFor(d) || {}, t = tripOn(d), can = sample && limits.webSearch, past = (S.prefs.main?.places || []).filter(p => p !== home());
    return headD('Weather') + `<form data-f="wx"><label for="wHome">Your city<input id="wHome" value="${esc(home())}" placeholder="City, state" autocomplete="address-level2" maxlength="80"></label>${past.length ? `<div class="chips" role="group" aria-label="Cities you’ve used">${past.map(p => `<button type="button" class="chip" data-a="wx-place" data-id="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
    <p class="dim">${can ? 'Set this once. The forecast fills in by itself after that, and days on a trip use the trip’s destination.' : 'Forecasts aren’t available in this view.'}${t ? ` ${fmt(d, { weekday: 'long' })} is part of your ${esc(t.dest)} trip.` : ''}</p>
    ${placeFor(d) && can ? `<div><button type="button" class="btn" data-a="wx-get">${wxFor(d) ? 'Refresh the forecast' : 'Get the forecast'}</button></div>` : ''}${/^https:\/\//.test(w.source || '') ? `<p class="small">Forecast from <a href="${esc(w.source)}" target="_blank" rel="noopener">${esc(w.source.split('/')[2])}</a></p>` : ''}
    <details ${w.manual || !can ? 'open' : ''}><summary>Enter ${fmt(d, { weekday: 'long' })}’s weather yourself</summary><div class="g2"><label for="wHi">High °F<input id="wHi" type="number" inputmode="numeric" min="-40" max="130" value="${w.manual ? w.hi : ''}"></label><label for="wLo">Low °F<input id="wLo" type="number" inputmode="numeric" min="-40" max="130" value="${w.manual ? w.lo : ''}"></label><label for="wRain">Rain<select id="wRain">${opt({ 0: 'No', 40: 'Maybe', 80: 'Likely' }, w.manual ? w.rain : 0)}</select></label></div></details><div class="dfoot"><button class="btn go">Save</button></div></form>`;
  },
  style: () => headD('Style notes') + `<form data-f="style"><label for="sText">Claude reads this for every outfit and trip<textarea id="sText" rows="8" maxlength="3000" placeholder="I like relaxed fits and navy. No skinny jeans. Shoes size 10.">${esc(style())}</textarea></label><div class="dfoot"><button class="btn go">Save notes</button></div></form>`,
  trip({ id }) {
    const t = S.trips[id] || { bag: 'carry', start: addDays(today(), 14), end: addDays(today(), 18) };
    return headD(id ? 'Edit trip' : 'Plan a trip') + `<form data-f="trip"><label for="tDest">Where<input id="tDest" required maxlength="80" value="${esc(t.dest || '')}" placeholder="Lisbon, Portugal" autocomplete="off"></label><div class="g2"><label for="tStart">Leave<input id="tStart" type="date" required value="${t.start}"></label><label for="tEnd">Return<input id="tEnd" type="date" required value="${t.end}"></label></div><label for="tPlans">Plans<textarea id="tPlans" rows="4" maxlength="1000" placeholder="Two dinners out, a beach day, lots of walking">${esc(t.plans || '')}</textarea></label><label for="tBag">Bag<select id="tBag">${opt({ personal: 'Personal item only', carry: 'Carry-on', checked: 'Checked suitcase', car: 'Going by car' }, t.bag)}</select></label><label class="check"><input type="checkbox" id="tWash" ${t.laundry ? 'checked' : ''}>I can do laundry there</label><p id="tErr" class="danger" role="alert" hidden></p><div class="dfoot"><button class="btn go">${id ? 'Save trip' : sample ? 'Plan this trip' : 'Save trip'}</button>${id ? '<button type="button" class="btn danger" data-a="trip-del">Delete</button>' : ''}</div></form>`;
  },
  pick(a) {
    const swap = a.swap && S.items[a.swap], q = norm(a.q || ''), cat = a.cat || 'all', st = wearStats(S.days, today()), okTrip = a.target.trip && S.trips[a.target.trip] ? new Set(tripReady(S.trips[a.target.trip]).map(i => i.id)) : null;
    const l = sortItems(own().filter(i => (cat === 'all' || i.cat === cat) && ((okTrip ? okTrip.has(i.id) : !off(i)) || a.init.includes(i.id)) && !(swap && i.id !== a.swap && a.sel.includes(i.id)) && (!q || q.split(' ').every(w => (' ' + searchText(i)).includes(' ' + w))))).sort((x, y) => a.init.includes(y.id) - a.init.includes(x.id));
    const cats = ['all', ...Object.keys(CATS).filter(c => own().some(i => i.cat === c))];
    return headD(swap ? `Swap ${label(swap)}` : 'Choose pieces') + `<div class="box"><input id="pQ" type="search" value="${esc(a.q || '')}" placeholder="Search" aria-label="Search pieces" autocomplete="off"><div class="chips scroll" id="pFilters">${cats.map(c => `<button class="chip" type="button" data-a="pick-cat" data-id="${c}" aria-pressed="${c === cat}">${c === 'all' ? 'All' : CATSHORT[c]}</button>`).join('')}</div><div class="tiles" id="pGrid">${l.map(i => tile(i, 'pick', st, a.sel.includes(i.id))).join('') || '<p>Nothing here.</p>'}</div><div class="dfoot">${swap ? `<button class="btn danger" type="button" data-a="pick-remove">Leave it out</button>` : `<button class="btn go" type="button" data-a="pick-done">Save ${a.sel.length} piece${a.sel.length === 1 ? '' : 's'}</button>`}</div></div>`;
  }
};
function drawDlg(keep) {
  if (!S.dlg) return; const vals = fields(), y = dlg.scrollTop, px = $('pFilters')?.scrollLeft, f = document.activeElement, fid = dlg.contains(f) ? f.id : '', fa = dlg.contains(f) && f.dataset.a ? [f.dataset.a, f.dataset.id] : null; document.body.append(toastEl); const html = DLG[S.dlg.name](S.dlg.arg);
  if (keep === false || !graft(dlg, html)) dlg.innerHTML = html; if (keep !== false) { fill(vals); itemRows(); sizeAgain(vals); } if (!dlg.open) dlg.showModal(); dlg.scrollTop = y; if (px && $('pFilters')) $('pFilters').scrollLeft = px;
  seatToast(); if (keep === false) { const c = dlg.querySelector('#pFilters [aria-pressed=true]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - 60; return; }
  if (fid && $(fid)) { if ($(fid) !== document.activeElement) $(fid).focus({ preventScroll: true }); } else if (fa) [...dlg.querySelectorAll('[data-a]')].find(e => e.dataset.a === fa[0] && e.dataset.id === fa[1])?.focus({ preventScroll: true });
}
// The second measure and another type's scale exist only once the first choice is back in place.
const sizeAgain = v => { for (const id of ['iSize', 'rSize']) if (v?.[id] !== undefined && $(id)) { const i = id === 'iSize' ? draft() : S.items[S.dlg.arg.id]; if (i) resize(id, i, v[id] + (v[id + '2'] ? 'x' + v[id + '2'] : '')); } };
const resize = (id, i, size) => { const f = document.activeElement?.id, el = $(id), none = el.options[0].text, box = el.closest('.szs'); if (readSize(id) === size && !!$(id + '2') === sizeMenu(id, i, size).includes(`id="${id}2"`)) return; box.innerHTML = sizeMenu(id, i, size, none, '', id === 'rSize' ? 'Size to look for' : 'Size'); if (f === id || f === id + '2') $(f)?.focus({ preventScroll: true }); };
const fields = () => Object.fromEntries([...dlg.querySelectorAll('input[id],textarea[id],select[id]')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]));
const fill = v => { for (const k in v || {}) { const e = $(k); if (e && e !== document.activeElement && dlg.contains(e)) e.type === 'checkbox' ? e.checked = v[k] : e.value = v[k]; } };
const draft = () => ({ name: $('iName').value.trim(), cat: $('iCat').value, color: $('iColor').value, pattern: $('iPat').value, color2: $('iPat').value === 'solid' ? '' : $('iColor2').value });
// Its color can change and the drawing follows. Another type or pattern means it was drawn as the wrong thing.
const redrawn = (o, v) => v.cat !== o.cat || v.pattern !== (o.pattern || 'solid') || v.pattern !== 'solid' && v.color2 !== (o.color2 || '#2f3444');
function itemRows() { // keep the form's optional rows and preview in step with what is chosen
  if (S.dlg?.name !== 'item') return; const s = $('iState').value; $('dueRow').hidden = s !== 'order'; $('wishRow').hidden = s !== 'wish'; $('c2Row').hidden = $('iPat').value === 'solid';
  const o = S.items[S.dlg.arg.id], v = draft(), k = sizeKind(v), row = $('sizeRow'); if (row.dataset.kind !== k) { const z = readSize('iSize'); row.dataset.kind = k; row.innerHTML = sizeMenu('iSize', v, SIZES[k].groups.some(([, l]) => l.includes(z.split(/x(?=\d)/)[0])) ? z : ''); }
  $('prev').innerHTML = pic({ ...v, dressiness: +$('iDress').value, art: o?.art, draw: o?.draw && !redrawn(o, v) ? o.draw : null });
}
function openDlg(name, arg = {}) {
  const f = document.activeElement, from = S.dlg ? S.dlg.from : main.contains(f) && f.dataset.a ? [f.dataset.a, f.dataset.id, f.dataset.n] : null;
  quiet(); dropDraft(); S.dlg = { name, arg, from }; drawDlg(false); dlg.scrollTop = 0; snap();
}
const dropDraft = () => { if (S.dlg?.photo && !S.dlg.saved) dropPhoto(S.dlg.photo); };
function closeDlg() { const from = S.dlg?.from; if (S.dlg?.name === 'paste') S.jobs.paste?.ctl.abort(); dropDraft(); S.dlg = null; if (dlg.open) dlg.close(); seatToast(); after(() => { if (from && !S.dlg && !main.contains(document.activeElement)) refocus(from); }); snap(); }
dlg.addEventListener('cancel', e => { e.preventDefault(); closeDlg(); });
let downOut = false; dlg.addEventListener('pointerdown', e => downOut = e.target === dlg);
dlg.addEventListener('click', e => { if (e.target === dlg && downOut && ['pick', 'add', 'filters', 'types'].includes(S.dlg?.name)) closeDlg(); });
// The app that shows this page can give it more height than the screen has room for, which would hide the bar at the foot. So measure what can really be seen.
let sightT = 0; const sight = $('sight'), eye = new IntersectionObserver(l => {
  const { boundingClientRect: b, intersectionRect: v } = l.at(-1), low = Math.round(b.bottom - v.bottom), cut = v.height > 200 && low > 1 ? low : 0, root = document.documentElement; // nearly nothing in sight means the page is hidden, not cut off
  if (v.height > 200 && root.style.getPropertyValue('--cut') !== cut + 'px') root.style.setProperty('--cut', cut + 'px');
}, { threshold: Array.from({ length: 201 }, (_, i) => i / 200) });
const lookAgain = () => { eye.unobserve(sight); eye.observe(sight); }, resight = () => { lookAgain(); clearTimeout(sightT); sightT = setTimeout(() => { scrollTo(0, 0); lookAgain(); }, 400); };
eye.observe(sight); for (const e of ['resize', 'orientationchange', 'pageshow', 'focus', 'touchend']) addEventListener(e, resight, { passive: true }); document.addEventListener('visibilitychange', resight); document.addEventListener('focusout', resight);
const vv = window.visualViewport, fitDlg = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); dlg.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px'); dlg.style.setProperty('--vh', vv.height + 'px'); };
if (vv) { vv.addEventListener('resize', fitDlg); vv.addEventListener('scroll', fitDlg); fitDlg(); }

/* Where a pick lands: a day, an idea or a trip day. The date is fixed when the picker opens. */
function setDay(d, items, extra = {}) { items = items.filter(has); if (!items.length) return clearDay(d); return put('days', d, { ...bare(S.days[d] || {}), ...extra, items, at: Date.now() }); }
function chooseOutfit(d, o) { // what it replaces, and the idea it came from, stay with the day
  const l = ideasFor(d), n = l.findIndex(x => sugKey(x) === sugKey(o)), old = S.days[d], swapped = old?.items?.length && outfitKey(old.items) !== outfitKey(o.items);
  put('days', d, { items: o.items, name: o.name || '', why: o.why || '', occ: S.occ, at: Date.now() }); if (n >= 0 || swapped) setIdeas(d, l.filter((x, m) => m !== n), swapped ? [{ ...old, k: uid() }] : []); page.scrollTo({ top: 0 });
  toast(`Outfit saved for ${d === today() ? 'today' : fmt(d, { weekday: 'long' })}.`, () => { old ? put('days', d, bare(old)) : del('days', d); const c = ideasFor(d); if (n >= 0 && !c.some(x => sugKey(x) === sugKey(o))) setIdeas(d, [...c.slice(0, n), o, ...c.slice(n)].slice(0, 6)); });
}
async function clearDay(d) { const undo = await toBin('days', d); if (undo) toast('Outfit cleared.', undo); }
function openPick(target, sel, swap) { sel = (sel || []).filter(has); openDlg('pick', { target, sel, init: sel, swap, cat: swap ? S.items[swap]?.cat : 'all', q: '' }); }
function savePick(sel) {
  const { target: t, init } = S.dlg.arg; sel = sel.filter(has); closeDlg();
  toastEl.hidden = true; // an older Undo must not reach past this change
  if (t.idea) { const l = ideasFor(t.date); if (!l.some(o => sugKey(o) === t.idea)) return toast('Those ideas have been replaced by new ones.'); return setIdeas(t.date, l.map(o => sugKey(o) === t.idea ? { ...o, items: sel } : o).filter(o => o.items.length)); }
  if (t.trip) { const tr = S.trips[t.trip]; if (!tr || S.jobs['trip-' + t.trip]) return toast('The trip is being planned. Try again when it’s done.'); const gone = init.filter(i => !sel.includes(i)), days = tr.days.map(d => d.date === t.date ? { ...d, items: sel } : d), left = new Set(packIds({ ...tr, days }, has)); return tripSave(tr.id, { days }, Object.fromEntries(gone.filter(i => !left.has(i)).map(i => [i, false]))); }
  if (sel.join() === init.join()) return; const old = S.days[t.date]; setDay(t.date, sel, { why: '' }); if (!sel.length) return; page.scrollTo(0, 0);
  toast(`Outfit saved for ${t.date === today() ? 'today' : fmt(t.date, { weekday: 'long' })}.`, () => old ? put('days', t.date, bare(old)) : del('days', t.date));
}
// "packed" is merged key by key in storage, so it is written that way here too.
function tripSave(id, data, ticks = {}) { return S.trips[id] && change('trips', id, 'update', { ...data, packed: ticks }); }
async function removeItem(id) { const old = S.items[id], undo = old && await toBin('items', id); if (undo) toast(`${label(old)} moved from your ${old.state === 'wish' ? 'shopping list' : 'closet'} to the donation bin.`, undo); }
async function takeOut(id, { why = '', whyText = '', swap, keep, size = '' }) { // out of the closet, onto the shopping list, or both
  const i = S.items[id]; if (!i) return; const add = swap && !S.shop[id], reason = whyOf({ why, whyText }), stay = add && keep;
  if (add) { const { photo, link, due, state, at, replaces, redraw, qty, ...item } = bare(i); if (!await put('shop', id, { item: { ...item, why, whyText }, size, at: Date.now(), got: {} })) return; }
  const undo = stay ? null : await toBin('items', id, null, reason); if (!stay && !undo) { if (add) del('shop', id); return; }
  toast(stay ? `${label(i)} stays in your closet. Its replacement is on your shopping list.` : add ? `${label(i)} removed. Its replacement is on your shopping list.` : `${label(i)} moved from your closet to the donation bin.`, () => { if (add) { S.jobs['shop-' + id]?.ctl.abort(); del('shop', id); } undo?.(); });
  if (add && sample && limits.webSearch) shopFor(id, 'same');
}
function offerOld(id) { // a replacement has arrived while the piece it replaces is still in the closet
  const old = S.items[S.items[id]?.replaces]; if (!old || old.state === 'wish') return;
  ask([`Remove your old ${label(old)}?`, 'Its replacement is here. The old one would move to the donation bin.', 'Remove old one', 'Keep both'], () => takeOut(old.id, {}));
}
async function setStates(list) { const old = list.map(([id]) => [id, { state: stateOf(S.items[id]), due: S.items[id].due || '', notes: S.items[id].notes || '' }]); list.forEach(([id, d]) => patch('items', id, d)); return () => old.forEach(([id, d]) => patch('items', id, d)); }

/* ---------- actions ---------- */
const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('Copying was blocked. Select the text and copy it by hand.'); } };
const locked = () => { if (!S.jobs['trip-' + S.tripId]) return false; toast('Wait for the plan to finish, or tap Stop.'); return true; };
// Everything that removes or clears asks first: what to ask, what happens then, and the words on the button.
const SURE = {
  'clear-day': () => ['Clear this outfit?', 'It moves to the donation bin.', 'Clear outfit'],
  'item-del': () => { const i = S.items[S.dlg.arg.id]; return i.state === 'wish' && [`Remove ${label(i)} from your shopping list?`, 'It moves to the donation bin.', 'Remove']; }, // a piece in the closet gets its own menu instead
  'item-nophoto': () => ['Remove this photo?', S.dlg.arg.id ? 'It moves to the donation bin. The drawing stays.' : 'It won’t be saved with this piece.', 'Remove photo'],
  'wish-nopic': () => ['Remove this picture?', 'Claude will go by your description only.', 'Remove picture'],
  'shop-del': id => [`Remove ${label(entry(id).item)} from your shopping list?`, 'It moves to the donation bin, along with the options found for it.', 'Remove'],
  'shop-clear': (id, b) => [`Clear all ${entry(id).got[b.dataset.n].list.length} options?`, 'They won’t be suggested again. You can bring them back from the ones you passed on.', 'Clear all'],
  'trip-del': () => [`Delete your ${S.trips[S.dlg.arg.id].dest} trip?`, 'Its outfits and packing list go with it to the donation bin.', 'Delete trip'],
  unpack: id => [`Take ${label(S.items[id])} out of this trip?`, 'It leaves the packing list and the trip’s outfits. It stays in your closet.', 'Take it out'],
  unextra: id => [`Remove ${S.trips[S.tripId].extras.find(e => e.id === id).name} from the packing list?`, '', 'Remove'],
  untick: () => ['Untick everything?', 'The whole list goes back to not packed.', 'Untick all'],
  'bin-del': id => [`Delete ${binName(S.trash[id])} for good?`, 'You won’t be able to restore it later.', 'Delete for good'],
  'bin-empty': () => { const n = Object.values(S.trash).filter(t => S.bin === 'all' || placeOf(t) === S.bin).length; return [`Delete ${n} thing${n > 1 ? 's' : ''} for good?`, `${S.bin === 'all' ? 'This empties the whole donation bin.' : `This deletes only what came from ${PLACES[S.bin]}.`} You won’t be able to restore ${n > 1 ? 'them' : 'it'} later.`, 'Delete for good']; }
};
const askEl = $('ask'); let onYes = null;
function ask([title, text, yes, no = 'Cancel'], go) {
  askEl.innerHTML = `<div class="box"><h2 id="askTitle">${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="row"><button class="btn" type="button" data-ask="no" autofocus>${esc(no)}</button><button class="btn go" type="button" data-ask="yes">${esc(yes)}</button></div></div>`;
  onYes = go; askEl.showModal();
}
askEl.addEventListener('click', e => { const v = e.target === askEl ? 'no' : e.target.closest('[data-ask]')?.dataset.ask; if (!v) return; const go = onYes; askEl.close(); if (v === 'yes') go?.(); });
askEl.addEventListener('close', () => onYes = null);
const A = {
  stop: key => S.jobs[key]?.ctl.abort(), close: () => closeDlg(), none() {},
  day: id => { S.date = id; render(); }, occ: id => { S.occ = id; render(); }, tab: id => { S.tab = id; render(); }, 'edit-list': () => { S.editList = !S.editList; render(); },
  suggest: () => { if (!canSave()) return; if (!wearable().length) return toast('Nothing is ready to wear. Change a piece’s status in your closet first.'); suggest(); },
  wear: k => {
    if (!canSave()) return; const o = ideasFor(S.date).find(o => sugKey(o) === k); if (o) chooseOutfit(S.date, o);
  },
  'use-trip': id => canSave() && setDay(S.date, S.trips[id].days.find(x => x.date === S.date).items, { name: 'Trip outfit', why: '' }),
  'edit-day': () => canSave() && openPick({ date: S.date }, S.days[S.date]?.items), 'swap-day': id => canSave() && openPick({ date: S.date }, S.days[S.date].items, id), 'clear-day': () => canSave() && clearDay(S.date),
  'swap-sug': (id, b) => canSave() && openPick({ date: S.date, idea: b.dataset.n }, ideasFor(S.date).find(o => sugKey(o) === b.dataset.n)?.items, id),
  'edit-tripday': (id, b) => { if (!canSave() || locked()) return; const d = S.trips[S.tripId].days[b.dataset.n]; openPick({ trip: S.tripId, date: d.date }, d.items, id); },
  'pick-cat': c => { S.dlg.arg.cat = c; drawDlg(); }, 'pick-done': () => savePick(S.dlg.arg.sel), 'pick-remove': () => savePick(S.dlg.arg.sel.filter(i => i !== S.dlg.arg.swap)),
  pick: id => { const a = S.dlg.arg; if (a.swap) return savePick(a.sel.map(i => i === a.swap ? id : i)); a.sel = a.sel.includes(id) ? a.sel.filter(i => i !== id) : [...a.sel, id]; drawDlg(); },
  'wx-edit': () => canSave() && openDlg('wx', { date: S.date }), 'wx-place': id => { $('wHome').value = id; $('wHi').value = $('wLo').value = ''; F.wx(); }, 'wx-get': () => { if (!$('wHome').value.trim() && !tripOn(S.dlg.arg.date)) return $('wHome').focus(); $('wHi').value = $('wLo').value = ''; F.wx(null, true); }, style: () => canSave() && openDlg('style'),
  add: () => canSave() && openDlg('add'),
  opinion: () => canSave() && openDlg('opinion'), 'op-camera': () => $('opCamera').click(), 'op-photo': () => $('opPhoto').click(), 'op-ask': () => getOpinion(), 'op-new': () => { S.dlg.fresh = true; drawDlg(); dlg.scrollTop = 0; }, 'op-back': () => { S.dlg.fresh = false; drawDlg(); dlg.scrollTop = 0; }, 'op-me': n => { S.op.me = S.op.me === +n ? -1 : +n; drawDlg(); }, 'op-keep': () => canSave() && keepOpinion(),
  'wish-new': () => canSave() && openDlg('wish'), 'wish-pic': () => $('wishPhoto').click(), 'wish-nopic': () => { S.dlg.pic = null; drawDlg(); }, photos: () => canSave() && $('photoInput').click(), camera: () => canSave() && $('cameraInput').click(), paste: () => canSave() && openDlg('paste'), 'new-item': () => canSave() && openDlg('item'), item: id => openDlg('item', { id }),
  cat: id => { S.cat = id; if (S.dlg) closeDlg(); toGrid(); }, types: () => openDlg('types'), 'f-st': id => { S.st = id; drawDlg(); render(); }, fold: () => { S.open = !S.open; render(); }, filters: () => openDlg('filters'),
  'f-tog': id => { const [k, v] = id.split(':'), x = k === 'color' ? v : +v, l = S.f[k]; S.f = { ...S.f, [k]: l.includes(x) ? l.filter(y => y !== x) : [...l, x] }; drawDlg(); render(); },
  'f-off': id => { const [k, v] = id.split(':'); if (k === 'st') S.st = 'all'; else S.f = { ...S.f, [k]: S.f[k].filter(y => String(y) !== v) }; render(); }, 'f-clear': () => { S.st = 'all'; S.f = { warm: [], dress: [], color: [] }; S.q = ''; S.cat = 'all'; S.sort = 'type'; if (S.dlg) closeDlg(); lastHtml = ''; if ($('q')) $('q').value = ''; render(); },
  quick: to => {
    if (!canSave()) return; const id = S.dlg.arg.id, i = S.items[id], v = itemVals(); if (!v) return;
    const d = { ...v, name: v.name || i.name, state: to, due: '', notes: arrived(v.notes, stateOf(i)) }, old = Object.fromEntries(Object.keys(d).map(k => [k, i[k] ?? (k === 'price' ? null : k === 'state' ? 'ready' : k === 'qty' ? 1 : '')]));
    closeDlg(); patch('items', id, d); toast(`${label(d)}: ${STATE[to].toLowerCase()}.`, () => patch('items', id, old)); if (to === 'ready') offerOld(id);
  },
  'photo-big': (_, b) => { const on = dlg.querySelector('.looks').classList.toggle('big'); dlg.querySelector('.real').setAttribute('aria-expanded', on); },
  'item-photo': () => $('onePhoto').click(), redraw: id => { drawHold = false; delete drawTries[id]; drawAsked.add(id); patch('items', id, { redraw: true }); showDraw(id); drawNext(); },
  'item-nophoto': async () => { const id = S.dlg.arg.id; if (!id) { dropPhoto(S.dlg.photo); S.dlg.photo = null; return drawDlg(); } const { got, ...i } = bare(S.items[id]), undo = await toBin('photo', id, i); if (!undo) return; const show = () => S.dlg?.name === 'item' && drawDlg(); show(); toast('Photo moved to the donation bin.', async () => { await undo(); show(); }); },
  'item-del': () => { if (!canSave()) return; const id = S.dlg.arg.id; if (S.items[id].state !== 'wish') return openDlg('remove', { id }); closeDlg(); removeItem(id); },
  'rm-why': k => { const a = S.dlg.arg; a.why = a.why === k ? '' : k; drawDlg(); if (a.swap && !a.picked && $('rSize')) resize('rSize', S.items[a.id], wanted(S.items[a.id], a.why)); if (a.why === 'other') $('rWhy').focus(); }, 'rm-swap': v => { S.dlg.arg.swap = v === 'yes'; drawDlg(); },
  'shop-find': (id, b) => { if (!canSave()) return; S.pane[id] = b.dataset.n; shopFor(id, b.dataset.n); },
  'shop-open': id => { S.more[id] = !S.more[id]; render(); },
  'shop-pane': (id, b) => { S.pane[id] = b.dataset.n; if (!S.jobs['shop-' + id]) delete S.errs['shop-' + id]; render(); },
  'shop-wand': id => { S.more[id] = true; S.pane[id] = 'fresh'; after(() => main.querySelector(`[data-a=shop-pane][data-id="${id}"][data-n=fresh]`)?.focus({ preventScroll: true })); if (!entry(id)?.got?.fresh?.list.length && canSave()) shopFor(id, 'fresh'); },
  'shop-pass': (id, b) => { const [k, n] = b.dataset.n.split(':'); if (canSave()) passOn(id, k, +n); }, 'shop-clear': (id, b) => canSave() && passOn(id, b.dataset.n, null),
  'shop-past': (id, b) => { S.past[id] = S.past[id] === b.dataset.n ? '' : b.dataset.n; render(); },
  'shop-unpass': (id, b) => { const n = b.dataset.n, at = n.indexOf(':'); if (canSave()) unpass(id, n.slice(0, at), [n.slice(at + 1)]); },
  buy: (id, b) => openDlg('buy', { id, n: b.dataset.n }),
  'shop-del': async id => { if (!canSave()) return; S.jobs['shop-' + id]?.ctl.abort(); delete S.more[id]; if (!S.shop[id]) return removeItem(id); const old = S.shop[id], undo = await toBin('shop', id); if (undo) toast(`${label(old.item)} moved from your shopping list to the donation bin.`, undo); },
  bin: id => { S.bin = id; render(); }, 'bin-del': id => canSave() && purge([S.trash[id]]),
  'bin-empty': () => { if (!canSave()) return; purge(Object.values(S.trash).filter(t => S.bin === 'all' || placeOf(t) === S.bin)); },
  restore: async id => { if (!canSave()) return; const t = S.trash[id]; if (t && await restore(id)) toast(`${binName(t)} is back in ${{ closet: 'your closet', shop: 'your shopping list', trips: 'your trips', days: 'your week', photo: 'your closet' }[placeOf(t)]}.`); },
  'shop-buy': async (id, b) => {
    if (!canSave()) return; const E = entry(id); if (!E) return; const [k, n] = b.dataset.n.split(':'), f = E.got?.[k]?.list[n], i = E.item, nid = uid(); if (!f && k !== 'own') return; if (S.dlg) closeDlg();
    S.jobs['shop-' + id]?.ctl.abort();
    if (E.want && ['own', 'same'].includes(k)) { // the very thing on the list: it just moves to On order
      const old = { state: 'wish', notes: i.notes || '', price: i.price ?? null, link: i.link || '' }; patch('items', id, { state: 'order', due: '', notes: arrived(i.notes, 'wish'), ...(f ? { price: f.price ?? i.price ?? null, link: f.link || i.link || '' } : {}) });
      return toast(`${label(i)} moved to On order.`, () => patch('items', id, old));
    }
    const kind = E.want ? 'items' : 'shop', e = bare(S[kind][id]);
    const same = k === 'same', color = f.color || (same ? i.color : colorHex('', f.colorName || f.name)), size = sizeOf(E);
    const d = { name: clip(same ? i.name : f.name, 80), cat: i.cat, warmth: i.warmth, dressiness: i.dressiness, colorName: same ? i.colorName || '' : f.colorName, color: same ? i.color : color, color2: same ? i.color2 || '' : '', pattern: same ? i.pattern || 'solid' : 'solid', ...(same && i.art ? { art: i.art } : {}), ...(same && i.draw ? { draw: i.draw } : {}), state: 'order', due: '', notes: '', ...(size ? { size } : {}), price: f.price, link: f.link, ...(E.want ? {} : { replaces: id }), at: Date.now() };
    const undo = await toBin(kind, id); if (!undo) return; put('items', nid, d); toast(`${label(d)} moved to On order.`, () => { del('items', nid); undo(); });
  },
  'q-stop': () => { S.queue.stop = true; S.queue.ctl?.abort(); }, 'q-go': () => runQueue(), 'q-close': () => { S.queue = null; drawQueue(); },
  hist: () => { S.histN = 14; location.hash = 'past'; }, 'hist-tab': id => { S.hist = id; page.scrollTo(0, 0); render(); }, 'hist-open': id => { S.histOpen[id] = !S.histOpen[id]; render(); }, 'hist-more': () => { S.histN += 14; render(); },
  again: id => { if (!canSave()) return; const o = outfitAt(id); if (!o || !o.items.every(has)) return; S.date = today(); location.hash = 'today'; chooseOutfit(S.date, { items: o.items, name: o.name, why: '' }); },
  star: id => { // a second tap takes it off again, with an undo in case that was a slip
    if (!canSave()) return; const o = outfitAt(id); if (!o?.items?.length) return; const k = outfitKey(o.items), old = S.faves[k]; if (old) { del('faves', k); return toast('No longer a favorite.', () => put('faves', k, bare(old))); }
    const when = id.startsWith('past:') ? id.split(':')[1] : S.date; put('faves', k, { items: o.items, name: o.name || `Outfit from ${short(when)}`, why: o.why || '', at: Date.now(), seen: 0 }); toast('Added to favorites. It will come up more often.');
  },
  'see-me': id => openDlg('me', { where: id }), 'look-open': () => { S.lookOpen = !S.lookOpen; drawDlg(); }, look: id => { if (!canSave()) return; const [k, v] = id.split(':'); savePrefs({ look: { ...S.prefs.main?.look, [k]: v } }); drawDlg(); },
  duet: (id, b) => openDlg('duet', { id, n: b.dataset.n }), 'duet-go': () => { copy($('duetText').value, 'Copied. Paste it into Duet.'); }, 'duet-copy': () => copy($('duetText').value, 'Copied. Paste it into Duet.'),
  'copy-duet': () => copy(DUET, 'Copied. Paste it into Duet.'),
  'new-trip': () => canSave() && openDlg('trip'), 'edit-trip': () => canSave() && !locked() && openDlg('trip', { id: S.tripId }), 'plan-trip': () => canSave() && planTrip(S.tripId),
  'swap-plan': () => { if (!canSave() || locked()) return; restorePlan(S.tripId); toast('Switched plans. Tap again to switch back.'); },
  'trip-del': async () => { if (!canSave()) return; const id = S.dlg.arg.id, old = S.trips[id]; closeDlg(); location.hash = 'trips'; const undo = await toBin('trips', id); if (undo) toast(`${old.dest} moved to the donation bin.`, undo); },
  unpack: id => { if (!canSave() || locked()) return; const t = S.trips[S.tripId], was = !!t.packed?.[id], trav = (t.travel || []).includes(id), on = new Set((t.days || []).filter(d => d.items?.includes(id)).map(d => d.date)), rm = l => (l || []).filter(i => i !== id); tripSave(t.id, { travel: rm(t.travel), days: (t.days || []).map(d => ({ ...d, items: rm(d.items) })) }, { [id]: false }); toast(`${label(S.items[id])} taken out of every day.`, () => { const c = S.trips[t.id]; if (c) tripSave(t.id, { travel: trav ? [...rm(c.travel), id] : c.travel || [], days: c.days.map(d => on.has(d.date) ? { ...d, items: [...rm(d.items), id] } : d) }, { [id]: was }); }); },
  unextra: id => { if (!canSave() || locked()) return; const t = S.trips[S.tripId], n = t.extras.findIndex(e => e.id === id), e = t.extras[n], was = !!t.packed?.[id]; tripSave(t.id, { extras: t.extras.filter(x => x.id !== id) }, { [id]: false }); toast(`${e.name} removed.`, () => { const c = (S.trips[t.id]?.extras || []).filter(x => x.id !== id); tripSave(t.id, { extras: [...c.slice(0, n), e, ...c.slice(n)] }, { [id]: was }); }); },
  untick: () => { const t = S.trips[S.tripId], old = { ...t.packed }; tripSave(t.id, {}, Object.fromEntries(Object.keys(old).map(k => [k, false]))); toast('Everything unticked.', () => tripSave(t.id, {}, old)); },
  'copy-list': () => { const t = S.trips[S.tripId]; copy([`Packing for ${t.dest}`, ...pieces(packIds(t, has)).map(i => '- ' + label(i)), ...(t.extras || []).map(e => `- ${e.name}${e.qty > 1 ? ' × ' + e.qty : ''}`)].join('\n'), 'Packing list copied.'); }
};
const toGrid = () => after(() => { const s = main.querySelector('.stick'), y = s && s.getBoundingClientRect().top; if (s && page.scrollTop > 0 && y <= 60) page.scrollTo(0, main.querySelector('#grid').getBoundingClientRect().top + page.scrollTop - s.offsetHeight - s.offsetTop * 0 - 70); main.querySelectorAll('.chips.scroll [aria-pressed=true]').forEach(c => { const p = c.parentNode; if (c.offsetLeft < p.scrollLeft || c.offsetLeft + c.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollLeft = c.offsetLeft - 40; }); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
  if (!SURE[a]) return A[a]?.(b.dataset.id, b);
  const q = SURE[a](b.dataset.id, b); if (!q) return A[a](b.dataset.id, b);
  if (canSave() && !(['unpack', 'unextra', 'untick'].includes(a) && locked())) ask(q, () => A[a](b.dataset.id, b));
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'planText') S.plan = t.value; else if (t.id === 'extraName') S.extra = t.value; else if (t.id === 'q') { S.q = t.value; render(); }
  else if (t.id === 'pQ') { S.dlg.arg.q = t.value; drawDlg(); }
  else if (t.id === 'iColorName') { const h = colorHex('', t.value); if (h !== '#8a8f9c') $('iColor').value = h; itemRows(); }
  else if (t.id === 'iName') { const c = !S.dlg.arg.id && !S.dlg.catSet && guessCat(t.value); if (c) $('iCat').value = c; if (!S.dlg.arg.id && !S.dlg.patSet) $('iPat').value = guessPattern(t.value); itemRows(); }
  else if (['iColor', 'iColor2'].includes(t.id)) itemRows();
  snap();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.size) { const id = t.dataset.size; if (entry(id) && canSave()) saveEntry(id, { size: readSize('size-' + id) }); else render(); }
  else if (t.id === 'sort') { S.sort = t.value; render(); }
  else if (['iState', 'iCat', 'iPat'].includes(t.id)) { if (t.id === 'iCat') S.dlg.catSet = true; if (t.id === 'iPat') S.dlg.patSet = true; itemRows(); }
  else if (['iSize', 'rSize'].includes(t.id)) { if (t.id === 'rSize') S.dlg.arg.picked = true; resize(t.id, t.id === 'iSize' ? draft() : S.items[S.dlg.arg.id], readSize(t.id)); }
  else if (t.id === 'rSize2') S.dlg.arg.picked = true;
  else if (t.id === 'rKeep') { S.dlg.arg.keep = t.checked; drawDlg(); }
  else if (t.dataset.c === 'pack') { if (!canSave()) return t.checked = !t.checked; tripSave(S.tripId, {}, { [t.dataset.id]: t.checked }); }
  else if (t.id === 'cameraInput') { const f = [...t.files]; t.value = ''; if (S.dlg?.name === 'add') closeDlg(); addPhotos(f, true); }
  else if (t.id === 'photoInput') { const f = [...t.files]; t.value = ''; if (S.dlg?.name === 'add') closeDlg(); addPhotos(f); }
  else if (t.id === 'tStart' && $('tEnd').value < t.value) $('tEnd').value = addDays(t.value, 3);
  else if (['opCamera', 'opPhoto'].includes(t.id) && t.files[0]) { const f = t.files[0]; t.value = ''; takeOpinion(f); }
  else if (t.id === 'wishPhoto' && t.files[0]) { const f = t.files[0], d = S.dlg; t.value = ''; shrink(f).then(blob => { if (S.dlg !== d || d?.name !== 'wish') return; d.pic = { blob, url: URL.createObjectURL(blob) }; drawDlg(); }).catch(() => toast('That picture couldn’t be opened. Try another one.')); }
  else if (t.id === 'onePhoto' && t.files[0]) { const f = t.files[0]; t.value = ''; onePhoto(f); }
});
async function onePhoto(f) { // the upload belongs to the dialog that started it, whatever is open when it ends
  const d = S.dlg, id = d?.arg.id; if (d?.name !== 'item') return; d.busy = true; d.failed = false; drawDlg();
  d.wait = upload(f).then(async photo => {
    if (id) { const old = bare(S.items[id] || {}); if (!await patch('items', id, { photo, redraw: true })) dropPhoto(photo); else if (old.photo) put('trash', uid(), { kind: 'photo', ref: id, data: old, at: Date.now() }); }
    else if (S.dlg === d) { dropPhoto(d.photo); d.photo = photo; } else dropPhoto(photo);
  }).catch(() => { d.failed = true; toast('That photo couldn’t be saved. Try a JPEG or PNG.'); }).finally(() => { d.busy = false; if (S.dlg === d) drawDlg(); });
}
function itemVals() { // null when the link can't be used
  let link = $('iLink').value.trim().replace(/^http:\/\//i, 'https://'); if (link && !/^https:\/\//i.test(link)) link = 'https://' + link;
  if (link && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(link)) { if ($('wishRow').hidden) link = ''; else { toast('That link doesn’t look right. Paste the shop page’s full address, or leave it blank.'); $('iLink').focus(); return null; } }
  const s = $('iState').value; return { ...draft(), state: s, due: s === 'order' ? $('iDue').value : '', warmth: +$('iWarm').value, dressiness: +$('iDress').value, size: readSize('iSize'), qty: +$('iQty').value, colorName: $('iColorName').value.trim(), notes: $('iNotes').value.trim(), price: +$('iPrice').value > 0 ? +$('iPrice').value : null, link };
}
const F = {
  async wish() {
    if (!canSave()) return; const text = $('nText').value.trim(), size = $('nSize').value.trim(), pic = S.dlg.pic?.blob;
    if (!text && !pic) { $('nErr').textContent = 'Describe the piece or add a picture first.'; $('nErr').hidden = false; return $('nText').focus(); }
    await addWish(text, size, pic);
  },
  async item(form) {
    if (!canSave()) return; const D = S.dlg, id = D.arg.id; if (D.saving) return; const d = itemVals(); if (!d) return; if (!d.name) { toast('Give it a name first.'); return $('iName').focus(); }
    if (D.busy && !id) { D.saving = true; form.querySelector('.go').textContent = 'Saving photo…'; await D.wait; D.saving = false; if (S.dlg !== D) return; }
    const was = id && stateOf(S.items[id]);
    if (id) { const o = S.items[id], turned = o.look && ['name', 'cat', 'colorName', 'pattern'].some(k => (o[k] || '') !== (d[k] || '')); patch('items', id, { ...d, ...(turned ? { look: '' } : {}), ...(o.draw && redrawn(o, d) ? { draw: null, redraw: !!o.photo } : {}) }); } else { D.saved = true; reveal(d); put('items', uid(), { ...d, ...(D.photo ? { photo: D.photo, redraw: true } : {}), at: Date.now() }); }
    closeDlg(); toast(D.failed && !D.photo && !id ? `${d.name} added, but its photo couldn’t be saved. Open it to try again.` : id ? 'Changes saved.' : `${d.name} added.`); if (was === 'order' && d.state === 'ready') offerOld(id);
  },
  remove() { if (!canSave()) return; const a = S.dlg.arg, v = { ...a, whyText: a.why === 'other' ? $('rWhy').value.trim() : '', size: a.swap ? readSize('rSize') : '' }; closeDlg(); takeOut(a.id, v); },
  paste() { const t = $('pText').value; if (t.trim()) addList(t); },
  wx(_, force) {
    const h = $('wHome').value.trim(), hi = $('wHi').value, lo = $('wLo').value, date = S.dlg.arg.date, moved = h !== home();
    if (moved) { for (const d in S.wx) if (!S.wx[d].manual) delete S.wx[d]; savePrefs({ home: h, places: [...new Set([h, home(), ...(S.prefs.main?.places || [])])].filter(Boolean).slice(0, 5) }); }
    if (hi !== '' || lo !== '') { const x = +(hi === '' ? +lo + 12 : hi), y = +(lo === '' ? +hi - 12 : lo); S.wx[date] = { hi: Math.max(x, y), lo: Math.min(x, y), rain: +$('wRain').value, sky: '', manual: true, at: Date.now() }; } else if (S.wx[date]?.manual) delete S.wx[date];
    saveWx(); closeDlg(); if ((h || tripOn(date)) && (moved || force) && sample && limits.webSearch) { S.jobs.wx?.ctl.abort(); after(() => work('wx', 'Checking the weather…', sig => dayWeather(sig, date))); }
  },
  style() { savePrefs({ style: $('sText').value.trim() }); closeDlg(); toast('Style notes saved.'); },
  trip() {
    if (!canSave()) return; const id = S.dlg.arg.id, start = $('tStart').value, end = $('tEnd').value, er = m => { $('tErr').textContent = m; $('tErr').hidden = false; };
    if (!start || !end || end < start) return er('The return date must be on or after the day you leave.'); if (span(start, end) > 20) return er('Trips can be up to 21 days. Split a longer one in two.'); if (!id && end < today()) return er('Those dates have already passed.');
    const d = { dest: $('tDest').value.trim(), start, end, plans: $('tPlans').value.trim(), bag: $('tBag').value, laundry: $('tWash').checked }; if (!d.dest) return er('Add a destination.');
    if (id) {
      const t = S.trips[id], shift = span(t.start, start), moveAll = span(t.start, t.end) === span(start, end) || start > t.end || end < t.start, old = { dest: t.dest, start: t.start, end: t.end, plans: t.plans, bag: t.bag, laundry: t.laundry, days: t.days || [], prev: t.prev || null };
      const by = Object.fromEntries((t.days || []).map(x => moveAll && shift ? [addDays(x.date, shift), { ...x, wx: null }] : [x.date, x])), dates = range(start, end), lost = (t.days || []).length && Object.keys(by).some(k => !dates.includes(k) && by[k].items?.length);
      if (d.dest !== t.dest) for (const k in by) by[k] = { ...by[k], wx: null };
      patch('trips', id, { ...d, ...(shift || d.end !== t.end ? { prev: null } : {}), days: dates.map(x => ({ ...(by[x] || { plan: '', note: '', items: [], wx: null }), date: x })) }); closeDlg();
      return toast(lost ? 'Trip saved. Outfits outside the new dates were removed.' : t.planned ? 'Trip saved. Your outfits are kept. Plan again for new ones.' : 'Trip saved.', () => patch('trips', id, old));
    }
    const n = uid(); put('trips', n, { ...d, days: range(start, end).map(x => ({ date: x, plan: '', note: '', items: [], wx: null })), extras: [], travel: [], packed: {}, gaps: [], at: Date.now() }); closeDlg(); S.tab = 'pack'; location.hash = 'trip-' + n;
    if (sample) planTrip(n);
  },
  extra() { if (!canSave() || locked()) return; const n = $('extraName').value.trim(); if (!n) return; const t = S.trips[S.tripId], id = 'x-' + slug(n); S.extra = ''; $('extraName').value = ''; $('extraName').focus(); if ((t.extras || []).some(e => e.id === id)) return toast('That’s already on the list.'); patch('trips', t.id, { extras: [...(t.extras || []), { id, name: clip(n, 80), qty: 1, group: 'Other', mine: true }] }); }
};
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.f !== 'extra') document.activeElement?.blur?.(); F[e.target.dataset.f]?.(e.target); });

function route() {
  const h = location.hash.slice(1), was = S.view + S.tripId;
  if (h.startsWith('trip-')) { S.view = 'trip'; S.tripId = h.slice(5); } else { S.view = ['closet', 'trips', 'trash', 'shopping', 'past'].includes(h) ? h : 'today'; S.tripId = null; }
  if (S.view === 'shopping') clearFilters();
  if (S.view + S.tripId !== was) { if (S.dlg) closeDlg(); quiet(); S.editList = false; page.scrollTo(0, 0); } render(); snap();
}
addEventListener('hashchange', () => { if (askEl.open) askEl.close(); route(); });
const tick = () => { if (S.ready && today() !== S.day) render(); else autoWeather(); };
document.addEventListener('visibilitychange', () => document.hidden || tick()); setInterval(tick, 30000);

/* keep unsaved typing across a page update */
const snap = () => window.claude?.hot?.snapshot(() => ({ date: S.date, occ: S.occ, plan: S.plan, extra: S.extra, st: S.st, cat: S.cat, f: S.f, q: S.q, sort: S.sort, tab: S.tab, dlg: S.dlg ? { name: S.dlg.name, arg: S.dlg.arg } : null, vals: S.dlg ? fields() : null }));
document.body.insertAdjacentHTML('afterbegin', clipDefs());
async function start(d) {
  if (d?.date) { const { dlg: o, vals, ...rest } = d; Object.assign(S, rest); if (S.date < today()) S.date = today(); S.back = o ? { o, vals } : null; }
  route(); snap();
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  connected = Promise.all([use('assets').then(a => { assets = a; }), use('sample').then(async x => { if (x) { limits = await x.limits().catch(() => ({})) || {}; sample = x; } })]).then(render);
  db = await use('db'); if (!db) { S.noDb = true; return render(); }
  subscribe();
  if (S.back) { const t = setInterval(() => { if (!S.ready) return; clearInterval(t); S.dlg = S.back.o; drawDlg(false); fill(S.back.vals); }, 200); }
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
