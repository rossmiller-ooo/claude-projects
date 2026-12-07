export const APP_VERSION = "202612072105";
import { getBrowserPosition, buildProfile, placeLabel, refreshClimate, refreshPlaceName } from "./zone.js?v=202612072105";
import * as ai from "./ai.js?v=202612072105";
import { loadPhoto, shrink } from "./photos.js?v=202612072105";
import { illustrationSvg, photoOverlaySvg, planSvg, SEASONS, esc, bedsOf, bedOf, hasPhotoOverlay, shortName } from "./scene.js?v=202612072105";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = $("#app");
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(`gw.${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) {
    try { localStorage.setItem(`gw.${k}`, JSON.stringify(v)); return true; }
    catch { toast("This browser's storage is full. Delete an old plan or conversation to save new ones."); return false; }
  },
};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const profile = () => store.get("profile", null);
const plans = () => store.get("plans", []);
const savePlans = (list) => store.set("plans", list);
const getPlan = (id) => plans().find((p) => p.id === id);
function putPlan(rec) {
  const list = plans();
  const i = list.findIndex((p) => p.id === rec.id);
  if (i >= 0) list[i] = rec; else list.unshift(rec);
  if (!savePlans(list)) {
    // Out of room: keep the newest plans' photos, drop the rest.
    list.forEach((p, j) => { if (j > 2) p.photos = []; });
    savePlans(list);
  }
}
const chats = () => store.get("chats", []);
const saveChats = (list) => store.set("chats", list);

// ---------- ui helpers ----------
let toastTimer;
function toast(msg, ms = 5000) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}
let busyTimer;
function busy(on, steps = [], sub = "") {
  const b = $("#busy");
  clearInterval(busyTimer);
  if (!on) { b.hidden = true; return; }
  b.hidden = false;
  let i = 0;
  $("#busy-text").textContent = steps[0] || "Working…";
  $("#busy-sub").textContent = sub;
  if (steps.length > 1) busyTimer = setInterval(() => { i = Math.min(i + 1, steps.length - 1); $("#busy-text").textContent = steps[i]; }, 9000);
}
function showError(e) {
  console.error(e);
  if (e?.code === "nokey") { toast(e.message); location.hash = "#settings"; return; }
  toast(e?.message || "Something went wrong.", 8000);
}
const h = (strings, ...vals) => strings.reduce((out, s, i) => out + s + (i < vals.length ? vals[i] : ""), "");

function md(text) {
  // Minimal, safe markdown: paragraphs, - lists, **bold**, *italic*, ### headings.
  const lines = esc(text || "").split(/\n/);
  let html = "", list = false, para = [];
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<i>$2</i>");
  const flush = () => { if (para.length) { html += `<p>${inline(para.join(" "))}</p>`; para = []; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (/^[-*•] /.test(line)) { flush(); if (!list) { html += "<ul>"; list = true; } html += `<li>${inline(line.slice(2))}</li>`; continue; }
    if (list) { html += "</ul>"; list = false; }
    if (!line) { flush(); continue; }
    const hm = line.match(/^#{1,4} (.*)/);
    if (hm) { flush(); html += `<h3>${inline(hm[1])}</h3>`; continue; }
    para.push(line);
  }
  flush(); if (list) html += "</ul>";
  return html;
}

function updateChrome(route) {
  $$(".tabs-nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === route));
  const p = profile();
  const chip = $("#zonechip");
  if (p) { chip.hidden = false; chip.textContent = `📍 ${cityLabel(p)}`; chip.setAttribute("aria-label", `${cityLabel(p)}: hardiness zone ${p.zone}. Tap for details.`); } else chip.hidden = true;
}

const cityLabel = (p) => p.city || (p.zip ? `ZIP ${p.zip}` : "Your location");

// What a zone means, in plain words, by zone number.
function zoneMeaning(zone) {
  const n = parseInt(zone, 10);
  if (n <= 3) return "Very cold winters, often below −30 °F. Stick to the hardiest perennials, shrubs and trees, and plan vegetables around a short season.";
  if (n <= 5) return "Cold winters, roughly −30 to −10 °F. Perennials need to be rated for your zone or colder; tender plants are grown as annuals.";
  if (n <= 7) return "Moderate winters, roughly −10 to 10 °F. A wide range of plants do well, though many Mediterranean herbs and evergreen shrubs need a sheltered spot.";
  if (n <= 9) return "Mild winters, roughly 10 to 30 °F. A long growing season, often with two vegetable seasons a year; tropical plants need protection on cold nights.";
  if (n <= 11) return "Very mild winters, roughly 30 to 50 °F, and frost is rare. Many plants grown as annuals elsewhere live for years here, and cool-season vegetables grow through winter.";
  return "Tropical: it essentially never gets cold. Heat- and humidity-loving plants thrive; plants that need winter chill struggle.";
}

function openZoneSheet() {
  const p = profile();
  const dlg = $("#zonesheet");
  if (!p || !dlg) return;
  const frost = p.frostFree ? "Frost is rare here" : p.lastFrost ? `Last frost around <b>${esc(p.lastFrost)}</b>, first frost around <b>${esc(p.firstFrost)}</b>${p.seasonDays ? ` (${p.seasonDays} frost-free days)` : ""}` : "Frost dates haven't loaded yet";
  dlg.innerHTML = h`
    <div class="sheet-body">
      <button class="sheet-x" type="button" aria-label="Close">✕</button>
      <div class="muted small">📍 ${esc([p.city, p.stateCode || p.state].filter(Boolean).join(", ") || cityLabel(p))}${p.zip ? ` · ${esc(p.zip)}` : ""}</div>
      <h2 id="zonesheet-title" style="margin:.2rem 0 .3rem">Hardiness zone ${esc(p.zone)}</h2>
      <p class="muted small" style="margin:0 0 .8rem">Average coldest winter night: ${esc(p.zoneRange || "unknown")}</p>
      <p>${zoneMeaning(p.zone)}</p>
      <p class="small">${frost}.</p>
      <details class="small"><summary>What do zones mean?</summary>
        <p style="margin:.5rem 0">Zones come from the average coldest night of the year (${esc(p.zoneSource)}). A plant labeled "hardy to zone ${esc(String(parseInt(p.zone, 10)))}" or a lower number should survive winters here. Lower numbers are colder.</p>
        <p style="margin:0">Zones only measure winter cold. They don't account for summer heat, fog or rainfall, so recommendations also take your local climate into account.</p>
      </details>
      <hr style="border:0;border-top:1px solid var(--line);margin:1rem 0">
      <div class="label" style="margin-top:0">Wrong place?</div>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center">
        <button class="btn sm" type="button" id="sheet-useloc">📍 Use my location</button>
        <form id="sheet-zip" style="display:flex;gap:.4rem"><input type="text" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="ZIP code" aria-label="ZIP code" required style="width:7.5rem"><button class="btn sm ghost" type="submit">Go</button></form>
      </div>
      <p class="small muted" id="sheet-msg" style="margin:.5rem 0 0">On a plane or VPN, "Use my location" can be far off. A ZIP code is more reliable.</p>
      <p class="small muted" style="margin:1rem 0 0;font-size:.78rem">Sources: zone ${p.zoneSource?.startsWith("USDA") ? `from the ${esc(p.zoneSource)}` : esc(p.zoneSource || "")}; frost dates averaged over 1991–2020.</p>
    </div>`;
  const msg = $("#sheet-msg", dlg);
  const set = async (args) => { if (await setLocation(args, msg)) { dlg.close(); toast(`Location set to ${cityLabel(profile())}.`); } };
  $(".sheet-x", dlg).addEventListener("click", () => dlg.close());
  $("#sheet-useloc", dlg).addEventListener("click", async () => {
    msg.textContent = "Asking for your location…";
    try { await set(await getBrowserPosition()); } catch (e) { msg.textContent = e.message; }
  });
  $("#sheet-zip", dlg).addEventListener("submit", (e) => { e.preventDefault(); set({ zip: $("input", e.target).value.trim() }); });
  dlg.showModal();
}

// Looks up a location and saves it. Reports progress and errors in msgEl.
async function setLocation(args, msgEl) {
  msgEl.textContent = "Looking up your zone and frost dates…";
  try {
    store.set("profile", await buildProfile(args));
    route();
    return true;
  } catch (e) { msgEl.textContent = e.message; return false; }
}

// ---------- router ----------
const routes = { home: renderHome, plan: renderPlanForm, p: renderResults, ask: renderAsk, settings: renderSettings };
function route() {
  const [name, arg] = (location.hash.slice(1) || "home").split("/");
  const fn = routes[name] || renderHome;
  updateChrome(name === "p" ? "plan" : name in routes ? name : "home");
  window.scrollTo(0, 0);
  fn(arg);
}
window.addEventListener("hashchange", route);

// ---------- updates ----------
// GitHub Pages lets the phone reuse its saved copy of the page for 10 minutes, so after a
// deploy the app would keep running the old version. On open and on every return to the
// app, ask the server (bypassing the cache) which version is live, and reload into it.
async function checkForUpdate() {
  let live;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    live = (await r.json()).version;
  } catch { return; }
  if (!live || live <= APP_VERSION) return;
  if (sessionStorage.getItem("gw.reloadedFor") === live) return; // already tried; don't loop
  const go = () => { sessionStorage.setItem("gw.reloadedFor", live); location.replace(`${location.pathname}?v=${live}${location.hash}`); };
  const page = location.hash.replace("#", "").split("/")[0];
  const busy = !$("#busy").hidden;
  if (!busy && ["", "home", "settings", "p"].includes(page)) return go();
  // Mid-task (a plan form or a conversation): offer it instead of losing what's typed.
  const t = $("#toast");
  t.innerHTML = `A new version is ready. <button class="linkbtn" id="doupdate" style="color:#fff">Update now</button>`;
  t.hidden = false; clearTimeout(toastTimer);
  $("#doupdate").addEventListener("click", go);
}
checkForUpdate();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(); });
$("#zonechip").addEventListener("click", openZoneSheet);
// Fix city names saved before they came from the ZIP code.
refreshPlaceName(profile()).then((p) => { if (p) { store.set("profile", p); route(); } }).catch(() => {});
$("#zonesheet").addEventListener("click", (e) => { if (e.target.id === "zonesheet") e.target.close(); }); // tap outside to close

// ---------- home ----------
function keyBanner() {
  if (ai.getKey()) return "";
  return `<div class="notice" style="margin-bottom:1.25rem"><b>One-time setup:</b> add your Anthropic API key in <a href="#settings">Settings</a> to get recommendations and advice. It stays on this device only.</div>`;
}

function locationCard(p) {
  if (!p) return h`
    <div class="loc">
      <h3>Start with your location</h3>
      <p class="muted">Your hardiness zone and frost dates shape every recommendation.</p>
      <button class="btn" id="useloc">📍 Use my location</button>
      <form class="zipform" id="zipform"><input type="text" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="or ZIP code" aria-label="ZIP code" required><button class="btn ghost" type="submit">Go</button></form>
      <p class="small muted" id="locmsg" style="margin-top:.6rem"></p>
    </div>`;
  const missing = !p.frostFree && !p.lastFrost;
  const frostVal = (v) => (p.frostFree ? "Rare" : v || "—");
  const extra = [p.zoneRange ? `Winter low ${esc(p.zoneRange)}` : "", p.frostFree ? "frost is rare, so you can grow year-round" : p.seasonDays ? `${p.seasonDays} frost-free days` : ""].filter(Boolean).join(" · ");
  return h`
    <div class="loc">
      <div class="muted small">Growing conditions for <b>${esc(placeLabel(p))}</b></div>
      <div class="stats">
        <div><div class="stat">${esc(p.zone)}</div><div class="muted small">Zone</div></div>
        <div><div class="stat">${frostVal(p.lastFrost)}</div><div class="muted small">Last frost</div></div>
        <div><div class="stat">${frostVal(p.firstFrost)}</div><div class="muted small">First frost</div></div>
      </div>
      ${extra ? `<p class="small muted" style="margin:.6rem 0 0">${extra}</p>` : ""}
      ${missing ? `<p class="small" id="climatemsg" style="margin:.4rem 0 0">Frost dates didn't load${p.climateError ? ` (${esc(p.climateError)})` : ""}. <button class="linkbtn" id="retryclimate">Retry</button></p>` : ""}
    </div>`;
}

function renderHome() {
  const p = profile();
  const list = plans();
  app.innerHTML = h`
    ${keyBanner()}
    <section class="hero">
      <div>
        <h1>Grow what belongs where you live.</h1>
        <p class="lead muted">Share a photo of a spot in your yard and what you'd like from it. You'll get vegetables, flowers or landscape plants suited to your zone, and a picture of how it could look once it's grown in.</p>
        <div class="bigbtns">
          <a class="bigbtn" href="#plan"><span class="ic">🌱</span><span>Plan a space</span></a>
          <a class="bigbtn" href="#ask"><span class="ic">💬</span><span>Ask a question</span></a>
        </div>
      </div>
      ${locationCard(p)}
    </section>
    ${list.length ? h`<section class="stack"><h2>Your plans</h2><div class="planlist">${list.map(planCard).join("")}</div></section>` : h`
    <section class="grid3">
      <div class="card feature"><div class="ic">🥕</div><div><h3>Vegetable gardens</h3><span class="muted">What to grow, when to plant it, and how to lay out your beds.</span></div></div>
      <div class="card feature"><div class="ic">🌸</div><div><h3>Flowers &amp; landscaping</h3><span class="muted">Borders, shade beds and pollinator gardens, with a native-only option.</span></div></div>
      <div class="card feature"><div class="ic">🔍</div><div><h3>Ask a gardener</h3><span class="muted">Photograph a struggling plant and get a diagnosis and a plan.</span></div></div>
    </section>`}`;
  wireLocation();
}

function planCard(rec) {
  let thumb = "";
  try { thumb = illustrationSvg(rec.plan, { season: "summer", maturity: "established" }); } catch { /* drawing is optional here */ }
  const n = rec.plan.plants.filter((x) => x.quantity > 0).length;
  return h`<a class="plancard" href="#p/${rec.id}"><div class="thumb">${thumb}</div><div class="body"><b>${esc(rec.plan.title)}</b><div class="small muted">${n} kinds of plants · ${new Date(rec.created).toLocaleDateString()}</div></div></a>`;
}

let climateAutoTried = false;
function wireLocation() {
  const msg = () => $("#locmsg");
  const done = (fnArgs) => setLocation(fnArgs, msg());
  const retry = async (auto) => {
    const p = profile(), m = $("#climatemsg");
    if (!p || !m) return;
    m.textContent = "Loading frost dates…";
    try { store.set("profile", await refreshClimate(p)); if (location.hash.replace("#", "") in { "": 1, home: 1 }) route(); }
    catch (e) {
      store.set("profile", { ...p, climateError: e.message });
      m.innerHTML = `Frost dates didn't load (${esc(e.message)}). <button class="linkbtn" id="retryclimate">Retry</button>`;
      $("#retryclimate")?.addEventListener("click", () => retry(false));
    }
  };
  $("#retryclimate")?.addEventListener("click", () => retry(false));
  if ($("#retryclimate") && !climateAutoTried) { climateAutoTried = true; retry(true); }
  $("#useloc")?.addEventListener("click", async () => {
    msg().textContent = "Asking your browser for your location…";
    try { await done(await getBrowserPosition()); } catch (e) { msg().textContent = e.message; }
  });
  $("#zipform")?.addEventListener("submit", (e) => { e.preventDefault(); done({ zip: $("input", e.target).value.trim() }); });
}

// ---------- plan form ----------
const draft = { photos: [], gardenType: "flowers", goal: "", sun: "", size: "", maintenance: "Low: water occasionally, tidy up a couple of times a year", nativeOnly: false, deer: false, pets: false };
const MAINT = ["Low: water occasionally, tidy up a couple of times a year", "Medium: happy to weed and water weekly", "High: I enjoy daily gardening"];

function renderPlanForm() {
  const p = profile();
  app.innerHTML = h`
    ${keyBanner()}
    <h1>Plan a space</h1>
    <p class="muted">Tell us about the spot you want to plant. ${p ? `Recommendations will suit <b>zone ${esc(p.zone)}</b> in ${esc(placeLabel(p))}.` : `<a href="#home">Set your location</a> first for advice that fits your area.`}</p>
    <form id="planform" class="grid2">
      <div class="card">
        <span class="label" style="margin-top:0">Photos of the space <span class="muted" style="font-weight:400">(1 to 3, from the front if you can)</span></span>
        <div class="photos" id="photos"></div>
        <span class="label">What kind of garden?</span>
        <div class="seg full" id="gtype">
          <button type="button" data-v="veg">Vegetables</button><button type="button" data-v="flowers">Flowers &amp; landscape</button><button type="button" data-v="both">Both</button>
        </div>
        <label for="goal">Describe your goal</label>
        <textarea id="goal" placeholder="e.g. A low-maintenance bed along the south side of the house with color from spring to fall, something for pollinators, nothing taller than the windows.">${esc(draft.goal)}</textarea>
      </div>
      <div class="card">
        <h3>A few details <span class="muted small" style="font-family:'Source Sans 3';font-weight:400">(optional; estimated from your photos if left blank)</span></h3>
        <span class="label">Sunlight</span>
        <div class="seg full" id="sun">
          <button type="button" data-v="">Not sure</button><button type="button" data-v="full sun (6+ hours)">Full sun</button><button type="button" data-v="part sun / part shade (3-6 hours)">Part sun</button><button type="button" data-v="shade (under 3 hours)">Shade</button>
        </div>
        <label for="size">Approximate size</label>
        <input type="text" id="size" placeholder="e.g. 20 ft × 4 ft" value="${esc(draft.size)}">
        <label for="maint">How much upkeep?</label>
        <select id="maint">${MAINT.map((m) => `<option ${m === draft.maintenance ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
        <label class="toggle" id="nativewrap"><input type="checkbox" id="native" ${draft.nativeOnly ? "checked" : ""}><span class="sw"></span><span><b>Native plants only</b><br><span class="muted small">Limit flowers, shrubs and trees to species native to your region${p?.state ? ` (${esc(p.state)})` : ""}.</span></span></label>
        <label class="check"><input type="checkbox" id="deer" ${draft.deer ? "checked" : ""}> Deer visit my yard</label>
        <label class="check"><input type="checkbox" id="pets" ${draft.pets ? "checked" : ""}> Dogs or cats use this space</label>
        <div style="margin-top:1.3rem;text-align:right"><button class="btn" type="submit">Get recommendations →</button></div>
        <p class="small muted" style="text-align:right;margin-top:.5rem">Takes about a minute.</p>
      </div>
    </form>`;
  drawPhotos();
  const seg = (id, key) => {
    const set = () => $$(`#${id} button`).forEach((b) => b.classList.toggle("on", b.dataset.v === draft[key]));
    $$(`#${id} button`).forEach((b) => b.addEventListener("click", () => { draft[key] = b.dataset.v; set(); if (key === "gardenType") nativeVis(); }));
    set();
  };
  const nativeVis = () => ($("#nativewrap").style.display = draft.gardenType === "veg" ? "none" : "");
  seg("gtype", "gardenType"); seg("sun", "sun"); nativeVis();
  $("#goal").addEventListener("input", (e) => (draft.goal = e.target.value));
  $("#size").addEventListener("input", (e) => (draft.size = e.target.value));
  $("#maint").addEventListener("change", (e) => (draft.maintenance = e.target.value));
  for (const k of ["native", "deer", "pets"]) $(`#${k}`).addEventListener("change", (e) => (draft[k === "native" ? "nativeOnly" : k] = e.target.checked));
  $("#planform").addEventListener("submit", submitPlan);
}

function drawPhotos() {
  const el = $("#photos");
  el.innerHTML = draft.photos.map((ph, i) => `<div class="ph" style="background-image:url('${ph.dataUrl}')"><button type="button" data-i="${i}" aria-label="Remove photo ${i + 1}">✕</button></div>`).join("")
    + (draft.photos.length < 3 ? `<label class="addph"><span>＋ Add photo</span><small>${3 - draft.photos.length} left</small><input type="file" accept="image/*" multiple></label>` : "");
  $$("button", el).forEach((b) => b.addEventListener("click", () => { draft.photos.splice(+b.dataset.i, 1); drawPhotos(); }));
  $("input", el)?.addEventListener("change", async (e) => {
    const files = [...e.target.files].slice(0, 3 - draft.photos.length);
    for (const file of files) {
      try { draft.photos.push(await loadPhoto(file)); } catch (err) { toast(err.message); }
    }
    drawPhotos();
  });
}

async function submitPlan(e) {
  e.preventDefault();
  if (!draft.photos.length) return toast("Add at least one photo of the space.");
  if (!draft.goal.trim()) return toast("Describe what you'd like from this space.");
  const input = { ...draft, profile: profile(), nativeOnly: draft.gardenType !== "veg" && draft.nativeOnly };
  busy(true, ["Looking at your photos…", "Checking your zone and season…", "Choosing plants that work together…", "Sketching your space…", "Almost there…"], "This usually takes 30–90 seconds.");
  try {
    const plan = await ai.recommendPlan(input);
    normalizePlan(plan);
    const ov = plan.site.scene.photo_overlay;
    const ph = input.photos[ov.photo_index] || input.photos[0];
    ov.photo_index = Math.max(0, input.photos.indexOf(ph));
    ov.sent_w = ph.w; ov.sent_h = ph.h;
    const saved = await Promise.all(input.photos.map((x) => shrink(x)));
    const rec = {
      id: uid(), created: new Date().toISOString(),
      input: { ...input, photos: undefined },
      photos: saved, plan, removed: [], dirty: false,
      view: { mode: "illustration", season: peakSeason(plan), maturity: "established" },
    };
    putPlan(rec);
    draft.photos = []; draft.goal = ""; draft.size = "";
    location.hash = `#p/${rec.id}`;
  } catch (err) { showError(err); }
  finally { busy(false); }
}

function normalizePlan(plan) {
  const seen = new Set();
  for (const p of [...plan.plants, ...plan.alternatives]) {
    let id = (p.id || p.common_name || "plant").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plant";
    while (seen.has(id)) id += "-2";
    seen.add(id); p.id = id;
    p.quantity = Math.max(0, Math.round(+p.quantity || 1));
  }
  plan.plants.forEach((p) => { if (p.quantity < 1) p.quantity = 1; });
  assignBeds(plan);
}

// Every plant belongs to a bed the plan has (Claude sometimes uses a bed's name instead of its id).
function assignBeds(plan) {
  if (!plan.site) return;
  const beds = bedsOf(plan);
  const find = (v) => { const k = String(v || "").toLowerCase(); return beds.find((b) => b.id.toLowerCase() === k) || beds.find((b) => b.name.toLowerCase() === k || shortName(b.name).toLowerCase() === k); };
  for (const p of [...plan.plants, ...(plan.alternatives || [])]) p.bed = (find(p.bed) || beds[0]).id;
}

function peakSeason(plan) {
  const count = { spring: 0, summer: 0, fall: 0 };
  for (const p of plan.plants) for (const s of Object.keys(count)) if ((p.bloom_months || []).some((m) => SEASONS[s].months.includes(m))) count[s] += p.quantity;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
}

// ---------- results ----------
let checkResult = null;

function renderResults(id) {
  const rec = getPlan(id);
  if (!rec) { app.innerHTML = `<p>That plan isn't saved on this device. <a href="#home">Back home</a></p>`; return; }
  const { plan } = rec;
  const inp = rec.input;
  const beds = bedsOf(plan);
  const multi = beds.length > 1;
  const active = plan.plants.filter((p) => p.quantity > 0);
  const off = plan.plants.filter((p) => p.quantity === 0);
  const facts = [
    inp.profile ? `Zone ${esc(inp.profile.zone)}` : "",
    esc(cap(plan.site.sun)),
    beds.length > 1 ? `${beds.length} beds` : `${fmt(beds[0].w)} × ${fmt(beds[0].d)} ft`,
    inp.nativeOnly ? "Native only" : "",
  ].filter(Boolean).join(" · ");

  app.innerHTML = h`
    <div class="noprint" style="margin-bottom:.6rem"><a href="#home" class="small">← All plans</a></div>
    <h1>${esc(plan.title)}</h1>
    <p class="muted">${facts}</p>
    <p>${esc(plan.summary)}</p>
    <p class="muted small"><b>From your photos:</b> ${esc(plan.observations)}</p>
    <div class="results">
      <div class="stack">
        <div class="viz">
          <div class="viz-stage" id="stage"></div>
          <div class="legend" id="legend" hidden></div>
          <div class="viz-bar">
            <div class="seg sm" id="vmode">
              <button data-v="illustration">Illustration</button>
              <button data-v="photo" ${hasPhotoOverlay(plan) && rec.photos?.length ? "" : "disabled title=\"No photo was clear enough to draw on\""}>On your photo</button>
              <button data-v="plan">Layout</button>
            </div>
            <div class="seg sm" id="vseason">${Object.entries(SEASONS).map(([k, v]) => `<button data-v="${k}">${v.label}</button>`).join("")}</div>
            <div class="seg sm" id="vmat"><button data-v="year1">Year 1</button><button data-v="established">Established</button></div>
          </div>
        </div>

        <section>
          <h2>Your plants</h2>
          <div id="plants">${multi
            ? beds.map((b) => { const mine = active.filter((p) => bedOf(beds, p) === b); return h`<div class="bedgroup"><h3>${esc(b.name)} <span class="muted small">${fmt(b.w)} × ${fmt(b.d)} ft</span></h3>${b.existing ? `<p class="muted small" style="margin:-.3rem 0 .6rem">Already growing: ${esc(b.existing)}</p>` : ""}${mine.map((p) => plantRow(p, false, beds)).join("") || '<p class="muted small">Nothing planned here yet.</p>'}</div>`; }).join("")
            : active.map((p) => plantRow(p, false, beds)).join("")}${off.length ? `${multi ? '<h3 style="margin-top:1rem">Removed</h3>' : ""}${off.map((p) => plantRow(p, true, beds)).join("")}` : ""}</div>
          <div class="card noprint" style="margin-top:1rem">
            <h3>Add a plant you want</h3>
            <form class="addrow" id="addform"><input type="text" id="addname" placeholder="e.g. lavender, blueberries, a Japanese maple" aria-label="Plant to add" required><button class="btn" type="submit">Check</button></form>
            <div id="checkout"></div>
          </div>
        </section>

        ${plan.alternatives.length ? h`<section class="noprint"><h2>Other options</h2><p class="muted small">Plants that would also suit this space. Add any to your plan.</p>
          <div>${plan.alternatives.map((p) => altRow(p)).join("")}</div></section>` : ""}

        ${plan.calendar.length ? h`<section class="card"><h2>First-year calendar</h2><ul class="cal">${plan.calendar.map((c) => `<li><b>${esc(c.when)}</b><span>${esc(c.task)}</span></li>`).join("")}</ul></section>` : ""}
        ${plan.tips.length ? h`<section class="card"><h2>Tips for this space</h2><ul>${plan.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}
      </div>

      <aside class="side card">
        <h3>Plant list</h3>
        ${active.map((p) => `<div class="sel"><span><b>${p.quantity}</b> ${esc(p.common_name)}${multi ? ` <span class="muted small">· ${esc(shortName(bedOf(beds, p).name))}</span>` : ""}</span>${p.native ? '<span class="pill native">Native</span>' : ""}</div>`).join("") || '<p class="muted">No plants yet.</p>'}
        <div class="label small">Bloom &amp; harvest through the year</div>
        ${monthsBar(active)}
        <p class="small muted" style="margin:.8rem 0">${summaryLine(active, plan)}</p>
        <button class="btn block" id="replan" ${rec.dirty ? "" : "disabled"}>↻ Re-plan with my changes</button>
        <p class="small muted" style="margin:.4rem 0 .8rem">${rec.dirty ? "You've changed the list. Re-planning rebalances heights, bloom times and spacing around your choices." : "Changes to quantities update the picture right away."}</p>
        <button class="btn ghost block noprint" onclick="window.print()">🖨 Print or save as PDF</button>
        <button class="btn danger block noprint" id="delplan" style="margin-top:.5rem">Delete plan</button>
      </aside>
    </div>`;

  drawStage(rec);
  const seg = (sel, key) => $$(`${sel} button`).forEach((b) => {
    b.classList.toggle("on", rec.view[key] === b.dataset.v);
    b.addEventListener("click", () => { rec.view[key] = b.dataset.v; putPlan(rec); $$(`${sel} button`).forEach((x) => x.classList.toggle("on", x === b)); drawStage(rec); });
  });
  seg("#vmode", "mode"); seg("#vseason", "season"); seg("#vmat", "maturity");

  $$("[data-act]", app).forEach((b) => b.addEventListener("click", () => plantAction(rec, b.dataset.act, b.dataset.id)));
  $$("select[data-bed]", app).forEach((sel) => sel.addEventListener("change", () => {
    const p = plan.plants.find((x) => x.id === sel.dataset.bed);
    if (!p) return;
    p.bed = sel.value; rec.dirty = true; putPlan(rec);
    const y = window.scrollY; renderResults(rec.id); window.scrollTo(0, y);
    toast(`Moved ${p.common_name} to ${shortName(bedOf(beds, p).name)}.`);
  }));
  $("#addform").addEventListener("submit", (e) => { e.preventDefault(); checkNew(rec, $("#addname").value.trim()); });
  $("#replan").addEventListener("click", () => doReplan(rec));
  $("#delplan").addEventListener("click", () => { if (confirm("Delete this plan from this device?")) { savePlans(plans().filter((p) => p.id !== rec.id)); location.hash = "#home"; } });
  if (checkResult?.planId === rec.id) showCheck(rec, checkResult);
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
const fmt = (n) => (Math.round(+n * 10) / 10).toString();
const plantColor = (p) => (/^#[0-9a-f]{6}$/i.test(p.flower_color) ? p.flower_color : /^#[0-9a-f]{6}$/i.test(p.foliage_color) ? p.foliage_color : "#5c8f4e");

function plantTags(p) {
  const tags = [];
  if (p.native) tags.push('<span class="pill native">Native</span>');
  tags.push(`<span class="pill">${fmt(p.height_ft)} ft tall</span>`);
  if (p.bloom_months?.length) tags.push(`<span class="pill">${["vegetable", "herb", "fruit"].includes(p.category) ? "Ready" : "Blooms"} ${monthRange(p.bloom_months)}</span>`);
  tags.push(`<span class="pill">${esc(cap(p.sun))}</span>`);
  if (p.water === "low") tags.push('<span class="pill">Drought tolerant</span>');
  if (p.deer_resistant) tags.push('<span class="pill">Deer resistant</span>');
  if (p.evergreen) tags.push('<span class="pill">Evergreen</span>');
  if (!p.pet_safe) tags.push('<span class="pill warn">Toxic to pets</span>');
  return tags.join("");
}

function monthRange(ms) {
  const s = [...new Set(ms)].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
  if (!s.length) return "";
  // Contiguous runs, allowing wrap (Nov–Feb).
  const runs = [];
  for (const m of s) { const last = runs[runs.length - 1]; if (last && m === last[1] + 1) last[1] = m; else runs.push([m, m]); }
  if (runs.length > 1 && runs[0][0] === 1 && runs[runs.length - 1][1] === 12) { const first = runs.shift(); runs[runs.length - 1][1] = first[1]; }
  return runs.map(([a, b]) => (a === b ? MONTH_NAMES[a - 1] : `${MONTH_NAMES[a - 1]}–${MONTH_NAMES[b - 1]}`)).join(", ");
}

function plantRow(p, off, beds) {
  const bedPick = !off && beds.length > 1
    ? `<label class="bedpick">In <select data-bed="${esc(p.id)}" aria-label="Bed for ${esc(p.common_name)}">${beds.map((b) => `<option value="${esc(b.id)}"${bedOf(beds, p) === b ? " selected" : ""}>${esc(shortName(b.name))}</option>`).join("")}</select></label>`
    : "";
  return h`
    <div class="plant ${off ? "off" : ""}">
      <div class="swatch" style="background:${plantColor(p)}"></div>
      <div>
        <b>${esc(p.common_name)}</b> <i class="muted">${esc(p.latin_name)}</i><br>
        ${plantTags(p)}
        <div class="meta">${off ? "Removed from your plan" : `${cap(p.row)} row · ${p.spacing_in}" apart · ${esc(p.plant_when)}`}</div>
        ${bedPick}
        ${off ? "" : h`<details><summary>Why it's here &amp; care</summary>
          <p class="why">${esc(p.why)}</p><p class="why"><b>Care:</b> ${esc(p.care)}</p>${p.harvest ? `<p class="why"><b>Harvest:</b> ${esc(p.harvest)}</p>` : ""}</details>`}
      </div>
      <div class="actions">
        ${off ? `<button class="btn sm" data-act="restore" data-id="${esc(p.id)}">Add back</button>` : h`
        <div class="qty" aria-label="Quantity"><button data-act="minus" data-id="${esc(p.id)}" aria-label="One fewer">−</button><span>${p.quantity}</span><button data-act="plus" data-id="${esc(p.id)}" aria-label="One more">＋</button></div>
        <button class="btn sm ghost" data-act="remove" data-id="${esc(p.id)}">Remove</button>`}
      </div>
    </div>`;
}

function altRow(p) {
  return h`
    <div class="plant">
      <div class="swatch" style="background:${plantColor(p)}"></div>
      <div><b>${esc(p.common_name)}</b> <i class="muted">${esc(p.latin_name)}</i><br>${plantTags(p)}<div class="meta">${esc(p.why)}</div></div>
      <div class="actions"><button class="btn sm" data-act="addalt" data-id="${esc(p.id)}">＋ Add</button></div>
    </div>`;
}

function monthsBar(active) {
  const cells = MONTHS.map((_, i) => {
    const colors = active.filter((p) => (p.bloom_months || []).includes(i + 1)).map(plantColor).slice(0, 5);
    return `<div title="${MONTH_NAMES[i]}">${colors.map((c) => `<i style="background:${c}"></i>`).join("")}</div>`;
  }).join("");
  return `<div class="months">${cells}</div><div class="mlabels">${MONTHS.map((m) => `<span>${m}</span>`).join("")}</div>`;
}

function summaryLine(active, plan) {
  const cost = active.reduce((a, p) => a + (+p.cost_each_usd || 0) * p.quantity, 0);
  const natives = active.filter((p) => p.native).length;
  const parts = [`${active.reduce((a, p) => a + p.quantity, 0)} plants`];
  if (cost) parts.push(`about $${Math.round(cost * 0.85 / 10) * 10}–${Math.round(cost * 1.15 / 10) * 10}`);
  if (natives) parts.push(`${natives} of ${active.length} kinds native${plan.native_region ? ` to ${esc(plan.native_region)}` : ""}`);
  return parts.join(" · ");
}

function drawStage(rec) {
  const stage = $("#stage"), legend = $("#legend");
  const opts = { season: rec.view.season, maturity: rec.view.maturity };
  legend.hidden = true;
  try {
    if (rec.view.mode === "photo") {
      const ov = rec.plan.site.scene.photo_overlay;
      const svg = photoOverlaySvg(rec.plan, opts, rec.photos?.[ov?.photo_index || 0]);
      if (svg) { stage.innerHTML = svg; return; }
      rec.view.mode = "illustration";
    }
    if (rec.view.mode === "plan") {
      const { svg, legend: items } = planSvg(rec.plan, opts);
      stage.innerHTML = svg;
      legend.hidden = false;
      legend.innerHTML = items.map((it) => `<span><i style="background:${it.color}"></i><b>${it.n}</b> ${esc(it.name)} ×${it.qty}${it.bed ? ` <span class="muted">(${esc(it.bed)})</span>` : ""}</span>`).join("");
      return;
    }
    stage.innerHTML = illustrationSvg(rec.plan, opts);
  } catch (e) {
    console.error(e);
    stage.innerHTML = `<p class="muted" style="padding:1rem;line-height:1.5">Couldn't draw this view.</p>`;
  }
}

function plantAction(rec, act, id) {
  const { plan } = rec;
  const p = plan.plants.find((x) => x.id === id);
  if (act === "addalt") {
    const i = plan.alternatives.findIndex((x) => x.id === id);
    if (i < 0) return;
    plan.plants.push(plan.alternatives.splice(i, 1)[0]);
    rec.removed = rec.removed.filter((n) => n !== plan.plants.at(-1).common_name);
    rec.dirty = true;
  } else if (p) {
    if (act === "plus") p.quantity += 1;
    if (act === "minus") { p.quantity = Math.max(1, p.quantity - 1); }
    if (act === "remove") { p._prev = p.quantity; p.quantity = 0; rec.removed.push(p.common_name); rec.dirty = true; }
    if (act === "restore") { p.quantity = p._prev || 1; delete p._prev; rec.removed = rec.removed.filter((n) => n !== p.common_name); rec.dirty = true; }
  }
  putPlan(rec);
  const y = window.scrollY;
  renderResults(rec.id);
  window.scrollTo(0, y);
}

async function checkNew(rec, name) {
  if (!name) return;
  const btn = $("#addform button");
  btn.disabled = true; btn.textContent = "Checking…";
  $("#checkout").innerHTML = `<p class="muted small" style="margin-top:.6rem">Checking whether ${esc(name)} suits your space… (about 20 seconds)</p>`;
  try {
    const res = await ai.checkPlant(rec.input, rec.plan, name);
    normalizePlanPlant(rec.plan, res.plant);
    res.plant.bed = (bedsOf(rec.plan).find((b) => b.id === res.plant.bed) || bedsOf(rec.plan)[0]).id;
    checkResult = { planId: rec.id, ...res };
    showCheck(rec, checkResult);
  } catch (e) { $("#checkout").innerHTML = ""; showError(e); }
  finally { btn.disabled = false; btn.textContent = "Check"; }
}

function normalizePlanPlant(plan, p) {
  const ids = new Set([...plan.plants, ...plan.alternatives].map((x) => x.id));
  let id = (p.id || p.common_name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plant";
  while (ids.has(id)) id += "-2";
  p.id = id; p.quantity = Math.max(1, Math.round(+p.quantity || 1));
}

function showCheck(rec, res) {
  const label = { good: "✅ Good fit", caution: "⚠️ Can work, with care", poor: "❌ Not a good fit" }[res.verdict];
  $("#checkout").innerHTML = h`
    <div class="verdict ${res.verdict}">
      <b>${label}: ${esc(res.plant.common_name)}</b> <i class="muted">${esc(res.plant.latin_name)}</i>
      <p style="margin:.3rem 0">${esc(res.reason)}</p>
      ${res.better_option ? `<p class="small" style="margin:.3rem 0"><b>Better option:</b> ${esc(res.better_option)}</p>` : ""}
      <div>${plantTags(res.plant)}</div>
      <div style="margin-top:.6rem;display:flex;gap:.5rem;flex-wrap:wrap">
        <button class="btn sm" id="addchecked">＋ Add ${res.plant.quantity} to my plan</button>
        <button class="btn sm ghost" id="dismiss">Dismiss</button>
      </div>
    </div>`;
  $("#addchecked").addEventListener("click", () => {
    rec.plan.plants.push(res.plant); rec.dirty = true; checkResult = null; putPlan(rec);
    renderResults(rec.id);
    toast(`Added ${res.plant.common_name}.`);
  });
  $("#dismiss").addEventListener("click", () => { checkResult = null; $("#checkout").innerHTML = ""; });
}

async function doReplan(rec) {
  const live = { ...rec.plan, plants: rec.plan.plants.filter((p) => p.quantity > 0) };
  busy(true, ["Rebalancing your plan…", "Checking heights and bloom times…", "Updating the picture…"], "Usually 20–60 seconds.");
  try {
    const res = await ai.replan(rec.input, live, rec.removed);
    const tmp = { plants: res.plants, alternatives: res.alternatives };
    normalizePlan(tmp);
    Object.assign(rec.plan, { summary: res.summary, plants: tmp.plants, alternatives: tmp.alternatives, calendar: res.calendar, tips: res.tips });
    assignBeds(rec.plan);
    rec.dirty = false;
    putPlan(rec);
    renderResults(rec.id);
    toast("Plan updated.");
  } catch (e) { showError(e); }
  finally { busy(false); }
}

// ---------- ask a gardener ----------
const composer = { photos: [], text: "" };
let activeChat = null;

function renderAsk(id) {
  const list = chats();
  activeChat = id ? list.find((c) => c.id === id) || null : null;
  const msgs = activeChat?.messages || [];
  const last = msgs.at(-1);
  app.innerHTML = h`
    ${keyBanner()}
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:1rem;flex-wrap:wrap">
      <h1>Ask a gardener</h1>
      <div style="display:flex;gap:.5rem">
        ${list.length ? `<button class="btn sm ghost" id="showhist">Past questions (${list.length})</button>` : ""}
        ${activeChat ? `<a class="btn sm" href="#ask">＋ New question</a>` : ""}
      </div>
    </div>
    <div class="chat">
      <div class="card hist" id="hist">
        <a class="btn sm block" href="#ask" style="margin-bottom:.6rem">＋ New question</a>
        ${list.map((c) => `<div class="item ${c.id === activeChat?.id ? "on" : ""}" data-id="${c.id}"><span>${esc(c.title)}</span><button data-del="${c.id}" aria-label="Delete">✕</button></div>`).join("") || '<p class="muted small">Your questions will be listed here.</p>'}
      </div>
      <div>
        <div class="thread" id="thread">
          ${msgs.length ? msgs.map(msgHtml).join("") : h`
            <div class="card">
              <h3>What's happening in your garden?</h3>
              <p class="muted">Ask anything: what to plant now, how to fix clay soil, when to prune roses. Add a photo of a plant and you'll get a diagnosis and a plan for watering, pruning, feeding and treating it.</p>
              <div class="chips">${["Why are my tomato leaves turning yellow?", "What can I plant this month?", "How do I improve clay soil?", "When should I prune my hydrangea?"].map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
            </div>`}
          ${last?.role === "assistant" && last.raw?.suggested_questions?.length ? `<div class="chips" style="margin:.4rem 0 1rem">${last.raw.suggested_questions.map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}
        </div>
        <form class="composer" id="composer">
          <div class="box">
            <div class="cph" id="cph"></div>
            <textarea id="qtext" rows="2" placeholder="Ask anything about your garden…" aria-label="Your question">${esc(composer.text)}</textarea>
            <div class="row">
              <label class="attach">📷 Photo<input type="file" accept="image/*" multiple id="qphoto"></label>
              <button class="btn sm" type="submit" id="send">Send</button>
            </div>
          </div>
        </form>
      </div>
    </div>`;
  drawComposerPhotos();
  $("#showhist")?.addEventListener("click", () => $("#hist").classList.toggle("open"));
  $$("#hist .item").forEach((el) => el.addEventListener("click", (e) => { if (!e.target.dataset.del) location.hash = `#ask/${el.dataset.id}`; }));
  $$("#hist [data-del]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Delete this conversation?")) return;
    saveChats(chats().filter((c) => c.id !== b.dataset.del));
    if (activeChat?.id === b.dataset.del) location.hash = "#ask"; else renderAsk(activeChat?.id);
  }));
  $$("[data-q]").forEach((b) => b.addEventListener("click", () => { $("#qtext").value = b.dataset.q; composer.text = b.dataset.q; $("#qtext").focus(); }));
  $("#qtext").addEventListener("input", (e) => (composer.text = e.target.value));
  $("#qtext").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) $("#composer").requestSubmit(); });
  $("#qphoto").addEventListener("change", async (e) => {
    for (const file of [...e.target.files].slice(0, 3 - composer.photos.length)) {
      try { composer.photos.push(await loadPhoto(file, 1200)); } catch (err) { toast(err.message); }
    }
    drawComposerPhotos();
  });
  $("#composer").addEventListener("submit", sendQuestion);
  const lastAnswer = $$(".msg.a").at(-1);
  if (lastAnswer && msgs.length) lastAnswer.scrollIntoView({ block: "start" });
}

function drawComposerPhotos() {
  const el = $("#cph");
  el.innerHTML = composer.photos.map((p, i) => `<div class="ph" style="background-image:url('${p.dataUrl}')"><button type="button" data-i="${i}" aria-label="Remove photo">✕</button></div>`).join("");
  el.style.display = composer.photos.length ? "" : "none";
  $$("button", el).forEach((b) => b.addEventListener("click", () => { composer.photos.splice(+b.dataset.i, 1); drawComposerPhotos(); }));
  const lbl = $(".attach");
  if (lbl) lbl.style.visibility = composer.photos.length >= 3 ? "hidden" : "";
}

const ACT_ICON = { water: "💧 Water", light: "☀️ Light", prune: "✂️ Prune", fertilize: "🧪 Fertilize", pests: "🐛 Pests", disease: "🦠 Disease", soil: "🪴 Soil", mulch: "🍂 Mulch", other: "📝 Also" };

function msgHtml(m) {
  if (m.role === "user") {
    return h`<div class="msg u">${m.photos?.length ? `<div class="mphotos">${m.photos.map((p) => `<img src="${p.dataUrl}" alt="Your photo">`).join("")}</div>` : ""}${esc(m.text).replace(/\n/g, "<br>")}</div>`;
  }
  const r = m.raw;
  if (!r) return `<div class="msg a">${md(m.text)}</div>`;
  const d = r.diagnosis;
  const diag = d?.applies ? h`
    <div class="diag"><b>${d.plant ? `${esc(d.plant)}: ` : ""}${esc(d.issue)}</b> <span class="muted small">· ${esc(d.confidence)} confidence</span><br>${esc(d.explanation)}</div>
    ${d.actions?.length ? `<div class="act">${d.actions.map((a) => `<div><b>${ACT_ICON[a.category] || ACT_ICON.other}</b>${esc(a.advice)}</div>`).join("")}</div>` : ""}` : "";
  const tail = d?.applies ? [
    d.also_possible?.length ? `<p class="muted small"><b>Also possible:</b> ${d.also_possible.map(esc).join("; ")}</p>` : "",
    d.follow_up ? `<p class="muted small"><b>To be more certain:</b> ${esc(d.follow_up)}</p>` : "",
  ].join("") : "";
  return `<div class="msg a">${diag}${md(r.answer_markdown)}${tail}</div>`;
}

async function sendQuestion(e) {
  e.preventDefault();
  const text = composer.text.trim();
  if (!text && !composer.photos.length) return;
  const list = chats();
  let chat = activeChat && list.find((c) => c.id === activeChat.id);
  if (!chat) {
    chat = { id: uid(), title: (text || "Plant photo").slice(0, 48), created: new Date().toISOString(), messages: [] };
    list.unshift(chat);
  }
  const userMsg = { role: "user", text, photos: composer.photos };
  const history = [...chat.messages, userMsg];
  $("#thread").insertAdjacentHTML("beforeend", msgHtml(userMsg) + `<div class="msg a" id="pending"><span class="muted">${composer.photos.length ? "Looking closely at your photo…" : "Thinking…"}</span></div>`);
  $("#pending").scrollIntoView({ block: "center" });
  const send = $("#send"); send.disabled = true;
  try {
    const raw = await ai.ask(profile(), history);
    // Save smaller copies of the photos with the conversation.
    userMsg.photos = await Promise.all(userMsg.photos.map((p) => shrink(p, 600, 0.75)));
    chat.messages.push(userMsg, { role: "assistant", raw, text: raw.answer_markdown });
    chat.updated = new Date().toISOString();
    const others = list.filter((c) => c.id !== chat.id);
    if (!saveChats([chat, ...others])) saveChats([chat, ...others.slice(0, 5)]);
    composer.photos = []; composer.text = "";
    if (location.hash === `#ask/${chat.id}`) renderAsk(chat.id); else location.hash = `#ask/${chat.id}`;
  } catch (err) {
    $("#pending")?.remove();
    $$(".msg.u").at(-1)?.remove();
    send.disabled = false;
    showError(err);
  }
}

// ---------- settings ----------
function lastFailure() {
  const f = store.get("lastFailure", null);
  if (!f) return "";
  return h`<details style="margin-top:.6rem"><summary class="small">Last problem reading an answer (${esc(new Date(f.at).toLocaleString())})</summary>
    <p class="small muted" style="margin:.4rem 0">${esc(f.what)}: ${esc(f.error)}</p>
    <pre style="white-space:pre-wrap;font-size:.75rem;max-height:14rem;overflow:auto;background:var(--mist);padding:.6rem;border-radius:8px">${esc(f.text)}</pre></details>`;
}
function renderSettings() {
  const key = ai.getKey();
  app.innerHTML = h`
    <h1>Settings</h1>
    <div class="grid2">
      <div class="card">
        <h2>Anthropic API key</h2>
        <p class="muted">Groundwork uses Claude to read your photos and give advice. Your key is stored <b>only in this browser on this device</b> and is sent only to Anthropic. Without it the site does nothing, so it also works as your passcode.</p>
        <form id="keyform">
          <label for="key">API key</label>
          <input type="password" id="key" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(key)}">
          <label class="check"><input type="checkbox" id="showkey"> Show key</label>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem">
            <button class="btn" type="submit">Save &amp; test</button>
            ${key ? '<button class="btn danger" type="button" id="forget">Remove key</button>' : ""}
          </div>
        </form>
        <div id="keymsg" style="margin-top:1rem">${key ? '<div class="notice ok">A key is saved on this device.</div>' : ""}</div>
      </div>
      <div class="card">
        <h2>Getting a key</h2>
        <ol>
          <li>Sign in at <a href="https://platform.claude.com/" target="_blank" rel="noopener">platform.claude.com</a> (this is separate from a claude.ai chat subscription).</li>
          <li>Add a small amount of credit under <b>Billing</b>. $5–10 goes a long way.</li>
          <li>Under <b>Limits</b>, set a monthly spend limit for extra peace of mind.</li>
          <li>Create a key under <b>API keys</b>, copy it, and paste it here.</li>
        </ol>
        <p class="muted small">Typical cost: about 10–25¢ per garden plan, a few cents per question or plant check.</p>
      </div>
      <div class="card">
        <h2>Your data</h2>
        <p class="muted">Plans, conversations, photos and your location are saved in this browser only. Nothing is uploaded anywhere except the requests sent to Claude.</p>
        <p class="small muted">${plans().length} plans · ${chats().length} conversations${profile() ? ` · location: ${esc(placeLabel(profile()))}` : ""}</p>
        <button class="btn danger" id="wipe">Delete everything on this device</button>
        <p class="small muted" style="margin:1rem 0 0">App version ${APP_VERSION}</p>
        ${lastFailure()}
      </div>
    </div>`;
  $("#showkey").addEventListener("change", (e) => ($("#key").type = e.target.checked ? "text" : "password"));
  $("#keyform").addEventListener("submit", async (e) => {
    e.preventDefault();
    const k = $("#key").value.trim();
    if (!k) return;
    ai.setKey(k);
    $("#keymsg").innerHTML = '<p class="muted">Testing your key…</p>';
    try { await ai.testKey(); $("#keymsg").innerHTML = '<div class="notice ok">✅ Key works and is saved on this device.</div>'; }
    catch (err) { $("#keymsg").innerHTML = `<div class="notice err">${esc(err.message)}</div>`; }
  });
  $("#forget")?.addEventListener("click", () => { ai.clearKey(); renderSettings(); toast("Key removed from this device."); });
  $("#wipe").addEventListener("click", () => {
    if (!confirm("Delete your key, location, plans and conversations from this device?")) return;
    Object.keys(localStorage).filter((k) => k.startsWith("gw.")).forEach((k) => localStorage.removeItem(k));
    location.hash = "#home"; route();
  });
}

route();
