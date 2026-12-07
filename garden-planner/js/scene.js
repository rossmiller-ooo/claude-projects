// Draws a planting plan three ways, as SVG strings:
//   illustration  front view of the space, built from the scene Claude read from the photos
//   photo         the new plants drawn over the gardener's own photo
//   plan          top-down planting layout with a numbered legend

// ---------- small utilities ----------
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const f = (n) => (Math.round(n * 10) / 10).toString();

function hex(c, fallback) {
  if (typeof c === "string" && /^#?[0-9a-f]{6}$/i.test(c.trim())) return c.trim().startsWith("#") ? c.trim() : `#${c.trim()}`;
  if (typeof c === "string" && /^#[0-9a-f]{3}$/i.test(c.trim())) { const s = c.trim(); return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`; }
  return fallback;
}
function toRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex([r, g, b]) { return "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join(""); }
export function mix(a, b, t) { const x = toRgb(a), y = toRgb(b); return toHex(x.map((v, i) => lerp(v, y[i], t))); }
const shade = (c, amt) => (amt >= 0 ? mix(c, "#ffffff", amt) : mix(c, "#000000", -amt));
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

// ---------- seasons ----------
export const SEASONS = {
  spring: { label: "Spring", months: [4, 5] },
  summer: { label: "Summer", months: [6, 7, 8] },
  fall: { label: "Fall", months: [9, 10] },
  winter: { label: "Winter", months: [12, 1, 2] },
};

function plantState(p, season, maturity) {
  const months = SEASONS[season].months;
  const blooming = (p.bloom_months || []).some((m) => months.includes(m));
  const cat = p.category;
  const edible = cat === "vegetable" || cat === "herb";
  let scale = 1, foliage = hex(p.foliage_color, "#4f7a3f"), visible = true, bare = false, stubs = false;

  // Size in the first year after planting (annual crops reach full size every year).
  if (maturity === "year1") {
    scale = { tree: 0.3, shrub: 0.5, grass: 0.55, perennial: 0.6, groundcover: 0.45, vine: 0.6, fruit: 0.5 }[cat] ?? 1;
  }
  if (season === "winter") {
    if (p.evergreen) foliage = shade(foliage, -0.12);
    else if (cat === "grass") foliage = "#c4a46c";
    else if (["shrub", "tree", "fruit"].includes(cat)) bare = true;
    else if (cat === "perennial") stubs = true;
    else visible = false; // annuals, vegetables, bulbs: nothing above ground
  } else if (season === "spring") {
    if (cat === "bulb") scale *= 1;
    else if (edible || cat === "annual") scale *= blooming ? 0.8 : 0.45;
    else if (["perennial", "grass", "vine"].includes(cat) && !blooming) scale *= 0.5;
    foliage = shade(foliage, 0.12);
  } else if (season === "fall") {
    if (cat === "grass") foliage = mix(foliage, "#c98a3c", 0.55);
    else if (["shrub", "tree"].includes(cat) && !p.evergreen) foliage = mix(foliage, "#c8642f", 0.6);
    else if (cat === "bulb") visible = false;
    else if (!p.evergreen) foliage = mix(foliage, "#9b8a4a", 0.2);
  } else if (season === "summer") {
    if (cat === "bulb" && !blooming) scale *= 0.5;
  }
  return { scale, foliage, visible, bare, stubs, blooming };
}

// ---------- beds ----------
// A plan has one or more beds placed in the space, in feet, seen from the front:
// x from the left edge of the space, y from the backdrop. Plans saved before beds
// existed get one bed covering the whole space.
const num0 = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);

export function bedsOf(plan) {
  const site = plan.site || {};
  const raw = Array.isArray(site.beds) ? site.beds.filter((b) => b && +b.width_ft > 0 && +b.depth_ft > 0) : [];
  if (!raw.length) {
    const ov = site.scene?.photo_overlay || {};
    const has = ov.bed_back_left && ov.bed_front_right;
    return [{
      id: "bed", name: "Bed", kind: site.scene?.bed_edge === "raised_bed" ? "raised_wood" : "in_ground", shape: "rectangle",
      x: 0, y: 0, w: clamp(num0(site.width_ft, 12), 1, 120), d: clamp(num0(site.depth_ft, 4), 1, 60),
      h: site.scene?.bed_edge === "raised_bed" ? 1 : 0, existing: "",
      photo: has ? { visible: true, back_left: ov.bed_back_left, back_right: ov.bed_back_right, front_right: ov.bed_front_right, front_left: ov.bed_front_left, px_per_ft_back: ov.px_per_ft_back, px_per_ft_front: ov.px_per_ft_front } : null,
    }];
  }
  return raw.map((b, i) => ({
    id: String(b.id || `bed-${i + 1}`), name: String(b.name || `Bed ${i + 1}`),
    kind: b.kind || "in_ground", shape: ["oval", "round"].includes(b.shape) ? b.shape : "rectangle",
    x: clamp(+b.x_ft || 0, 0, 200), y: clamp(+b.y_ft || 0, 0, 100),
    w: clamp(+b.width_ft, 0.5, 120), d: clamp(+b.depth_ft, 0.5, 60), h: clamp(+b.height_ft || 0, 0, 4),
    existing: b.existing || "",
    photo: b.photo?.visible ? b.photo : null,
  }));
}

export function bedOf(beds, p) { return beds.find((b) => b.id === p.bed) || beds[0]; }

// Overall size of the space in feet (the beds may extend past what was stated).
export function spaceOf(plan, beds = bedsOf(plan)) {
  return {
    W: clamp(Math.max(num0(plan.site?.width_ft, 0), ...beds.map((b) => b.x + b.w)), 2, 200),
    D: clamp(Math.max(num0(plan.site?.depth_ft, 0), ...beds.map((b) => b.y + b.d)), 1, 100),
  };
}

export function hasPhotoOverlay(plan) {
  return !!plan.site?.scene?.photo_overlay?.usable && bedsOf(plan).some((b) => b.photo);
}

// ---------- layout (shared by every view) ----------
const ROW_T = { back: 0.16, middle: 0.42, front: 0.68, edge: 0.9 };

// Places every plant inside its bed: x in feet from the bed's left side, t from its back (0) to front (1).
export function layout(plan, beds = bedsOf(plan)) {
  const out = [];
  for (const bed of beds) {
    const W = bed.w;
    const mine = plan.plants.filter((p) => p.quantity > 0 && bedOf(beds, p) === bed);
    for (const row of ["back", "middle", "front", "edge"]) {
      const items = mine.filter((p) => (ROW_T[p.row] ? p.row : "middle") === row);
      if (!items.length) continue;
      const weights = items.map((p) => p.quantity * clamp(+p.spread_ft || 1, 0.3, 40));
      const total = weights.reduce((a, b) => a + b, 0);
      const lines = clamp(Math.ceil(total / (W * 1.15)), 1, 3);
      let x0 = 0;
      items.forEach((p, i) => {
        const seg = (weights[i] / total) * W;
        const perLine = Array.from({ length: lines }, (_, L) => Math.floor(p.quantity / lines) + (L < p.quantity % lines ? 1 : 0));
        perLine.forEach((n, L) => {
          const rng = rngFrom(`${p.id}-${L}`);
          for (let k = 0; k < n; k++) {
            const step = seg / n;
            const stagger = lines > 1 && L % 2 ? step * 0.25 : 0;
            let x = clamp(x0 + step * (k + 0.5) + stagger + (rng() - 0.5) * step * 0.25, 0, W);
            const lineOffset = lines > 1 ? (L - (lines - 1) / 2) * 0.12 : 0;
            const t = clamp(ROW_T[row] + lineOffset + (rng() - 0.5) * 0.04, 0.04, 0.97);
            if (bed.shape !== "rectangle") { // keep plants inside a rounded bed
              const v = t - 0.5, room = 0.5 * Math.sqrt(Math.max(0, 1 - (2 * v) ** 2)) * 0.9;
              x = W * (0.5 + (x / W - 0.5) * (room / 0.5));
            }
            out.push({ plant: p, bed, x, t, key: `${p.id}-${L}-${k}` });
          }
        });
        x0 += seg;
      });
    }
  }
  return out;
}

// ---------- plant drawing ----------
// Draws one plant with its base centred at (x, y). h and w are its height and spread in px.
function drawPlant(p, x, y, h, w, st, rng) {
  const fol = st.foliage, dark = shade(fol, -0.25), light = shade(fol, 0.18);
  const fl = hex(p.flower_color, "");
  const flowers = st.blooming && fl;
  const parts = [];
  const circ = (cx, cy, r, fill, extra = "") => parts.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(Math.max(r, 0.6))}" fill="${fill}" ${extra}/>`);
  const ell = (cx, cy, rx, ry, fill, rot = 0) => parts.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(Math.max(rx, 0.6))}" ry="${f(Math.max(ry, 0.6))}" fill="${fill}"${rot ? ` transform="rotate(${f(rot)} ${f(cx)} ${f(cy)})"` : ""}/>`);
  const path = (d, stroke, sw, fill = "none") => parts.push(`<path d="${d}" stroke="${stroke}" stroke-width="${f(Math.max(sw, 0.5))}" fill="${fill}" stroke-linecap="round"/>`);
  const varied = () => (rng() < 0.33 ? dark : rng() < 0.5 ? light : fol);
  const flowerDots = (cx, cy, rx, ry, n, r) => { for (let i = 0; i < n; i++) { const a = rng() * Math.PI * 2, d = Math.sqrt(rng()); circ(cx + Math.cos(a) * rx * d, cy - Math.abs(Math.sin(a)) * ry * d, r * (0.7 + rng() * 0.6), rng() < 0.2 ? shade(fl, 0.25) : fl); } };

  // shadow
  ell(x, y, w * 0.48, Math.max(2, w * 0.07), "rgba(40,30,20,.18)");

  if (st.stubs) { // cut-back perennial in winter
    for (let i = 0; i < 7; i++) { const dx = (rng() - 0.5) * w * 0.6; path(`M${f(x + dx)} ${f(y)} l${f((rng() - 0.5) * 3)} ${f(-Math.max(3, h * 0.12) * (0.5 + rng()))}`, "#8a7553", 1.4); }
    return parts.join("");
  }
  if (st.bare) { // deciduous shrub or tree in winter
    const trunkH = p.category === "tree" ? h * 0.35 : 0;
    if (trunkH) path(`M${f(x)} ${f(y)} L${f(x)} ${f(y - trunkH)}`, "#6b5440", Math.max(2, w * 0.05));
    const branch = (bx, by, len, ang, depth) => {
      if (depth === 0 || len < 2) return;
      const ex = bx + Math.cos(ang) * len, ey = by - Math.sin(ang) * len;
      path(`M${f(bx)} ${f(by)} L${f(ex)} ${f(ey)}`, "#7a6048", Math.max(0.7, depth * 0.7));
      branch(ex, ey, len * 0.7, ang + 0.35 + rng() * 0.2, depth - 1);
      branch(ex, ey, len * 0.7, ang - 0.35 - rng() * 0.2, depth - 1);
    };
    const n = 5;
    for (let i = 0; i < n; i++) branch(x + (rng() - 0.5) * w * 0.15, y - trunkH, (h - trunkH) * 0.42, Math.PI / 2 + (i - (n - 1) / 2) * 0.28, 4);
    return parts.join("");
  }

  switch (p.form) {
    case "upright": {
      ell(x, y - h * 0.15, w * 0.45, h * 0.17, dark);
      const n = 5 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) {
        const bx = x + (rng() - 0.5) * w * 0.5, tx = x + (rng() - 0.5) * w * 0.85, ty = y - h * (0.75 + rng() * 0.25);
        path(`M${f(bx)} ${f(y)} Q${f((bx + tx) / 2 + (rng() - 0.5) * 6)} ${f((y + ty) / 2)} ${f(tx)} ${f(ty)}`, fol, Math.max(1, w * 0.025));
        ell((bx + tx) / 2, (y + ty) / 2, Math.max(2, w * 0.06), Math.max(1, w * 0.025), light, -40 + rng() * 80);
        if (flowers) { const r = Math.max(2, Math.min(w, h) * 0.08); circ(tx, ty, r, fl); circ(tx, ty, r * 0.4, shade(fl, -0.55)); }
        else circ(tx, ty, Math.max(1, w * 0.03), light);
      }
      break;
    }
    case "spike": {
      ell(x, y - h * 0.15, w * 0.48, h * 0.2, fol);
      const n = 6 + Math.floor(rng() * 6);
      for (let i = 0; i < n; i++) {
        const bx = x + (rng() - 0.5) * w * 0.6, tx = bx + (rng() - 0.5) * w * 0.25, ty = y - h * (0.7 + rng() * 0.3);
        path(`M${f(bx)} ${f(y - h * 0.15)} L${f(tx)} ${f(ty)}`, dark, Math.max(1, w * 0.02));
        const c = flowers ? fl : light;
        for (let k = 0; k < 6; k++) { const tt = 0.5 + k * 0.1; ell(lerp(bx, tx, tt), lerp(y - h * 0.15, ty, tt), Math.max(1.2, w * 0.03 * (1.2 - k * 0.1)), Math.max(1.5, h * 0.04), c); }
      }
      break;
    }
    case "grass": {
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * 2, tx = x + a * w * 0.6 + (rng() - 0.5) * 4, ty = y - h * (0.7 + rng() * 0.3) * (1 - Math.abs(a) * 0.35);
        path(`M${f(x + a * w * 0.1)} ${f(y)} Q${f(x + a * w * 0.2)} ${f(y - h * 0.6)} ${f(tx)} ${f(ty)}`, varied(), Math.max(0.8, w * 0.02));
        if (flowers && i % 3 === 0) ell(tx, ty, Math.max(1.5, w * 0.03), Math.max(3, h * 0.08), fl, a * 25);
      }
      break;
    }
    case "groundcover": {
      const hh = Math.max(4, h);
      for (let i = 0; i < 14; i++) ell(x + (rng() - 0.5) * w * 0.85, y - hh * 0.4 * rng(), w * 0.16, hh * 0.45, varied());
      if (flowers) flowerDots(x, y - hh * 0.3, w * 0.45, hh * 0.6, 26, Math.max(1.3, w * 0.025));
      break;
    }
    case "vine": {
      const tw = Math.max(w * 0.7, 10);
      for (let k = 0; k <= 3; k++) path(`M${f(x - tw / 2 + (tw * k) / 3)} ${f(y)} L${f(x - tw / 2 + (tw * k) / 3)} ${f(y - h)}`, "#8b6d4a", 1.4);
      for (let k = 1; k <= 4; k++) path(`M${f(x - tw / 2)} ${f(y - (h * k) / 4.2)} L${f(x + tw / 2)} ${f(y - (h * k) / 4.2)}`, "#8b6d4a", 1);
      for (let i = 0; i < 40; i++) ell(x + (rng() - 0.5) * tw * 1.05, y - rng() * h * 0.98, Math.max(2, w * 0.06), Math.max(1.5, w * 0.045), varied(), rng() * 180);
      if (flowers) for (let i = 0; i < 12; i++) circ(x + (rng() - 0.5) * tw, y - h * (0.2 + rng() * 0.75), Math.max(1.6, w * 0.04), fl);
      break;
    }
    case "tree": {
      path(`M${f(x)} ${f(y)} L${f(x)} ${f(y - h * 0.45)}`, "#6b5440", Math.max(3, w * 0.07));
      for (let i = 0; i < 16; i++) circ(x + (rng() - 0.5) * w * 0.8, y - h * (0.55 + rng() * 0.32), w * (0.16 + rng() * 0.08), varied());
      if (flowers) flowerDots(x, y - h * 0.5, w * 0.42, h * 0.45, 30, Math.max(1.5, w * 0.03));
      break;
    }
    case "shrub": {
      for (let i = 0; i < 18; i++) { const a = rng() * Math.PI, r = Math.sqrt(rng()); circ(x + Math.cos(a) * w * 0.38 * r, y - h * 0.45 - Math.sin(a) * h * 0.38 * r + h * 0.1, Math.min(w, h) * (0.16 + rng() * 0.08), varied()); }
      if (flowers) flowerDots(x, y - h * 0.3, w * 0.42, h * 0.62, 26, Math.max(1.6, Math.min(w, h) * 0.04));
      break;
    }
    case "rosette": {
      const n = 9;
      for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 150; ell(x + Math.sin((a * Math.PI) / 180) * w * 0.25, y - h * 0.45, w * 0.17, h * 0.5, i % 2 ? fol : light, a); }
      ell(x, y - h * 0.35, w * 0.18, h * 0.35, light);
      if (flowers) flowerDots(x, y - h * 0.6, w * 0.3, h * 0.4, 6, Math.max(1.5, w * 0.04));
      break;
    }
    case "staked": {
      const cw = w * 0.55;
      for (const dx of [-cw / 2, 0, cw / 2]) path(`M${f(x + dx)} ${f(y)} L${f(x + dx * 0.9)} ${f(y - h)}`, "#8d8d8d", 1.2);
      for (let k = 1; k <= 3; k++) parts.push(`<ellipse cx="${f(x)}" cy="${f(y - (h * k) / 3.4)}" rx="${f(cw * 0.55)}" ry="${f(Math.max(1.5, cw * 0.08))}" fill="none" stroke="#8d8d8d" stroke-width="1"/>`);
      for (let i = 0; i < 24; i++) circ(x + (rng() - 0.5) * w * 0.8, y - rng() * h * 0.95, Math.min(w, h) * 0.1, varied());
      if (flowers) for (let i = 0; i < 9; i++) circ(x + (rng() - 0.5) * w * 0.6, y - h * (0.15 + rng() * 0.6), Math.max(2, w * 0.06), fl);
      break;
    }
    case "stalk": {
      const n = Math.max(1, Math.round(w / Math.max(h * 0.25, 6)));
      for (let i = 0; i < Math.min(n, 3); i++) {
        const sx = x + (i - (Math.min(n, 3) - 1) / 2) * w * 0.3, ty = y - h * (0.9 + rng() * 0.1);
        path(`M${f(sx)} ${f(y)} L${f(sx)} ${f(ty)}`, dark, Math.max(1.5, w * 0.05));
        for (let k = 1; k <= 4; k++) { const ly = lerp(y, ty, k / 5); ell(sx + (k % 2 ? 1 : -1) * w * 0.15, ly, w * 0.16, Math.max(2, h * 0.04), fol, k % 2 ? -25 : 25); }
        if (flowers) { const r = Math.max(3, w * 0.16); circ(sx, ty, r, fl); circ(sx, ty, r * 0.45, shade(fl, -0.6)); }
      }
      break;
    }
    case "bulb": {
      for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2; path(`M${f(x)} ${f(y)} Q${f(x + a * w * 0.15)} ${f(y - h * 0.3)} ${f(x + a * w * 0.4)} ${f(y - h * 0.45)}`, i % 2 ? fol : light, Math.max(1.5, w * 0.05)); }
      if (flowers) { path(`M${f(x)} ${f(y)} L${f(x)} ${f(y - h)}`, dark, Math.max(1, w * 0.025)); circ(x, y - h, Math.max(2.5, w * 0.14), fl); }
      break;
    }
    default: { // mound
      for (let i = 0; i < 14; i++) { const a = rng() * Math.PI, r = Math.sqrt(rng()); circ(x + Math.cos(a) * w * 0.36 * r, y - h * 0.4 - Math.sin(a) * h * 0.4 * r + h * 0.08, Math.min(w, h) * (0.2 + rng() * 0.08), varied()); }
      if (flowers) flowerDots(x, y - h * 0.35, w * 0.42, h * 0.6, 22, Math.max(1.5, Math.min(w, h) * 0.05));
    }
  }
  return parts.join("");
}

function plantsSvg(insts, opts, place) {
  const svg = [];
  for (const inst of [...insts].sort((a, b) => a.t - b.t || a.x - b.x)) {
    const p = inst.plant;
    const st = plantState(p, opts.season, opts.maturity);
    if (!st.visible) continue;
    const { x, y, s } = place(inst);
    const h = Math.max(3, (+p.height_ft || 1) * s * st.scale);
    const w = Math.max(4, (+p.spread_ft || 1) * s * Math.max(st.scale, 0.35));
    svg.push(`<g data-plant="${esc(p.id)}">${drawPlant(p, x, y, h, w, st, rngFrom(inst.key + opts.season))}</g>`);
  }
  return svg.join("");
}

// ---------- illustration ----------
function backdropSvg(sc, X0, X1, top, base, s, W_ft, rng) {
  const out = [];
  const col = hex(sc.backdrop_color, "#d9cdb8"), trim = hex(sc.trim_color, "#ffffff");
  const bh = clamp(+sc.backdrop_height_ft || 0, 0, 40);
  const wallTop = Math.max(top, base - bh * s);
  const width = X1 - X0;
  const xAt = (pct) => X0 + (clamp(+pct || 0, 0, 100) / 100) * width;

  if (sc.backdrop === "house_wall" || sc.backdrop === "garden_wall") {
    const full = sc.backdrop === "house_wall";
    const wt = full ? top : wallTop;
    out.push(`<rect x="0" y="${f(wt)}" width="${f(X1 + X0)}" height="${f(base - wt)}" fill="${col}"/>`);
    const m = sc.backdrop_material;
    if (m === "brick" || m === "stone") {
      const bw = m === "brick" ? 0.67 * s : 1.3 * s, bhh = m === "brick" ? 0.22 * s : 0.7 * s;
      if (bhh > 2.5) for (let yy = base - bhh, r = 0; yy > wt; yy -= bhh, r++) {
        out.push(`<line x1="0" y1="${f(yy)}" x2="${f(X1 + X0)}" y2="${f(yy)}" stroke="${shade(col, -0.18)}" stroke-width="1"/>`);
        for (let xx = (r % 2) * bw / 2; xx < X1 + X0; xx += bw * (m === "stone" ? 0.7 + rng() * 0.6 : 1)) out.push(`<line x1="${f(xx)}" y1="${f(yy)}" x2="${f(xx)}" y2="${f(yy + bhh)}" stroke="${shade(col, -0.18)}" stroke-width="1"/>`);
      }
    } else if (m === "siding" || m === "vinyl" || m === "wood") {
      const gap = 0.6 * s;
      if (gap > 3) for (let yy = base - gap; yy > wt; yy -= gap) out.push(`<line x1="0" y1="${f(yy)}" x2="${f(X1 + X0)}" y2="${f(yy)}" stroke="${shade(col, -0.12)}" stroke-width="1.2"/>`);
    }
    if (full) out.push(`<rect x="0" y="${f(base - 0.9 * s)}" width="${f(X1 + X0)}" height="${f(0.9 * s)}" fill="${shade(col, -0.2)}" opacity=".35"/>`); // foundation
    else out.push(`<rect x="0" y="${f(wt - 0.25 * s)}" width="${f(X1 + X0)}" height="${f(0.25 * s)}" fill="${shade(col, -0.15)}"/>`);
    for (const w of sc.windows || []) {
      const x1 = xAt(w.x_start_pct), x2 = xAt(w.x_end_pct);
      if (x2 - x1 < 4) continue;
      const y2 = base - (+w.sill_height_ft || 3) * s, y1 = Math.max(wt + 4, y2 - (+w.height_ft || 4) * s);
      out.push(`<rect x="${f(x1)}" y="${f(y1)}" width="${f(x2 - x1)}" height="${f(y2 - y1)}" fill="#b9cbd6" stroke="${trim}" stroke-width="${f(Math.max(3, s * 0.25))}"/>`);
      out.push(`<line x1="${f((x1 + x2) / 2)}" y1="${f(y1)}" x2="${f((x1 + x2) / 2)}" y2="${f(y2)}" stroke="${trim}" stroke-width="2"/><line x1="${f(x1)}" y1="${f((y1 + y2) / 2)}" x2="${f(x2)}" y2="${f((y1 + y2) / 2)}" stroke="${trim}" stroke-width="2"/>`);
      out.push(`<path d="M${f(x1 + 4)} ${f(y1 + 4)} l${f((x2 - x1) * 0.3)} 0 l${f(-(x2 - x1) * 0.3)} ${f((y2 - y1) * 0.3)}z" fill="#fff" opacity=".25"/>`);
      out.push(`<rect x="${f(x1 - 4)}" y="${f(y2)}" width="${f(x2 - x1 + 8)}" height="${f(Math.max(3, s * 0.18))}" fill="${shade(trim, -0.08)}"/>`);
    }
    for (const d of sc.doors || []) {
      const cx = xAt(d.x_pct), dw = (+d.width_ft || 3) * s, dh = 6.7 * s;
      out.push(`<rect x="${f(cx - dw / 2)}" y="${f(base - dh)}" width="${f(dw)}" height="${f(dh)}" fill="${shade(col, -0.35)}" stroke="${trim}" stroke-width="${f(Math.max(3, s * 0.2))}"/><circle cx="${f(cx + dw * 0.35)}" cy="${f(base - dh * 0.48)}" r="${f(Math.max(1.5, s * 0.08))}" fill="#c9b37a"/>`);
    }
  } else if (sc.backdrop === "fence") {
    const fc = hex(sc.backdrop_color, "#a07c56");
    out.push(`<rect x="0" y="${f(wallTop)}" width="${f(X1 + X0)}" height="${f(base - wallTop)}" fill="${fc}"/>`);
    const bw = 0.5 * s;
    if (bw > 3) for (let xx = 0; xx < X1 + X0; xx += bw) out.push(`<line x1="${f(xx)}" y1="${f(wallTop)}" x2="${f(xx)}" y2="${f(base)}" stroke="${shade(fc, -0.2)}" stroke-width="1"/>`);
    out.push(`<rect x="0" y="${f(wallTop + (base - wallTop) * 0.2)}" width="${f(X1 + X0)}" height="${f(Math.max(2, 0.3 * s))}" fill="${shade(fc, -0.12)}"/>`);
  } else if (sc.backdrop === "hedge") {
    const hc = hex(sc.backdrop_color, "#3f6b3a");
    let d = `M0 ${f(base)} L0 ${f(wallTop)}`;
    for (let xx = 0; xx <= X1 + X0; xx += 18) d += ` Q${f(xx + 9)} ${f(wallTop - 10 - rng() * 8)} ${f(xx + 18)} ${f(wallTop)}`;
    out.push(`<path d="${d} L${f(X1 + X0)} ${f(base)}Z" fill="${hc}"/>`);
    for (let i = 0; i < 60; i++) out.push(`<circle cx="${f(rng() * (X1 + X0))}" cy="${f(lerp(wallTop, base, rng()))}" r="${f(4 + rng() * 6)}" fill="${shade(hc, (rng() - 0.5) * 0.3)}" opacity=".6"/>`);
  } else if (sc.backdrop === "woods") {
    for (let i = 0; i < 14; i++) { const tx = rng() * (X1 + X0); out.push(`<rect x="${f(tx)}" y="${f(top + 30)}" width="${f(5 + rng() * 6)}" height="${f(base - top - 30)}" fill="#5e4a3a" opacity=".7"/>`); }
    for (let i = 0; i < 40; i++) out.push(`<circle cx="${f(rng() * (X1 + X0))}" cy="${f(top + rng() * (base - top) * 0.6)}" r="${f(20 + rng() * 30)}" fill="${shade("#35583a", (rng() - 0.5) * 0.3)}" opacity=".85"/>`);
  } else { // open lawn: distant tree line
    for (let i = 0; i < 18; i++) out.push(`<circle cx="${f(rng() * (X1 + X0))}" cy="${f(base - 10 - rng() * 20)}" r="${f(14 + rng() * 22)}" fill="${shade("#6f8f68", (rng() - 0.5) * 0.25)}" opacity=".7"/>`);
  }
  return out.join("");
}

function featureSvg(ft, x, base, s, rng, wallTop) {
  const sz = clamp(+ft.size_ft || 3, 0.5, 60) * s;
  const col = hex(ft.color, "");
  const ghost = ft.keep === false ? ` opacity=".35" stroke-dasharray="4 3"` : "";
  switch (ft.kind) {
    case "tree": {
      let g = `<rect x="${f(x - sz * 0.04)}" y="${f(base - sz * 0.5)}" width="${f(sz * 0.08)}" height="${f(sz * 0.5)}" fill="#6b5440"/>`;
      for (let i = 0; i < 14; i++) g += `<circle cx="${f(x + (rng() - 0.5) * sz * 0.6)}" cy="${f(base - sz * (0.6 + rng() * 0.3))}" r="${f(sz * 0.15)}" fill="${shade(col || "#3f6b3a", (rng() - 0.5) * 0.3)}"/>`;
      return `<g${ghost}>${g}</g>`;
    }
    case "shrub": {
      let g = "";
      for (let i = 0; i < 10; i++) g += `<circle cx="${f(x + (rng() - 0.5) * sz * 0.8)}" cy="${f(base - sz * (0.25 + rng() * 0.45))}" r="${f(sz * 0.25)}" fill="${shade(col || "#466e3f", (rng() - 0.5) * 0.3)}"/>`;
      return `<g${ghost}>${g}</g>`;
    }
    case "boulder": return `<ellipse cx="${f(x)}" cy="${f(base - sz * 0.3)}" rx="${f(sz * 0.6)}" ry="${f(sz * 0.4)}" fill="${col || "#9a948a"}"${ghost}/>`;
    case "downspout": return `<rect x="${f(x - 0.15 * s)}" y="${f(wallTop)}" width="${f(0.3 * s)}" height="${f(base - wallTop)}" fill="${col || "#e8e8e2"}" stroke="#c9c9c0"${ghost}/><rect x="${f(x - 0.15 * s)}" y="${f(base - 0.3 * s)}" width="${f(1.4 * s)}" height="${f(0.3 * s)}" fill="${col || "#e8e8e2"}"/>`;
    case "ac_unit": return `<rect x="${f(x - 1.5 * s)}" y="${f(base - 3 * s)}" width="${f(3 * s)}" height="${f(3 * s)}" fill="${col || "#b8bcbc"}" stroke="#8d9191"${ghost}/><circle cx="${f(x)}" cy="${f(base - 1.5 * s)}" r="${f(1.1 * s)}" fill="none" stroke="#7d8181"/>`;
    case "steps": return `<g${ghost}>${[0, 1, 2].map((k) => `<rect x="${f(x - 2 * s + k * 0.2 * s)}" y="${f(base - (k + 1) * 0.6 * s)}" width="${f(4 * s - k * 0.4 * s)}" height="${f(0.6 * s)}" fill="${col || "#b5aea3"}" stroke="#8f887c"/>`).join("")}</g>`;
    case "spigot": return `<circle cx="${f(x)}" cy="${f(base - 1.5 * s)}" r="${f(Math.max(2, 0.2 * s))}" fill="#a88a4a"/>`;
    case "birdbath": return `<g${ghost}><rect x="${f(x - 0.2 * s)}" y="${f(base - 2.6 * s)}" width="${f(0.4 * s)}" height="${f(2.6 * s)}" fill="${col || "#b8b2a6"}"/><ellipse cx="${f(x)}" cy="${f(base - 2.7 * s)}" rx="${f(1 * s)}" ry="${f(0.25 * s)}" fill="${col || "#b8b2a6"}"/></g>`;
    case "trellis": {
      let g = "";
      for (let k = 0; k <= 4; k++) g += `<line x1="${f(x - sz * 0.25 + (k * sz * 0.5) / 4)}" y1="${f(base)}" x2="${f(x - sz * 0.25 + (k * sz * 0.5) / 4)}" y2="${f(base - sz)}" stroke="${col || "#8b6d4a"}" stroke-width="2"/>`;
      for (let k = 1; k <= 5; k++) g += `<line x1="${f(x - sz * 0.25)}" y1="${f(base - (k * sz) / 5.5)}" x2="${f(x + sz * 0.25)}" y2="${f(base - (k * sz) / 5.5)}" stroke="${col || "#8b6d4a"}" stroke-width="1.5"/>`;
      return `<g${ghost}>${g}</g>`;
    }
    case "lamp_post": return `<g${ghost}><rect x="${f(x - 0.12 * s)}" y="${f(base - 6 * s)}" width="${f(0.24 * s)}" height="${f(6 * s)}" fill="${col || "#333"}"/><rect x="${f(x - 0.4 * s)}" y="${f(base - 6.8 * s)}" width="${f(0.8 * s)}" height="${f(0.8 * s)}" fill="#f3e6b0" stroke="#333"/></g>`;
    case "mailbox": return `<g${ghost}><rect x="${f(x - 0.1 * s)}" y="${f(base - 3.5 * s)}" width="${f(0.2 * s)}" height="${f(3.5 * s)}" fill="#6b5440"/><rect x="${f(x - 0.8 * s)}" y="${f(base - 4.2 * s)}" width="${f(1.6 * s)}" height="${f(0.8 * s)}" rx="${f(0.3 * s)}" fill="${col || "#333"}"/></g>`;
    case "fence_post": return `<rect x="${f(x - 0.2 * s)}" y="${f(base - 4 * s)}" width="${f(0.4 * s)}" height="${f(4 * s)}" fill="${col || "#8b6d4a"}"${ghost}/>`;
    default: return "";
  }
}

// One bed seen from the front: soil on top, and for raised beds and tanks the side facing us.
function bedBodySvg(bed, X0b, X1b, yb, yf, lift, soil, sc, rng, s) {
  const out = [];
  const w = X1b - X0b;
  const side = { stock_tank: "#aab2b5", raised_wood: "#a07a52", stone: "#a39d93", brick: "#a5523f", container: "#b86f4b", other: "#8d8a80" }[bed.kind] || "#a07a52";
  const line = shade(side, -0.22);
  if (bed.shape !== "rectangle") {
    const cx = (X0b + X1b) / 2, cy = (yb + yf) / 2 - lift, rx = w / 2, ry = Math.max(4, (yf - yb) / 2);
    if (lift > 0) {
      out.push(`<path d="M${f(cx - rx)} ${f(cy)} L${f(cx - rx)} ${f(cy + lift)} A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cy + lift)} L${f(cx + rx)} ${f(cy)}Z" fill="${side}"/>`);
      if (bed.kind === "stock_tank") for (let k = 1; k < 3; k++) out.push(`<path d="M${f(cx - rx)} ${f(cy + (lift * k) / 3)} A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cy + (lift * k) / 3)}" fill="none" stroke="${line}" stroke-width="1.5"/>`);
      out.push(`<path d="M${f(cx - rx * 0.55)} ${f(cy + ry * 0.75)} l0 ${f(lift * 0.8)}" stroke="#fff" stroke-opacity=".35" stroke-width="${f(Math.max(2, rx * 0.06))}"/>`);
    }
    out.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${soil}" stroke="${lift > 0 ? shade(side, 0.15) : "none"}" stroke-width="${lift > 0 ? 3 : 0}"/>`);
    for (let i = 0; i < 40; i++) { const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 0.9; out.push(`<circle cx="${f(cx + Math.cos(a) * rx * r)}" cy="${f(cy + Math.sin(a) * ry * r)}" r="1.1" fill="${shade(soil, (rng() - 0.3) * 0.3)}"/>`); }
    return out.join("");
  }
  const inset = lift > 0 ? 0 : 6;
  out.push(`<path d="M${f(X0b)} ${f(yb - lift)} L${f(X1b)} ${f(yb - lift)} L${f(X1b + inset)} ${f(yf - lift)} L${f(X0b - inset)} ${f(yf - lift)}Z" fill="${soil}"/>`);
  for (let i = 0; i < Math.min(160, w * (yf - yb) / 60); i++) out.push(`<circle cx="${f(lerp(X0b, X1b, rng()))}" cy="${f(lerp(yb - lift, yf - lift, rng()))}" r="1.2" fill="${shade(soil, (rng() - 0.3) * 0.3)}"/>`);
  if (lift > 0) {
    out.push(`<rect x="${f(X0b)}" y="${f(yf - lift)}" width="${f(w)}" height="${f(lift)}" fill="${side}" stroke="${line}"/>`);
    if (bed.kind === "stock_tank") for (let k = 1; k < 3; k++) out.push(`<line x1="${f(X0b)}" y1="${f(yf - lift + (k * lift) / 3)}" x2="${f(X1b)}" y2="${f(yf - lift + (k * lift) / 3)}" stroke="${line}" stroke-width="1.5"/>`);
    else if (bed.kind === "raised_wood") for (let k = 1; k < 3; k++) out.push(`<line x1="${f(X0b)}" y1="${f(yf - lift + (k * lift) / 3)}" x2="${f(X1b)}" y2="${f(yf - lift + (k * lift) / 3)}" stroke="${line}"/>`);
    out.push(`<rect x="${f(X0b)}" y="${f(yb - lift)}" width="${f(w)}" height="${f(yf - yb)}" fill="none" stroke="${shade(side, 0.1)}" stroke-width="3"/>`);
    return out.join("");
  }
  const edgeCol = { stone: "#a39d93", brick: "#a5523f", timber: "#8a6a48", metal: "#4a4a48" }[sc.bed_edge];
  if (edgeCol) {
    if (sc.bed_edge === "metal") out.push(`<line x1="${f(X0b - 6)}" y1="${f(yf)}" x2="${f(X1b + 6)}" y2="${f(yf)}" stroke="${edgeCol}" stroke-width="2.5"/>`);
    else if (sc.bed_edge === "timber") out.push(`<rect x="${f(X0b - 6)}" y="${f(yf - 3)}" width="${f(w + 12)}" height="7" fill="${edgeCol}"/>`);
    else { const step = Math.max(sc.bed_edge === "brick" ? 0.67 * s : 1 * s, 6); for (let xx = X0b - 6; xx < X1b + 6; xx += step) out.push(`<rect x="${f(xx)}" y="${f(yf - 4)}" width="${f(step - 1.5)}" height="8" rx="${sc.bed_edge === "stone" ? 3 : 0.5}" fill="${shade(edgeCol, (rng() - 0.5) * 0.2)}"/>`); }
  }
  return out.join("");
}

export function illustrationSvg(plan, opts) {
  const sc = plan.site?.scene || {};
  const beds = bedsOf(plan);
  const { W: W_ft, D: D_ft } = spaceOf(plan, beds);
  const maxPlant = Math.max(2, ...plan.plants.map((p) => +p.height_ft || 1)) + Math.max(0, ...beds.map((b) => b.h));
  const backH = sc.backdrop === "house_wall" ? Math.max(+sc.backdrop_height_ft || 9, maxPlant + 1) : Math.max(+sc.backdrop_height_ft || 0, maxPlant);
  const VW = 900;
  let s = Math.min(60, (VW - 80) / W_ft);
  const aboveBack = () => backH * s + 30;
  if (aboveBack() > 380) s = 350 / backH;
  const X0 = (VW - W_ft * s) / 2, X1 = X0 + W_ft * s;
  const top = 0;
  const base = aboveBack();
  const depthPx = clamp(D_ft * s * 0.35, 36, 200);
  const front = base + depthPx;
  const yAt = (ft) => base + (clamp(ft, 0, D_ft) / D_ft) * depthPx;
  const lawnH = 46;
  const VH = front + lawnH;
  const rng = rngFrom(plan.title || "plan");
  const winter = opts.season === "winter";
  const soil = winter ? shade(hex(sc.soil_color, "#6b4f36"), 0.05) : hex(sc.soil_color, "#6b4f36");
  let lawn = hex(sc.lawn_color, "#7da36b");
  if (winter) lawn = mix(lawn, "#b9ad8a", 0.55);
  else if (opts.season === "fall") lawn = mix(lawn, "#a8a060", 0.25);

  const parts = [];
  parts.push(`<defs><linearGradient id="gw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${winter ? "#d8dee3" : "#cfe2ee"}"/><stop offset="1" stop-color="#f4f2e8"/></linearGradient></defs>`);
  parts.push(`<rect width="${VW}" height="${f(VH)}" fill="url(#gw-sky)"/>`);
  parts.push(backdropSvg(sc, X0, X1, top, base, s, W_ft, rng));
  // ground around and between the beds
  const ground = sc.ground_in_front || "lawn";
  const gcol = { lawn, mulch: "#7b5a3e", gravel: "#bdb5a6", patio: "#c2b8a8", path: "#c9bfae", dirt: "#8b6a4c" }[ground] || lawn;
  parts.push(`<rect x="0" y="${f(base)}" width="${VW}" height="${f(VH - base)}" fill="${gcol}"/>`);
  if (ground === "patio" || ground === "path") for (let xx = 0; xx < VW; xx += 2 * s) parts.push(`<line x1="${f(xx)}" y1="${f(front + 4)}" x2="${f(xx - 10)}" y2="${f(VH)}" stroke="${shade(gcol, -0.12)}"/>`);
  if (ground === "gravel") for (let i = 0; i < 260; i++) parts.push(`<circle cx="${f(rng() * VW)}" cy="${f(lerp(base, VH, rng()))}" r="1.3" fill="${shade(gcol, (rng() - 0.5) * 0.4)}"/>`);
  if (ground === "lawn") for (let i = 0; i < 120; i++) { const gx = rng() * VW, gy = lerp(front + 6, VH, rng()); parts.push(`<path d="M${f(gx)} ${f(gy)} l1 -5" stroke="${shade(lawn, -0.15)}" stroke-width="1"/>`); }

  const wallTop = sc.backdrop === "house_wall" ? top : Math.max(top, base - (+sc.backdrop_height_ft || 0) * s);
  const feats = sc.features || [];
  const bedIds = new Set(beds.map((b) => b.id));
  for (const ft of feats.filter((x) => !bedIds.has(x.bed))) parts.push(featureSvg(ft, X0 + (clamp(+ft.x_pct || 50, 0, 100) / 100) * (X1 - X0), base, s, rng, wallTop));

  // Beds from back to front, each followed by what grows in it, so nearer beds overlap farther ones.
  const insts = layout(plan, beds);
  for (const bed of [...beds].sort((a, b) => a.y + a.d - (b.y + b.d) || a.x - b.x)) {
    const X0b = X0 + bed.x * s, X1b = X0b + bed.w * s;
    const yb = yAt(bed.y), yf = yAt(bed.y + bed.d);
    const lift = Math.min(bed.h * s, 90);
    parts.push(bedBodySvg(bed, X0b, X1b, yb, yf, lift, soil, sc, rng, s));
    for (const ft of feats.filter((x) => x.bed === bed.id)) parts.push(featureSvg(ft, X0b + (clamp(+ft.x_pct || 50, 0, 100) / 100) * (X1b - X0b), lerp(yb, yf, 0.25) - lift, s, rng, wallTop));
    parts.push(plantsSvg(insts.filter((i) => i.bed === bed), opts, (inst) => ({ x: X0b + inst.x * s, y: lerp(yb, yf, inst.t) - lift, s: s * (1 + 0.08 * ((bed.y + inst.t * bed.d) / D_ft)) })));
  }
  if (opts.maturity === "year1") parts.push(`<text x="${VW - 14}" y="${f(VH - 12)}" text-anchor="end" font-size="13" fill="#fff" font-family="Source Sans 3, sans-serif" opacity=".9">Year 1 after planting</text>`);
  return `<svg viewBox="0 0 ${VW} ${f(VH)}" width="100%" role="img" aria-label="Illustration of the planted space">${parts.join("")}</svg>`;
}

// ---------- on the gardener's photo ----------
export function photoOverlaySvg(plan, opts, photo) {
  const ov = plan.site?.scene?.photo_overlay;
  if (!ov?.usable || !photo) return null;
  const sx = photo.w / (ov.sent_w || photo.w), sy = photo.h / (ov.sent_h || photo.h);
  const P = (pt) => ({ x: clamp(+pt?.x || 0, 0, photo.w / sx) * sx, y: clamp(+pt?.y || 0, 0, photo.h / sy) * sy });
  const beds = bedsOf(plan);
  const shown = beds.filter((b) => b.photo).map((b) => {
    const ph = b.photo;
    const ppfB = Math.max(2, +ph.px_per_ft_back * sy || 20), ppfF = Math.max(2, +ph.px_per_ft_front * sy || ppfB * 1.3);
    return { bed: b, BL: P(ph.back_left), BR: P(ph.back_right), FR: P(ph.front_right), FL: P(ph.front_left), ppfB, ppfF };
  });
  if (!shown.length) return null;
  const soil = hex(plan.site?.scene?.soil_color, "#5d4532");
  const insts = layout(plan, beds);
  const parts = [`<image href="${photo.dataUrl}" x="0" y="0" width="${photo.w}" height="${photo.h}"/>`];
  // Farthest beds (fewest pixels per foot) first, so nearer plantings overlap them.
  for (const g of shown.sort((a, b) => a.ppfF + a.ppfB - (b.ppfF + b.ppfB))) {
    // (u, v) inside the bed, 0..1 left-right and back-front, to a photo point
    const at = (u, v) => {
      const l = { x: lerp(g.BL.x, g.FL.x, v), y: lerp(g.BL.y, g.FL.y, v) }, r = { x: lerp(g.BR.x, g.FR.x, v), y: lerp(g.BR.y, g.FR.y, v) };
      return { x: lerp(l.x, r.x, u), y: lerp(l.y, r.y, u) };
    };
    const outline = g.bed.shape === "rectangle" ? [[0, 0], [1, 0], [1, 1], [0, 1]] : Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [0.5 + 0.47 * Math.cos(a), 0.5 + 0.44 * Math.sin(a)]; });
    if (!g.bed.h) parts.push(`<path d="${outline.map(([u, v], i) => { const q = at(u, v); return `${i ? "L" : "M"}${f(q.x)} ${f(q.y)}`; }).join(" ")}Z" fill="${soil}" opacity=".5"/>`);
    parts.push(plantsSvg(insts.filter((i) => i.bed === g.bed), opts, (inst) => { const q = at(inst.x / g.bed.w, inst.t); return { ...q, s: lerp(g.ppfB, g.ppfF, inst.t) }; }));
  }
  return `<svg viewBox="0 0 ${photo.w} ${photo.h}" width="100%" role="img" aria-label="Your photo with the planting drawn in">${parts.join("")}</svg>`;
}

// ---------- top-down plan ----------
export function planSvg(plan, opts) {
  const beds = bedsOf(plan);
  const { W: W_ft, D: D_ft } = spaceOf(plan, beds);
  const multi = beds.length > 1;
  const VW = 900, pad = 40;
  const s = Math.min((VW - pad * 2) / W_ft, 380 / D_ft);
  const X0 = (VW - W_ft * s) / 2, Y0 = 34;
  const VH = Y0 + D_ft * s + 46;
  const order = plan.plants.filter((p) => p.quantity > 0);
  const num = new Map(order.map((p, i) => [p.id, i + 1]));
  const sc = plan.site?.scene || {};
  const backLabel = { house_wall: "House wall", fence: "Fence", hedge: "Hedge", woods: "Woodland edge", garden_wall: "Wall" }[sc.backdrop] || "Back of bed";
  const font = 'font-family="Source Sans 3, sans-serif"';
  const parts = [`<rect width="${VW}" height="${f(VH)}" fill="#fbfaf5"/>`];
  parts.push(`<line x1="${f(X0)}" y1="${f(Y0 - 6)}" x2="${f(X0 + W_ft * s)}" y2="${f(Y0 - 6)}" stroke="#7a5a3c" stroke-width="5"/><text x="${f(X0)}" y="${f(Y0 - 14)}" font-size="13" fill="#5d6b62" ${font}>${esc(backLabel)}</text>`);
  const insts = layout(plan, beds);
  const labels = [];
  beds.forEach((bed, bi) => {
    const bx = X0 + bed.x * s, by = Y0 + bed.y * s, bw = bed.w * s, bd = bed.d * s;
    const shapeEl = (extra) => (bed.shape === "rectangle"
      ? `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bd)}" rx="${bed.kind === "stock_tank" ? f(Math.min(bw, bd) * 0.12) : 6}" ${extra}/>`
      : `<ellipse cx="${f(bx + bw / 2)}" cy="${f(by + bd / 2)}" rx="${f(bw / 2)}" ry="${f(bd / 2)}" ${extra}/>`);
    const stroke = bed.kind === "stock_tank" ? "#8f989b" : "#b49a78";
    parts.push(shapeEl(`fill="#efe6d8" stroke="${stroke}" stroke-width="${bed.kind === "stock_tank" ? 4 : 2}"`));
    parts.push(`<clipPath id="gw-bed-${bi}">${shapeEl("")}</clipPath><g clip-path="url(#gw-bed-${bi})">`);
    if (bed.shape === "rectangle" && !multi) for (let ft = 1; ft < bed.w; ft++) if (bed.w <= 40 || ft % 5 === 0) parts.push(`<line x1="${f(bx + ft * s)}" y1="${f(by)}" x2="${f(bx + ft * s)}" y2="${f(by + bd)}" stroke="#e0d5c3" stroke-width="1"/>`);
    for (const ft of (sc.features || []).filter((x) => x.bed === bed.id && x.keep !== false)) {
      const r = clamp((+ft.size_ft || 3) * 0.35, 0.8, 6) * s;
      parts.push(`<circle cx="${f(bx + (clamp(+ft.x_pct || 50, 0, 100) / 100) * bw)}" cy="${f(by + Math.min(r, bd * 0.3))}" r="${f(r)}" fill="#d9d4c6" stroke="#9a947f" stroke-dasharray="4 3"/>`);
    }
    for (const inst of insts.filter((i) => i.bed === bed)) {
      const p = inst.plant, st = plantState(p, "summer", opts.maturity);
      const r = Math.max(5, ((+p.spread_ft || 1) * s * Math.max(st.scale, 0.35)) / 2);
      const cx = bx + inst.x * s, cy = by + inst.t * bd;
      const fc = hex(p.flower_color, "");
      parts.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${hex(p.foliage_color, "#4f7a3f")}" fill-opacity=".75" stroke="${shade(hex(p.foliage_color, "#4f7a3f"), -0.3)}" stroke-width="1.5"/>`);
      if (fc) parts.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(Math.min(r * 0.45, 9))}" fill="${fc}"/>`);
      labels.push(`<text x="${f(cx)}" y="${f(clamp(cy, by + 10, by + bd - 4) + 4)}" text-anchor="middle" font-size="${r > 9 ? 12 : 10}" font-weight="600" fill="#fff" stroke="#22302a" stroke-width="2.5" paint-order="stroke" ${font}>${num.get(p.id)}</text>`);
    }
    parts.push("</g>");
    if (multi) labels.push(`<text x="${f(bx + bw / 2)}" y="${f(by + bd + 15)}" text-anchor="middle" font-size="12" fill="#5d6b62" ${font}>${esc(shortName(bed.name))}</text>`);
  });
  parts.push(...labels);
  const sizeNote = multi ? `${beds.length} beds in a ${f(W_ft)} × ${f(D_ft)} ft space` : `${f(beds[0].w)} ft wide × ${f(beds[0].d)} ft deep`;
  parts.push(`<text x="${f(VW / 2)}" y="${f(VH - 10)}" text-anchor="middle" font-size="13" fill="#5d6b62" ${font}>${sizeNote} · circles show mature spread${opts.maturity === "year1" ? " (Year 1 size)" : ""}</text>`);
  return {
    svg: `<svg viewBox="0 0 ${VW} ${f(VH)}" width="100%" role="img" aria-label="Top-down planting layout">${parts.join("")}</svg>`,
    legend: order.map((p) => ({ n: num.get(p.id), name: p.common_name, bed: multi ? shortName(bedOf(beds, p).name) : "", qty: p.quantity, color: hex(p.flower_color, "") || hex(p.foliage_color, "#4f7a3f") })),
  };
}

// "Tank 1, nearest the gate" → "Tank 1"
export function shortName(name) { return String(name || "").split(/[,(—–-]\s/)[0].trim() || String(name || ""); }
