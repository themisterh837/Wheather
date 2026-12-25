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

const P = (light, dark) => ({ light, dark });
const INK = "#FFFFFF", GRAY = "#FFFFFFD0", GROUND = P("#1F4E8C", "#17396A"), DARK = "#17202E";
const KINDS = {
  tee: { word: "T-shirt", icon: "t-shirt", well: P("#0B6470", "#084A53"), main: "#FFD23F", shade: "#E0AE12" },
  hoodie: { word: "Coton ouaté", icon: "hoodie", well: P("#14335F", "#0E2445"), main: "#D5DAE1", shade: "#A9B2BF" },
  coat: { word: "Manteau", icon: "snowflake", well: P("#141F47", "#0D1531"), main: "#F0525A", shade: "#B92F3B" },
};

// Drawings on a grid of 100 x 100.
const grid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map(v => v / 100)]);
const BODY = "M30 36C20 38 14 44 12 54L5 84L19 88L25 64L25 95L75 95L75 64L81 88L95 84L88 54C86 44 80 38 70 36Z";
const ART = {
  tee: "M34 20C40 29 60 29 66 20L78 24L97 45L84 58L75 50L75 95L25 95L25 50L16 58L3 45L22 24Z",
  hood: "M27 42C21 14 36 4 50 4C64 4 79 14 73 42C66 50 34 50 27 42Z", face: "M34 37C31 19 40 13 50 13C60 13 69 19 66 37C60 43 40 43 34 37Z",
  pocket: "M36 70L64 70L71 87L29 87Z", cords: "M43 48L42 62M57 48L58 62",
  hat: "M29 27C29 12 39 8 50 8C61 8 71 12 71 27Z", brim: "M26 24L74 24L74 32L26 32Z", scarf: "M27 40L73 40L73 50L27 50Z", scarfEnd: "M58 48L69 48L69 68L58 68Z", quilt: "M27 62L73 62M27 73L73 73M27 84L73 84", zip: "M50 50L50 95",
  shades: "M27 46L48 46L46 58L31 58ZM52 46L73 46L69 58L54 58Z", bridge: "M46 48L54 48", smile: "M41 70Q50 79 59 70", shiver: "M42 38L45 36L48 38L51 36L54 38L57 36",
};
const garment = (kind, s, simple = false) => {
  const { main, shade, word } = KINDS[kind];
  const fill = (d, c) => Path({ d: grid(ART[d] ?? d), width: s, height: s, fill: c });
  const rule = (d, c, w) => Path({ d: grid(ART[d]), width: s, height: s, stroke: c, lineWidth: Math.max(1, s * w / 100), lineCap: "round" });
  const dot = (x, y, r, c) => Circle({ fill: c, width: r * s / 50, height: r * s / 50, offset: { x: (x - r) * s / 100, y: (y - r) * s / 100 } });
  const eyes = y => [dot(42, y, 5, "#FFFFFF"), dot(58, y, 5, "#FFFFFF"), dot(43.5, y + 1, 2.4, DARK), dot(56.5, y + 1, 2.4, DARK)];
  return ZStack({ align: "topLeading", width: s, height: s, label: word },
    kind === "tee" ? [fill("tee", main), simple ? null : [fill("shades", DARK), rule("bridge", DARK, 2.5), rule("smile", DARK, 3)]]
    : kind === "hoodie" ? [fill(BODY, main), fill("hood", shade), fill("face", DARK), fill("pocket", shade), simple ? null : [rule("cords", "#FFFFFF", 2.5), eyes(28)]]
    : [fill(BODY, main), simple ? null : fill("M32 28L68 28L68 44L32 44Z", "#F4C9A8"), fill("hat", "#FFFFFF"), dot(50, 7, 6, "#FFFFFF"), fill("brim", "#C9D6EA"), fill("scarf", "#FFD23F"), fill("scarfEnd", "#FFD23F"), simple ? null : [rule("quilt", shade, 2.5), dot(43, 36, 2.4, DARK), dot(57, 36, 2.4, DARK)]]);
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
  return { d, days, kind, kindOf, deg, unit, k: KINDS[kind], sky: sky(d), us, agree: votes.filter(m => kindOf(m.hi) === kind).length + " modèles sur " + votes.length };
};
const ask = (font = 15) => Text("Heille, fait‑tu frette? J’ai‑tu besoin d’un coton ouaté?", { font, weight: "regular", color: GRAY, lineLimit: 3, lineGap: 1, ...LEFT });
const verdict = (v, font) => t(v.k.word, font, "bold", { accentable: true, ...LEFT });

const drop = () => Icon("drop", { font: 17, style: "fill", color: "#9AD8FF", label: "Précipitations" });
// The week: 1 garment for each day, all 7 in view.
const week = (v, w, size = 32) => HStack({ align: "top", spacing: 0, width: w }, v.days.slice(0, 7).map((d, i) => VStack({ spacing: 4, width: w / Math.min(7, v.days.length) },
  soft(i ? sayDay(d.day, "fr-CA", { weekday: "short" }).replace(".", "") : "Auj.", 13, i ? {} : { color: INK, weight: "semibold" }), garment(v.kindOf(d.hi), size, true),
  VStack({ spacing: 6 }, t(v.deg(d.hi), 15, "semibold"), soft(v.deg(d.lo), 15)),
  HStack({ spacing: 0, height: 17 }, d.wet ? drop() : null, d.unsure ? Icon("question", { font: 17, weight: "bold", color: "#FFD23F", label: "Incertain" }) : null))));
// How far off each model was: 3 columns.
const scores = (v, acc, w) => HStack({ align: "top", spacing: 0, width: w }, acc.map(a => VStack({ align: "leading", spacing: 5, width: w / acc.length, frameAlign: "leading" },
  t(a.name + ", " + a.m.days + " j", 13, "semibold"), soft("Écart " + (a.m.err == null ? "–" : comma(a.m.err * (v.us ? 1.8 : 1)) + "°")), soft("Pluie " + (a.m.pct == null ? "–" : a.m.pct + " %")))));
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
      models: Object.entries(d.models ?? {}).slice(0, 4).map(([name, m]) => ({ name, hi: m.high, lo: m.low, mm: m.precip })) }));
    const part = s => ({ err: s?.temp_error_c ?? null, pct: s?.precip_correct_pct ?? null, days: s?.temp_days ?? 0 });
    ctx.state.acc = Object.fromEntries(Object.entries(data.accuracy ?? {}).slice(0, 4).map(([name, a]) => [name, { w: part(a.last_7_days), m: part(a.last_30_days) }]));
  },
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, v = viewOf(ctx), acc = Object.entries(ctx.state.acc ?? {}).map(([name, a]) => ({ name, ...a }));
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: "#FFD23F", color: INK, design: "rounded", fullBleed: true, padding: 0, align: "topLeading", ...FULL };
    if (!v) return ZStack(root, VStack({ align: "leading", spacing: 8, padding: 20, ...FULL, frameAlign: "leading" }, garment("hoodie", Math.min(H - 80, W - 60, 200)), Spacer({ minLength: 0 }),
      HStack({ ...LEFT }, t(ctx.loadError || ctx.state.days ? "Météo à venir" : "Ça s’en vient", 17, "semibold", LEFT))));
    const well = (w, h) => Rectangle({ fill: v.k.well, width: w, height: h });
    const temp = font => t(v.deg(v.d.hi) + v.unit, font, "bold", { contentTransition: "numericText", minScale: 0.7 });
    if (f === "small") return ZStack(root, well(W, 84), VStack({ align: "leading", spacing: 0, ...FULL },
      HStack({ spacing: 6, height: 84, padding: { horizontal: 20 }, maxWidth: "infinity" }, garment(v.kind, 60), VStack({ align: "trailing", spacing: 6, maxWidth: "infinity", frameAlign: "trailing" }, temp(20), HStack({ spacing: 2 }, v.d.wet ? drop() : null, soft(v.deg(v.d.lo), 15, { minScale: 0.7 })))),
      VStack({ align: "leading", spacing: 6, padding: { horizontal: 20, bottom: 20 }, ...FULL, frameAlign: "bottomLeading" }, soft("Fait-tu frette?", 15), verdict(v, 17))));
    const temps = HStack({ align: "baseline", spacing: 6 }, temp(20), soft(v.deg(v.d.lo), 20)), sky = soft(v.sky, 15, LEFT), agree = soft(v.agree, 15, LEFT), tail = HStack({ spacing: 4, ...LEFT }, agree, v.d.wet ? drop() : null), gap = Spacer({ minLength: 0 });
    if (f === "medium") return ZStack(root, well(124, H), HStack({ spacing: 0, ...FULL },
      VStack({ spacing: 4, width: 124, height: H }, garment(v.kind, 88), temps),
      VStack({ align: "leading", spacing: 0, padding: { leading: 16, trailing: 20, vertical: 20 }, ...FULL }, ask(), gap, verdict(v, 28), gap, tail)));
    if (f === "extraWide") { const half = W / 2, w = half - 40;
      return ZStack(root, well(half, H), HStack({ spacing: 0, ...FULL },
        VStack({ align: "leading", spacing: 6, padding: 20, width: half, height: H }, garment(v.kind, 128), gap, ask(), verdict(v, 28), temps, sky, agree),
        VStack({ align: "leading", spacing: 0, padding: 20, width: half, height: H }, week(v, w), Spacer({ minLength: 0 }), models(v, w), Spacer({ minLength: 0 }), scores(v, acc, w)))); }
    const xl = f === "extraLarge", top = xl ? 190 : 156, w = W - 40;
    return ZStack(root, well(W, top), VStack({ align: "leading", spacing: 0, ...FULL },
      HStack({ spacing: 0, height: top, maxWidth: "infinity" }, VStack({ spacing: 4, width: 128 }, garment(v.kind, xl ? 104 : 88), temps), VStack({ align: "leading", spacing: 6, padding: { trailing: 20 }, ...LEFT }, ask(), verdict(v, 28), xl ? sky : null, xl ? agree : tail)),
      VStack({ align: "leading", spacing: 0, padding: { horizontal: 20, top: 12, bottom: 20 }, ...FULL }, week(v, w, xl ? 32 : 24), Spacer({ minLength: 0 }), xl ? [models(v, w), Spacer({ minLength: 0 })] : null, scores(v, acc, w))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = viewOf(ctx); return VStack({ spacing: 0 }, Icon(v ? v.k.icon : "cloud", { font: 20, label: v ? v.k.word : "Météo" }), Text(v ? v.deg(v.d.hi) : "–", { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const v = viewOf(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text("Fait-tu frette?", { font: 15, weight: "semibold", lineLimit: 1 }), Text(v ? v.k.word + ", " + v.deg(v.d.hi) : "Météo à venir", { font: 15, lineLimit: 1 }), Text(v ? v.sky : "Sherbrooke", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const v = viewOf(ctx); return Text(v ? v.k.word + ", " + v.deg(v.d.hi) + v.unit : "Coton ouaté: à venir"); },
  },
};
