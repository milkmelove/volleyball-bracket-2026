#!/usr/bin/env python3
"""Re-solve NCAA WVB TEAM_STRENGTH off Dec 9 DraftKings Sweet 16 lines.
Method: ridge-regularized least squares on logits.
  - Each DK moneyline pair -> no-vig win prob -> target logit d = log(p/(1-p)).
  - Minimize sum_matches ( (s_F - s_U - d)^2 ) + LAM * sum_teams (s - prior)^2.
  - LAM = 1.0: each new line pulls its two teams with weight equal to the
    prior's unit weight (an isolated pair closes 2/3 of the gap to market).
  - Teams in the one unpriced match (Nebraska, Texas) stay exactly at prior.
  - Neutral-site strengths throughout; no home-court adjustment, matching
    the app's existing method.
Title/region probs: EXACT enumeration of all 2^15 paths through
S16 -> E8 -> SF (NEB-reg vs LOU-reg, UK-reg vs PITT-reg) -> Final,
win prob per match = logistic(strength difference).
"""
import json, math
from itertools import product

LAM = 1.0

PRIOR = {
    'Nebraska': 4.0329, 'Pitt': 3.4182, 'Louisville': 2.8802, 'Kentucky': 2.6836,
    'Florida': 2.2710, 'BYU': 2.2270, 'Wisconsin': 2.0995, 'Arizona State': 2.0566,
    'Tennessee': 1.9108, 'SMU': 1.8963, 'Purdue': 1.5850, 'Kansas': 1.3663,
    'Indiana': 0.8149, 'Penn State': 0.6234, 'Texas': 0.5568, 'Oregon': 0.5193,
}

# (favorite, fav_price, underdog, dog_price) — DraftKings via BettingView NJ,
# fetched Dec 9 2026 ~22:05-22:08 UTC (17:05-17:08 ET).
LINES = [
    ('Arizona State', -154, 'SMU', +120),
    ('Louisville', -500, 'Tennessee', +340),
    ('Pitt', -1754, 'Kansas', +850),
    ('Florida', -160, 'BYU', +124),
    ('Wisconsin', -345, 'Indiana', +250),
    ('Kentucky', -917, 'Purdue', +550),
    ('Penn State', -230, 'Oregon', +175),
]

def implied(price):
    return abs(price) / (abs(price) + 100) if price < 0 else 100 / (price + 100)

def logit(p):
    return math.log(p / (1 - p))

# --- target logits ---
targets = []
print("=== Market inputs (DraftKings, no-vig) ===")
for fav, fp, dog, dp in LINES:
    pf = implied(fp) / (implied(fp) + implied(dp))
    d = logit(pf)
    prior_diff = PRIOR[fav] - PRIOR[dog]
    targets.append((fav, dog, pf, d, prior_diff))
    print(f"{fav} {fp} vs {dog} {dp}: no-vig fav {pf*100:.2f}%  target logit {d:.4f}  prior diff {prior_diff:.4f}  gap {d-prior_diff:+.4f}")

# --- ridge solve: (A^T A + LAM I) s = A^T d + LAM prior ---
teams = list(PRIOR.keys())
idx = {t: i for i, t in enumerate(teams)}
n = len(teams)
# Build normal equations
M = [[0.0] * n for _ in range(n)]
b = [0.0] * n
for i in range(n):
    M[i][i] = LAM
    b[i] = LAM * PRIOR[teams[i]]
for fav, dog, pf, d, _ in targets:
    i, j = idx[fav], idx[dog]
    M[i][i] += 1; M[j][j] += 1; M[i][j] -= 1; M[j][i] -= 1
    b[i] += d; b[j] -= d
# Gaussian elimination
A = [row[:] + [b[k]] for k, row in enumerate(M)]
for col in range(n):
    piv = max(range(col, n), key=lambda r: abs(A[r][col]))
    A[col], A[piv] = A[piv], A[col]
    pv = A[col][col]
    A[col] = [x / pv for x in A[col]]
    for r in range(n):
        if r != col and A[r][col] != 0:
            f = A[r][col]
            A[r] = [x - f * y for x, y in zip(A[r], A[col])]
new = {teams[i]: A[i][n] for i in range(n)}

# --- verify: normal-equation residual ---
maxres = 0.0
for i in range(n):
    lhs = sum(M[i][j] * new[teams[j]] for j in range(n))
    maxres = max(maxres, abs(lhs - b[i]))
print(f"\nRidge solve (LAM={LAM}) max normal-eq residual: {maxres:.2e}")

print("\n=== New TEAM_STRENGTH ===")
old_rank = {t: r + 1 for r, t in enumerate(sorted(PRIOR, key=lambda t: -PRIOR[t]))}
new_sorted = sorted(new, key=lambda t: -new[t])
for r, t in enumerate(new_sorted, 1):
    print(f"{r:2d} (was {old_rank[t]:2d})  {t:14s} {new[t]:+.4f}  (prior {PRIOR[t]:+.4f}, move {new[t]-PRIOR[t]:+.4f})")

# --- exact bracket enumeration ---
def wp(a, b):
    return 1.0 / (1.0 + math.exp(-(new[a] - new[b])))

S16 = {
    'NEB': [('Nebraska', 'Texas'), ('Penn State', 'Oregon')],
    'PITT': [('Pitt', 'Kansas'), ('Florida', 'BYU')],
    'UK': [('Kentucky', 'Purdue'), ('Wisconsin', 'Indiana')],
    'LOU': [('Louisville', 'Tennessee'), ('Arizona State', 'SMU')],
}
title = {t: 0.0 for t in teams}
region = {t: 0.0 for t in teams}
# per-match win probs for display strings
e8_ky = 0.0  # P(Kentucky wins E8 | reaches it) — computed as region/S16 below
s16_ky = wp('Kentucky', 'Purdue')
for bits in product([0, 1], repeat=15):
    p = 1.0
    w = {}
    k = 0
    for reg, pairs in S16.items():
        rw = []
        for (a, c) in pairs:
            pa = wp(a, c)
            win_a = bits[k] == 1
            k += 1
            p *= pa if win_a else (1 - pa)
            rw.append(a if win_a else c)
        w[reg] = rw
    # E8: w[reg][0] vs w[reg][1]
    ew = {}
    for reg in S16:
        a, c = w[reg]
        pa = wp(a, c)
        win_a = bits[k] == 1
        k += 1
        p *= pa if win_a else (1 - pa)
        ew[reg] = a if win_a else c
    # NOTE: region probs must be accumulated AFTER the full path prob p is
    # known (SF + final factors included); accumulating mid-loop overcounts
    # by 2^(remaining unweighted bits).
    # SF1 NEB vs LOU, SF2 UK vs PITT
    sf = {}
    for name, (ra, rb) in [('SF1', ('NEB', 'LOU')), ('SF2', ('UK', 'PITT'))]:
        a, c = ew[ra], ew[rb]
        pa = wp(a, c)
        win_a = bits[k] == 1
        k += 1
        p *= pa if win_a else (1 - pa)
        sf[name] = a if win_a else c
    a, c = sf['SF1'], sf['SF2']
    pa = wp(a, c)
    win_a = bits[k] == 1
    k += 1
    p *= pa if win_a else (1 - pa)
    champ = a if win_a else c
    title[champ] += p
    for reg in S16:
        region[ew[reg]] += p

print("\n=== TITLE_ODDS (exact enumeration, new strengths) ===")
tot = 0.0
for t in sorted(title, key=lambda t: -title[t]):
    print(f"{t:14s} {title[t]*100:6.2f}%")
    tot += title[t]
print(f"SUM: {tot*100:.4f}%")

print("\n=== REGION_WIN (exact enumeration) ===")
for reg in ['NEB', 'PITT', 'UK', 'LOU']:
    best = max(S16[reg][0] + S16[reg][1], key=lambda t: region[t])
    cands = sorted(set(S16[reg][0] + S16[reg][1]), key=lambda t: -region[t])
    print(f"{reg}: " + ", ".join(f"{t} {region[t]*100:.1f}%" for t in cands))

# display-string helpers
print("\n=== Display helpers ===")
print(f"Nebraska title: {title['Nebraska']*100:.1f}%")
print(f"Nebraska beats Pitt in final: {wp('Nebraska','Pitt')*100:.1f}%")
print(f"Nebraska beats Louisville in SF: {wp('Nebraska','Louisville')*100:.1f}%")
print(f"Kentucky wins S16: {s16_ky*100:.1f}% ; Kentucky region-win: {region['Kentucky']*100:.1f}% ; Kentucky E8 win prob: {region['Kentucky']/s16_ky*100:.1f}%")
print(f"Wisconsin region-win: {region['Wisconsin']*100:.1f}%")
print(f"Pitt region-win: {region['Pitt']*100:.1f}%")
non1 = sorted([t for t in teams if t not in ('Nebraska','Pitt','Kentucky','Louisville')],
              key=lambda t: -region[t])
print("Top non-1-seed region-win: " + ", ".join(f"{t} {region[t]*100:.1f}%" for t in non1[:3]))

json.dump({'new': new, 'title': {t: title[t]*100 for t in title},
           'region': {t: region[t]*100 for t in region}},
          open('/home/hatch/workspace/volleyball/bracket-app/resolve-dec9.json', 'w'), indent=1)
print("\nWrote /home/hatch/workspace/volleyball/bracket-app/resolve-dec9.json")
