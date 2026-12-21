import json, math
A = "audio/assets/sfx/mk-%s.wav"
samples = {
 "ui.tap":    {"file": A%1125, "start": 0.098, "end": 0.22, "mono": True, "eq": {"hp": 300}, "norm_peak_db": -10, "fade_in": 0.002, "fade_out": 0.03},
 "ui.key":    {"file": A%1125, "start": 0.098, "end": 0.20, "mono": True, "pitch": 5, "eq": {"hp": 600}, "norm_peak_db": -16, "fade_in": 0.002, "fade_out": 0.02},
 "fx.slap":   {"file": A%1102, "start": 7.10, "end": 7.42, "mono": True, "eq": {"hp": 150}, "norm_peak_db": -9, "fade_in": 0.003, "fade_out": 0.08},
 "mo.whoosh": {"file": A%1471, "start": 0.0, "end": 1.2, "eq": {"hp": 150, "lp": 12000}, "norm_peak_db": -9, "fade_in": 0.02, "fade_out": 0.2},
 "mo.swish":  {"file": A%1469, "start": 0.1, "end": 1.4, "eq": {"hp": 160, "lp": 12000}, "norm_peak_db": -9, "fade_in": 0.02, "fade_out": 0.25},
 "mo.zoom":   {"file": A%1481, "start": 0.1, "end": 1.9, "eq": {"hp": 120}, "norm_peak_db": -8, "fade_in": 0.03, "fade_out": 0.3},
 "fx.tear":   {"file": A%1099, "start": 2.03, "end": 2.75, "eq": {"hp": 200}, "norm_peak_db": -6, "fade_in": 0.004, "fade_out": 0.15},
 "fx.swell":  {"file": A%1493, "start": 0.70, "end": 2.02, "eq": {"hp": 180}, "norm_peak_db": -9, "fade_in": 0.25, "fade_out": 0.03, "env": [[0, -10], [1.0, -2], [1.32, 0]]},
 "fx.hit":    {"file": A%772, "start": 0.06, "end": 1.22, "eq": {"hp": 35}, "norm_peak_db": -6, "fade_in": 0.004, "fade_out": 0.4},
 "fx.thud":   {"file": A%498, "start": 0.03, "end": 0.24, "mono": True, "eq": {"hp": 60, "lp": 9000}, "norm_peak_db": -8, "fade_in": 0.003, "fade_out": 0.06},
 "fx.pop":    {"file": A%2357, "start": 0.005, "end": 0.38, "mono": True, "eq": {"hp": 250}, "norm_peak_db": -11, "fade_in": 0.003, "fade_out": 0.05},
 "fx.notif":  {"file": A%951, "start": 0.03, "end": 1.6, "eq": {"hp": 300}, "norm_peak_db": -10, "fade_in": 0.003, "fade_out": 0.5},
 "fx.spark":  {"file": A%1487, "start": 0.03, "end": 0.28, "eq": {"hp": 400}, "norm_peak_db": -12, "fade_in": 0.01, "fade_out": 0.08},
 "logo.chime":{"file": A%3109, "start": 0.03, "end": 1.68, "pitch": 0, "norm_peak_db": -9, "fade_in": 0.003, "fade_out": 0.8},
}
place = []; ev = []
def P(s, at, align="attack", g=0, pan=0, pitch=0, kind="sfx", id=None):
    d = {"sample": s, "at": round(at, 4), "align": align, "gain_db": g, "pan": pan}
    if pitch: d["pitch"] = pitch
    place.append(d); ev.append({"f": round(at*60, 2), "kind": kind, "id": id or s})
# taps (one voice, same level)
for t, n in [(5.42,"nghe"),(6.48,"chuyen-tien"),(9.58,"xac-nhan"),(12.45,"hoi-tuan"),(19.28,"goi-me"),(21.0,"nghe-2")]:
    P("ui.tap", t, kind="click", id=f"tap:{n}")
# amount keypad
for k in range(8): P("ui.key", 7.3 + k*0.125, g=-2, pitch=[0,0.3,-0.2,0.2,0,0.3,-0.1,0.4][k], kind="key", id=f"key:{k}")
# stickers slapping on (land at ST+0.22)
for i, t in enumerate([4.3, 4.5, 4.7]): P("fx.slap", t+0.21, g=-2+i, pan=0.35, pitch=[0,0.6,1.1][i], kind="pop", id=f"sticker:{i}")
# camera-scale moves (peak on the velocity peak)
P("mo.whoosh", 2.62, "peak", -4, kind="whoosh", id="hero-peel")
P("mo.swish", 5.88, "peak", -7, kind="whoosh", id="push-bank")
P("mo.swish", 14.35, "peak", -5, pan=0.2, kind="whoosh", id="streak")
P("mo.whoosh", 16.42, "peak", -6, kind="whoosh", id="zalo-iris")
P("mo.whoosh", 19.66, "peak", -8, kind="whoosh", id="button-fill")
P("mo.zoom", 32.78, "peak", -5, kind="whoosh", id="bento-zoom")
# the khoan-da moment: silence, rip, swell, drop
P("fx.tear", 10.15, g=-1, kind="hit", id="tear")
P("fx.swell", 11.19, "end", -5, kind="riser", id="reassemble")
P("fx.hit", 11.2, g=-1, kind="hit", id="drop")
P("fx.thud", 11.6, g=-6, pan=0.3, kind="hit", id="kip-luc")
# family link
P("fx.pop", 15.15, g=-3, pan=0.35, pitch=2, kind="pop", id="hit-tuan")
P("fx.notif", 16.95, g=-4, kind="bell", id="zalo-alert")
P("fx.pop", 21.15, g=-5, kind="pop", id="connected")
# AI scene
P("fx.spark", 24.42, g=-3, kind="pop", id="burst")
P("fx.thud", 27.55, g=-4, pan=0.25, kind="hit", id="stamp")
# bento tiles landing, pitch climbing
t6 = (974, 554); lands = []
for i in range(8):
    if i == 6: continue
    x, y = 134 + (i % 4)*420, 126 + (i//4)*428
    d = math.hypot(x-t6[0], y-t6[1]) / 1400
    lands.append(28.55 + d*0.5 + 0.09)
for k, t in enumerate(sorted(lands)): P("fx.pop", t, g=-9 + k*0.4, pitch=-1 + k*0.45, pan=0, kind="pop", id=f"tile:{k}")
P("fx.pop", 30.52, g=-7, pitch=3, kind="pop", id="paired")
P("fx.pop", 30.68, g=-8, pitch=4, kind="pop", id="tick")
# lockup
P("fx.hit", 35.62, g=-3, kind="hit", id="lockup")
P("fx.thud", 35.63, g=-9, kind="hit", id="lockup-top")
P("logo.chime", 35.95, g=0, kind="bell", id="wordmark")

music = {
 "file": "audio/assets/music/mixkit-744_house-02.mp3", "src_bpm": 122.994, "target_bpm": 122.994, "stretch": "none", "gain_db": -1, "eq": {"hp": 30},
 "segments": [
  {"label": "bass-only intro bars -1..3 under the hero, the call and the bank (tension)", "src_from": 0.0, "src_to": 7.600, "at": 0.0, "fade_in": 0.004, "fade_out": 0.01},
  {"label": "loop back to intro bar 1 (same bass figure); hard stop on the Xac nhan press", "src_from": 3.697, "src_to": 5.677, "at": 7.600, "fade_in": 0.006, "fade_out": 0.05},
  {"label": "full band from its entrance (bar 3) = the DROP on the Khoan da reveal; stops dead on beat 50 = the lockup hit", "src_from": 7.600, "src_to": 31.990, "at": 11.200, "fade_in": 0.006, "fade_out": 0.09},
 ]
}
design = {
 "_doc": "SafePause ad soundtrack: Mixkit Free License recordings only (real-sound skill). Times = film seconds from app.js T constants.",
 "duration": 38.6, "cues": "out/cues.json",
 "samples": samples, "place": place, "music": music,
 "buses": {
  "music": {"gain_db": 0.0, "auto": [[0,-3.5],[7.2,-3.5],[7.3,-7.5],[8.35,-7.5],[8.6,-3.5],[9.5,-3.5],[11.15,2.0],[14.9,2.0],[15.6,-3.0],[35.5,-3.0],[38.6,-3.0]]},
  "sfx": {"gain_db": 0.0, "eq": {"hp": 40}}, "amb": {"gain_db": 0.0}
 },
 "master": {"lufs": -14, "ceiling": 0.77, "no_glue": True}
}
json.dump(design, open("audio/sounddesign.json", "w"), indent=1, ensure_ascii=False)
json.dump({"fps": 60, "total": 2316, "events": sorted(ev, key=lambda e: e["f"])}, open("out/cues.json", "w"), indent=1)
print(len(place), "placements")
