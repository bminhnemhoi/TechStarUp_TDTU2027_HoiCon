// Bộ luật tất định chạy NGAY TRÊN MÁY: có kết quả tức thì và vẫn dùng được khi mất mạng. Dữ liệu luật dùng chung với
// máy chủ (data/safepause/rules.vn.json); thuật toán là bản dịch từng bước của backend
// `hoicon.safepause.engine.signals`. Chống lệch: cả hai bên chạy rules.vectors.json (e2e/sp-device.spec.ts).
import raw from "../../../../../../data/safepause/rules.vn.json";
import type { Level } from "@/lib/sp/api";

export type LocalSignal = { code: string; text: string; quote: string; weight: number; category: string };
export type Scan = { level: Level; category: string | null; score: number; signals: LocalSignal[]; codes: Set<string> };

const NEGATION_WINDOW = 40;
const QUOTE_MAX = 90;
const ORDER: Level[] = ["unknown", "low", "medium", "high", "critical"];
const highest = (...levels: Level[]): Level => levels.reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), "unknown");

type RawRule = { code: string; text: string; category: string; weight: number; patterns: string[]; raw?: string[]; veto?: string[]; negatable?: boolean };
type RawSuppressor = { all: string[]; any: string[]; min: number; unless: string[]; drop: string[] };
type RawCombo = { all: string[]; any: string[]; level: string; category: string };

const macros = raw.macros as Record<string, string>;
const homoglyphs = raw.homoglyphs as Record<string, string>;

function build(pattern: string, wrap = true): RegExp {
  let source = pattern;
  while (/\{[A-Z][A-Z0-9]*\}/.test(source)) source = source.replace(/\{([A-Z][A-Z0-9]*)\}/g, (_, name: string) => macros[name]);
  source = source.replaceAll(" ", raw.separator);
  return new RegExp(wrap ? `\\b(?:${source})\\b` : source, "g");
}

function compile() {
  return {
    rules: (raw.rules as RawRule[]).map((rule) => ({
      ...rule,
      veto: rule.veto ?? [],
      compiled: [...rule.patterns.map((p) => build(p)), ...(rule.raw ?? []).map((p) => build(p, false))],
    })),
    suppress: (raw.suppress as RawSuppressor[]).map((item) => ({
      ...item,
      allCompiled: item.all.map((p) => build(p, false)),
      anyCompiled: item.any.map((p) => build(p, false)),
    })),
    spaced: new RegExp(raw.spaced, "g"),
    negation: new RegExp(raw.negation),
    negationIgnore: new RegExp(raw.negation_ignore.replaceAll(" ", raw.separator), "g"),
  };
}
let compiled: ReturnType<typeof compile> | null = null;
const rulesOnce = () => (compiled ??= compile()); // ~170 biểu thức: chỉ dựng khi cần

type Plain = { text: string; from: number[]; to: number[] };

/** Chữ thường không dấu + vị trí của từng ký tự trong chữ gốc. */
function normalize(text: string): Plain {
  let chars: string[] = [];
  let from: number[] = [];
  let to: number[] = [];
  let position = 0;
  for (const original of text) {
    for (const ch of original.normalize("NFKC").toLowerCase().normalize("NFD")) {
      if (/[\p{Mn}\p{Cf}]/u.test(ch)) continue;
      // Ký tự ngoài mặt phẳng cơ bản (emoji) thành một ký tự thường để vị trí trong chuỗi khớp vị trí trong mảng.
      chars.push(ch === "đ" ? "d" : (homoglyphs[ch] ?? (ch.length > 1 ? "\uffff" : ch)));
      from.push(position);
      to.push(position + original.length);
    }
    position += original.length;
  }
  const drop = new Set<number>();
  for (const match of chars.join("").matchAll(rulesOnce().spaced)) {
    let first = match.index;
    while (!/[a-z]/.test(chars[first])) first++;
    for (let i = first; i < match.index + match[0].length; i++) if (!/[a-z]/.test(chars[i])) drop.add(i);
  }
  if (drop.size) {
    const keep = (_: unknown, i: number) => !drop.has(i);
    [chars, from, to] = [chars.filter(keep), from.filter(keep), to.filter(keep)];
  }
  return { text: chars.join(""), from, to };
}

function quoteAround(text: string, start: number, end: number): string {
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  while (end < text.length && !/\s/.test(text[end])) end++;
  const found = text.slice(start, end).trim().split(/\s+/).join(" ");
  return found.length <= QUOTE_MAX ? found : found.slice(0, QUOTE_MAX - 1).trimEnd() + "…";
}

const found = (pattern: RegExp, text: string) => {
  pattern.lastIndex = 0;
  return pattern.test(text);
};

/** Quét một tin. `trustedLinks`: mọi liên kết đều khớp sổ trang chính thức nên không tính là "có link lạ". */
export function scan(text: string, trustedLinks = false): Scan {
  const empty: Scan = { level: "unknown", category: null, score: 0, signals: [], codes: new Set() };
  if (!text.trim()) return empty;
  const { rules, suppress, negation, negationIgnore } = rulesOnce();
  const plain = normalize(text);

  const negated = (start: number) => {
    const before = plain.text.slice(Math.max(0, start - NEGATION_WINDOW), start).split(/[.!?,;:\n]/).at(-1) ?? "";
    return negation.test(before.replace(negationIgnore, " "));
  };
  let hits = new Map<string, { rule: (typeof rules)[number]; start: number; end: number }>();
  for (const rule of rules) {
    search: for (const pattern of rule.compiled) {
      for (const match of plain.text.matchAll(pattern)) {
        if (!match[0]) continue;
        const start = plain.from[match.index];
        const end = plain.to[match.index + match[0].length - 1];
        const original = text.slice(start, end).normalize("NFC").toLowerCase();
        if (rule.veto.some((phrase) => original.includes(phrase))) continue;
        if (rule.negatable && negated(match.index)) continue;
        hits.set(rule.code, { rule, start, end });
        break search;
      }
    }
  }
  if (trustedLinks) {
    hits.delete("has_link");
    hits.delete("link_push");
  }
  for (const item of suppress) {
    if (item.unless.some((code) => hits.has(code)) || !item.allCompiled.every((p) => found(p, plain.text))) continue;
    if (item.anyCompiled.filter((p) => found(p, plain.text)).length < item.min) continue;
    hits = item.drop.includes("*") ? new Map() : new Map([...hits].filter(([code]) => !item.drop.includes(code)));
  }

  const matched = [...hits.values()];
  const score = matched.reduce((sum, { rule }) => sum + rule.weight, 0);
  let level = highest(...(Object.entries(raw.thresholds) as [Level, number][]).filter(([, least]) => score >= least).map(([name]) => name));
  let category = matched.reduce<RawRule | null>((best, { rule }) => (!best || rule.weight > best.weight ? rule : best), null)?.category ?? null;
  let best: Level = "unknown";
  for (const combo of raw.combos as RawCombo[]) {
    if (combo.all.every((code) => hits.has(code)) && combo.any.some((code) => hits.has(code)) && highest(best, combo.level as Level) !== best) {
      best = combo.level as Level;
      category = combo.category;
    }
  }
  level = highest(level, best);
  return {
    level,
    category: level === "unknown" ? null : category,
    score,
    signals: matched
      .filter(({ rule }) => rule.weight)
      .map(({ rule, start, end }) => ({ code: rule.code, text: rule.text, quote: quoteAround(text, start, end), weight: rule.weight, category: rule.category }))
      .sort((a, b) => b.weight - a.weight),
    codes: new Set(hits.keys()),
  };
}
