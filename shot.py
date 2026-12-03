#!/usr/bin/env python3
"""Render + interaction-test the volleyball bracket app.
Uses ~/workspace/booktok/render/venv (playwright, chromium headless shell).
Screenshots: mobile 390x844 (all 4 views + interactions) and desktop 1280x900.
Also asserts: model champion shown, SF2 has no model pick, tapping a team
advances it, results mode grades the model.
"""
import os
import sys

BASE = os.path.expanduser("~/workspace/volleyball/bracket-app")
OUT = os.path.join(BASE, "shots")
os.makedirs(OUT, exist_ok=True)

from playwright.sync_api import sync_playwright

URL = "file://" + os.path.join(BASE, "index.html")
fails = []

def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + (" " + extra if extra else ""))
    if not cond:
        fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- mobile ----------
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.goto(URL)
    pg.wait_for_timeout(600)

    check("no JS errors on load", not errors, str(errors[:2]))
    # bracket view: 8 R1 matches in Nebraska region
    check("R1 matches rendered (8)", pg.locator(".round-col").nth(0).locator(".match").count() == 8)
    check("model tags present", pg.locator(".tag-model").count() >= 8)
    check("set-score pills present", pg.locator(".score-pill").count() >= 8)
    pg.screenshot(path=os.path.join(OUT, "mobile-bracket-neb.png"))
    # switch region to Louisville
    pg.locator(".pill", has_text="Louisville").click()
    pg.wait_for_timeout(300)
    check("Louisville region renders", "Louisville Regional" in pg.inner_text("main"))
    pg.screenshot(path=os.path.join(OUT, "mobile-bracket-lou.png"))
    # interaction: pick an upset in R1 (tap Hawaii over Missouri is 2nd row of match 6)
    pg.locator(".pill", has_text="Nebraska").click()
    pg.wait_for_timeout(200)
    m6 = pg.locator(".round-col").nth(0).locator(".match").nth(5)
    m6.locator(".team-row", has_text="Hawaii").click()
    pg.wait_for_timeout(300)
    r2col = pg.locator(".round-col").nth(1)
    check("upset pick flows to R2 (Hawaii in R2)", "Hawaii" in r2col.inner_text())
    check("off-model R2 shows no model tag", r2col.locator(".match").nth(2).locator(".tag-model").count() == 0)
    pg.screenshot(path=os.path.join(OUT, "mobile-bracket-upset.png"))
    # reset state (the upset broke the model chain to the Final Four), then FF checks
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_timeout(500)
    # Final Four view
    pg.locator(".tab", has_text="Final Four").click()
    pg.wait_for_timeout(300)
    check("model champion card shows Nebraska", "Nebraska" in pg.locator(".champion-card").inner_text())
    sf2 = pg.locator(".ff-grid .match").nth(1)
    check("SF2 has no model pick", sf2.locator(".tag-model").count() == 0 and sf2.locator(".model-pct").count() == 0)
    sf1 = pg.locator(".ff-grid .match").nth(0)
    check("SF1 has model pick", sf1.locator(".tag-model").count() == 1 and sf1.locator(".model-pct").count() == 1)
    ff_text = pg.inner_text("main")
    check("SF1 model pick Nebraska 76.0%", "76.0%" in ff_text)
    check("pairing note present", "Nebraska-reg vs Louisville-reg" in ff_text)
    pg.screenshot(path=os.path.join(OUT, "mobile-finalfour.png"), full_page=True)
    # Title Odds view
    pg.locator(".tab", has_text="Title Odds").click()
    pg.wait_for_timeout(300)
    check("odds rows = 10", pg.locator(".odds-row").count() == 10)
    check("Nebraska 60.2% shown", "60.2%" in pg.inner_text("main"))
    pg.screenshot(path=os.path.join(OUT, "mobile-odds.png"), full_page=True)
    # re-apply the Hawaii upset pick (state was cleared before the FF checks)
    pg.locator(".tab", has_text="Bracket").click()
    pg.wait_for_timeout(200)
    pg.locator(".round-col").nth(0).locator(".match").nth(5).locator(".team-row", has_text="Hawaii").click()
    pg.wait_for_timeout(300)
    # Compare view
    pg.locator(".tab", has_text="Compare").click()
    pg.wait_for_timeout(300)
    cmp_text = pg.inner_text("main")
    check("disagreement listed (Hawaii)", "Hawaii" in cmp_text)
    check("upset watch cards = 8", pg.locator(".upset-card").count() == 8)
    pg.screenshot(path=os.path.join(OUT, "mobile-compare.png"), full_page=True)
    # Results mode: mark a win in an ungraded match, check the tally moves.
    # (Tally-relative: official RESULTS may already grade some matches.)
    pg.locator(".tab", has_text="Bracket").click()
    pg.wait_for_timeout(200)
    pg.locator("#modeResults").click()
    pg.wait_for_timeout(200)
    def strip_tally():
        m = pg.evaluate("() => { const t = document.querySelector('#scoreStrip').innerText; const m = t.match(/Model\\s+(\\d+)\\/(\\d+)/); return m ? [parseInt(m[1]), parseInt(m[2])] : [0, 0]; }")
        return m
    before = strip_tally()
    pg.evaluate("""() => {
      const card = [...document.querySelectorAll('.round-col .match')]
        .find(c => !c.querySelector('.result-badge'));
      if (card) card.querySelector('.team-row.is-model').click();
    }""")
    pg.wait_for_timeout(300)
    after = strip_tally()
    check("score strip updates after result", after[0] == before[0] + 1 and after[1] == before[1] + 1, f"{before} -> {after}")
    check("result check shown", pg.locator(".tag-result").count() >= 1)
    pg.screenshot(path=os.path.join(OUT, "mobile-results.png"))
    # reset: only YOUR picks/results clear — official RESULTS stay.
    pg.on("dialog", lambda d: d.accept())
    pg.locator("#resetBtn").click()
    pg.wait_for_timeout(300)
    cleared = pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('vb-bracket-2026-v1') || '{}'); return (Object.keys(s.picks || {}).length + Object.keys(s.results || {}).length); }")
    check("reset clears picks+results", cleared == 0, str(cleared))
    r2txt = pg.locator(".round-col").nth(1).inner_text()
    check("reset restores model flow", "Missouri" in r2txt and "Hawaii" not in r2txt, r2txt[:120])
    pg.close()

    # ---------- desktop ----------
    pg = b.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
    pg.goto(URL)
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(OUT, "desktop-bracket.png"))
    pg.locator(".tab", has_text="Final Four").click()
    pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(OUT, "desktop-finalfour.png"))
    pg.close()
    b.close()

print()
if fails:
    print(f"{len(fails)} FAILURES: {fails}")
    sys.exit(1)
print("ALL RENDER + INTERACTION CHECKS PASSED")
