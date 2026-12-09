#!/usr/bin/env python3
"""Cross-check bracket-app data (app.js) against the source files:
- ~/workspace/volleyball/bracket-widget/generate.py (REGIONALS: matchups/seeds)
- ~/workspace/volleyball/bracket-widget/projection.py (R2/S16/E8 win %, set scores)
- ~/workspace/goals/claude-sports-prediction-models/files/ncaa-bracket-projection-2026-11-29.md
  (all 63 set-score calls + title odds)
- ~/workspace/goals/claude-sports-prediction-models/files/ncaa-r1-preodds-2026-11-29.md
  (R1 cal % + fair ML)
- Dec 1 corrected title odds (top 4 only): Nebraska 60.2, Pitt 20.7,
  Louisville 7.4, Kentucky 6.7 — recomputed from the correct semifinal
  pairing. The md table still holds the Nov 29 top-4 numbers, so check #4
  expects the corrected values for those four and the md values for the rest.
- Dec 9, 2026 re-solve (resolve-dec9.py / resolve-dec9.json): S16/E8,
  H2H, title odds and region win are checked against the re-solved
  strengths, NOT the Nov 29 projection — the Nov 29 file priced
  pre-tournament pairings (Minnesota, Vanderbilt) that did not advance.
  S16/E8 rows are re-derived here with the app's own method
  (logistic(strength diff), set-score rule, EXACT_CURVE interpolation).
- Dec 5 R2 upset fixes (commit 5c74414): NEB R2-4 is Penn State/Yale
  and UK R2-2 is Purdue/EKU, the actual Round 2 pairings after the
  upsets; those two rows are checked against the override table below,
  not projection.py / the md.
Name mapping: app.js uses bracket display names; source files use projection names.
"""
import ast
import json
import math
import re
import sys
from pathlib import Path

WS = Path.home() / "workspace"
APP = WS / "volleyball/bracket-app/app.js"
WIDGET = WS / "volleyball/bracket-widget"
PROJ_MD = WS / "goals/claude-sports-prediction-models/files/ncaa-bracket-projection-2026-11-29.md"
PRE_MD = WS / "goals/claude-sports-prediction-models/files/ncaa-r1-preodds-2026-11-29.md"

# any source variant -> app.js display name (md, projection.py, preodds all differ)
VARIANTS = {
    "Pittsburgh": "Pitt", "Western Ky.": "Western Kentucky",
    "Penn St.": "Penn State", "Arizona St.": "Arizona State",
    "SE Mo. St.": "SE Missouri St.", "Ga. Southern": "Georgia Southern",
    "Eastern Ky.": "Eastern Kentucky", "Ball St.": "Ball State",
    "Wright St.": "Wright State", "UIW": "Incarnate Word",
    "Colorado St.": "Colorado State", "Michigan St.": "Michigan State",
}
def disp(name):
    return VARIANTS.get(name, name)

errors, notes = [], []
def err(msg): errors.append(msg)
def note(msg): notes.append(msg)

# ---------- parse app.js data ----------
js = APP.read_text(encoding="utf-8")

def js_block(name):
    m = re.search(r"const %s = \{(.*?)\n\};" % name, js, re.S)
    assert m, f"no {name} block in app.js"
    return m.group(1)

def js_literal(block):
    # JS arrays of strings/numbers/booleans -> Python literal; quote bare keys
    block = block.replace("true", "True").replace("false", "False")
    block = re.sub(r"(\n\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r"\1'\2':", block)
    return ast.literal_eval("{" + block + "}")

R1_JS = js_literal(js_block("R1"))
R2_JS = js_literal(js_block("R2"))
S16_JS = js_literal(js_block("S16"))
E8_JS = js_literal(js_block("E8"))

# H2H: parse manually
h2h = {}
for m in re.finditer(r"'([^']+)': \{ w: '([^']+)', pct: ([\d.]+), score: '([^']+)', exact: ([\d.]+) \}", js):
    h2h[m.group(1)] = (m.group(2), float(m.group(3)), m.group(4), float(m.group(5)))

# TITLE_ODDS
todds_m = re.search(r"const TITLE_ODDS = \[(.*?)\];", js, re.S)
TITLE_JS = ast.literal_eval("[" + todds_m.group(1).replace("true", "True").replace("false", "False") + "]")

# ---------- Dec 9, 2026 re-solve (resolve-dec9.json) ----------
# S16/E8, H2H, title odds and region win are checked against the re-solved
# strengths here, NOT the Nov 29 projection (which priced pre-tournament
# pairings that did not advance). derived_matchup/derived_exact replicate
# the app's own method (app.js derivedMatchup/derivedExact).
RESOLVE = json.loads((WS / "volleyball/bracket-app/resolve-dec9.json").read_text(encoding="utf-8"))
NEW_STRENGTH = RESOLVE["new"]
EXACT_CURVE = [
    [50, 21.5], [53.1, 21.6], [54, 21.8], [57.2, 23.5], [60.7, 25.3],
    [64.9, 27.6], [70.9, 30.1], [76, 31.8], [80.6, 32.6], [86.4, 36.5],
    [87.3, 37.9], [88.7, 40.5], [91, 45.3], [94.5, 55.3], [97, 65.9],
    [98.4, 75.1], [99.4, 85.6], [99.9, 95],
]
def derived_exact(pct):
    for i in range(1, len(EXACT_CURVE)):
        if pct <= EXACT_CURVE[i][0]:
            a, b = EXACT_CURVE[i - 1], EXACT_CURVE[i]
            return a[1] + (b[1] - a[1]) * (pct - a[0]) / (b[0] - a[0])
    return 95.0
def derived_matchup(a, b):
    d = NEW_STRENGTH[a] - NEW_STRENGTH[b]
    p = 100 / (1 + math.exp(-d))
    w = a if d >= 0 else b
    pct = max(p, 100 - p)
    score = "3-2" if pct < 53.5 else ("3-1" if pct < 83.5 else "3-0")
    return (w, round(pct, 1), score, round(derived_exact(pct), 1), pct < 65)

# S16 pairings: the ACTUAL Round 2 winners. E8 pairings: the model's S16
# winners (every S16 favorite advances in the model).
DEC9_S16 = {
    "NEB": [("Nebraska", "Texas"), ("Penn State", "Oregon")],
    "PITT": [("Pitt", "Kansas"), ("Florida", "BYU")],
    "UK": [("Kentucky", "Purdue"), ("Wisconsin", "Indiana")],
    "LOU": [("Louisville", "Tennessee"), ("Arizona State", "SMU")],
}
DEC9_E8 = {
    "NEB": [("Nebraska", "Penn State")],
    "PITT": [("Pitt", "Florida")],
    "UK": [("Kentucky", "Wisconsin")],
    "LOU": [("Louisville", "Arizona State")],
}
# R2 upset-fix overrides (Dec 5 commit 5c74414): (region, idx) -> app.js row
R2_OVERRIDES = {
    ("NEB", 3): ("Penn State", "Yale", 88.7, "3-0", 40.5, False),
    ("UK", 1): ("Purdue", "Eastern Kentucky", 88.7, "3-0", 40.4, False),
}

# ---------- parse source: generate.py REGIONALS ----------
sys.path.insert(0, str(WIDGET))
import generate as gen  # noqa: E402
REGIONALS = {name: matches for name, _pos, matches in gen.REGIONALS}
REG_NAME = {"Nebraska Regional": "NEB", "Pittsburgh Regional": "PITT",
            "Kentucky Regional": "UK", "Louisville Regional": "LOU"}

# ---------- parse projection.py ----------
src = (WIDGET / "projection.py").read_text(encoding="utf-8")
tree = ast.parse(src)
assigns = {n.targets[0].id: ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)}
R2_PY, S16_PY, E8_PY = assigns["R2"], assigns["S16"], assigns["E8"]
R1_SC, R2_SC, S16_SC, E8_SC = assigns["R1_SCORES"], assigns["R2_SCORES"], assigns["S16_SCORES"], assigns["E8_SCORES"]
FF_SC = assigns["FF_SCORES"]
REGION_WIN_PY = assigns["REGION_WIN"]

# ---------- parse projection md: every set-score call ----------
md = PROJ_MD.read_text(encoding="utf-8")
# lines like: - Nebraska–FDU: Nebraska 3-0 (exact 98.9%)
CALLS = {}  # (round, winner) -> (loser, score, exact, close)
cur_round = None
for line in md.splitlines():
    hm = re.match(r"## (Round 1|Round 2|Sweet 16|Elite 8|National semifinals|Championship)", line)
    if hm:
        cur_round = {"Round 1": "R1", "Round 2": "R2", "Sweet 16": "S16",
                     "Elite 8": "E8", "National semifinals": "SF", "Championship": "F"}[hm.group(1)]
        continue
    m = re.match(r"- (.+?)–(.+?): (.+?) ([0-9]-[0-9]) [(](?:exact )?([0-9.]+)%[)]( — Close)?", line)
    if m and cur_round:
        a, b, w, score, exact, close = m.group(1), m.group(2), m.group(3), m.group(4), float(m.group(5)), bool(m.group(6))
        loser = b if w == a else a
        CALLS.setdefault(cur_round, []).append((w, loser, score, exact, close))

# title odds from md
todds_md = {}
in_table = False
for line in md.splitlines():
    if line.startswith("| Team | Title %"):
        in_table = True; continue
    if in_table:
        m = re.match(r"\| (.+?) \| ([\d.]+) \|", line)
        if m: todds_md[m.group(1)] = float(m.group(2))
        elif line.strip() == "": break

# ---------- parse preodds md ----------
pre = PRE_MD.read_text(encoding="utf-8")
PRE = {}  # favorite (display name) -> (cal %, fair ML)
for line in pre.splitlines():
    m = re.match(r"\| \d+ \| (.+?) vs (.+?) \| (.+?) \| ([\d.<>≥]+) \| ([\d.<>≥]+) \| ([\d.<>≤-]+) \|", line)
    if m:
        PRE[disp(m.group(3))] = (m.group(5), m.group(6))

# ---------- checks ----------
# 1. R1 matchups + seeds vs REGIONALS, model winner/score/exact vs md calls, cal%/fairML vs preodds
r1_calls = CALLS["R1"]
assert len(r1_calls) == 32, f"md R1 calls: {len(r1_calls)}"
for reg_full, matches in REGIONALS.items():
    rid = REG_NAME[reg_full]
    js_rows = R1_JS[rid]
    assert len(matches) == 8 and len(js_rows) == 8
    for i, ((a, sa, b, _sb), jr) in enumerate(zip(matches, js_rows)):
        # matchup + seed (display names in app.js)
        if jr[0] != disp(a) or jr[2] != disp(b):
            err(f"{rid} R1-{i+1}: matchup app.js {jr[0]} vs {jr[2]} != source {a} vs {b}")
        if jr[1] != sa:
            err(f"{rid} R1-{i+1}: seed app.js {jr[1]} != source {sa} for {a}")
        # model winner/score/exact from md calls: find call whose teams match this matchup
        pair = {disp(a), disp(b)}
        call = next((c for c in r1_calls if {disp(c[0]), disp(c[1])} == pair), None)
        if not call:
            err(f"{rid} R1-{i+1}: no md call for {a} vs {b}"); continue
        w, loser, score, exact, close = call
        if disp(jr[3]) != disp(w): err(f"{rid} R1-{i+1}: model winner app.js {jr[3]} != md {w}")
        if jr[4] != score: err(f"{rid} R1-{i+1}: score app.js {jr[4]} != md {score}")
        if abs(jr[5] - exact) > 0.01: err(f"{rid} R1-{i+1}: exact app.js {jr[5]} != md {exact}")
        if jr[8] != close: err(f"{rid} R1-{i+1}: close flag app.js {jr[8]} != md {close}")
        # cal % + fair ML from preodds (favorite = model winner for R1)
        cal, fair = PRE[disp(w)]
        if jr[6].replace("≥", "").replace("%", "") != cal.replace("≥", "").replace("%", ""):
            err(f"{rid} R1-{i+1}: win% app.js {jr[6]} != preodds cal {cal}")
        if jr[7] != fair:
            err(f"{rid} R1-{i+1}: fairML app.js {jr[7]} != preodds {fair}")
        # score vs R1_SCORES in projection.py
        pscore, pexact = R1_SC[reg_full][i]
        if jr[4] != pscore or abs(jr[5] - pexact) > 0.01:
            err(f"{rid} R1-{i+1}: score/exact vs projection.py {pscore}/{pexact}")

# 2. R2: winner/loser/pct vs projection.py, score/exact/close vs md calls —
# except the two Dec 5 upset-fix rows, checked against R2_OVERRIDES.
# S16/E8 are checked separately against the Dec 9 re-solve (below).
def check_later(table_js, table_py, scores_py, md_round, label, overrides=None):
    calls = CALLS[md_round]
    for reg_full, rows_py in table_py.items():
        rid = REG_NAME[reg_full]
        if isinstance(rows_py, tuple) and isinstance(rows_py[0], str):
            rows_py = [rows_py]
        rows_js = table_js[rid]
        assert len(rows_js) == len(rows_py), f"{rid} {label} count"
        for i, (rp, rj) in enumerate(zip(rows_py, rows_js)):
            if overrides and (rid, i) in overrides:
                exp = overrides[(rid, i)]
                if tuple(rj) != exp:
                    err(f"{rid} {label}-{i+1}: app.js {tuple(rj)} != upset-fix override {exp}")
                continue
            w_py, ws, l_py, ls, pct_py = rp
            w_js, l_js, pct_js, score_js, exact_js, close_js = rj
            if disp(w_js) != disp(w_py) or disp(l_js) != disp(l_py):
                err(f"{rid} {label}-{i+1}: teams app.js {w_js}/{l_js} != py {w_py}/{l_py}")
            if abs(pct_js - pct_py) > 0.01:
                err(f"{rid} {label}-{i+1}: win% app.js {pct_js} != py {pct_py}")
            pair = {disp(w_py), disp(l_py)}
            call = next((c for c in calls if {disp(c[0]), disp(c[1])} == pair), None)
            if not call:
                err(f"{rid} {label}-{i+1}: no md call for {w_py} vs {l_py}"); continue
            w, loser, score, exact, close = call
            if disp(w_js) != disp(w): err(f"{rid} {label}-{i+1}: winner app.js {w_js} != md {w}")
            if score_js != score: err(f"{rid} {label}-{i+1}: score app.js {score_js} != md {score}")
            if abs(exact_js - exact) > 0.01: err(f"{rid} {label}-{i+1}: exact app.js {exact_js} != md {exact}")
            if close_js != close: err(f"{rid} {label}-{i+1}: close app.js {close_js} != md {close}")
            pscore, pexact = scores_py[reg_full][i] if isinstance(scores_py[reg_full], list) else scores_py[reg_full]
            if score_js != pscore or abs(exact_js - pexact) > 0.01:
                err(f"{rid} {label}-{i+1}: score/exact vs projection.py {pscore}/{pexact}")

check_later(R2_JS, R2_PY, R2_SC, "R2", "R2", overrides=R2_OVERRIDES)

# 2b. S16/E8: re-derived from the Dec 9 strengths (pairings + win % +
# set score + exact % + close flag). The Nov 29 projection priced
# Minnesota/Vanderbilt pairings that did not happen, so it is not the
# source of truth here.
def check_dec9(table_js, pairs, label):
    for rid, plist in pairs.items():
        rows_js = table_js[rid]
        assert len(rows_js) == len(plist), f"{rid} {label} count"
        for i, (a, b) in enumerate(plist):
            w, pct, score, exact, close = derived_matchup(a, b)
            loser = b if w == a else a
            rj = tuple(rows_js[i])
            exp = (w, loser, pct, score, exact, close)
            if rj != exp:
                err(f"{rid} {label}-{i+1}: app.js {rj} != Dec 9 derived {exp}")

check_dec9(S16_JS, DEC9_S16, "S16")
check_dec9(E8_JS, DEC9_E8, "E8")

# 3. H2H vs the Dec 9 re-solve: re-derived from the new strengths.
# (The Nov 29 md semi/final calls — Nebraska 76.0 over Louisville,
# 64.9 over Pitt, Louisville 54.9 over Kentucky — are superseded.)
ff_expect = {}
for key in ("Louisville|Nebraska", "Nebraska|Pitt", "Kentucky|Louisville"):
    a, b = key.split("|")
    w, pct, score, exact, _close = derived_matchup(a, b)
    ff_expect[key] = (w, pct, score, exact)
for key, (w, pct, score, exact) in ff_expect.items():
    got = h2h.get(key)
    if not got:
        err(f"H2H missing {key}"); continue
    if got != (w, pct, score, exact):
        err(f"H2H {key}: app.js {got} != Dec 9 derived {(w, pct, score, exact)}")
sf_calls = CALLS["SF"]
assert len(sf_calls) == 2, f"md SF calls: {len(sf_calls)}"
f_calls = CALLS["F"]
assert len(f_calls) == 1, f"md F calls: {len(f_calls)}"
# (No md-consistency check here: the md SF/F calls are the Nov 29 numbers,
# superseded by the Dec 9 re-solve above.)

# 4. Title odds: exactly the Dec 9 enumeration, 1-decimal, teams rounding
# to 0.0% omitted (Indiana 0.04, Texas 0.02, Oregon 0.01).
title_expect = {t: round(v, 1) for t, v in RESOLVE["title"].items() if round(v, 1) > 0}
if dict(TITLE_JS) != title_expect:
    for name, pct in TITLE_JS:
        exp = title_expect.get(name)
        if exp is None:
            err(f"title odds: {name} not in Dec 9 resolve")
        elif abs(pct - exp) > 0.01:
            err(f"title odds {name}: app.js {pct} != Dec 9 resolve {exp}")
    for name in title_expect:
        if name not in dict(TITLE_JS):
            err(f"title odds: {name} missing from app.js (Dec 9 resolve {title_expect[name]})")

# 5. Region win % vs the Dec 9 enumeration (resolve-dec9.json).
for reg_full, rid in REG_NAME.items():
    m = re.search(r"REGION_WIN = \{[^}]*" + rid + r": \['([^']+)', ([\d.]+)\]", js)
    if not m:
        err(f"REGION_WIN missing {rid} in app.js"); continue
    cands = DEC9_S16[rid][0] + DEC9_S16[rid][1]
    champ = max(cands, key=lambda t: RESOLVE["region"][t])
    exp_pct = round(RESOLVE["region"][champ], 1)
    if disp(m.group(1)) != disp(champ) or abs(float(m.group(2)) - exp_pct) > 0.01:
        err(f"REGION_WIN {rid}: app.js {m.group(1)}/{m.group(2)} != Dec 9 resolve {champ}/{exp_pct}")

# 6. Counts
total = sum(len(v) for v in R1_JS.values()) + sum(len(v) for v in R2_JS.values()) \
    + sum(len(v) for v in S16_JS.values()) + sum(len(v) for v in E8_JS.values()) + 3
note(f"total matches in app data: {total} (expect 63)")
if total != 63:
    err(f"total match count {total} != 63")

# 7. SCHEDULE coverage: every match id has a date/time entry, and every
# R1/R2 entry has a real (non-null) clock time. Later rounds may be TBD.
sched_m = re.search(r"const SCHEDULE = \{(.*?)\n\};", js, re.S)
assert sched_m, "no SCHEDULE block in app.js"
sched = {}
for m in re.finditer(r"'([^']+)': \['([^']+)', ('[^']+'|null)\]", sched_m.group(1)):
    sched[m.group(1)] = (m.group(2), None if m.group(3) == "null" else m.group(3)[1:-1])
all_ids = []
for rid in ("NEB", "PITT", "UK", "LOU"):
    all_ids += [f"{rid}-R1-{i}" for i in range(8)]
    all_ids += [f"{rid}-R2-{i}" for i in range(4)]
    all_ids += [f"{rid}-S16-{i}" for i in range(2)]
    all_ids.append(f"{rid}-E8-0")
all_ids += ["SF1", "SF2", "F"]
note(f"SCHEDULE entries: {len(sched)} (expect 63)")
if len(sched) != 63:
    err(f"SCHEDULE has {len(sched)} entries != 63")
for mid in all_ids:
    if mid not in sched:
        err(f"SCHEDULE missing {mid}")
    elif ("-R1-" in mid or "-R2-" in mid) and sched[mid][1] is None:
        err(f"SCHEDULE {mid}: R1/R2 entry has no clock time")

print("NOTES:")
for n in notes: print(" -", n)
if errors:
    print(f"\n{len(errors)} MISMATCHES:")
    for e in errors: print(" ✗", e)
    sys.exit(1)
print("\nALL DATA CHECKS PASSED")
