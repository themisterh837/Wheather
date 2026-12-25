// Coton ouaté: reads data/weather.json from GitHub and says what to wear today.
const DATA_URL = "https://raw.githubusercontent.com/themisterh837/Wheather/main/data/weather.json";
const ZONE = "America/Toronto";
// The person's limits on the day's high in °C: T-shirt from 15, coton ouaté from 5, below that a coat.
const TEE_FROM = 15, HOODIE_FROM = 5;
const SHIFT = { "Normal": 0, "Frileux": 3, "Pas frileux": -3 };
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));

const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  const date = new Date(when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
// The next midnights in Sherbrooke: 04:00 UTC in summer, 05:00 in winter.
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const day = dayOf(now, ZONE) + i + 1, at = day * DAY + 4 * 3600000 + 1000; return { at: dayOf(at, ZONE) === day ? at : at + 3600000, state: {} }; });

const INK = "#FFFFFF", GRAY = "#FFFFFFD0", GROUND = "#000000", RULE = "#FFFFFF33";
const KINDS = { tee: { word: "T-shirt", icon: "t-shirt" }, hoodie: { word: "Coton ouaté", icon: "hoodie" }, coat: { word: "Manteau", icon: "snowflake" } };

// Drawings on a grid of 100 x 100.
const grid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map(v => v / 100)]);
// Each garment is white lines: "shape" at every size, "detail" (ribs, seams, pockets) only when it is large.
const ART = {
  tee: { shape: "M37 15C29 17 22 20 17 25L5 43L19 53L27 45L27 90L73 90L73 45L81 53L95 43L83 25C78 20 71 17 63 15M37 15C41 27 59 27 63 15", detail: "M32 16.5C37 34 63 34 68 16.5M37 15C44 18 56 18 63 15M8.5 38L22.5 48.5M91.5 38L77.5 48.5M27 85L73 85" },
  hoodie: { shape: "M37 12C26 15 18 20 15 32L6 73L4 84L17 87L19 76L28 44L28 79L30 90L70 90L72 79L72 44L81 76L83 87L96 84L94 73L85 32C82 20 74 15 63 12M37 12C41 24 59 24 63 12M28 79L72 79M6 73L19 76M94 73L81 76", detail: "M32 13.5C37 31 63 31 68 13.5M37 12C44 15 56 15 63 12M36 80L36.5 89M43 80L43 89M50 80L50 89M57 80L57 89M64 80L63.5 89M10.3 75L8.3 84.5M14.7 76L12.7 85.5M89.7 75L91.7 84.5M85.3 76L87.3 85.5" },
  coat: { shape: "M37 17C26 19 18 24 15 36L6 82L20 85L27 50L27 93L73 93L73 50L80 85L94 82L85 36C82 24 74 19 63 17M37 17L35 6L65 6L63 17ZM50 6L50 93M27 50L73 50M27 72L73 72", detail: "M27 61L73 61M27 82L73 82M21 34L79 34M12 51L25.5 54M88 51L74.5 54M9 67L22.5 70M91 67L77.5 70" },
};
const garment = (kind, s, simple = false) => {
  const pen = d => Path({ d: grid(d), width: s, height: s, stroke: INK, lineWidth: Math.max(1.4, s * 0.02), lineCap: "round" });
  return ZStack({ align: "topLeading", width: s, height: s, label: KINDS[kind].word }, pen(ART[kind].shape), simple ? null : pen(ART[kind].detail));
};

const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const soft = (s, font = 13, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const comma = v => v.toFixed(1).replace(".", ",");

// Everything that the sizes share, worked out for the day of ctx.now.
const viewOf = ctx => {
  const shift = SHIFT[settingsOf(ctx).option] ?? 0, us = ctx.units.temperature === "fahrenheit";
  const kindOf = c => (Math.round(c) >= TEE_FROM + shift ? "tee" : Math.round(c) >= HOODIE_FROM + shift ? "hoodie" : "coat");
  const deg = c => (c == null ? "–" : String(Math.round(us ? c * 1.8 + 32 : c)).replace(/^-0$/, "0").replace("-", "−") + "°"), unit = us ? "F" : "C";
  const today = dayOf(ctx.now, ZONE), days = (ctx.state.days ?? []).filter(d => d.day >= today && d.hi != null), d = days[0]?.day === today ? days[0] : null;
  if (!d) return null;
  const kind = kindOf(d.hi), votes = d.models.filter(m => m.hi != null);
  const sky = x => (x.wet == null ? "Pluie incertaine" : !x.wet ? "Temps sec" : x.hi <= 0 ? "Neige" : x.lo >= 3 ? "Pluie" : "Pluie ou neige");
  // "Neige 24 %", and how much: rain in mm, snow in cm.
  const chance = x => (x.pop == null ? sky(x) : ({ rain: "Pluie", snow: "Neige", mixed: "Mixte" }[x.type] ?? (x.hi <= 1 ? "Neige" : "Pluie")) + " " + x.pop + " %");
  const qty = (n, u) => (n < 10 ? comma(n) : String(Math.round(n))) + " " + u;
  const rain = d.type === "rain" || d.type === "mixed" ? qty(d.rain, "mm") : null, snow = d.type === "snow" || d.type === "mixed" ? qty(d.snow, "cm") : null;
  return { chance: chance(d), rain, snow, d, days, kind, kindOf, deg, unit, k: KINDS[kind], sky: sky(d), us, agree: votes.filter(m => kindOf(m.hi) === kind).length + " modèles sur " + votes.length };
};
const ask = (font = 15) => Text("Heille, fait‑tu frette? J’ai‑tu besoin d’un coton ouaté?", { font, weight: "regular", color: GRAY, lineLimit: 3, lineGap: 1, ...LEFT });
const verdict = (v, font) => t(v.k.word, font, "bold", { accentable: true, ...LEFT });

const drop = () => Icon("drop", { font: 17, style: "fill", color: INK, label: "Pluie" }), flake = () => Icon("snowflake", { font: 17, color: INK, label: "Neige" });
const marks = d => [d.type === "rain" || d.type === "mixed" || (d.wet && !d.type) ? drop() : null, d.type === "snow" || d.type === "mixed" ? flake() : null];
// The week: 1 garment for each day, all 7 in view.
const week = (v, w, size = 32) => HStack({ align: "top", spacing: 0, width: w }, v.days.slice(0, 7).map((d, i) => VStack({ spacing: 4, width: w / Math.min(7, v.days.length) },
  soft(i ? sayDay(d.day, "fr-CA", { weekday: "short" }).replace(".", "") + (d.unsure ? " ?" : "") : "Auj.", 13, i ? {} : { color: INK, weight: "semibold" }), garment(v.kindOf(d.hi), size, true),
  VStack({ spacing: 6 }, t(v.deg(d.hi), 15, "semibold"), soft(v.deg(d.lo), 15)),
  HStack({ spacing: 0, height: 17 }, marks(d)), soft(d.pop == null ? "–" : d.pop + " %"))));
// How far off each model was, and how often it called wet or dry right: 2 rows, 1 column for each model.
const scores = (v, acc, w) => { const total = acc.reduce((n, a) => n + a.name.length + 5, 0) || 1, col = a => (w - 66) * (a.name.length + 5) / total, days = Math.max(0, ...acc.map(a => a.m.days)) + " j";
  const line = (name, cell) => HStack({ spacing: 0, width: w }, soft(name, 13, { width: 66, frameAlign: "leading" }), acc.map(a => t(cell(a), 13, "regular", { width: col(a), frameAlign: "trailing" })));
  return VStack({ align: "leading", spacing: 6, width: w }, line("Écart " + days, a => a.name + " " + (a.m.err == null ? "–" : comma(a.m.err * (v.us ? 1.8 : 1)) + "°")), line("Pluie " + days, a => (a.m.pct == null ? "–" : a.m.pct + " %"))); };
// What each model says for today.
const models = (v, w) => VStack({ align: "leading", spacing: 8, width: w }, t("Les modèles aujourd’hui", 15, "semibold", LEFT), v.d.models.map(m => HStack({ spacing: 8, height: 32, width: w },
  garment(v.kindOf(m.hi ?? v.d.hi), 28, true), t(m.name, 15, "semibold", { width: 72, frameAlign: "leading" }), soft(v.deg(m.hi) + " / " + v.deg(m.lo), 15, LEFT),
  soft(m.mm == null ? "–" : comma(m.mm) + " mm", 15, { width: 72, frameAlign: "trailing" }))));

widget = {
  layout: 2,
  settings: { option: { title: "Frilosité", type: "list", choices: ["Normal", "Frileux", "Pas frileux"], default: "Normal" } },
  initialState: { days: null, acc: null },
  refreshMinutes: 120,
  async load(ctx) {
    const r = await fetch(DATA_URL);
    if (!r.ok) throw new Error("HTTP " + r.status + " for weather file: " + (await r.text()).slice(0, 200));
    const data = await r.json(), list = data.forecast?.days;
    if (!Array.isArray(list) || !list.length) throw new Error("no forecast in weather file");
    ctx.state.days = list.slice(0, 7).map(d => ({ day: dayOf(d.date, ZONE), hi: d.consensus.high, lo: d.consensus.low, wet: d.consensus.precipitation === null ? null : d.consensus.precipitation === "wet", unsure: !!d.consensus.uncertain,
      pop: d.consensus.probability ?? null, rain: d.consensus.rain_mm ?? 0, snow: d.consensus.snow_cm ?? 0, type: d.consensus.precipitation_type ?? null,
      models: Object.entries(d.models ?? {}).slice(0, 4).map(([name, m]) => ({ name, hi: m.high, lo: m.low, mm: m.precip })) }));
    const part = s => ({ err: s?.temp_error_c ?? null, pct: s?.precip_correct_pct ?? null, days: s?.temp_days ?? 0 });
    ctx.state.acc = Object.fromEntries(Object.entries(data.accuracy ?? {}).slice(0, 4).map(([name, a]) => [name, { w: part(a.last_7_days), m: part(a.last_30_days) }]));
  },
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, v = viewOf(ctx), acc = Object.entries(ctx.state.acc ?? {}).map(([name, a]) => ({ name, ...a }));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: INK, color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL };
    if (!v) return ZStack(root, VStack({ align: "leading", spacing: 8, padding: 20, ...FULL, frameAlign: "leading" }, garment("hoodie", Math.min(H - 80, W - 60, 200)), Spacer({ minLength: 0 }),
      HStack({ ...LEFT }, t(ctx.loadError || ctx.state.days ? "Météo à venir" : "Ça s’en vient", 17, "semibold", LEFT))));
    const rule = (w, h, x, y) => Rectangle({ fill: RULE, width: w, height: h, offset: { x, y } });
    const temp = font => t(v.deg(v.d.hi) + v.unit, font, "bold", { contentTransition: "numericText", minScale: 0.7 });
    if (f === "small") return ZStack(root, VStack({ align: "leading", spacing: 0, ...FULL },
      HStack({ spacing: 6, height: 70, padding: { horizontal: 20, top: 8 }, maxWidth: "infinity" }, garment(v.kind, 58), HStack({ maxWidth: "infinity", frameAlign: "trailing" }, temp(20))),
      VStack({ align: "leading", spacing: 6, padding: { horizontal: 20, bottom: 20 }, ...FULL, frameAlign: "bottomLeading" }, soft("Fait-tu frette?", 15), verdict(v, 17), soft(v.chance, 15))));
    const temps = HStack({ align: "baseline", spacing: 6 }, temp(20), soft(v.deg(v.d.lo), 20)), chance = soft(v.chance, 15), sky = soft([v.chance, v.rain, v.snow].filter(Boolean).join(", "), 15, { ...LEFT, minScale: 0.85 }), agree = soft(v.agree, 15, LEFT), tail = HStack({ spacing: 4, ...LEFT }, agree, v.snow ?? v.rain ? t(v.snow ?? v.rain, 15, "semibold", { fixedSize: true }) : null), gap = Spacer({ minLength: 0 });
    if (f === "medium") return ZStack(root, HStack({ spacing: 0, ...FULL },
      VStack({ spacing: 8, width: 124, height: H }, garment(v.kind, 66), temps, chance),
      VStack({ align: "leading", spacing: 0, padding: { leading: 16, trailing: 20, vertical: 20 }, ...FULL }, ask(), gap, verdict(v, 28), gap, tail)));
    if (f === "extraWide") { const half = W / 2, w = half - 40;
      return ZStack(root, rule(1, H - 40, half, 20), HStack({ spacing: 0, ...FULL },
        VStack({ align: "leading", spacing: 6, padding: 20, width: half, height: H }, garment(v.kind, 128), gap, ask(), verdict(v, 28), temps, sky, agree),
        VStack({ align: "leading", spacing: 0, padding: 20, width: half, height: H }, week(v, w), Spacer({ minLength: 0 }), models(v, w), Spacer({ minLength: 0 }), scores(v, acc, w)))); }
    const xl = f === "extraLarge", top = xl ? 190 : 150, w = W - 40;
    return ZStack(root, rule(W - 40, 1, 20, top - 2), VStack({ align: "leading", spacing: 0, ...FULL },
      HStack({ spacing: 0, height: top, maxWidth: "infinity" }, VStack({ spacing: 8, width: 128 }, garment(v.kind, xl ? 104 : 66), temps, xl ? null : chance), VStack({ align: "leading", spacing: 6, padding: { trailing: 20 }, ...LEFT }, ask(), verdict(v, 28), xl ? sky : null, xl ? agree : tail)),
      VStack({ align: "leading", spacing: 0, padding: { horizontal: 20, top: 12, bottom: 20 }, ...FULL }, week(v, w, xl ? 32 : 24), Spacer({ minLength: 0 }), xl ? [models(v, w), Spacer({ minLength: 0 })] : null, scores(v, acc, w))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = viewOf(ctx); return VStack({ spacing: 0 }, Icon(v ? v.k.icon : "cloud", { font: 20, label: v ? v.k.word : "Météo" }), Text(v ? v.deg(v.d.hi) : "–", { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const v = viewOf(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text("Fait-tu frette?", { font: 15, weight: "semibold", lineLimit: 1 }), Text(v ? v.k.word + ", " + v.deg(v.d.hi) : "Météo à venir", { font: 15, lineLimit: 1 }), Text(v ? v.chance : "Sherbrooke", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const v = viewOf(ctx); return Text(v ? v.k.word + ", " + v.deg(v.d.hi) + v.unit : "Coton ouaté: à venir"); },
  },
};
