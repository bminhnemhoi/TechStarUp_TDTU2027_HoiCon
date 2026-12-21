"""Các nhóm route `/v2` (spec 060 mục 6)."""

from hoicon.safepause.routers import accounts, admin, alerts, checks, circle, commerce, drills, golden, public

ROUTERS = (
    checks.router,
    alerts.router,
    accounts.router,
    circle.router,
    golden.router,
    drills.router,
    commerce.router,
    public.router,
    admin.router,
)
