"""Xét đường link mà KHÔNG BAO GIỜ tải nó (SSRF): hình dạng link, sổ trang chính thức, danh sách lừa đảo, nhái thương
hiệu, tuổi tên miền (RDAP). Lượt gọi mạng duy nhất là tới máy chủ RDAP, chỉ mang tên miền đăng ký, có cache 7 ngày.

Khớp theo tên miền, không theo chuỗi con: `a.b.c.com` được tra ở `a.b.c.com`, `b.c.com`, `c.com`; không bao giờ tra
riêng hậu tố công cộng (`com.vn`, `github.io`) vì đó là của chung nhiều người. Khớp dài hơn (cụ thể hơn) thắng: trang
con lừa đảo trên một tên miền lớn vẫn bị bắt; bằng nhau thì sổ chính thức thắng."""

import asyncio
import logging
import re
import time
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from urllib.parse import urljoin, urlsplit

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from hoicon.config import get_settings
from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine import Signal, SourceRef
from hoicon.safepause.models import OfficialDomain, SpDomainAge, ThreatDomain
from hoicon.services.verification_service import (
    SHORTENERS,
    InvalidUrlError,
    _inspect_url,
    _is_ip_like,
)

logger = logging.getLogger(__name__)

PSL_FILE = DATA_DIR / "public_suffix_list.dat"
MAX_LINKS = 10
RDAP_URL = "https://rdap.org/domain/"
RDAP_TIMEOUT_S = 1.5
RDAP_CACHE = timedelta(days=7)
RDAP_MAX_LOOKUPS = 2
YOUNG, RECENT = timedelta(days=30), timedelta(days=180)
BRAND_CACHE_S = 600.0

# Nguồn dữ liệu tên miền: mã trong `threat_domains.source` → (tên, địa chỉ để người dùng tự kiểm).
THREAT_SOURCES: dict[str, tuple[str, str]] = {
    "phishing_database": ("Phishing.Database", "https://github.com/Phishing-Database/Phishing.Database"),
    "chong_lua_dao": ("Chống Lừa Đảo", "https://github.com/elliotwutingfeng/ChongLuaDao-Phishing-Blocklist"),
}
COMMUNITY = "cong_dong"  # người dùng báo, admin đã duyệt
# Dịch vụ rút gọn link: danh sách của `/v1` cộng vài nơi hay gặp trong hai nguồn dữ liệu.
SHORT_LINKS = SHORTENERS | {
    "bit.do", "cut.gy", "gg.gg", "x.co", "2.gd", "l.vg", "qr.de", "2s.gg", "clk.im", "tli.sh", "hoo.be", "ffm.to",
    "lnk.ie", "bitlink.vn",
}  # fmt: skip
# Nền tảng cho ai cũng đăng nội dung, không có trong Public Suffix List: không chặn cả tên miền, không tính là trang
# chính thức, không tra tuổi.
# fmt: off
SHARED_HOSTS = frozenset(
    {
        "facebook.com", "fb.com", "fb.me", "m.me", "messenger.com", "instagram.com", "threads.net", "tiktok.com",
        "youtube.com", "youtu.be", "zalo.me", "chat.zalo.me", "zaloapp.com", "t.me", "telegram.me", "telegram.org",
        "wa.me", "whatsapp.com", "x.com", "twitter.com", "linkedin.com", "pinterest.com", "google.com", "goo.gl",
        "docs.google.com", "drive.google.com", "forms.gle", "sites.google.com", "play.google.com", "apple.com",
        "apps.apple.com", "icloud.com", "microsoft.com", "office.com", "live.com", "onedrive.live.com", "1drv.ms",
        "dropbox.com", "github.com", "gitlab.com", "bitbucket.org", "medium.com", "notion.so", "notion.site",
        "wordpress.com", "blogger.com", "tumblr.com", "wix.com", "weebly.com", "webflow.com", "canva.com",
        "canva.site", "linktr.ee", "discord.com", "discord.gg", "slack.com", "telegra.ph", "pastebin.com",
        "archive.org", "amazon.com", "amazonaws.com", "cloudflare.com", "azure.com", "wikipedia.org",
        "yahoo.com", "bing.com", "netflix.com", "paypal.com",
        "vnexpress.net", "tuoitre.vn", "thanhnien.vn", "dantri.com.vn", "vietnamnet.vn", "vtv.vn", "zing.vn",
        "znews.vn", "baomoi.com", *SHORT_LINKS,
    }
)
# fmt: on
# Trong số đó, nơi mỗi người dùng có tên miền con riêng ⇒ chặn được từng tên miền con.
USER_SUBDOMAINS = frozenset(
    {"weebly.com", "wordpress.com", "tumblr.com", "azure.com", "amazonaws.com", "notion.site", "canva.site"}
)


def _words(text: str) -> frozenset[str]:
    return frozenset(text.split())


RISKY_TLDS = _words(
    "top xyz icu cfd sbs vip click buzz live cyou rest monster online site store fun win bond lol quest cc tk ml ga"
    " cf gq pw club work loan men shop link life world today bar ink one bet cam mom autos hair skin makeup"
    " beauty sale"
)
# Tên gọi khác của thương hiệu hay bị nhái (ngoài nhãn rút từ sổ chính thức) → tên miền chính thức.
BRAND_ALIASES = {
    "vcb": "vietcombank.com.vn",
    "vietcom": "vietcombank.com.vn",
    "tpbank": "tpb.vn",
    "congan": "bocongan.gov.vn",
    "bocongan": "bocongan.gov.vn",
    "tongcucthue": "gdt.gov.vn",
    "cucthue": "gdt.gov.vn",
    "dichvucong": "dichvucong.gov.vn",
    "bhxh": "baohiemxahoi.gov.vn",
    "dienluc": "evn.com.vn",
    "buudien": "vnpost.vn",
    "vcbank": "vietcombank.com.vn",
}
# Nhãn của sổ chính thức nhưng là từ thường gặp hoặc tên dùng chung toàn cầu: không dùng để kết luận "nhái".
GENERIC_LABELS = _words(
    "cake be sc customs ems npc cpc mof moh mps mst grab timo fpt spx cellphones payoo napas concung"
)
LURE_WORDS = _words(
    "bank digibank digi ibanking ebank ebanking online vay tindung the card xacminh xacthuc hotro cskh khuyenmai trian"
    " qua nhanqua tangqua login dangnhap verify update capnhat app apk ib smart vn vnn support secure security sinhtrac"
    " otp tuyendung hoantien napthe napthegame dinhdanh gov hoanthue phatnguoi nopphat tracuu dichvu"
    " khachhang vip event sale priority diem quatang giaohang shipper hoivien trungthuong"
)
_TOKEN = re.compile(r"[a-z0-9]+")
_HOSTNAME = re.compile(r"(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9-]{2,63}")


def own_source(name: str, checked_at: datetime | None = None) -> SourceRef:
    """Dữ liệu của chính SafePause: địa chỉ là trang của ta, không mượn tên nguồn khác."""
    return SourceRef(name, get_settings().web_base_url, checked_at.isoformat() if checked_at else None)


def threat_source(code: str, seen: datetime | None) -> SourceRef:
    if code in THREAT_SOURCES:
        return SourceRef(*THREAT_SOURCES[code], seen.isoformat() if seen else None)
    return own_source("Người dùng SafePause báo, đã duyệt", seen)


_LEET = str.maketrans({"0": "o", "1": "l", "i": "l", "3": "e", "4": "a", "5": "s", "7": "t"})
_URL_IN_TEXT = re.compile(
    r"(?P<explicit>h(?:tt|xx)ps?://[^\s<>\"'“”]+)|(?<![@\w.-])(?P<bare>(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}"
    r"(?:/[^\s<>\"'“”]*)?)",
    re.IGNORECASE,
)


# --- Hậu tố công cộng (Public Suffix List) ---------------------------------------------------------------------------


@lru_cache
def _suffix_rules() -> tuple[frozenset[str], frozenset[str], frozenset[str]]:
    exact, wild, exceptions = set(), set(), set()
    for line in PSL_FILE.read_text(encoding="utf-8").splitlines():
        rule = line.strip()
        if not rule or rule.startswith("//"):
            continue
        rule = rule.encode("idna").decode() if not rule.isascii() else rule
        if rule.startswith("!"):
            exceptions.add(rule[1:])
        elif rule.startswith("*."):
            wild.add(rule[2:])
        else:
            exact.add(rule)
    return frozenset(exact), frozenset(wild), frozenset(exceptions)


def public_suffix(host: str) -> str:
    """Hậu tố công cộng dài nhất của host (`com.vn`, `github.io`); tên miền cấp cao lạ ⇒ chính nhãn cuối."""
    exact, wild, exceptions = _suffix_rules()
    labels = host.split(".")
    for start in range(len(labels)):
        name = ".".join(labels[start:])
        if name in exceptions:
            return name.split(".", 1)[1]
        if name in exact or (start + 1 < len(labels) and ".".join(labels[start + 1 :]) in wild):
            return name
    return labels[-1]


def is_public_suffix(host: str) -> bool:
    return public_suffix(host) == host


def registrable(host: str) -> str | None:
    """Tên miền đăng ký được (`a.b.vietcombank.com.vn` ⇒ `vietcombank.com.vn`); chính hậu tố ⇒ None."""
    suffix = public_suffix(host)
    if suffix == host:
        return None
    return f"{host[: -len(suffix) - 1].rsplit('.', 1)[-1]}.{suffix}"


def candidates(host: str) -> list[str]:
    """Mọi hậu tố của host đáng tra, dài trước; dừng trước hậu tố công cộng."""
    labels, stop = host.split("."), public_suffix(host).count(".") + 1
    return [".".join(labels[i:]) for i in range(len(labels) - stop)]


def blockable(host: str) -> str | None:
    """Tên miền được phép đưa vào `threat_domains`, hoặc None. Không bao giờ chặn cả một hậu tố công cộng (`github.io`)
    hay một nền tảng nhiều người dùng chung (`facebook.com`): một dòng như vậy sẽ kết tội hàng triệu trang vô can."""
    host = host.strip().lower().removeprefix("*.").strip(".")
    try:
        host = host.encode("idna").decode() if not host.isascii() else host
    except UnicodeError:
        return None
    host = host.removeprefix("www.") if host.count(".") > 1 else host
    if len(host) > 253 or not _HOSTNAME.fullmatch(host) or not known_tld(host) or is_public_suffix(host):
        return None
    # .gov.vn chỉ cấp cho cơ quan nhà nước: có bị xâm nhập cũng không gọi cả trang đó là trang lừa đảo.
    root = registrable(host)
    shared = host in SHARED_HOSTS or (root in SHARED_HOSTS and root not in USER_SUBDOMAINS)
    return None if shared or host.endswith(".gov.vn") else host


def known_tld(host: str) -> bool:
    return host.rsplit(".", 1)[-1] in _suffix_rules()[0]


def links_in(text: str) -> list[str]:
    """Đường link có trong chữ (kể cả `hxxp://` và tên miền trần có đuôi thật), dù phía web đã tách hay chưa."""
    found: dict[str, None] = {}
    for match in _URL_IN_TEXT.finditer(text):
        raw = match.group(0).rstrip(".,;:!?)]}'\"…")
        if match.group("bare") and not known_tld(raw.split("/")[0].lower()):
            continue
        found[re.sub(r"^hxxp", "http", raw, flags=re.IGNORECASE)] = None
    return list(found)[:MAX_LINKS]


def host_of(link: str) -> str | None:
    """Tên máy chủ của một đường link người dùng dán vào; không phải link ⇒ None."""
    try:
        return _inspect_url(link)[0]
    except InvalidUrlError:
        return None


# --- Nhái thương hiệu ------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Brand:
    label: str
    org: str
    domain: str


def _skeleton(token: str) -> str:
    return token.translate(_LEET).replace("rn", "m").replace("vv", "w")


def _distance(a: str, b: str, limit: int) -> int:
    """Khoảng cách chỉnh sửa (tính cả đổi chỗ hai chữ liền nhau), dừng sớm khi chắc chắn vượt `limit`."""
    if abs(len(a) - len(b)) > limit:
        return limit + 1
    before: list[int] = []
    previous = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        row = [i]
        for j, y in enumerate(b, 1):
            best = min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (x != y))
            if i > 1 and j > 1 and x == b[j - 2] and a[i - 2] == y:
                best = min(best, before[j - 2] + 1)
            row.append(best)
        if min(row) > limit:
            return limit + 1
        before, previous = previous, row
    return previous[-1]


def brand_index(officials: list[tuple[str, str]]) -> tuple[Brand, ...]:
    """`(tên miền, tổ chức)` của sổ chính thức ⇒ nhãn thương hiệu để dò nhái, nhãn dài xét trước."""
    orgs = dict(officials)
    brands: dict[str, Brand] = {}
    for domain, org in officials:
        root = registrable(domain) or domain
        label = root.split(".")[0].replace("-", "")
        if len(label) >= 3 and label not in GENERIC_LABELS:
            brands.setdefault(label, Brand(label, org, domain))
    for alias, domain in BRAND_ALIASES.items():
        if domain in orgs:
            brands[alias] = Brand(alias, orgs[domain], domain)
    return tuple(sorted(brands.values(), key=lambda brand: -len(brand.label)))


def lookalike(host: str, brands: tuple[Brand, ...]) -> tuple[Brand, int] | None:
    """Host KHÔNG thuộc sổ chính thức nhưng nhắc hoặc viết gần giống một thương hiệu ⇒ (thương hiệu, trọng số).

    60: viết sai chính tả cố ý, ghép thêm mồi nhử, hoặc thương hiệu nằm ở tên miền con của người khác.
    30: chỉ trùng tên (có thể là chi nhánh nước ngoài, công ty con) ⇒ nhắc thận trọng, chưa kết luận."""
    suffix = public_suffix(host)
    if suffix.endswith("gov.vn"):  # .gov.vn chỉ cấp cho cơ quan nhà nước
        return None
    body = host[: -len(suffix) - 1] if host != suffix else host
    owner = body.rsplit(".", 1)[-1]  # nhãn đăng ký
    try:
        owner_plain = owner.encode().decode("idna") if owner.startswith("xn--") else owner
    except UnicodeError:
        owner_plain = owner
    if owner_plain != owner:
        from hoicon.safepause.engine.signals import normalize  # ký tự giống nhau (Cyrillic…) dùng chung bảng của luật

        body = body[: -len(owner)] + normalize(owner_plain)[0]
        owner = body.rsplit(".", 1)[-1]
    tokens = _TOKEN.findall(body)
    owner_tokens = _TOKEN.findall(owner)
    joined = "".join(owner_tokens)
    lure = any(token in LURE_WORDS or token.isdigit() for token in tokens)
    for brand in brands:
        name = brand.label
        if name in tokens or name == joined:
            if name not in owner_tokens and name != joined:
                return brand, 60  # vietcombank.xyz-abc.top: thương hiệu chỉ là tên miền con của người khác
            return brand, 60 if lure or suffix in RISKY_TLDS else 30
        if len(name) >= 6:
            if any(name in token for token in (*tokens, joined)):
                return brand, 30 if host.endswith(".vn") and not lure else 60
            shape, allowed = _skeleton(name), 2 if len(name) >= 10 else 1
            for token in {*tokens, joined}:
                if len(token) >= 5 and _distance(_skeleton(token), shape, allowed) <= allowed:
                    return brand, 60
        elif any(
            token.startswith(name) and (token[len(name) :] in LURE_WORDS or token[len(name) :].isdigit())
            for token in (*tokens, joined)
        ):
            return brand, 60  # vcbdigibank, momo88, v-c-b-bank
    return None


_brands_cache: tuple[float, tuple[Brand, ...]] | None = None


async def _brands(session: AsyncSession) -> tuple[Brand, ...]:
    global _brands_cache
    if _brands_cache is None or time.monotonic() - _brands_cache[0] > BRAND_CACHE_S:
        rows = (await session.execute(select(OfficialDomain.domain, OfficialDomain.org))).all()
        _brands_cache = (time.monotonic(), brand_index([(domain, org) for domain, org in rows]))
    return _brands_cache[1]


def reset_cache() -> None:
    global _brands_cache
    _brands_cache = None


# --- Một lượt xét ----------------------------------------------------------------------------------------------------


@dataclass
class LinkReport:
    signals: list[Signal] = field(default_factory=list)
    sources: list[SourceRef] = field(default_factory=list)
    hosts: list[str] = field(default_factory=list)
    official: list[OfficialDomain] = field(default_factory=list)
    other_gov: int = 0  # số link `.gov.vn` chưa có trong sổ chính thức
    spoofed: Brand | None = None  # thương hiệu bị nhái, để chỉ người dùng tới trang thật
    age_wanted: list[str] = field(default_factory=list)  # tên miền đăng ký chưa có tuổi trong cache
    strange: list[str] = field(default_factory=list)  # không thuộc sổ chính thức, không phải nền tảng dùng chung

    @property
    def all_official(self) -> bool:
        return bool(self.hosts) and len(self.official) == len(self.hosts)

    @property
    def trusted(self) -> bool:
        """Không có link lạ: mọi link thuộc sổ chính thức hoặc `.gov.vn` (chỉ cấp cho cơ quan nhà nước)."""
        others = len(self.hosts) - len(self.official)
        return bool(self.hosts) and others == self.other_gov

    def brand_mismatch(self) -> Signal | None:
        """Tin tự xưng một tổ chức mà link trong tin không thuộc trang chính thức nào ⇒ ít nhất `high` (R7)."""
        if not self.strange:
            return None
        text = "Tin tự xưng một tổ chức nhưng link không thuộc trang chính thức"
        return Signal("brand_mismatch", text, "data", self.strange[0], 30, "high", "link_gia")


def _shape_signals(host: str, plain_http: bool, downloadable: bool, userinfo: bool) -> list[Signal]:
    """Dấu hiệu nhìn từ chính đường link, không cần dữ liệu."""
    out: list[Signal] = []

    def add(code: str, text: str, weight: int, floor: str = "unknown", category: str = "link_gia") -> None:
        out.append(Signal(code, text, "rule", quote=host, weight=weight, floor=floor, category=category))

    if downloadable:
        add("app_download", "Link tải thẳng tệp cài ứng dụng, không qua kho chính thức", 60, "critical", "app_gia")
    if _is_ip_like(host):
        add("ip_host", "Link dùng dãy số thay cho tên trang web", 55, "high")
    if userinfo:
        add("userinfo", "Link giấu địa chỉ thật sau dấu @", 55, "high")
    if any(label.startswith("xn--") for label in host.split(".")):
        add("punycode", "Tên trang dùng ký tự lạ trông giống chữ thường", 35)
    if host in SHORT_LINKS:
        add("shortener", "Link rút gọn, không biết sẽ dẫn tới đâu", 20)
    if host.rsplit(".", 1)[-1] in RISKY_TLDS:
        add("risky_tld", f"Đuôi “.{host.rsplit('.', 1)[-1]}” hay bị dùng cho trang lừa đảo", 18)
    if plain_http:
        add("no_tls", "Trang không mã hóa (http), thông tin nhập vào dễ lộ", 10)
    return out


def _age_signal(domain: str, registered: datetime | None) -> Signal | None:
    if registered is None:
        return None
    age = datetime.now(UTC) - registered
    if age < YOUNG:
        return Signal(
            "new_domain", f"Trang {domain} mới lập {max(age.days, 0)} ngày", "data", domain, 40, category="link_gia"
        )
    if age < RECENT:
        return Signal("recent_domain", f"Trang {domain} mới lập vài tháng", "data", domain, 18, category="link_gia")
    return None


def _rdap_source(domain: str, fetched: datetime) -> SourceRef:
    return SourceRef("Ngày lập tên miền (RDAP)", f"{RDAP_URL}{domain}", fetched.isoformat())


def link_facts(links: list[str]) -> dict[str, tuple[bool, bool, bool]]:
    """Tên máy chủ ⇒ (http thường, tải thẳng tệp cài, giấu địa chỉ sau @). Chuỗi không phải link bị bỏ qua."""
    facts: dict[str, tuple[bool, bool, bool]] = {}
    for link in links[:MAX_LINKS]:
        try:
            host, plain_http, downloadable, userinfo, _ = _inspect_url(link)
        except InvalidUrlError:
            continue
        host = host.removeprefix("www.") if host.count(".") > 1 else host
        old = facts.get(host, (False, False, False))
        facts[host] = (old[0] or plain_http, old[1] or downloadable, old[2] or userinfo)
    return facts


def assess(
    facts: dict[str, tuple[bool, bool, bool]],
    threats: Mapping[str, ThreatDomain],
    officials: Mapping[str, OfficialDomain],
    brands: tuple[Brand, ...],
) -> tuple[LinkReport, dict[str, None]]:
    """Phần thuần của `inspect` (không DB, không mạng) ⇒ (báo cáo, tên miền đăng ký còn phải xem tuổi)."""
    report = LinkReport(hosts=list(facts))
    roots: dict[str, None] = {}
    for host, shape in facts.items():
        names = [host] if _is_ip_like(host) else candidates(host) or [host]
        threat = next((threats[name] for name in names if name in threats), None)
        official = next((officials[name] for name in names if name in officials), None)
        if official is not None and (threat is None or len(official.domain) >= len(threat.domain)):
            report.official.append(official)
            report.sources.append(
                SourceRef(f"Sổ trang chính thức: {official.org}", official.source_url, official.checked_at.isoformat())
            )
            report.signals += [
                s for s in _shape_signals(host, False, shape[1], shape[2]) if s.code in ("userinfo", "app_download")
            ]
            continue
        if threat is not None:
            report.signals.append(
                Signal(
                    "threat_domain",
                    f"Trang {threat.domain} nằm trong danh sách lừa đảo",
                    "data",
                    host,
                    100,
                    "critical",
                    threat.category or "link_gia",
                )
            )
            report.sources.append(threat_source(threat.source, threat.last_seen))
        report.signals += _shape_signals(host, *shape)
        if host.endswith(".gov.vn"):
            report.other_gov += 1
        elif host not in SHARED_HOSTS and registrable(host) not in SHARED_HOSTS:
            report.strange.append(host)
        root = None if _is_ip_like(host) else registrable(host)
        if root is None or host in SHARED_HOSTS or root in SHARED_HOSTS:
            continue
        spoof = lookalike(host, brands)
        if spoof is not None:
            brand, weight = spoof
            report.spoofed = report.spoofed or brand
            text = (
                f"Tên trang cố tình giống {brand.label}, trang thật là {brand.domain}"
                if weight >= 60
                else f"Tên trang nhắc tới {brand.label} nhưng không có trong sổ trang chính thức"
            )
            report.signals.append(Signal("brand_lookalike", text, "data", host, weight, category="link_gia"))
        if threat is None:
            roots[root] = None
    return report, roots


async def inspect(session: AsyncSession, links: list[str]) -> LinkReport:
    """Hình dạng link + sổ chính thức + danh sách lừa đảo + tuổi đã có trong cache. Không gọi mạng ngoài."""
    facts = link_facts(links)
    if not facts:
        return LinkReport()
    wanted = {name for host in facts if not _is_ip_like(host) for name in candidates(host)} | set(facts)
    threats = {
        row.domain: row
        for row in await session.scalars(
            select(ThreatDomain).where(ThreatDomain.domain.in_(wanted), ThreatDomain.active.is_(True))
        )
    }
    officials = {
        row.domain: row
        for row in await session.scalars(select(OfficialDomain).where(OfficialDomain.domain.in_(wanted)))
    }
    report, roots = assess(facts, threats, officials, await _brands(session))
    if roots:
        fresh = datetime.now(UTC) - RDAP_CACHE
        for row in await session.scalars(
            select(SpDomainAge).where(SpDomainAge.domain.in_(roots), SpDomainAge.fetched_at > fresh)
        ):
            roots.pop(row.domain, None)
            signal = _age_signal(row.domain, row.registered_at)
            if signal is not None:
                report.signals.append(signal)
                report.sources.append(_rdap_source(row.domain, row.fetched_at))
        report.age_wanted = list(roots)[:RDAP_MAX_LOOKUPS]
    return report


# --- RDAP ------------------------------------------------------------------------------------------------------------


def _rdap_redirect(location: str, current: str, domain: str) -> str | None:
    """Chỉ đi tiếp tới một máy chủ RDAP: https, cổng mặc định, tên máy chủ công khai, đúng `/domain/<tên miền>`."""
    target = urljoin(current, location)
    parts = urlsplit(target)
    host = (parts.hostname or "").lower()
    safe = (
        parts.scheme == "https"
        and parts.port in (None, 443)
        and "@" not in parts.netloc
        and "." in host
        and not _is_ip_like(host)
        and known_tld(host)
        and parts.path.lower().endswith(f"/domain/{domain}")
    )
    return target if safe else None


async def _fetch_registered(client: httpx.AsyncClient, domain: str) -> tuple[bool, datetime | None]:
    """⇒ (có câu trả lời đáng lưu cache, ngày đăng ký). Lỗi mạng hay quá hạn ⇒ (False, None): lần sau thử lại."""
    url = f"{RDAP_URL}{domain}"
    for _ in range(3):
        response = await client.get(url, headers={"Accept": "application/rdap+json"})
        if response.is_redirect:
            target = _rdap_redirect(response.headers.get("location", ""), url, domain)
            if target is None:
                return False, None
            url = target
            continue
        if response.status_code == 404:
            return True, None
        if response.status_code != 200:
            return False, None
        for event in response.json().get("events", []):
            if event.get("eventAction") == "registration":
                moment = datetime.fromisoformat(str(event["eventDate"]).replace("Z", "+00:00"))
                return True, moment if moment.tzinfo else moment.replace(tzinfo=UTC)
        return True, None
    return False, None


async def domain_ages(
    sessions: async_sessionmaker, domains: list[str], client: httpx.AsyncClient | None = None
) -> tuple[list[Signal], list[SourceRef]]:
    """Tra tuổi các tên miền chưa có trong cache. Không bao giờ ném lỗi và không quá `RDAP_TIMEOUT_S`."""
    # Nơi đăng ký .vn không có RDAP công khai: hỏi chỉ tốn thời gian.
    wanted = [d for d in domains if not d.endswith(".vn")]
    if not wanted or not get_settings().sp_rdap_enabled:
        return [], []
    signals: list[Signal] = []
    sources: list[SourceRef] = []

    async def one(http: httpx.AsyncClient, domain: str) -> None:
        try:
            async with asyncio.timeout(RDAP_TIMEOUT_S):
                known, registered = await _fetch_registered(http, domain)
        except Exception as exc:  # mạng ngoài, JSON lạ, quá hạn: coi như chưa biết
            logger.info("rdap: %s", type(exc).__name__)
            return
        if not known:
            return
        now = datetime.now(UTC)
        signal = _age_signal(domain, registered)
        if signal is not None:
            signals.append(signal)
            sources.append(_rdap_source(domain, now))
        row = insert(SpDomainAge).values(domain=domain, registered_at=registered, fetched_at=now)
        try:
            async with sessions.begin() as session:
                await session.execute(
                    row.on_conflict_do_update(
                        index_elements=["domain"], set_={"registered_at": registered, "fetched_at": now}
                    )
                )
        except Exception as exc:  # cache hỏng không được làm hỏng lượt kiểm
            logger.warning("rdap cache: %s", type(exc).__name__)

    if client is not None:
        await asyncio.gather(*(one(client, domain) for domain in wanted))
    else:
        async with httpx.AsyncClient(timeout=RDAP_TIMEOUT_S, follow_redirects=False) as http:
            await asyncio.gather(*(one(http, domain) for domain in wanted))
    return signals, sources
