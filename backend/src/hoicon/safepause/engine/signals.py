"""Luật tất định tiếng Việt. Dữ liệu luật VÀ cách chuẩn hóa nằm trong `data/safepause/rules.vn.json` (web chạy cùng tệp
này trên máy khi mất mạng); tệp `rules.vectors.json` là bộ ca chung để hai bên không lệch. Không I/O, không LLM."""

import json
import re
import unicodedata
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine import Signal, highest

RULES_FILE = DATA_DIR / "rules.vn.json"
NEGATION_WINDOW = 40
QUOTE_MAX = 90
_MACRO = re.compile(r"\{([A-Z][A-Z0-9]*)\}")
_CLAUSE = re.compile(r"[.!?,;:\n]")
_LETTER = re.compile(r"[a-z]")


@dataclass(frozen=True)
class Rule:
    code: str
    text: str
    category: str
    weight: int
    patterns: tuple[re.Pattern[str], ...]
    veto: tuple[str, ...]
    negatable: bool


@dataclass(frozen=True)
class Suppressor:
    all: tuple[re.Pattern[str], ...]
    any: tuple[re.Pattern[str], ...]
    min: int
    unless: frozenset[str]
    drop: frozenset[str]


@dataclass(frozen=True)
class RuleSet:
    version: str
    rules: tuple[Rule, ...]
    suppress: tuple[Suppressor, ...]
    combos: tuple[dict[str, Any], ...]
    thresholds: dict[str, int]
    spaced: re.Pattern[str]
    homoglyphs: dict[str, str]
    negation: re.Pattern[str]
    negation_ignore: re.Pattern[str]


@dataclass(frozen=True)
class Scan:
    """`codes` gồm cả luật ẩn (`has_link`); `signals` chỉ gồm luật hiện được, xếp theo trọng số giảm dần."""

    level: str = "unknown"
    category: str | None = None
    score: int = 0
    signals: tuple[Signal, ...] = ()
    codes: frozenset[str] = field(default_factory=frozenset)


@lru_cache
def load_rules() -> RuleSet:
    raw = json.loads(RULES_FILE.read_text(encoding="utf-8"))
    macros, separator = raw["macros"], raw["separator"]

    def build(pattern: str, *, wrap: bool = True) -> re.Pattern[str]:
        while _MACRO.search(pattern):
            pattern = _MACRO.sub(lambda m: macros[m.group(1)], pattern)
        pattern = pattern.replace(" ", separator)
        return re.compile(rf"\b(?:{pattern})\b" if wrap else pattern, re.ASCII)

    rules = tuple(
        Rule(
            code=item["code"],
            text=item["text"],
            category=item["category"],
            weight=item["weight"],
            patterns=(*map(build, item["patterns"]), *(build(p, wrap=False) for p in item.get("raw", ()))),
            veto=tuple(item.get("veto", ())),
            negatable=item.get("negatable", False),
        )
        for item in raw["rules"]
    )
    suppress = tuple(
        Suppressor(
            all=tuple(build(p, wrap=False) for p in item["all"]),
            any=tuple(build(p, wrap=False) for p in item["any"]),
            min=item["min"],
            unless=frozenset(item["unless"]),
            drop=frozenset(item["drop"]),
        )
        for item in raw["suppress"]
    )
    return RuleSet(
        version=raw["version"],
        rules=rules,
        suppress=suppress,
        combos=tuple(raw["combos"]),
        thresholds=raw["thresholds"],
        spaced=re.compile(raw["spaced"], re.ASCII),
        homoglyphs=raw["homoglyphs"],
        negation=re.compile(raw["negation"], re.ASCII),
        negation_ignore=re.compile(raw["negation_ignore"].replace(" ", separator), re.ASCII),
    )


def normalize(text: str) -> tuple[str, list[int]]:
    """Chữ thường không dấu + chỉ số của từng ký tự về chữ gốc (để trích đúng đoạn người dùng gửi)."""
    rules = load_rules()
    chars: list[str] = []
    index: list[int] = []
    for position, raw in enumerate(text):
        for ch in unicodedata.normalize("NFD", unicodedata.normalize("NFKC", raw).lower()):
            if unicodedata.category(ch) in ("Mn", "Cf"):  # dấu thanh, ký tự ẩn chèn giữa chữ
                continue
            chars.append("d" if ch == "đ" else rules.homoglyphs.get(ch, ch))
            index.append(position)
    plain = "".join(chars)
    drop: set[int] = set()
    for match in rules.spaced.finditer(plain):  # "c h u y e n" ⇒ "chuyen"
        first = next(i for i in range(*match.span()) if _LETTER.match(plain[i]))  # giữ dấu ngăn đứng trước đoạn
        drop.update(i for i in range(first, match.end()) if not _LETTER.match(plain[i]))
    if drop:
        kept = [i for i in range(len(plain)) if i not in drop]
        plain, index = "".join(plain[i] for i in kept), [index[i] for i in kept]
    return plain, index


def _quote(text: str, start: int, end: int) -> str:
    """Đoạn gốc quanh chỗ khớp, nới ra hết từ, tối đa `QUOTE_MAX` ký tự."""
    while start > 0 and not text[start - 1].isspace():
        start -= 1
    while end < len(text) and not text[end].isspace():
        end += 1
    found = " ".join(text[start:end].split())
    return found if len(found) <= QUOTE_MAX else found[: QUOTE_MAX - 1].rstrip() + "…"


def _negated(rules: RuleSet, plain: str, start: int) -> bool:
    before = _CLAUSE.split(plain[max(0, start - NEGATION_WINDOW) : start])[-1]
    return rules.negation.search(rules.negation_ignore.sub(" ", before)) is not None


def _match(rules: RuleSet, rule: Rule, text: str, plain: str, index: list[int]) -> tuple[int, int] | None:
    for pattern in rule.patterns:
        for found in pattern.finditer(plain):
            if found.end() == found.start():
                continue
            start, end = index[found.start()], index[found.end() - 1] + 1
            original = unicodedata.normalize("NFC", text[start:end]).lower()
            if any(phrase in original for phrase in rule.veto):
                continue
            if rule.negatable and _negated(rules, plain, found.start()):
                continue
            return start, end
    return None


def scan(text: str, *, trusted_links: bool = False) -> Scan:
    """Quét một tin. `trusted_links`: mọi link trong tin đều khớp sổ trang chính thức ⇒ không tính là "có link lạ"."""
    if not text.strip():
        return Scan()
    rules = load_rules()
    plain, index = normalize(text)
    hits: dict[str, tuple[Rule, tuple[int, int]]] = {}
    for rule in rules.rules:
        span = _match(rules, rule, text, plain, index)
        if span is not None:
            hits[rule.code] = (rule, span)
    if trusted_links:
        hits.pop("has_link", None)
        hits.pop("link_push", None)
    for item in rules.suppress:
        if item.unless & hits.keys() or not all(p.search(plain) for p in item.all):
            continue
        if sum(p.search(plain) is not None for p in item.any) >= item.min:
            hits = {} if "*" in item.drop else {code: hit for code, hit in hits.items() if code not in item.drop}

    score = sum(rule.weight for rule, _ in hits.values())
    level = highest("unknown", *(name for name, least in rules.thresholds.items() if score >= least))
    heaviest = max((rule for rule, _ in hits.values()), key=lambda rule: rule.weight, default=None)
    category = heaviest.category if heaviest is not None else None
    best = "unknown"
    for combo in rules.combos:
        matched = all(code in hits for code in combo["all"]) and any(code in hits for code in combo["any"])
        if matched and highest(best, combo["level"]) != best:
            best, category = combo["level"], combo["category"]
    level = highest(level, best)
    signals = sorted(
        (
            Signal(
                code=rule.code,
                text=rule.text,
                by="rule",
                quote=_quote(text, *span),
                weight=rule.weight,
                category=rule.category,
            )
            for rule, span in hits.values()
            if rule.weight
        ),
        key=lambda signal: -signal.weight,
    )
    return Scan(level, category if level != "unknown" else None, score, tuple(signals), frozenset(hits))
