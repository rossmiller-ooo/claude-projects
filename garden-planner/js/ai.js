// All calls to Claude. The API key lives only in this browser (localStorage).
import { Anthropic } from "../vendor/anthropic-sdk.js?v=202612072105";
import { profileForPrompt } from "./zone.js?v=202612072105";

const MODEL = "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let client = null;
let clientKey = null;

export function getKey() { return localStorage.getItem("gw.apiKey") || ""; }
export function setKey(k) { localStorage.setItem("gw.apiKey", k.trim()); client = null; }
export function clearKey() { localStorage.removeItem("gw.apiKey"); client = null; }

function getClient() {
  const key = getKey();
  if (!key) throw new FriendlyError("Add your Anthropic API key in Settings first.", "nokey");
  if (!client || clientKey !== key) {
    client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 5 * 60 * 1000 });
    clientKey = key;
  }
  return client;
}

export class FriendlyError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

function friendly(e) {
  if (e instanceof FriendlyError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new FriendlyError("Your API key wasn't accepted. Check it in Settings.", "auth");
  if (e instanceof Anthropic.PermissionDeniedError) return new FriendlyError("This API key isn't allowed to use this model. Check your Anthropic console.", "perm");
  if (e instanceof Anthropic.RateLimitError) return new FriendlyError("Too many requests right now (or your spending limit was reached). Wait a minute and try again.", "rate");
  if (e instanceof Anthropic.BadRequestError) {
    const msg = e.error?.error?.message || e.message || "";
    if (/credit balance/i.test(msg)) return new FriendlyError("Your Anthropic account is out of credit. Add credit in the Anthropic console.", "credit");
    return new FriendlyError(`The request was rejected: ${msg}`, "bad");
  }
  if (e instanceof Anthropic.InternalServerError || e?.status === 529) return new FriendlyError("Claude is busy at the moment. Try again in a minute.", "busy");
  if (e instanceof Anthropic.APIConnectionError) return new FriendlyError("Couldn't reach Claude. Check your internet connection and try again.", "network");
  return new FriendlyError(e?.message || "Something went wrong.", "unknown");
}

// Fills gaps and fixes types so the rest of the app can trust the shape of an answer.
export function coerce(schema, v) {
  if (schema.enum) return schema.enum.includes(v) ? v : (typeof v === "string" && schema.enum.find((e) => e.toLowerCase() === v.toLowerCase().trim())) || schema.enum[0];
  switch (schema.type) {
    case "object": {
      const src = v && typeof v === "object" && !Array.isArray(v) ? v : {};
      const out = {};
      for (const [k, sub] of Object.entries(schema.properties)) out[k] = coerce(sub, src[k]);
      return out;
    }
    case "array": return Array.isArray(v) ? v.filter((x) => x != null).map((x) => coerce(schema.items, x)) : [];
    case "integer": { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; }
    case "number": { const n = Number(v); return Number.isFinite(n) ? n : 0; }
    case "boolean": return v === true || v === "true";
    default: return v == null ? "" : String(v);
  }
}

// Returns the first complete {...} object in text, reading strings properly so braces
// inside text values don't confuse it. Raw line breaks inside strings are escaped on the way.
function extractObject(text, start) {
  let depth = 0, inStr = false, esc = false, out = "";
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) { esc = false; out += ch; continue; }
      if (ch === "\\") { esc = true; out += ch; continue; }
      if (ch === '"') inStr = false;
      if (ch === "\n") { out += "\\n"; continue; }
      if (ch === "\r") continue;
      if (ch === "\t") { out += "\\t"; continue; }
      out += ch; continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") { depth--; if (depth === 0) return out + ch; }
    out += ch;
  }
  return out; // unterminated: let the caller fail
}

export function parseJSONText(text) {
  try { return JSON.parse(text.trim()); } catch { /* try harder below */ }
  const fence = text.match(/```(?:json)?\s*\n([\s\S]*?)\n\s*```/i);
  const sources = fence ? [fence[1], text] : [text];
  const repair = (o) => o.replace(/,\s*([}\]])/g, "$1").replace(/[\u201c\u201d]/g, '"').replace(/\bNaN\b|\bundefined\b/g, "null");
  let best = null;
  for (const src of sources) {
    // Try each "{" as a possible start; keep the largest object that parses.
    for (let i = src.indexOf("{"); i >= 0; i = src.indexOf("{", i + 1)) {
      const obj = extractObject(src, i);
      let v = null;
      try { v = JSON.parse(obj); } catch { try { v = JSON.parse(repair(obj)); } catch { /* next */ } }
      if (v && typeof v === "object" && !Array.isArray(v) && (!best || obj.length > best.len)) best = { v, len: obj.length };
    }
    if (best) return best.v;
  }
  throw new Error("The reply contained no readable JSON object.");
}

function rememberFailure(what, text, err) {
  try { localStorage.setItem("gw.lastFailure", JSON.stringify({ at: new Date().toISOString(), what, error: String(err?.message || err), text: String(text).slice(0, 4000) })); } catch { /* ignore */ }
}

async function send(base) {
  const c = getClient();
  try {
    // Streamed so long answers don't hit request timeouts on slow connections.
    return await c.beta.messages.stream({ ...base, betas: [FALLBACK_BETA], fallbacks: "default" }).finalMessage();
  } catch (e) {
    // If the fallback option itself is rejected, send the same request without it.
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message)) return c.messages.stream(base).finalMessage();
    throw e;
  }
}

// One request that must come back as JSON matching `schema`.
// strict: the API enforces the schema (structured outputs). Big schemas exceed what that
// feature can compile, so those describe the schema in the prompt instead, and the answer is
// checked and filled in here. A strict request rejected as too large is retried that way.
async function callJSON({ system, messages, schema, effort = "medium", maxTokens = 16000, strict = true }) {
  const base = { model: MODEL, max_tokens: maxTokens, thinking: { type: "adaptive" }, system, messages };
  const loose = () => ({
    ...base,
    output_config: { effort },
    system: `${system}\n\nRespond with only one JSON object, with no markdown fences and no text before or after it. It must match this JSON Schema exactly (every listed property present, enum values spelled exactly as listed):\n${JSON.stringify(schema)}`,
  });
  let res;
  try {
    if (strict) {
      try {
        res = await send({ ...base, output_config: { effort, format: { type: "json_schema", schema } } });
      } catch (e) {
        if (!(e instanceof Anthropic.BadRequestError && /grammar|schema|too large|too complex/i.test(e.message))) throw e;
        strict = false;
      }
    }
    if (!strict) res = await send(loose());
  } catch (e) {
    throw friendly(e);
  }
  if (res.stop_reason === "refusal") throw new FriendlyError("Claude declined to answer this one. Try rephrasing.", "refusal");
  if (res.stop_reason === "max_tokens") throw new FriendlyError("The answer ran too long and was cut off. Try a simpler request.", "long");
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return coerce(schema, parseJSONText(text)); } catch (err) { rememberFailure("first reply", text, err); }
  // One repair pass: hand the reply back and ask for valid JSON only.
  try {
    const fix = await send({
      model: MODEL, max_tokens: 32000, output_config: { effort: "low" },
      system: `You convert text into valid JSON. Output only one JSON object matching this JSON Schema, with nothing before or after it:\n${JSON.stringify(schema)}`,
      messages: [{ role: "user", content: `Turn this into valid JSON matching the schema. Keep all of its content; fill anything missing sensibly.\n\n${text}` }],
    });
    const fixed = fix.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    try { return coerce(schema, parseJSONText(fixed)); } catch (err) { rememberFailure("repair reply", fixed, err); }
  } catch (e) { rememberFailure("repair request", text, e); }
  throw new FriendlyError("Claude's answer came back in a form the app couldn't read. Please try again; details are saved in Settings.", "parse");
}

export async function testKey() {
  const c = getClient();
  try {
    await c.messages.create({ model: MODEL, max_tokens: 64, output_config: { effort: "low" }, messages: [{ role: "user", content: "Reply with the word ok." }] });
    return true;
  } catch (e) { throw friendly(e); }
}

// ---------- schemas ----------
const str = { type: "string" };
const num = { type: "number" };
const int = { type: "integer" };
const bool = { type: "boolean" };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const arr = (items) => ({ type: "array", items });
const en = (...values) => ({ type: "string", enum: values });

export const FORMS = ["upright", "mound", "spike", "grass", "groundcover", "vine", "shrub", "tree", "rosette", "staked", "stalk", "bulb"];

const PLANT = obj({
  id: str,
  common_name: str,
  latin_name: str,
  category: en("vegetable", "herb", "fruit", "perennial", "annual", "bulb", "shrub", "grass", "groundcover", "tree", "vine"),
  native: bool,
  height_ft: num,
  spread_ft: num,
  quantity: int,
  bed: str,
  row: en("back", "middle", "front", "edge"),
  spacing_in: int,
  bloom_months: arr(int),
  flower_color: str,
  foliage_color: str,
  form: en(...FORMS),
  evergreen: bool,
  sun: en("full sun", "part sun", "part shade", "shade"),
  water: en("low", "medium", "high"),
  why: str,
  care: str,
  plant_when: str,
  harvest: str,
  deer_resistant: bool,
  pet_safe: bool,
  cost_each_usd: num,
});

const POINT = obj({ x: int, y: int });

const BED = obj({
  id: str,
  name: str,
  kind: en("in_ground", "raised_wood", "stock_tank", "stone", "brick", "container", "other"),
  shape: en("rectangle", "oval", "round"),
  x_ft: num, y_ft: num, width_ft: num, depth_ft: num, height_ft: num,
  existing: str,
  photo: obj({
    visible: bool,
    back_left: POINT, back_right: POINT, front_right: POINT, front_left: POINT,
    px_per_ft_back: num, px_per_ft_front: num,
  }),
});

const SCENE = obj({
  backdrop: en("house_wall", "fence", "hedge", "open_lawn", "woods", "garden_wall"),
  backdrop_material: en("siding", "brick", "stucco", "stone", "wood", "vinyl", "none"),
  backdrop_color: str,
  trim_color: str,
  backdrop_height_ft: num,
  windows: arr(obj({ x_start_pct: num, x_end_pct: num, sill_height_ft: num, height_ft: num })),
  doors: arr(obj({ x_pct: num, width_ft: num })),
  ground_in_front: en("lawn", "mulch", "gravel", "patio", "path", "dirt"),
  bed_edge: en("none", "stone", "brick", "timber", "metal", "raised_bed"),
  soil_color: str,
  lawn_color: str,
  sky_visible: bool,
  features: arr(obj({
    kind: en("tree", "shrub", "boulder", "downspout", "ac_unit", "steps", "spigot", "birdbath", "trellis", "lamp_post", "mailbox", "fence_post"),
    bed: str, x_pct: num, size_ft: num, keep: bool, color: str,
  })),
  photo_overlay: obj({ usable: bool, photo_index: int }),
});

const CAL = arr(obj({ when: str, task: str }));

const PLAN = obj({
  title: str,
  summary: str,
  observations: str,
  native_region: str,
  site: obj({
    sun: en("full sun", "part sun", "part shade", "shade"),
    soil: str,
    width_ft: num,
    depth_ft: num,
    beds: arr(BED),
    scene: SCENE,
  }),
  plants: arr(PLANT),
  alternatives: arr(PLANT),
  calendar: CAL,
  tips: arr(str),
});

const REPLAN = obj({ summary: str, plants: arr(PLANT), alternatives: arr(PLANT), calendar: CAL, tips: arr(str) });

const CHECK = obj({ verdict: en("good", "caution", "poor"), reason: str, plant: PLANT, better_option: str });

const ANSWER = obj({
  answer_markdown: str,
  diagnosis: obj({
    applies: bool,
    plant: str,
    issue: str,
    confidence: en("high", "medium", "low"),
    explanation: str,
    actions: arr(obj({ category: en("water", "light", "prune", "fertilize", "pests", "disease", "soil", "mulch", "other"), advice: str })),
    also_possible: arr(str),
    follow_up: str,
  }),
  suggested_questions: arr(str),
});

// ---------- prompts ----------
const today = () => new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

const DESIGNER = `You are an experienced horticulturist and garden designer helping a home gardener.
Base every recommendation on the gardener's hardiness zone, frost dates, region and the site you can see.
Never recommend plants that are invasive in the gardener's region. Be honest about trade-offs.
Write plainly for a home gardener: short sentences, no jargon without a quick explanation.`;

const PLANT_RULES = `Plant fields:
- id: short kebab-case id, unique in the plan (e.g. "purple-coneflower").
- bed: the id of the bed it goes in (from site.beds). If the same plant goes in more than one bed, list it once per bed with its own id (e.g. "lettuce-tank-1", "lettuce-tank-2") and the quantity for that bed.
- quantity: how many to buy so the plan fills its bed at mature size (use spread_ft and that bed's size, leaving room for anything already growing in it).
- row: position within its bed. "back" for the tallest plants (the side nearest the wall/fence, or the north side of an open vegetable bed), "middle", "front", and "edge" for low edging. Keep plants that would block windows below the sill.
- bloom_months: month numbers (1-12) when it flowers. For edibles, the months the crop is visible and ready (ripe tomatoes, squash, pea pods); [] for plants grown only for foliage.
- flower_color and foliage_color: realistic hex colours (#rrggbb) used to draw the plant; flower_color "" if the flowers are insignificant. For edibles, flower_color is the colour of the visible crop (red tomatoes, yellow squash) or "" for leafy crops.
- form: the drawing shape. upright = stems topped with flowers (coneflower, phlox); mound = rounded clump (catmint, hosta-like, bush beans, peppers); spike = flower spikes (salvia, lavender, liatris); grass = arching grass blades; groundcover = low mat; vine = climbs a support (cucumbers, peas, clematis); shrub; tree; rosette = leafy head (lettuce, kale, chard); staked = caged or staked crop (tomatoes); stalk = tall single stalks (corn, sunflowers, hollyhock); bulb = strappy leaves with a flower (tulips, alliums, garlic, onions).
- native: true only if the species is native to the gardener's state/region (cultivars of native species count, but say so in "why").
- harvest: when and how to harvest for edibles; "" for ornamentals.
- plant_when: a specific timing for this location (use the frost dates), e.g. "Transplant after May 10" or "Sow seed in early fall".
- pet_safe: false if toxic to dogs or cats (ASPCA). deer_resistant: true only if deer usually leave it alone.
- cost_each_usd: typical US garden-centre price for the size you'd buy (seed packets count as one item).`;

const SCENE_RULES = `Site and beds (used to draw this exact space; match the photos as closely as you can):
- Picture the space as seen standing in front of it, facing the backdrop (wall, fence or hedge). "Left", "right", "back" (nearest the backdrop) and "front" always mean this view, even when a photo was taken from another angle.
- site.width_ft: the whole space from left to right; site.depth_ft: from the backdrop to the front edge of the nearest bed.
- site.beds: one entry for EACH separate planting area. Separate stock tanks, raised beds, containers or borders split by a path are separate beds; never merge them into one long bed. A single border is one bed.
  - id: short kebab-case ("tank-1"); name: what the gardener would call it ("Tank 1, nearest the gate"). Number beds left to right.
  - kind and shape: what it is (stock_tank, raised_wood, in_ground...); oval for oval stock tanks, round for round tubs or pots.
  - x_ft: distance from the left edge of the space to the bed's left side; y_ft: distance from the backdrop to the bed's back side; width_ft (left-right) and depth_ft (back-front) are the bed's own size seen from the front view. A tank whose long side points away from the fence is narrow and deep in this view. Keep the real gaps between beds.
  - height_ft: how far the soil sits above the ground (0 for in-ground beds; about 2 for most stock tanks).
  - existing: anything already growing in the bed that stays (e.g. "dwarf Meyer lemon at the back"), or "". Leave room for it, and also add it to scene.features with that bed's id.
  - photo: where the bed is in the photo chosen for scene.photo_overlay: its back-left, back-right, front-right and front-left corners (as defined above) in absolute pixels (sizes are given next to each photo; origin top-left). For oval or round beds give the corners of the box around it. px_per_ft_back and px_per_ft_front: about how many pixels one foot of height spans at the bed's back and front (use doors ~6.7 ft, siding courses, bricks, fence boards, a standard 2 ft stock tank, people or tools as references). visible=false and zeros if the bed isn't in that photo.

Scene fields:
- backdrop: what is behind the beds as seen in the photos. backdrop_material and colours (#rrggbb) should match the photo. backdrop_height_ft: visible height of that wall/fence/hedge (0 for open_lawn).
- windows and doors: positions measured across the whole space from the left edge as a percentage of site.width_ft (0-100), with sill height and window height in feet.
- ground_in_front (the ground between and around the beds), bed_edge (edging of in-ground beds), soil_color, lawn_color: what you see in the photos.
- features: existing things to keep in the picture (trees, shrubs, downspouts, AC units, steps...). bed: the id of the bed it grows in, or "" if it isn't in a bed. x_pct: across that bed (0-100), or across the whole space if bed is "". size_ft roughly its height, keep=false if you suggest removing it.
- photo_overlay: lets the app draw the new plants on top of one of the gardener's photos. photo_index (0-based) is the photo that shows the beds most clearly; each bed's photo field locates it there. usable=false if no photo shows them well enough.`;

function photoBlocks(photos) {
  const out = [];
  photos.forEach((p, i) => {
    out.push({ type: "text", text: `Photo ${i + 1} (photo_index ${i}), ${p.w}×${p.h} px:` });
    out.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.dataUrl.split(",")[1] } });
  });
  return out;
}

function gardenBrief(input) {
  const kind = { veg: "a vegetable (and herb) garden", flowers: "flowers and landscaping", both: "a mix of edibles and ornamentals" }[input.gardenType];
  const lines = [
    `Today is ${today()}.`,
    profileForPrompt(input.profile),
    `The gardener wants ${kind}.`,
    `Their goal, in their words: """${input.goal.trim() || "(no description given)"}"""`,
    `Sunlight: ${input.sun || "not given; judge it from the photos and say what you assumed"}.`,
    `Size: ${input.size || "not given; estimate from the photos and say what you assumed"}.`,
    `Maintenance they want: ${input.maintenance}.`,
  ];
  if (input.nativeOnly) lines.push("NATIVE ONLY: every ornamental plant (and every alternative) must be native to the gardener's state/region. Vegetables and herbs are exempt. Fill native_region with the region you used (e.g. \"Southern Blue Ridge, North Carolina\").");
  else lines.push("Natives are welcome but not required; set native correctly. Fill native_region with the native-plant region for this location.");
  if (input.deer) lines.push("Deer visit this garden: prefer deer-resistant plants.");
  if (input.pets) lines.push("Dogs or cats use this space: avoid plants toxic to pets.");
  return lines.join("\n");
}

export async function recommendPlan(input) {
  const content = [
    ...photoBlocks(input.photos),
    { type: "text", text: `${gardenBrief(input)}

Design a planting plan for this space.
- Recommend 4 to 9 kinds of plants that work together (heights, bloom times through the season, textures). For vegetables, choose what will be productive here and fits the space; include companion herbs or flowers where useful.
- Also give 3 to 5 alternatives the gardener could swap in.
- observations: 2-3 sentences on what you see in the photos (light, soil, slope, existing plants, constraints).
- summary: 2-3 sentences on the idea of the design.
- calendar: 4 to 8 dated tasks for the first year at this location (planting, sowing indoors, mulching, harvest...).
- tips: 3 to 5 short practical tips for this space.
- title: a short name for the space, e.g. "South-side pollinator bed".

${PLANT_RULES}

${SCENE_RULES}` },
  ];
  return callJSON({ system: DESIGNER, messages: [{ role: "user", content }], schema: PLAN, effort: "high", strict: false, maxTokens: 32000 });
}

function planForPrompt(plan) {
  const beds = (plan.site.beds || []).map(({ photo, ...b }) => b);
  const site = { ...plan.site, scene: undefined, beds };
  return JSON.stringify({ title: plan.title, site, native_region: plan.native_region, plants: plan.plants.map(({ id, common_name, latin_name, quantity, bed, row, height_ft, spread_ft, bloom_months }) => ({ id, common_name, latin_name, quantity, bed, row, height_ft, spread_ft, bloom_months })) });
}

export async function checkPlant(input, plan, name) {
  const text = `${gardenBrief(input)}

The current plan (JSON): ${planForPrompt(plan)}

The gardener wants to add: """${name}"""
Decide whether it suits this location and this space. verdict: good (fits well), caution (can work, with care) or poor (wrong zone, light, size, invasive, or breaks the native-only rule). reason: one or two sentences.
Fill plant with the closest real plant to what they asked for, sized to fit the plan: choose the bed (an id from site.beds) where it fits best, a quantity for that bed and a sensible row.
better_option: if the verdict is not good, name a better plant for the same purpose; otherwise "".

${PLANT_RULES}`;
  return callJSON({ system: DESIGNER, messages: [{ role: "user", content: text }], schema: CHECK, effort: "medium", maxTokens: 8000 });
}

export async function replan(input, plan, removed) {
  const text = `${gardenBrief(input)}

The gardener has edited the plan. Their current plant list is final: keep every plant in it with their chosen quantities, unless a quantity clearly cannot fit (then reduce it and say so in the summary).
Current plan (JSON): ${planForPrompt(plan)}
Plants they removed (don't add these back): ${removed.length ? removed.join(", ") : "none"}.

Rebalance the design around their choices: you may add at most 2 new plants to fill gaps (bloom time, height, empty space), keep each plant's bed unless it clearly belongs elsewhere (bed must be an id from site.beds), fix rows so tall plants are behind short ones, and refresh the alternatives, calendar and tips. Return the full plant list.
summary: 2-3 sentences saying what you changed and why.

${PLANT_RULES}`;
  return callJSON({ system: DESIGNER, messages: [{ role: "user", content: text }], schema: REPLAN, effort: "medium", strict: false, maxTokens: 32000 });
}

const ADVISOR = `You are a friendly, expert gardener answering questions from a home gardener.
Tailor every answer to their location, zone and today's date. Be specific (amounts, timing, products by type rather than brand) and honest about uncertainty.
When they share a photo of a plant, identify it and look closely for problems (watering, light, nutrients, pests, disease, pruning needs, transplant shock).
Fill "diagnosis" only when a photo of a plant or a plant problem is involved (applies=true); otherwise applies=false and leave its text fields "" and arrays [].
Put the diagnosis details in the diagnosis object, not in answer_markdown; answer_markdown then holds the rest: longer-term advice, context, what to watch for.
answer_markdown may use **bold**, short paragraphs and "- " bullet lists. Keep it under about 250 words.
diagnosis.follow_up: a photo or detail that would make you more certain, or "".
suggested_questions: 2-3 short follow-up questions the gardener might ask next.`;

// history: [{role, text, photos?}]
export async function ask(profile, history) {
  const messages = history.map((m) => {
    if (m.role === "assistant") return { role: "assistant", content: m.raw ? JSON.stringify(m.raw) : m.text };
    const content = [...photoBlocks(m.photos || [])];
    content.push({ type: "text", text: m.text || "(see photo)" });
    return { role: "user", content };
  });
  const system = `${ADVISOR}\n\nToday is ${today()}. ${profileForPrompt(profile)}`;
  return callJSON({ system, messages, schema: ANSWER, effort: "medium", maxTokens: 12000 });
}
