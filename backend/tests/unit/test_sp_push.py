"""Mã hóa thông báo đẩy đối chiếu vector mẫu của RFC 8291 mục 5, và danh sách trắng máy chủ nhận."""

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from hoicon.config import get_settings
from hoicon.safepause.services import push

# Mọi giá trị dưới đây là ví dụ CÔNG KHAI in trong RFC 8291.
SENDER_PRIVATE = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"  # gitleaks:allow
RECEIVER = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"
AUTH = "BTBZMqHH6r4Tts7J_aSIgg"  # gitleaks:allow
SALT = "DGv6ra1nlYgDCS1FRnbzlw"
EXPECTED = (
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_"
    "yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
)


def test_rfc_8291_example() -> None:
    sender = ec.derive_private_key(int.from_bytes(push.unb64(SENDER_PRIVATE)), ec.SECP256R1())
    body = push.encrypt(
        b"When I grow up, I want to be a watermelon", RECEIVER, AUTH, sender=sender, salt=push.unb64(SALT)
    )
    assert push.b64(body) == EXPECTED


def test_every_message_uses_a_new_key_and_salt() -> None:
    assert push.encrypt(b"x", RECEIVER, AUTH) != push.encrypt(b"x", RECEIVER, AUTH)


@pytest.mark.parametrize(
    ("endpoint", "allowed"),
    [
        ("https://fcm.googleapis.com/fcm/send/abc", True),
        ("https://web.push.apple.com/QGh", True),
        ("https://updates.push.services.mozilla.com/wpush/v2/x", True),
        ("https://wns2-par02p.notify.windows.com/w/?token=x", True),
        ("http://fcm.googleapis.com/x", False),
        ("https://fcm.googleapis.com:8443/x", False),
        ("https://a@fcm.googleapis.com/x", False),
        ("https://fcm.googleapis.com.evil.example/x", False),
        ("https://evilpush.apple.com.example/x", False),
        ("https://127.0.0.1/x", False),
        ("https://[::1", False),
        ("khong phai link", False),
    ],
)
def test_only_browser_push_services_are_contacted(endpoint: str, allowed: bool) -> None:
    assert push.allowed_endpoint(endpoint) is allowed


def test_vapid_header_is_bound_to_the_push_service(monkeypatch: pytest.MonkeyPatch) -> None:
    public, private = push.generate_vapid()
    monkeypatch.setenv("HOICON_VAPID_PUBLIC_KEY", public)
    monkeypatch.setenv("HOICON_VAPID_PRIVATE_KEY", private)
    get_settings.cache_clear()
    try:
        assert push.configured()
        header = push._authorization("https://web.push.apple.com/abc")
        token = header.split("t=")[1].split(",")[0]
        assert header.endswith(f"k={public}")
        key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), push.unb64(public))
        claims = jwt.decode(token, key, algorithms=["ES256"], audience="https://web.push.apple.com")
        assert claims["sub"].startswith("https://")
    finally:
        get_settings.cache_clear()
