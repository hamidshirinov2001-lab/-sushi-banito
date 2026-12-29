// STAGING: generated from src/lib/cake.ts

// src/data/categories.ts
var categories = [
  { id: "sets", name: "Banito setl\u0259ri", jp: "\u30BB\u30C3\u30C8", inMenu: true, inBuilder: false, sort: 1 },
  { id: "rolls", name: "Rollar", jp: "\u5DFB\u304D", inMenu: true, inBuilder: true, sort: 2 },
  { id: "snacks", name: "Snacks", jp: "\u5C0F\u76BF", inMenu: true, inBuilder: false, sort: 3 },
  { id: "drinks", name: "Sous v\u0259 i\xE7kil\u0259r", jp: "\u98F2\u307F\u7269", inMenu: true, inBuilder: false, sort: 4 }
];
var known = Object.fromEntries(categories.map((c) => [c.id, c]));
var categoryById = new Proxy(known, {
  get: (t, k) => t[k] ?? { id: k, name: k, jp: "", inMenu: true, inBuilder: false, sort: 99 }
});

// src/lib/pricing.ts
var unitPrice = (p) => p.promoPrice != null && p.promoPrice > 0 ? p.promoPrice : p.price;

// src/lib/cake.ts
var TYPE_INFO = {
  classic: { name: "Klassik dair\u0259vi", sub: "Bir tort, iki qat" },
  large: { name: "B\xF6y\xFCk dair\u0259vi", sub: "Geni\u015F s\xFCfr\u0259 \xFC\xE7\xFCn" },
  tiers: { name: "\u0130ki m\u0259rt\u0259b\u0259li", sub: "\xDCst m\u0259rt\u0259b\u0259 ayr\u0131ca altl\u0131qda" },
  custom: { name: "X\xFCsusi d\xFCz\xFCl\xFC\u015F", sub: "\xDCr\u0259k v\u0259 ya kvadrat" }
};
var SHAPE_NAME = { round: "Dair\u0259", heart: "\xDCr\u0259k", square: "Kvadrat" };
var PATTERNS = [
  { id: "rings", name: "Halqalar" },
  { id: "slices", name: "Diliml\u0259r" },
  { id: "spiral", name: "Spiral" },
  { id: "mix", name: "Qar\u0131\u015F\u0131q" }
];
var PLATE_NAME = { slate: "Qara da\u015F", ceramic: "A\u011F keramika", wood: "Taxta" };
var BASES = {
  burgundy: { name: "Bordo", color: "#7d0a0e" },
  ivory: { name: "Fil s\xFCm\xFCy\xFC", color: "#efe6d3" },
  gold: { name: "Q\u0131z\u0131l\u0131", color: "#b98f45" },
  green: { name: "Ya\u015F\u0131l", color: "#3f6b34" }
};
var THEMES = {
  birthday: { name: "Ad g\xFCn\xFC", base: "gold", plate: "slate", glow: "#5a3413", light: "#ffb066" },
  minimal: { name: "Minimal", base: "ivory", plate: "ceramic", glow: "#34343a", light: "#ffffff" },
  romantic: { name: "Romantik", base: "burgundy", plate: "slate", glow: "#5c1019", light: "#ff8f8f" },
  celebration: { name: "Bayram", base: "green", plate: "wood", glow: "#2f3a1c", light: "#ffe0a0" }
};
var OCCASIONS = [
  { id: "birthday", name: "Ad g\xFCn\xFC" },
  { id: "anniversary", name: "\u0130ld\xF6n\xFCm\xFC" },
  { id: "romantic", name: "Romantik g\xFCn" },
  { id: "celebration", name: "Bayram, t\u0259brik" },
  { id: "corporate", name: "Korporativ t\u0259dbir" },
  { id: "other", name: "Dig\u0259r" }
];
var occasionName = (id) => OCCASIONS.find((o) => o.id === id)?.name ?? id;
var typeName = (d) => d.type === "custom" ? `X\xFCsusi: ${SHAPE_NAME[d.shape].toLowerCase()}` : TYPE_INFO[d.type].name;
var newRef = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = b[6] & 15 | 64;
  b[8] = b[8] & 63 | 128;
  const h = b.map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
var emptyDesign = () => ({
  ref: newRef(),
  type: "classic",
  shape: "round",
  pattern: "rings",
  plate: "slate",
  base: "burgundy",
  theme: "birthday",
  items: [],
  decorations: [],
  occasion: "birthday",
  date: "",
  time: "",
  inscription: "",
  notes: ""
});
function eligible(p, cfg) {
  if (!p || p.active === false || !cfg.products?.includes(p.id) || !(p.pieces >= 2)) return false;
  return p.category === "rolls" || p.category === "sets" && p.pieces >= cfg.min_set_pieces;
}
function countCake(items, byId, cfg) {
  let rolls = 0, pieces = 0, hasSet = false;
  for (const i of items) {
    const p = byId[i.productId];
    if (!eligible(p, cfg)) continue;
    pieces += p.pieces * i.qty;
    if (p.category === "sets") hasSet = true;
    else rolls += i.qty;
  }
  const missingRolls = Math.max(0, cfg.min_rolls - rolls);
  return { rolls, pieces, hasSet, enough: hasSet || missingRolls === 0, missingRolls };
}
var r2 = (n) => Math.round(n * 100) / 100;
function priceCake(d, byId, cfg) {
  const products = r2(d.items.reduce((s, i) => s + (byId[i.productId] ? unitPrice(byId[i.productId]) * i.qty : 0), 0));
  const decorations = cfg.decorations.filter((x) => x.on && d.decorations.includes(x.id)).map(({ id, name, price }) => ({ id, name, price: Number(price) }));
  const decorationTotal = r2(decorations.reduce((s, x) => s + x.price, 0));
  const fee = Number(cfg.fee);
  return { products, fee, decorations, decorationTotal, total: r2(products + fee + decorationTotal) };
}
var bakuDay = (n = 0, now = Date.now()) => new Date(now + 4 * 36e5 + n * 864e5).toISOString().slice(0, 10);
function cakeProblem(d, byId, cfg) {
  if (!cfg?.enabled) return { step: 1, text: "Sushi tortu sifari\u015Fi haz\u0131rda q\u0259bul olunmur." };
  const type = cfg.types.find((t) => t.id === d.type && t.on);
  if (!type) return { step: 1, text: "Se\xE7diyiniz tort n\xF6v\xFC haz\u0131rda t\u0259klif olunmur. Ba\u015Fqa n\xF6v se\xE7in." };
  if (d.items.some((i) => !eligible(byId[i.productId], cfg))) return { step: 2, text: "Se\xE7diyiniz m\u0259hsullardan biri art\u0131q tort \xFC\xE7\xFCn t\u0259klif olunmur. Se\xE7imi yenil\u0259yin." };
  const c = countCake(d.items, byId, cfg);
  if (!c.enough) return { step: 2, text: minimumText(cfg) };
  const fit = fitProblem(d, c.pieces, cfg);
  if (fit) return { step: 1, text: fit.text };
  if (!cfg.plates.some((x) => x.id === d.plate && x.on) || !cfg.bases.some((x) => x.id === d.base && x.on)) return { step: 3, text: "Se\xE7diyiniz bo\u015Fqab v\u0259 ya altl\u0131q haz\u0131rda yoxdur. Ba\u015Fqas\u0131n\u0131 se\xE7in." };
  if (d.decorations.some((x) => !cfg.decorations.some((y) => y.id === x && y.on))) return { step: 3, text: "Se\xE7diyiniz b\u0259z\u0259k haz\u0131rda yoxdur. Dizayn\u0131 yenil\u0259yin." };
  if (!OCCASIONS.some((o) => o.id === d.occasion)) return { step: 4, text: "M\xFCnasib\u0259ti se\xE7in." };
  if (!d.date) return { step: 4, text: "T\u0259dbirin tarixini se\xE7in." };
  if (d.date < bakuDay(cfg.lead_days) || d.date > bakuDay(cfg.max_days)) return { step: 4, text: `Tarix \u0259n tezi ${azDate(bakuDay(cfg.lead_days))} ola bil\u0259r.` };
  if (d.inscription.trim() && (!cfg.inscription.on || d.inscription.trim().length > cfg.inscription.max)) return { step: 4, text: "Yaz\u0131n\u0131 q\u0131sald\u0131n." };
  return null;
}
var minimumText = (cfg) => `Minimum sifari\u015F: ${cfg.min_rolls} roll v\u0259 ya \u0259n az\u0131 ${cfg.min_set_pieces} \u0259d\u0259dlik set.`;
var MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
var azDate = (iso) => /^\d{4}-\d\d-\d\d/.test(iso) ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : iso;
function typeRange(type, shape, cfg) {
  const t = cfg.types.find((x) => x.id === type);
  const g = GEOMETRY_RANGE[type === "custom" ? shape === "square" ? "square" : "heart" : type];
  return { min: Math.max(t?.min ?? g.min, g.min), max: Math.min(t?.max ?? g.max, g.max) };
}
function fitProblem(d, pieces, cfg) {
  const { min, max } = typeRange(d.type, d.shape, cfg);
  if (pieces >= min && pieces <= max) return null;
  const order = ["classic", "large", "tiers", "custom"];
  const suggest = order.find((id) => id !== d.type && cfg.types.some((t) => t.id === id && t.on) && pieces >= typeRange(id, "heart", cfg).min && pieces <= typeRange(id, "heart", cfg).max) ?? null;
  const why = pieces > max ? `\u201C${typeName({ ...d })}\u201D \u0259n \xE7oxu ${max} \u0259d\u0259d g\xF6t\xFCr\xFCr, se\xE7iminiz ${pieces} \u0259d\u0259ddir.` : `\u201C${typeName({ ...d })}\u201D \xFC\xE7\xFCn \u0259n az\u0131 ${min} \u0259d\u0259d laz\u0131md\u0131r, se\xE7iminiz ${pieces} \u0259d\u0259ddir.`;
  return { suggest, text: suggest ? `${why} \u201C${TYPE_INFO[suggest].name}\u201D bu se\xE7im\u0259 uy\u011Fundur.` : pieces > max ? `${why} Bir ne\xE7\u0259 m\u0259hsulu azald\u0131n.` : why };
}
var GAP = 1.05;
var LAYER = 0.49;
var UPPER_GAP = 0.2;
var ringCount = (k) => k === 0 ? 1 : Math.floor(Math.PI / Math.asin(1 / (2 * k)) + 1e-9);
function disc(rings, from = 0) {
  const out = [];
  for (let k = from; k <= rings; k++) {
    const n = ringCount(k);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + (k % 2 ? 0 : Math.PI / Math.max(1, n));
      out.push({ x: k * GAP * Math.cos(a), z: k * GAP * Math.sin(a), ring: k });
    }
  }
  return out;
}
function square(side) {
  const out = [];
  const h = (side - 1) / 2;
  for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) out.push({ x: (c - h) * GAP, z: (r - h) * GAP, ring: Math.round(Math.max(Math.abs(c - h), Math.abs(r - h))) });
  return out;
}
function heart() {
  const out = [];
  const S = 3.55;
  const inside = (x, y) => {
    const u = x / S, v = y / S + 0.12;
    return Math.pow(u * u + v * v - 0.82, 3) - u * u * v * v * v <= 0;
  };
  const dy = GAP * Math.sqrt(3) / 2;
  for (let r = -6; r <= 6; r++)
    for (let c = -7; c <= 7; c++) {
      const x = (c + (r & 1 ? 0.5 : 0)) * GAP, y = r * dy;
      if (inside(x, y)) out.push({ x, z: -y, ring: Math.round(Math.hypot(x, y) / GAP) });
    }
  return out;
}
var byCentre = (a, b) => a.ring - b.ring || Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x);
var HEART = heart().sort(byCentre);
var count = (rings, from = 0) => disc(rings, from).length;
var GEOMETRY_RANGE = {
  classic: { min: count(3), max: count(3) * 2 },
  large: { min: count(4), max: count(4) * 2 },
  tiers: { min: count(3, 1) + count(2), max: (count(3, 1) + count(2)) * 2 },
  heart: { min: HEART.length, max: HEART.length * 2 },
  square: { min: 36, max: 98 }
};
function layoutCake(type, shape, n, partial = false) {
  const slots = [];
  let radius = 0;
  const put = (points, layer, tier, base) => {
    for (const p of points) {
      slots.push({ x: p.x, z: p.z, y: base + layer * LAYER, tier, layer, ring: p.ring, open: true });
      radius = Math.max(radius, Math.hypot(p.x, p.z) + 0.5);
    }
  };
  let stand = null;
  const R0 = GEOMETRY_RANGE[type === "custom" ? shape === "square" ? "square" : "heart" : type];
  if (partial && n > 0 && n < R0.min) {
    const pts = type === "custom" ? shape === "square" ? square(6).sort(byCentre) : HEART : disc(type === "large" ? 4 : 3).sort(byCentre);
    put(pts.slice(0, n), 0, 0, 0);
    put(pts.slice(0, Math.max(0, n - pts.length)), 1, 0, 0);
    for (const s of slots) s.open = !slots.some((o) => o.layer === s.layer + 1 && o.x === s.x && o.z === s.z);
    return { slots, radius: Math.max(...pts.map((p) => Math.hypot(p.x, p.z))) + 0.5, stand: null, top: Math.max(...slots.map((s) => s.y)) + LAYER };
  }
  if (type === "tiers") {
    const low = disc(3, 1), up = disc(2).sort(byCentre);
    const R = GEOMETRY_RANGE.tiers;
    if (n < R.min || n > R.max) return null;
    const rest = n - R.min;
    const low2 = [...low].sort((a, b) => b.ring - a.ring).slice(0, Math.min(rest, low.length));
    const up2 = up.slice(0, Math.max(0, rest - low.length));
    const y = (low2.length ? 2 : 1) * LAYER + UPPER_GAP;
    put(low, 0, 0, 0);
    put(low2, 1, 0, 0);
    put(up, 0, 1, y);
    put(up2, 1, 1, y);
    stand = { y, radius: 2 * GAP + 0.62 };
  } else {
    let pts;
    if (type === "custom" && shape === "square") {
      const side = n > 72 ? 7 : 6;
      if (n < side * side || n > side * side * 2) return null;
      pts = square(side).sort(byCentre);
    } else {
      pts = type === "custom" ? HEART : disc(type === "large" ? 4 : 3).sort(byCentre);
      if (n < pts.length || n > pts.length * 2) return null;
    }
    put(pts, 0, 0, 0);
    put(pts.slice(0, n - pts.length), 1, 0, 0);
  }
  for (const s of slots) s.open = !slots.some((o) => o.tier === s.tier && o.layer === s.layer + 1 && o.x === s.x && o.z === s.z);
  return { slots, radius, stand, top: Math.max(...slots.map((s) => s.y)) + LAYER };
}
var SET_LOOKS = ["philadelphia", "california", "maki", "cheese", "dragon"];
var HOT_SET_LOOKS = ["hot-salmon", "hot-crab", "hot-chicken"];
function arrange(design, byId, partial = false) {
  const groups = [];
  for (const i of design.items) {
    const p = byId[i.productId];
    if (!p) continue;
    const n = p.pieces * i.qty;
    if (p.category === "sets") {
      const looks = /hot|isti/i.test(p.name) ? HOT_SET_LOOKS : SET_LOOKS;
      looks.forEach((k, j) => groups.push(Array(Math.floor(n / looks.length) + (j < n % looks.length ? 1 : 0)).fill(k)));
    } else groups.push(Array(n).fill(p.visual));
  }
  const total = groups.reduce((s, g) => s + g.length, 0);
  const layout = total ? layoutCake(design.type, design.shape, total, partial) : null;
  if (!layout) return null;
  const ang = (s) => (Math.atan2(s.z, s.x) + Math.PI * 2) % (Math.PI * 2);
  const twist = (s) => (ang(s) + s.ring * 0.55) % (Math.PI * 2);
  const low = (a, b) => a.y - b.y || a.ring - b.ring || ang(a) - ang(b);
  const order = {
    rings: (a, b) => b.ring - a.ring || a.tier - b.tier || a.layer - b.layer || ang(a) - ang(b),
    slices: (a, b) => ang(a) - ang(b) || low(a, b),
    spiral: (a, b) => twist(a) - twist(b) || low(a, b),
    mix: low
  };
  const slots = [...layout.slots].sort(order[design.pattern]);
  let kinds;
  if (design.pattern === "mix") {
    const used = groups.map(() => 0);
    kinds = slots.map((_, i) => {
      let best = 0, gap = -Infinity;
      groups.forEach((g, j) => {
        const behind = used[j] < g.length ? (i + 1) * g.length / total - used[j] : -Infinity;
        if (behind > gap) {
          gap = behind;
          best = j;
        }
      });
      return groups[best][used[best]++];
    });
  } else kinds = groups.flat();
  return { layout, pieces: slots.map((slot, i) => ({ slot, kind: kinds[i] })) };
}
var cakePayload = (d) => ({
  ref: d.ref,
  type: d.type,
  shape: d.shape,
  pattern: d.pattern,
  plate: d.plate,
  base: d.base,
  theme: d.theme,
  items: d.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
  decorations: d.decorations,
  occasion: d.occasion,
  date: d.date,
  time: d.time,
  inscription: d.inscription.trim(),
  notes: d.notes.trim()
});
var CAKE_ERRORS = {
  cake_disabled: "Sushi tortu sifari\u015Fi haz\u0131rda q\u0259bul olunmur.",
  cake_type: "Se\xE7diyiniz tort n\xF6v\xFC haz\u0131rda t\u0259klif olunmur. Tortu redakt\u0259 edin.",
  cake_design: "Se\xE7diyiniz dizayn haz\u0131rda t\u0259klif olunmur. Tortu redakt\u0259 edin.",
  cake_occasion: "Tort \xFC\xE7\xFCn m\xFCnasib\u0259ti se\xE7in.",
  cake_minimum: "Tort \xFC\xE7\xFCn minimum: 7 roll v\u0259 ya \u0259n az\u0131 60 \u0259d\u0259dlik set.",
  cake_product: "Tortdak\u0131 bir m\u0259hsul art\u0131q t\u0259klif olunmur. Tortu redakt\u0259 edin.",
  cake_quantity: "Tortdak\u0131 m\u0259hsul say\u0131n\u0131 yoxlay\u0131n.",
  cake_capacity: "Se\xE7im bu tort n\xF6v\xFCn\u0259 s\u0131\u011Fm\u0131r. Tortu redakt\u0259 edin.",
  cake_decoration: "Se\xE7diyiniz b\u0259z\u0259k haz\u0131rda yoxdur. Tortu redakt\u0259 edin.",
  cake_inscription: "Tortun yaz\u0131s\u0131n\u0131 q\u0131sald\u0131n v\u0259 ya silin.",
  cake_date: "T\u0259dbir tarixini yenil\u0259yin: se\xE7il\u0259n tarix art\u0131q m\xFCmk\xFCn deyil.",
  cake_ref: "Tortu yenid\u0259n s\u0259b\u0259t\u0259 \u0259lav\u0259 edin.",
  cake_duplicate: "Bu tort art\u0131q sifari\u015F edilib. \u201CSifari\u015Fl\u0259rim\u201D b\xF6lm\u0259sin\u0259 bax\u0131n. Yeni tort \xFC\xE7\xFCn onu yenid\u0259n haz\u0131rlay\u0131n."
};
export {
  BASES,
  CAKE_ERRORS,
  GAP,
  GEOMETRY_RANGE,
  LAYER,
  OCCASIONS,
  PATTERNS,
  PLATE_NAME,
  SHAPE_NAME,
  THEMES,
  TYPE_INFO,
  arrange,
  azDate,
  bakuDay,
  cakePayload,
  cakeProblem,
  countCake,
  eligible,
  emptyDesign,
  fitProblem,
  layoutCake,
  minimumText,
  newRef,
  occasionName,
  priceCake,
  typeName,
  typeRange
};
