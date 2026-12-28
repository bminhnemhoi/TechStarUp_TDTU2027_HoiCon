package vn.hoicon.sentinel.ui.sp

// Generated from docs/design/safepause-app/index.html (<symbol> set) by a one-off script: same shapes as the prototype.
// "current" = the colour passed in; any other value is a fixed colour of the icon.

internal data class P(val d: String, val fill: String?, val stroke: String?, val width: Float, val roundCap: Boolean, val roundJoin: Boolean)

enum class SpIcon(internal val box: Float, internal val parts: List<P>) {
    Shield(48f, listOf(
        P("M24 4 7 10v12c0 10.5 7.2 19.6 17 22 9.8-2.4 17-11.5 17-22V10L24 4Z", "current", null, 0.0f, false, false),
        P("m16 24 6 6 11-12", null, "#0A4F46", 4.5f, true, true),
    )),
    ShieldPlain(48f, listOf(
        P("M24 4 7 10v12c0 10.5 7.2 19.6 17 22 9.8-2.4 17-11.5 17-22V10L24 4Z", "current", null, 0.0f, false, false),
    )),
    Phone(24f, listOf(
        P("M6.6 10.8a15.5 15.5 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z", "current", null, 0.0f, false, false),
    )),
    Chat(24f, listOf(
        P("M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm4 6a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 8 10Zm4 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm4 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z", "current", null, 0.0f, false, false),
    )),
    Speaker(24f, listOf(
        P("M4 9v6h4l5 4V5L8 9H4Zm12.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-8.8v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z", "current", null, 0.0f, false, false),
    )),
    Warn(24f, listOf(
        P("M12 2 1 21h22L12 2Zm1 16h-2v-2h2v2Zm0-4h-2v-5h2v5Z", "current", null, 0.0f, false, false),
    )),
    Key(24f, listOf(
        P("M7 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm5.6-4A6 6 0 1 0 12.6 14H17v4h4v-4h2v-4H12.6Z", "current", null, 0.0f, false, false),
    )),
    Gear(24f, listOf(
        P("M19.1 12.9a7 7 0 0 0 0-1.8l2-1.6a.5.5 0 0 0 .1-.6l-1.9-3.3a.5.5 0 0 0-.6-.2l-2.4 1a7 7 0 0 0-1.6-1l-.4-2.5A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.4l-.4 2.5c-.6.3-1.1.6-1.6 1l-2.4-1a.5.5 0 0 0-.6.2L2.7 8.5a.5.5 0 0 0 .1.6l2 1.6a7 7 0 0 0 0 1.8l-2 1.6a.5.5 0 0 0-.1.6l1.9 3.3c.1.2.4.3.6.2l2.4-1c.5.4 1 .7 1.6 1l.4 2.5c0 .2.3.4.5.4h3.8c.2 0 .5-.2.5-.4l.4-2.5c.6-.3 1.1-.6 1.6-1l2.4 1c.2.1.5 0 .6-.2l1.9-3.3a.5.5 0 0 0-.1-.6l-2-1.6ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z", "current", null, 0.0f, false, false),
    )),
    Chev(24f, listOf(
        P("m9 5 7 7-7 7", null, "current", 2.6f, true, true),
    )),
    Back(24f, listOf(
        P("M15 5 8 12l7 7", null, "current", 2.8f, true, true),
    )),
    Up(24f, listOf(
        P("M12 19V6M6 11l6-6 6 6", null, "current", 2.6f, true, true),
    )),
    Plus(24f, listOf(
        P("M12 5v14M5 12h14", null, "current", 2.8f, true, false),
    )),
    X(24f, listOf(
        P("M6 6l12 12M18 6 6 18", null, "current", 3.0f, true, false),
    )),
    Trash(24f, listOf(
        P("M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z", "current", null, 0.0f, false, false),
    )),
    Clock(24f, listOf(
        P("M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z", null, "current", 2.4f, false, false),
        P("M12 7v5.5l3.5 2", null, "current", 2.4f, true, true),
    )),
    WifiOff(24f, listOf(
        P("M2 8.5a15 15 0 0 1 4.3-2.7M9.5 5.2A15 15 0 0 1 22 8.5M5 12a10 10 0 0 1 3-1.9M13.4 9.9A10 10 0 0 1 19 12M8.5 15.5a5 5 0 0 1 5.6-.8M3 3l18 18", null, "current", 2.3f, true, false),
        P("M10.4 19a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z", "current", null, 0.0f, false, false),
    )),
    Refresh(24f, listOf(
        P("M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5", null, "current", 2.6f, true, true),
    )),
    Users(24f, listOf(
        P("M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm0 2c-3.3 0-7 1.7-7 4v2h14v-2c0-2.3-3.7-4-7-4Zm7.5-2.2a3 3 0 1 0 0-6M18 13.3c2.2.5 4 1.6 4 3.2V19h-3.5", "current", "current", 0.0f, false, false),
    )),
    Ear(24f, listOf(
        P("M7 9a5 5 0 0 1 10 0c0 3-3 3.6-3 6.5A3.5 3.5 0 0 1 10.5 19M10 9.5a2 2 0 0 1 4 0", null, "current", 2.4f, true, false),
    )),
    CheckShield(24f, listOf(
        P("M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z", "current", null, 0.0f, false, false),
        P("m8.5 12 2.5 2.5 4.5-5", null, "#fff", 2.4f, true, true),
    )),
    Check(24f, listOf(
        P("m5 12.5 4.5 4.5L19 7.5", null, "current", 3.0f, true, true),
    )),
    Star(24f, listOf(
        P("M12 1c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10C7.4 10.4 11.4 6.4 12 1Z", "current", null, 0.0f, false, false),
    )),
    Bell(24f, listOf(
        P("M12 22a2.5 2.5 0 0 0 2.4-2h-4.8a2.5 2.5 0 0 0 2.4 2Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z", "current", null, 0.0f, false, false),
    )),
    Bank(24f, listOf(
        P("M12 2 2 7v2h20V7L12 2ZM4 11v7h3v-7H4Zm6.5 0v7h3v-7h-3ZM17 11v7h3v-7h-3ZM2 20v2h20v-2H2Z", "current", null, 0.0f, false, false),
    )),
    Layers(24f, listOf(
        P("M12 2 1 8l11 6 11-6-11-6Zm0 14.3L3.3 11.6 1 12.8l11 6 11-6-2.3-1.2-8.7 4.7Z", "current", null, 0.0f, false, false),
    )),
    Battery(24f, listOf(
        P("M15.7 4H14V2h-4v2H8.3C7.6 4 7 4.6 7 5.3v15.4c0 .7.6 1.3 1.3 1.3h7.4c.7 0 1.3-.6 1.3-1.3V5.3c0-.7-.6-1.3-1.3-1.3ZM13 18h-2v-2h2v2Zm0-4h-2V9h2v5Z", "current", null, 0.0f, false, false),
    )),
    Incoming(24f, listOf(
        P("M20 15.5c-1.2 0-2.5-.2-3.6-.6-.4-.1-.7 0-1 .2l-2.2 2.2a15 15 0 0 1-6.6-6.6l2.2-2.2c.3-.3.4-.7.2-1-.3-1.1-.5-2.4-.5-3.6 0-.5-.4-1-1-1H4c-.5 0-1 .5-1 1a17 17 0 0 0 17 17c.5 0 1-.5 1-1v-3.4c0-.5-.5-1-1-1ZM19 4.4 17.6 3 13 7.6V5h-2v6h6V9h-2.6L19 4.4Z", "current", null, 0.0f, false, false),
    )),
    Info(24f, listOf(
        P("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z", "current", null, 0.0f, false, false),
    )),
    Hand(48f, listOf(
        P("M19 6a3 3 0 0 1 3 3v15l2-1V17a3 3 0 0 1 6 0v8l2-.5V21a3 3 0 0 1 6 0v12c0 7-5 11-11 11h-2c-4 0-6.5-2-8.5-5L9 29a3 3 0 0 1 4.6-3.8L16 28V9a3 3 0 0 1 3-3Z", "#FFE0C8", "#1A1626", 2.5f, false, true),
    )),
    Mark(64f, listOf(
        P("M9 14A6 6 0 0 1 15 8H24.5A3.5 3.5 0 0 1 28 11.5V54.5A3 3 0 0 1 23.6 57.1C15 52.6 9 43.2 9 31Z", "current", null, 0.0f, false, false),
        P("M55 14A6 6 0 0 0 49 8H39.5A3.5 3.5 0 0 0 36 11.5V54.5A3 3 0 0 0 40.4 57.1C49 52.6 55 43.2 55 31Z", "current", null, 0.0f, false, false),
    )),
    Scan(24f, listOf(
        P("M3 8V4a1 1 0 0 1 1-1h4v2H5v3H3Zm13-5h4a1 1 0 0 1 1 1v4h-2V5h-3V3ZM3 16h2v3h3v2H4a1 1 0 0 1-1-1v-4Zm16 0h2v4a1 1 0 0 1-1 1h-4v-2h3v-3ZM2 11h20v2H2v-2Z", "current", null, 0.0f, false, false),
    )),
    Lock(24f, listOf(
        P("M17 9V7A5 5 0 0 0 7 7v2H5v12h14V9h-2ZM9 7a3 3 0 0 1 6 0v2H9V7Zm4 9.7V19h-2v-2.3a2 2 0 1 1 2 0Z", "current", null, 0.0f, false, false),
    )),
    Search(24f, listOf(
        P("M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3Zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z", "current", null, 0.0f, false, false),
    )),
    User(24f, listOf(
        P("M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z", "current", null, 0.0f, false, false),
    )),
    Coin(24f, listOf(
        P("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15.9V19h-2v-1.1c-1.6-.3-2.8-1.3-3-2.9h2c.2.8.9 1.3 2 1.3 1.2 0 2-.6 2-1.4 0-.9-.8-1.2-2.4-1.6-2-.5-3.4-1.2-3.4-3 0-1.4 1.1-2.5 2.8-2.8V6h2v1.1c1.5.3 2.5 1.3 2.7 2.7h-2c-.2-.7-.8-1.1-1.7-1.1-1 0-1.7.5-1.7 1.2 0 .8.8 1.1 2.4 1.5 2.1.5 3.4 1.3 3.4 3.1 0 1.5-1.2 2.6-3.1 2.9Z", "current", null, 0.0f, false, false),
    )),
    Download(24f, listOf(
        P("M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3ZM4 18h16v3H4v-3Z", "current", null, 0.0f, false, false),
    )),
    Paste(24f, listOf(
        P("M9 2h6v2h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3V2Zm0 4H7v14h10V6h-2v2H9V6Zm2-2v2h2V4h-2Z", "current", null, 0.0f, false, false),
    )),
}
