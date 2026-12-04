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
Name mapping: app.js uses bracket display names; source files use projection names.
"""
import ast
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

# 2. R2/S16/E8: winner/loser/pct vs projection.py, score/exact/close vs md calls
def check_later(table_js, table_py, scores_py, md_round, label):
    calls = CALLS[md_round]
    for reg_full, rows_py in table_py.items():
        rid = REG_NAME[reg_full]
        if isinstance(rows_py, tuple) and isinstance(rows_py[0], str):
            rows_py = [rows_py]
        rows_js = table_js[rid]
        assert len(rows_js) == len(rows_py), f"{rid} {label} count"
        for i, (rp, rj) in enumerate(zip(rows_py, rows_js)):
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

check_later(R2_JS, R2_PY, R2_SC, "R2", "R2")
check_later(S16_JS, S16_PY, S16_SC, "S16", "S16")
check_later(E8_JS, E8_PY, E8_SC, "E8", "E8")

# 3. H2H vs md semis/final + projection.py ff_match pcts
# md semis: Nebraska–Pittsburgh Nebraska 3-1 (27.6); Kentucky–Louisville Louisville 3-1 (22.3)
# md final: Nebraska–Louisville Nebraska 3-1 (31.8)
# projection.py ff_match pcts: Nebraska 64.9 over Pitt, Louisville 54.9 over Kentucky, Nebraska 76.0 over Louisville
ff_expect = {
    "Louisville|Nebraska": ("Nebraska", 76.0, "3-1", 31.8),
    "Nebraska|Pitt": ("Nebraska", 64.9, "3-1", 27.6),
    "Kentucky|Louisville": ("Louisville", 54.9, "3-1", 22.3),
}
for key, (w, pct, score, exact) in ff_expect.items():
    got = h2h.get(key)
    if not got:
        err(f"H2H missing {key}"); continue
    if got != (w, pct, score, exact):
        err(f"H2H {key}: app.js {got} != expected {(w, pct, score, exact)}")
sf_calls = CALLS["SF"]
assert len(sf_calls) == 2, f"md SF calls: {len(sf_calls)}"
f_calls = CALLS["F"]
assert len(f_calls) == 1, f"md F calls: {len(f_calls)}"
# verify md semi/final calls match the H2H numbers (cross-check the source itself)
for w, loser, score, exact, close in sf_calls + f_calls:
    key = "|".join(sorted([disp(w), disp(loser)]))
    h = h2h.get(key)
    if h and (h[0] != disp(w) or h[2] != score or abs(h[3] - exact) > 0.01):
        err(f"H2H {key} inconsistent with md call {w} {score} ({exact})")

# 4. Title odds: top 4 are the Dec 1 corrected run (correct semifinal pairing),
# the rest vs the Nov 29 md table.
CORRECTED_TOP4 = {"Nebraska": 60.2, "Pitt": 20.7, "Louisville": 7.4, "Kentucky": 6.7}
for name, pct in TITLE_JS:
    if name in CORRECTED_TOP4:
        if abs(pct - CORRECTED_TOP4[name]) > 0.01:
            err(f"title odds {name}: app.js {pct} != Dec 1 corrected {CORRECTED_TOP4[name]}")
        continue
    md_pct = next((v for k, v in todds_md.items() if disp(k) == disp(name)), None)
    if md_pct is None:
        err(f"title odds: {name} not in md table"); continue
    if abs(pct - md_pct) > 0.01:
        err(f"title odds {name}: app.js {pct} != md {md_pct}")

# 5. Region win % vs projection.py
for reg_full, (champ, pct) in REGION_WIN_PY.items():
    rid = REG_NAME[reg_full]
    m = re.search(r"REGION_WIN = \{[^}]*" + rid + r": \['([^']+)', ([\d.]+)\]", js)
    if not m:
        err(f"REGION_WIN missing {rid} in app.js"); continue
    if disp(m.group(1)) != disp(champ) or abs(float(m.group(2)) - pct) > 0.01:
        err(f"REGION_WIN {rid}: app.js {m.group(1)}/{m.group(2)} != py {champ}/{pct}")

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
