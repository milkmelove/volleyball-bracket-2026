/* 2026 NCAA DI Women's Volleyball — interactive bracket app
 * Data: ncaa-bracket-projection-2026-11-29.md + ncaa-r1-preodds-2026-11-29.md
 * (Volleyball Ratings project, refit through Sat Nov 28 finals).
 * Semifinal pairing uses the REAL bracket: Nebraska-reg vs Louisville-reg,
 * Kentucky-reg vs Pitt-reg (the projection file assumed the other pairing).
 * SF/final win % are the model's head-to-head numbers for that exact matchup.
 * Strengths re-solved Dec 9, 2026 off DraftKings Sweet 16 moneylines
 * (BettingView NJ; 7 of 8 priced — Nebraska-Texas had no line yet, so
 * Nebraska/Texas stay at pre-tournament strengths), ridge-regularized
 * (lambda=1.0) to the Nov 29 strengths. Title/region odds by exact
 * bracket enumeration from the new strengths (see resolve-dec9.py).
 */
'use strict';

/* ---------- data ---------- */
/* R1 rows: [seeded team, seed, opponent, model winner, set score, exact %, win % text, fair ML, close] */
const R1 = {
  NEB: [
    ['Nebraska', 1, 'FDU', 'Nebraska', '3-0', 98.9, '≥99.5%', '≤-10000', false],
    ['Miami (FL)', 8, 'South Dakota St.', 'Miami (FL)', '3-1', 30.1, '70.9%', '-244', false],
    ['Texas', 5, 'Pepperdine', 'Texas', '3-1', 31.7, '75.4%', '-306', true],
    ['TCU', 4, 'Towson', 'TCU', '3-0', 56.0, '94.7%', '-1800', false],
    ['Oregon', 3, 'Cal Poly', 'Oregon', '3-1', 29.3, '68.7%', '-219', false],
    ['Missouri', 6, 'Hawaii', 'Missouri', '3-2', 21.6, '52.8%', '-112', true],
    ['Western Kentucky', 7, 'Yale', 'Western Kentucky', '3-1', 28.8, '67.6%', '-209', false],
    ['Penn State', 2, 'Fairfield', 'Penn State', '3-0', 75.1, '98.4%', '-6117', false],
  ],
  PITT: [
    ['Pitt', 1, 'Coppin St.', 'Pitt', '3-0', 98.9, '≥99.5%', '≤-10000', false],
    ['Michigan State', 8, 'Dayton', 'Michigan State', '3-1', 30.2, '71.0%', '-245', false],
    ['Minnesota', 5, 'Georgia', 'Minnesota', '3-1', 32.3, '78.0%', '-355', true],
    ['Kansas', 4, 'Tulsa', 'Kansas', '3-0', 36.5, '86.4%', '-638', true],
    ['BYU', 3, 'Utah Tech', 'BYU', '3-0', 61.6, '96.1%', '-2484', false],
    ['Texas A&M', 6, 'LMU', 'Texas A&M', '3-0', 39.8, '88.4%', '-758', true],
    ['Stanford', 7, 'Georgia Southern', 'Stanford', '3-1', 31.8, '75.7%', '-312', true],
    ['Florida', 2, 'Florida A&M', 'Florida', '3-0', 98.6, '≥99.5%', '≤-10000', false],
  ],
  UK: [
    ['Kentucky', 1, 'Furman', 'Kentucky', '3-0', 98.5, '≥99.5%', '≤-10000', false],
    ['Washington', 8, 'Toledo', 'Washington', '3-1', 31.8, '75.8%', '-314', true],
    ['Baylor', 5, 'Eastern Kentucky', 'Baylor', '3-1', 31.5, '74.9%', '-299', false],
    ['Purdue', 4, 'American', 'Purdue', '3-0', 59.2, '95.6%', '-2151', false],
    ['Vanderbilt', 3, 'Belmont', 'Vanderbilt', '3-0', 61.1, '96.0%', '-2402', false],
    ['Indiana', 6, 'Lipscomb', 'Indiana', '3-0', 45.3, '91.0%', '-1012', false],
    ['Creighton', 7, 'Ball State', 'Creighton', '3-1', 29.3, '68.8%', '-220', false],
    ['Wisconsin', 2, 'New Hampshire', 'Wisconsin', '3-0', 97.8, '≥99.5%', '≤-10000', false],
  ],
  LOU: [
    ['Louisville', 1, 'SE Missouri St.', 'Louisville', '3-0', 89.7, '≥99.5%', '≤-10000', false],
    ['Marquette', 8, 'Bowling Green', 'Marquette', '3-1', 31.6, '75.2%', '-303', true],
    ['North Carolina', 5, 'Wright State', 'North Carolina', '3-1', 32.4, '78.4%', '-363', true],
    ['Tennessee', 4, 'Winthrop', 'Tennessee', '3-0', 84.4, '99.3%', '≤-10000', false],
    ['Arizona State', 3, 'San Diego', 'Arizona State', '3-1', 32.6, '79.9%', '-397', true],
    ['UCLA', 6, 'Colorado State', 'UCLA', '3-2', 21.5, '51.2%', '-105', true],
    ['Illinois', 7, 'Colorado', 'Illinois', '3-1', 25.7, '61.5%', '-160', true],
    ['SMU', 2, 'Incarnate Word', 'SMU', '3-0', 85.6, '99.4%', '≤-10000', false],
  ],
};

/* Later-round model picks: [winner, loser, win %, set score, exact %, close]
 * R2 rows are the Nov 29 projection file, except the two Dec 5 upset fixes
 * (Penn State/Yale, Purdue/EKU — actual R2 pairings after the upsets).
 * S16/E8 rows were refreshed Dec 9, 2026: pairings are the ACTUAL Round 2
 * winners (Kansas beat Minnesota; Indiana beat Vanderbilt) and win % /
 * set score / exact % are derived from the re-solved Dec 9 strengths via
 * derivedMatchup/derivedExact (see resolve-dec9.py). Nebraska-Texas is
 * unchanged — no DraftKings line existed, so both stay at prior strengths.
 * Verify with python3 verify_data.py (Dec 9 source of truth). */
const R2 = {
  NEB: [
    ['Nebraska', 'Miami (FL)', 99.4, '3-0', 85.6, false],
    ['Texas', 'TCU', 60.7, '3-1', 25.3, true],
    ['Oregon', 'Missouri', 66.6, '3-1', 28.3, false],
    ['Penn State', 'Yale', 88.7, '3-0', 40.5, false],
  ],
  PITT: [
    ['Pitt', 'Michigan State', 95.1, '3-0', 57.5, false],
    ['Minnesota', 'Kansas', 53.1, '3-2', 21.6, true],
    ['BYU', 'Texas A&M', 67.5, '3-1', 28.8, false],
    ['Florida', 'Stanford', 73.6, '3-1', 31.1, false],
  ],
  UK: [
    ['Kentucky', 'Washington', 90.1, '3-0', 43.4, false],
    ['Purdue', 'Eastern Kentucky', 88.7, '3-0', 40.4, false],
    ['Vanderbilt', 'Indiana', 57.2, '3-1', 23.5, true],
    ['Wisconsin', 'Creighton', 80.6, '3-1', 32.6, true],
  ],
  LOU: [
    ['Louisville', 'Marquette', 94.5, '3-0', 55.3, false],
    ['Tennessee', 'North Carolina', 73.2, '3-1', 31.0, false],
    ['Arizona State', 'UCLA', 76.6, '3-1', 32.0, true],
    ['SMU', 'Illinois', 73.3, '3-1', 31.0, false],
  ],
};
const S16 = {
  NEB: [
    ['Nebraska', 'Texas', 97.0, '3-0', 65.9, false],
    ['Penn State', 'Oregon', 61.5, '3-1', 25.7, true],
  ],
  PITT: [
    ['Pitt', 'Kansas', 89.5, '3-0', 42.3, false],
    ['Florida', 'BYU', 55.7, '3-1', 22.7, true],
  ],
  UK: [
    ['Kentucky', 'Purdue', 82.4, '3-1', 33.8, false],
    ['Wisconsin', 'Indiana', 74.9, '3-1', 31.4, false],
  ],
  LOU: [
    ['Louisville', 'Tennessee', 76.7, '3-1', 31.9, false],
    ['Arizona State', 'SMU', 56.1, '3-1', 22.9, true],
  ],
};
const E8 = {
  NEB: [['Nebraska', 'Penn State', 96.2, '3-0', 62.4, false]],
  PITT: [['Pitt', 'Florida', 75.1, '3-1', 31.5, false]],
  UK: [['Kentucky', 'Wisconsin', 71.2, '3-1', 30.2, false]],
  LOU: [['Louisville', 'Arizona State', 70.9, '3-1', 30.1, false]],
};

/* Head-to-head model numbers for the Final Four (round-independent,
 * neutral-site). Re-solved Dec 9, 2026 from the new TEAM_STRENGTH via the
 * same logistic + exact-curve method (see derivedMatchup/derivedExact).
 * Old projection-file values: Louisville|Nebraska 76.0% 3-1 exact 31.8;
 * Nebraska|Pitt 64.9% 3-1 exact 27.6; Kentucky|Louisville 54.9% 3-1
 * exact 22.3. Used for the Final Four, where the real pairing differs
 * from the pairing the file assumed. */
const H2H = {
  'Louisville|Nebraska': { w: 'Nebraska', pct: 73.9, score: '3-1', exact: 31.1 },
  'Nebraska|Pitt': { w: 'Nebraska', pct: 63.8, score: '3-1', exact: 27.0 },
  'Kentucky|Louisville': { w: 'Louisville', pct: 52.1, score: '3-2', exact: 21.6 },
};

/* Team strengths: re-solved Dec 9, 2026 off the 7 priced DraftKings Sweet 16
 * moneylines (BettingView NJ), ridge-regularized (lambda=1.0) to the Nov 29
 * strengths below (kept here as the prior). Method: each moneyline pair ->
 * no-vig win % -> target logit; minimize squared logit error + lambda *
 * squared movement from prior. Nebraska-Texas had no DraftKings line yet,
 * so Nebraska/Texas are unchanged. Neutral-site strengths, no home-court
 * adjustment, matching the original method. See resolve-dec9.py.
 * PRIOR (Nov 29): Nebraska 4.0329, Pitt 3.4182, Louisville 2.8802,
 * Kentucky 2.6836, Florida 2.2710, BYU 2.2270, Wisconsin 2.0995,
 * Arizona State 2.0566, Tennessee 1.9108, SMU 1.8963, Purdue 1.5850,
 * Kansas 1.3663, Indiana 0.8149, Penn State 0.6234, Texas 0.5568,
 * Oregon 0.5193 (all other teams unchanged from the Nov 29 solve). */
const TEAM_STRENGTH = {
  'Nebraska': 4.0329, 'Pitt': 3.4662, 'Louisville': 2.9902, 'Kentucky': 2.9068,
  'Florida': 2.3633, 'BYU': 2.1347, 'Wisconsin': 2.0040, 'Arizona State': 2.0992,
  'Tennessee': 1.8008, 'SMU': 1.8537, 'Purdue': 1.3618, 'Texas A&M': 1.4961,
  'Minnesota': 1.4905, 'Kansas': 1.3183, 'Stanford': 1.2457, 'Vanderbilt': 1.1049,
  'North Carolina': 0.9060, 'Illinois': 0.8864, 'UCLA': 0.8707, 'Colorado State': 0.8227,
  'Indiana': 0.9104, 'San Diego': 0.6765, 'Creighton': 0.6753, 'Penn State': 0.8056,
  'Baylor': 0.6178, 'Texas': 0.5568, 'Oregon': 0.3371, 'Washington': 0.4752,
  'Michigan State': 0.4525, 'Colorado': 0.4180, 'Georgia': 0.2248, 'TCU': 0.1221,
  'Georgia Southern': 0.1094, 'Marquette': 0.0363, 'Ball State': -0.1155, 'Missouri': -0.1709,
  'Cal Poly': -0.2668, 'Hawaii': -0.2830, 'Wright State': -0.3831, 'Dayton': -0.4428,
  'Eastern Kentucky': -0.4755, 'Tulsa': -0.4826, 'LMU': -0.5347, 'Pepperdine': -0.5633,
  'Toledo': -0.6666, 'Western Kentucky': -0.7016, 'Utah Tech': -0.9774, 'Bowling Green': -1.0730,
  'Miami (FL)': -1.0771, 'FDU': -1.2604, 'Yale': -1.4371, 'American': -1.4936,
  'Lipscomb': -1.4988, 'Coppin St.': -1.8751, 'South Dakota St.': -1.9676, 'Belmont': -2.0732,
  'SE Missouri St.': -2.4131, 'Furman': -2.6097, 'Towson': -2.7609, 'Florida A&M': -3.0223,
  'Winthrop': -3.0440, 'New Hampshire': -3.1938, 'Incarnate Word': -3.2137, 'Fairfield': -3.4957,
};

/* Exact-score % as a function of win %, interpolated from the priced
 * matchups (their exact % is a smooth function of win %). */
const EXACT_CURVE = [
  [50, 21.5], [53.1, 21.6], [54, 21.8], [57.2, 23.5], [60.7, 25.3],
  [64.9, 27.6], [70.9, 30.1], [76, 31.8], [80.6, 32.6], [86.4, 36.5],
  [87.3, 37.9], [88.7, 40.5], [91, 45.3], [94.5, 55.3], [97, 65.9],
  [98.4, 75.1], [99.4, 85.6], [99.9, 95],
];
function derivedExact(pct) {
  for (let i = 1; i < EXACT_CURVE.length; i++) {
    if (pct <= EXACT_CURVE[i][0]) {
      const a = EXACT_CURVE[i - 1], b = EXACT_CURVE[i];
      return a[1] + (b[1] - a[1]) * (pct - a[0]) / (b[0] - a[0]);
    }
  }
  return 95;
}
function derivedMatchup(parts) {
  const a = TEAM_STRENGTH[parts[0]], b = TEAM_STRENGTH[parts[1]];
  if (a == null || b == null) return null;
  const diff = a - b;
  const pctA = 100 / (1 + Math.exp(-diff));
  const w = diff >= 0 ? parts[0] : parts[1];
  const pct = Math.max(pctA, 100 - pctA);
  const score = pct < 53.5 ? '3-2' : (pct < 83.5 ? '3-1' : '3-0');
  return { w: w, pct: pct.toFixed(1) + '%', pctNum: pct, score: score,
    exact: derivedExact(pct), close: pct < 65, derived: true };
}

const REGIONS = [
  { id: 'NEB', name: 'Nebraska', full: 'Nebraska Regional', pos: 'Top Left', host: 'Lincoln, Neb.', overall: 1, record: '31-0' },
  { id: 'PITT', name: 'Pittsburgh', full: 'Pittsburgh Regional', pos: '', host: 'Pittsburgh, Pa.', overall: 2, record: '29-1' },
  { id: 'UK', name: 'Kentucky', full: 'Kentucky Regional', pos: '', host: 'Lexington, Ky.', overall: 3, record: '23-5' },
  { id: 'LOU', name: 'Louisville', full: 'Louisville Regional', pos: 'Bottom Left', host: 'Louisville, Ky.', overall: 4, record: '28-4' },
];

/* Title odds, re-solved Dec 9, 2026: exact bracket enumeration from the new
 * strengths (all 2^15 paths; SF Nebraska-reg vs Louisville-reg, Kentucky-reg
 * vs Pitt-reg; neutral-site, no home adjustment). Indiana 0.04%, Texas 0.02%,
 * Oregon 0.01% round to 0.0% and are omitted. Old values (Dec 1/Nov 29):
 * Nebraska 60.2, Pitt 20.7, Louisville 7.4, Kentucky 6.7, Wisconsin 2.0,
 * Arizona State 0.7, Florida 0.7, SMU 0.6, BYU 0.5, Tennessee 0.5. */
const TITLE_ODDS = [
  ['Nebraska', 54.7], ['Pitt', 21.6], ['Kentucky', 9.2], ['Louisville', 8.3],
  ['Florida', 1.8], ['Wisconsin', 1.3], ['Arizona State', 1.0], ['BYU', 0.9],
  ['SMU', 0.5], ['Tennessee', 0.4], ['Purdue', 0.1], ['Kansas', 0.1],
  ['Penn State', 0.1],
];
const REGION_WIN = { NEB: ['Nebraska', 93.8], PITT: ['Pitt', 68.8], UK: ['Kentucky', 62.1], LOU: ['Louisville', 56.0] };

/* Official results, verified against the source (ESPN/NCAA scoreboard).
 * Key: match id (e.g. 'NEB-R1-0'). Value: { w: winner, score: '3-1' }.
 * Round-agnostic — R2/S16/E8/SF/F use the same shape. Empty until games finish.
 * Refresh after each round with tools/update-results.mjs. Official results
 * lock the bracket and grade the model; the Reset button only clears YOUR
 * picks/results (localStorage), never these. */
const RESULTS = {
  'NEB-R1-0': { w: 'Nebraska', score: '3-0' },
  'NEB-R1-1': { w: 'Miami (FL)', score: '3-0' },
  'NEB-R1-2': { w: 'Texas', score: '3-0' },
  'NEB-R1-3': { w: 'TCU', score: '3-0' },
  'NEB-R1-4': { w: 'Oregon', score: '3-1' },
  'NEB-R1-5': { w: 'Missouri', score: '3-0' },
  'NEB-R1-6': { w: 'Yale', score: '3-1' },
  'NEB-R1-7': { w: 'Penn State', score: '3-1' },
  'PITT-R1-0': { w: 'Pitt', score: '3-0' },
  'PITT-R1-1': { w: 'Michigan State', score: '3-1' },
  'PITT-R1-2': { w: 'Minnesota', score: '3-0' },
  'PITT-R1-3': { w: 'Kansas', score: '3-1' },
  'PITT-R1-4': { w: 'BYU', score: '3-1' },
  'PITT-R1-5': { w: 'Texas A&M', score: '3-0' },
  'PITT-R1-6': { w: 'Stanford', score: '3-0' },
  'PITT-R1-7': { w: 'Florida', score: '3-0' },
  'UK-R1-0': { w: 'Kentucky', score: '3-0' },
  'UK-R1-1': { w: 'Washington', score: '3-0' },
  'UK-R1-2': { w: 'Eastern Kentucky', score: '3-2' },
  'UK-R1-3': { w: 'Purdue', score: '3-1' },
  'UK-R1-4': { w: 'Vanderbilt', score: '3-0' },
  'UK-R1-5': { w: 'Indiana', score: '3-1' },
  'UK-R1-6': { w: 'Creighton', score: '3-1' },
  'UK-R1-7': { w: 'Wisconsin', score: '3-0' },
  'LOU-R1-0': { w: 'Louisville', score: '3-1' },
  'LOU-R1-1': { w: 'Marquette', score: '3-0' },
  'LOU-R1-2': { w: 'North Carolina', score: '3-2' },
  'LOU-R1-3': { w: 'Tennessee', score: '3-0' },
  'LOU-R1-4': { w: 'Arizona State', score: '3-1' },
  'LOU-R1-5': { w: 'UCLA', score: '3-1' },
  'LOU-R1-6': { w: 'Illinois', score: '3-0' },
  'LOU-R1-7': { w: 'SMU', score: '3-0' },
  'NEB-R2-0': { w: 'Nebraska', score: '3-0' },
  'NEB-R2-1': { w: 'Texas', score: '3-1' },
  'NEB-R2-2': { w: 'Oregon', score: '3-0' },
  'NEB-R2-3': { w: 'Penn State', score: '3-0' },
  'PITT-R2-0': { w: 'Pitt', score: '3-0' },
  'PITT-R2-1': { w: 'Kansas', score: '3-1' },
  'PITT-R2-2': { w: 'BYU', score: '3-2' },
  'PITT-R2-3': { w: 'Florida', score: '3-2' },
  'UK-R2-0': { w: 'Kentucky', score: '3-0' },
  'UK-R2-1': { w: 'Purdue', score: '3-0' },
  'UK-R2-2': { w: 'Indiana', score: '3-1' },
  'UK-R2-3': { w: 'Wisconsin', score: '3-2' },
  'LOU-R2-0': { w: 'Louisville', score: '3-0' },
  'LOU-R2-1': { w: 'Tennessee', score: '3-1' },
  'LOU-R2-2': { w: 'Arizona State', score: '3-0' },
  'LOU-R2-3': { w: 'SMU', score: '3-2' },
  'NEB-S16-0': { w: 'Nebraska', score: '3-1' },
  'NEB-S16-1': { w: 'Penn State', score: '3-1' },
  'PITT-S16-0': { w: 'Pitt', score: '3-0' },
  'PITT-S16-1': { w: 'Florida', score: '3-0' },
  'UK-S16-0': { w: 'Kentucky', score: '3-0' },
  'UK-S16-1': { w: 'Wisconsin', score: '3-0' },
  'LOU-S16-0': { w: 'Louisville', score: '3-2' },
  'LOU-S16-1': { w: 'SMU', score: '3-2' },
  'NEB-E8-0': { w: 'Penn State', score: '3-2' },
  'PITT-E8-0': { w: 'Pitt', score: '3-0' },
  'UK-E8-0': { w: 'Wisconsin', score: '3-1' },
  'LOU-E8-0': { w: 'Louisville', score: '3-2' },
  'SF1': { w: 'Louisville', score: '3-0' },
  'SF2': { w: 'Pitt', score: '3-1' },
};

/* Game date + time per match (ET), from the official NCAA schedule
 * (NCAA.com bracket, Wikipedia tournament schedule, host-school listings).
 * R1/R2 times are all published and verified; S16/E8 day assignments are
 * announced by the NCAA after the second round, so those show the published
 * round window with time TBD — never a guessed time. SF2 starts 30 minutes
 * after SF1 ends (published TV schedule), shown as such. */
const SCHEDULE = {
  /* Round 1 — Thu Dec 3 (18 finals, already in RESULTS) */
  'NEB-R1-0': ['Thu Dec 3', '8:00 PM'],
  'NEB-R1-1': ['Thu Dec 3', '5:30 PM'],
  'NEB-R1-4': ['Thu Dec 3', '10:00 PM'],
  'NEB-R1-5': ['Thu Dec 3', '7:00 PM'],
  'PITT-R1-0': ['Thu Dec 3', '7:00 PM'],
  'PITT-R1-1': ['Thu Dec 3', '4:00 PM'],
  'PITT-R1-4': ['Thu Dec 3', '9:00 PM'],
  'PITT-R1-5': ['Thu Dec 3', '6:00 PM'],
  'UK-R1-0': ['Thu Dec 3', '7:00 PM'],
  'UK-R1-1': ['Thu Dec 3', '4:00 PM'],
  'UK-R1-6': ['Thu Dec 3', '5:00 PM'],
  'UK-R1-7': ['Thu Dec 3', '7:30 PM'],
  'LOU-R1-0': ['Thu Dec 3', '7:00 PM'],
  'LOU-R1-1': ['Thu Dec 3', '4:00 PM'],
  'LOU-R1-2': ['Thu Dec 3', '4:30 PM'],
  'LOU-R1-3': ['Thu Dec 3', '7:00 PM'],
  'LOU-R1-4': ['Thu Dec 3', '8:00 PM'],
  'LOU-R1-5': ['Thu Dec 3', '6:00 PM'],
  /* Round 1 — Fri Dec 4 (14 matches; times from the verified Friday screen) */
  'NEB-R1-2': ['Fri Dec 4', '5:30 PM'],
  'NEB-R1-3': ['Fri Dec 4', '8:00 PM'],
  'NEB-R1-6': ['Fri Dec 4', '5:00 PM'],
  'NEB-R1-7': ['Fri Dec 4', '7:30 PM'],
  'PITT-R1-2': ['Fri Dec 4', '5:00 PM'],
  'PITT-R1-3': ['Fri Dec 4', '7:30 PM'],
  'PITT-R1-6': ['Fri Dec 4', '4:30 PM'],
  'PITT-R1-7': ['Fri Dec 4', '7:00 PM'],
  'UK-R1-2': ['Fri Dec 4', '4:30 PM'],
  'UK-R1-3': ['Fri Dec 4', '7:00 PM'],
  'UK-R1-4': ['Fri Dec 4', '8:00 PM'],
  'UK-R1-5': ['Fri Dec 4', '5:00 PM'],
  'LOU-R1-6': ['Fri Dec 4', '5:00 PM'],
  'LOU-R1-7': ['Fri Dec 4', '8:00 PM'],
  /* Round 2 — Fri Dec 4 (9 matches) */
  'NEB-R2-0': ['Fri Dec 4', '8:00 PM'],
  'NEB-R2-2': ['Fri Dec 4', '9:00 PM'],
  'PITT-R2-0': ['Fri Dec 4', '7:00 PM'],
  'PITT-R2-2': ['Fri Dec 4', '9:00 PM'],
  'UK-R2-0': ['Fri Dec 4', '7:00 PM'],
  'UK-R2-3': ['Fri Dec 4', '8:00 PM'],
  'LOU-R2-0': ['Fri Dec 4', '7:00 PM'],
  'LOU-R2-1': ['Fri Dec 4', '6:30 PM'],
  'LOU-R2-2': ['Fri Dec 4', '8:00 PM'],
  /* Round 2 — Sat Dec 5 (7 matches; times from rallyandroar NCAA schedule) */
  'NEB-R2-1': ['Sat Dec 5', '8:00 PM'],
  'NEB-R2-3': ['Sat Dec 5', '6:00 PM'],
  'PITT-R2-1': ['Sat Dec 5', '7:00 PM'],
  'PITT-R2-3': ['Sat Dec 5', '7:00 PM'],
  'UK-R2-1': ['Sat Dec 5', '5:00 PM'],
  'UK-R2-2': ['Sat Dec 5', '8:00 PM'],
  'LOU-R2-3': ['Sat Dec 5', '8:00 PM'],
  /* Sweet 16 / Elite 8 — day assignments announced after Round 2 (Dec 6);
   * published windows only, time TBD. Lincoln is listed Dec 10/Dec 12 on
   * ticket sites, but the NCAA has not confirmed per-region days yet. */
  'NEB-S16-0': ['Dec 10–11', null],
  'NEB-S16-1': ['Dec 10–11', null],
  'PITT-S16-0': ['Dec 10–11', null],
  'PITT-S16-1': ['Dec 10–11', null],
  'UK-S16-0': ['Dec 10–11', null],
  'UK-S16-1': ['Dec 10–11', null],
  'LOU-S16-0': ['Dec 10–11', null],
  'LOU-S16-1': ['Dec 10–11', null],
  'NEB-E8-0': ['Dec 12–13', null],
  'PITT-E8-0': ['Dec 12–13', null],
  'UK-E8-0': ['Dec 12–13', null],
  'LOU-E8-0': ['Dec 12–13', null],
  /* Final Four — Alamodome, San Antonio */
  'SF1': ['Thu Dec 17', '6:30 PM'],
  'SF2': ['Thu Dec 17', 'after SF1'],
  'F': ['Sun Dec 20', '3:30 PM'],
};

/* Where the bracket is most likely to break — upcoming matches only.
 * Refreshed Dec 9, 2026 off the re-solved strengths (same derivedMatchup
 * numbers as the S16/E8 rows and H2H above). Round 1/2 entries were
 * removed once those rounds finished; the Vanderbilt-over-Indiana call
 * is gone because Indiana won that match 3-1. */
const UPSET_WATCH = [
  { round: 'Semifinal', text: 'Louisville over Kentucky (if they meet)', pct: 52.1 },
  { round: 'Sweet 16', text: 'Florida over BYU', pct: 55.7 },
  { round: 'Sweet 16', text: 'Arizona State over SMU', pct: 56.1 },
  { round: 'Sweet 16', text: 'Penn State over Oregon', pct: 61.5 },
  { round: 'Final', text: 'Nebraska over Pitt (if they meet)', pct: 63.8 },
];

const ROUND_LABELS = {
  R1: ['Round 1', 'Dec 3–4'],
  R2: ['Round 2', 'Dec 4–5'],
  S16: ['Sweet 16', 'Dec 10–11'],
  E8: ['Elite 8', 'Dec 12–13'],
};

/* seeds: team name -> regional seed (null = unseeded) */
const SEEDS = {};
Object.keys(R1).forEach(function (r) {
  R1[r].forEach(function (m) { SEEDS[m[0]] = m[1]; SEEDS[m[2]] = null; });
});

/* all 63 match ids */
const ALL_IDS = [];
REGIONS.forEach(function (rg) {
  for (let i = 0; i < 8; i++) ALL_IDS.push(rg.id + '-R1-' + i);
  for (let i = 0; i < 4; i++) ALL_IDS.push(rg.id + '-R2-' + i);
  for (let i = 0; i < 2; i++) ALL_IDS.push(rg.id + '-S16-' + i);
  ALL_IDS.push(rg.id + '-E8-0');
});
ALL_IDS.push('SF1', 'SF2', 'F');

/* ---------- state ---------- */
const LS_KEY = 'vb-bracket-2026-v1';
let state = { picks: {}, results: {}, view: 'bracket', region: 'NEB', mode: 'picks' };
try {
  const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
  if (saved) state = Object.assign(state, saved);
} catch (e) { /* fresh state */ }
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ---------- bracket logic ---------- */
function parseId(id) {
  const m = id.match(/^([A-Z]+)-(R1|R2|S16|E8)-(\d+)$/);
  if (m) return { region: m[1], round: m[2], idx: +m[3] };
  return null;
}

function participants(id) {
  const p = parseId(id);
  if (p) {
    if (p.round === 'R1') { const m = R1[p.region][p.idx]; return [m[0], m[2]]; }
    if (p.round === 'R2') return [effWinner(p.region + '-R1-' + (2 * p.idx)), effWinner(p.region + '-R1-' + (2 * p.idx + 1))];
    if (p.round === 'S16') return [effWinner(p.region + '-R2-' + (2 * p.idx)), effWinner(p.region + '-R2-' + (2 * p.idx + 1))];
    if (p.round === 'E8') return [effWinner(p.region + '-S16-0'), effWinner(p.region + '-S16-1')];
  }
  if (id === 'SF1') return [effWinner('NEB-E8-0'), effWinner('LOU-E8-0')];
  if (id === 'SF2') return [effWinner('UK-E8-0'), effWinner('PITT-E8-0')];
  if (id === 'F') return [effWinner('SF1'), effWinner('SF2')];
  return [null, null];
}

function modelPick(id, parts) {
  if (!parts || !parts[0] || !parts[1]) return null;
  const p = parseId(id);
  if (p) {
    if (p.round === 'R1') {
      const m = R1[p.region][p.idx];
      return { w: m[3], score: m[4], exact: m[5], pct: m[6], fairML: m[7], close: m[8] };
    }
    const table = { R2: R2, S16: S16, E8: E8 }[p.round];
    const row = table[p.region][p.idx];
    if (row && parts.indexOf(row[0]) !== -1 && parts.indexOf(row[1]) !== -1) {
      return { w: row[0], pct: row[2].toFixed(1) + '%', pctNum: row[2], score: row[3], exact: row[4], close: row[5] };
    }
    return derivedMatchup(parts);
  }
  if (id === 'SF1' || id === 'SF2' || id === 'F') {
    const key = parts.slice().sort().join('|');
    const h = H2H[key];
    if (h) return { w: h.w, pct: h.pct.toFixed(1) + '%', pctNum: h.pct, score: h.score, exact: h.exact, close: false, h2h: true };
    return derivedMatchup(parts);
  }
  return null;
}

/* Actual result for a match: official RESULTS first (verified finals),
 * then a final that arrived live this session (same ESPN source, rendered
 * the same way), then a result the user marked in Results mode (winner
 * only, no score). Official results are locked — tapping a team on an
 * officially graded match does nothing. Live finals lock the same way;
 * a baked-in result always wins if the two ever disagree. */
function getResult(id) {
  const off = RESULTS[id];
  if (off) return { w: off.w, score: off.score, official: true };
  const lv = liveResults[id];
  if (lv) return { w: lv.w, score: lv.score, official: false, live: true };
  const u = state.results[id];
  if (u) return { w: u, score: null, official: false };
  return null;
}

function effWinner(id) {
  const parts = participants(id);
  if (!parts[0] || !parts[1]) return null;
  const gr = getResult(id);
  if (gr && parts.indexOf(gr.w) !== -1) return gr.w;
  const pk = state.picks[id];
  if (pk && parts.indexOf(pk) !== -1) return pk;
  const mp = modelPick(id, parts);
  return mp ? mp.w : null;
}

function matchLabel(id) {
  const p = parseId(id);
  if (p) {
    const rg = REGIONS.find(function (r) { return r.id === p.region; });
    return rg.name + ' · ' + ROUND_LABELS[p.round][0];
  }
  if (id === 'SF1') return 'Semifinal 1 · Thu Dec 17';
  if (id === 'SF2') return 'Semifinal 2 · Thu Dec 17';
  return 'Championship · Sun Dec 20';
}

function scores() {
  let mC = 0, mT = 0, yC = 0, yT = 0, eC = 0, eT = 0;
  const byRound = {};
  ALL_IDS.forEach(function (id) {
    const gr = getResult(id);
    if (!gr) return;
    const res = gr.w;
    const parts = participants(id);
    if (!parts[0] || !parts[1]) return;
    const mp = modelPick(id, parts);
    const p = parseId(id);
    const round = p ? p.round : id;
    const rb = byRound[round] || (byRound[round] = { mC: 0, mT: 0, yC: 0, yT: 0 });
    /* A match only counts for a side that made a call: the model counts
     * where it priced the matchup; you count where you picked or where
     * the model pick stood as your default. A matchup nobody called
     * (e.g. Semifinal 2, or an upset-changed later round) is neither
     * a hit nor a miss for anyone. */
    const pk = state.picks[id];
    const userPicked = pk && parts.indexOf(pk) !== -1;
    if (mp) {
      mT++; rb.mT++;
      if (mp.w === res) { mC++; rb.mC++; }
      /* Exact set-score call: the model named the winner AND the exact
       * scoreline (a matching score with the wrong winner is not exact).
       * Only where the result carries a score (official RESULTS + live
       * finals). User-marked results have no score, so they never count. */
      if (gr.score && mp.score) {
        eT++;
        if (mp.w === res && mp.score === gr.score) eC++;
      }
    }
    if (userPicked || mp) {
      yT++; rb.yT++;
      const yours = userPicked ? pk : mp.w;
      if (yours === res) { yC++; rb.yC++; }
    }
  });
  return { mC: mC, mT: mT, yC: yC, yT: yT, eC: eC, eT: eT, byRound: byRound };
}

/* ---------- live results (real-time poller) ---------- */
/* The app polls ESPN's public scoreboard in the browser, so a game that
 * goes final shows up within ~2 minutes — same green/red badge, exact
 * set score, updated tally — with no reload and no deploy. Games in
 * progress show a live set score instead (amber LIVE badge, e.g.
 * "LIVE 2-1 · 4th set 18-15" with the current set's points where the
 * feed carries them) — never graded, never tallied, and it flips to
 * the Final badge the moment the game ends. ESPN sends
 * Access-Control-Allow-Origin: * on this endpoint (verified Dec 3 via
 * the response headers), so a plain cross-origin fetch works from the
 * GitHub Pages origin; no proxy, no key. A failed fetch keeps the last
 * known state and retries on the next poll; nothing is ever shown to
 * the user as an error. Baked-in RESULTS always wins: a live entry is
 * never stored for a match id that already has one. */
const LIVE_API = 'https://site.api.espn.com/apis/site/v2/sports/volleyball/womens-college-volleyball/scoreboard';
const LIVE_POLL_MS = 120000;
const LIVE_FETCH_TIMEOUT_MS = 15000;
/* Tournament game days (ET). No polling on any other date. */
const GAME_DAYS = { '20261203': 1, '20261204': 1, '20261205': 1, '20261206': 1, '20261210': 1, '20261211': 1, '20261212': 1, '20261213': 1, '20261217': 1, '20261220': 1 };

/* Team-name mapping, same design as tools/update-results.mjs (normalize,
 * alias table, exact match against the app's names) — but it reads
 * shortDisplayName first. ESPN's displayName carries the mascot
 * ("Miami Hurricanes"), which matches nothing; the short form
 * ("Miami", "Wright St", "S Dakota St") is what maps. Verified Dec 3:
 * shortDisplayName maps 55 of 56 real teams seen; the 9 misses below
 * are the short-form aliases. (tools/update-results.mjs extracts this
 * same table from app.js and resolves shortDisplayName first, so the
 * script and the poller share one mapping — verified Dec 3: 5 of 5
 * finals mapped.) */
const LIVE_ALIASES = {
  'pittsburgh': 'Pitt',
  'southeast missouri state': 'SE Missouri St.',
  'se missouri': 'SE Missouri St.',
  'fairleigh dickinson': 'FDU',
  'miami': 'Miami (FL)',
  'miami fla': 'Miami (FL)',
  'miami florida': 'Miami (FL)',
  'coppin state': 'Coppin St.',
  'south dakota state': 'South Dakota St.',
  's dakota st': 'South Dakota St.',
  'wright state': 'Wright St.',
  'wright st': 'Wright State',
  'loyola marymount': 'LMU',
  'uiw': 'Incarnate Word',
  'arizona st': 'Arizona State',
  'colorado st': 'Colorado State',
  'e kentucky': 'Eastern Kentucky',
  'ga southern': 'Georgia Southern',
  'michigan st': 'Michigan State',
  'western ky': 'Western Kentucky',
};
function liveNorm(name) {
  return String(name).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
const LIVE_APP_TEAMS = new Set();
Object.keys(R1).forEach(function (r) {
  R1[r].forEach(function (m) { LIVE_APP_TEAMS.add(m[0]); LIVE_APP_TEAMS.add(m[2]); });
});
function liveAppName(espnName) {
  if (!espnName) return null;
  const n = liveNorm(espnName);
  if (LIVE_ALIASES[n]) return LIVE_ALIASES[n];
  let found = null;
  LIVE_APP_TEAMS.forEach(function (t) { if (liveNorm(t) === n) found = t; });
  return found;
}
function liveSetScore(a, b) {
  /* sets won, from the per-set linescores; null if not a 3-x finish */
  if (!a.linescores || !b.linescores || a.linescores.length === 0) return null;
  let wa = 0, wb = 0;
  for (let i = 0; i < Math.min(a.linescores.length, b.linescores.length); i++) {
    const va = +a.linescores[i].value, vb = +b.linescores[i].value;
    if (va > vb) wa++; else if (vb > va) wb++;
  }
  if (wa === 3 || wb === 3) return wa > wb ? wa + '-' + wb : wb + '-' + wa;
  return null;
}

/* Finals that arrived live this session. Baked-in RESULTS always wins:
 * a live entry is never stored for a match id that already has one. */
const liveResults = {};
/* Matches in progress right now: { id: { a, b, setLabel, pts } } with the
 * set score in card order (parts[0] first). Session-only, never tallied,
 * never graded; a final replaces its entry the moment it lands. */
const liveInProgress = {};
const live = { active: false, timer: null, lastUpdate: null, today: null, fetching: false };

/* Winner resolution using only verified finals (RESULTS + live) and the
 * model — never the user's picks or marked results — so a live final is
 * mapped to its bracket slot the same way tools/update-results.mjs does
 * it, and an upset in an early round still places the later rounds. */
function liveResult(id) {
  const off = RESULTS[id];
  if (off) return { w: off.w, score: off.score, official: true };
  const lv = liveResults[id];
  if (lv) return { w: lv.w, score: lv.score, official: false, live: true };
  return null;
}
function offWinner(id) {
  const parts = offParticipants(id);
  if (!parts[0] || !parts[1]) return null;
  const gr = liveResult(id);
  if (gr && parts.indexOf(gr.w) !== -1) return gr.w;
  const mp = modelPick(id, parts);
  return mp ? mp.w : null;
}
function offParticipants(id) {
  const p = parseId(id);
  if (p) {
    if (p.round === 'R1') { const m = R1[p.region][p.idx]; return [m[0], m[2]]; }
    if (p.round === 'R2') return [offWinner(p.region + '-R1-' + (2 * p.idx)), offWinner(p.region + '-R1-' + (2 * p.idx + 1))];
    if (p.round === 'S16') return [offWinner(p.region + '-R2-' + (2 * p.idx)), offWinner(p.region + '-R2-' + (2 * p.idx + 1))];
    if (p.round === 'E8') return [offWinner(p.region + '-S16-0'), offWinner(p.region + '-S16-1')];
  }
  if (id === 'SF1') return [offWinner('NEB-E8-0'), offWinner('LOU-E8-0')];
  if (id === 'SF2') return [offWinner('UK-E8-0'), offWinner('PITT-E8-0')];
  if (id === 'F') return [offWinner('SF1'), offWinner('SF2')];
  return [null, null];
}

function etToday() {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return s.replace(/-/g, '');
}

function liveLineHTML() {
  if (!live.active && !live.lastUpdate) return '';
  if (!live.active) return '<div class="live-line done">Live scores off — all of today&rsquo;s games are final.</div>';
  const t = live.lastUpdate ? live.lastUpdate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) : '…';
  return '<div class="live-line"><span class="live-dot"></span>Live &middot; updated ' + esc(t) + ' ET</div>';
}
function updateLiveLine() {
  const html = liveLineHTML();
  const el = document.querySelector('.live-line');
  if (el) {
    if (!html) { el.remove(); return; }
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (tmp.firstChild) el.replaceWith(tmp.firstChild);
    return;
  }
  /* the tally only exists on the bracket view; insert the line right
   * after it when it is there (e.g. polling started after the first
   * paint, before the first fetch came back) */
  if (!html) return;
  const tally = document.querySelector('.model-tally');
  if (!tally) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  if (tmp.firstChild) tally.after(tmp.firstChild);
}

function stopLiveTimer() {
  if (live.timer) { clearTimeout(live.timer); live.timer = null; }
}
function scheduleLivePoll() {
  stopLiveTimer();
  if (!live.active || document.hidden) return;
  live.timer = setTimeout(pollLive, LIVE_POLL_MS);
}
function stopLivePolling() {
  live.active = false;
  stopLiveTimer();
  updateLiveLine();
}

function handleLiveData(data) {
  if (!data || !Array.isArray(data.events)) { scheduleLivePoll(); return; }
  let added = 0;
  let liveChanged = false;
  const seenLive = {};
  let allFinal = data.events.length > 0;
  data.events.forEach(function (ev) {
    const comp = (ev.competitions || [])[0];
    if (!comp) return;
    const st = comp.status && comp.status.type;
    if (!st) return;
    if (st.state === 'in') {
      allFinal = false;
      if (handleLiveInProgress(comp, seenLive)) liveChanged = true;
      return;
    }
    if (st.state !== 'post') {
      if (st.state === 'pre') allFinal = false;
      return;
    }
    const cs = comp.competitors || [];
    const ca = cs[0], cb = cs[1];
    if (!ca || !cb) return;
    let winComp = ca.winner ? ca : cb.winner ? cb : null;
    if (!winComp && ca.score != null && cb.score != null && ca.score !== cb.score) {
      winComp = ca.score > cb.score ? ca : cb; /* winner flag sometimes absent; sets won decides */
    }
    if (!winComp) return;
    const loseComp = winComp === ca ? cb : ca;
    const wTeam = winComp.team || {}, lTeam = loseComp.team || {};
    const wName = liveAppName(wTeam.shortDisplayName) || liveAppName(wTeam.displayName);
    const lName = liveAppName(lTeam.shortDisplayName) || liveAppName(lTeam.displayName);
    if (!wName || !lName) return; /* never guess: unmappable game, the cron + manual add cover it */
    let score = liveSetScore(winComp, loseComp);
    if (!score && winComp.score != null && loseComp.score != null) score = winComp.score + '-' + loseComp.score;
    if (!score) return;
    let found = null;
    for (let i = 0; i < ALL_IDS.length; i++) {
      const id = ALL_IDS[i];
      if (RESULTS[id]) continue; /* baked-in wins; never store a live entry over one */
      const parts = offParticipants(id);
      if (parts[0] && parts[1] && ((parts[0] === wName && parts[1] === lName) || (parts[0] === lName && parts[1] === wName))) { found = id; break; }
    }
    if (!found) return;
    const prev = liveResults[found];
    if (prev && prev.w === wName && prev.score === score) return;
    liveResults[found] = { w: wName, score: score };
    if (liveInProgress[found]) { delete liveInProgress[found]; liveChanged = true; }
    added++;
  });
  /* a live entry whose game is no longer listed in progress (final
   * mapped elsewhere, feed dropped it) is stale — clear it so a dead
   * score never lingers */
  Object.keys(liveInProgress).forEach(function (id) {
    if (!seenLive[id]) { delete liveInProgress[id]; liveChanged = true; }
  });
  live.lastUpdate = new Date();
  if (added > 0 || liveChanged) render();
  else updateLiveLine();
  if (allFinal) stopLivePolling();
  else scheduleLivePoll();
}

/* A match in progress right now: live set score, kept session-only in
 * liveInProgress and NEVER counted toward the tally or graded — the
 * green/red grade only ever comes from a final. Set score is stored in
 * card order (parts[0] first) so the badge reads the same way down the
 * card. Current-set points come from the competitors' per-set
 * linescores (verified Dec 3 against the real feed: the endpoint
 * carries the running points of the set in progress, e.g. 4th-set
 * 18-15) — but only while a set is actually being played: between
 * sets the detail reads "End of Nth Set" and the last completed set's
 * points are not current, so no points are shown then. Returns true
 * when the stored entry changed. */
function handleLiveInProgress(comp, seenLive) {
  const cs = comp.competitors || [];
  const ca = cs[0], cb = cs[1];
  if (!ca || !cb) return false;
  const aName = liveAppName((ca.team || {}).shortDisplayName) || liveAppName((ca.team || {}).displayName);
  const bName = liveAppName((cb.team || {}).shortDisplayName) || liveAppName((cb.team || {}).displayName);
  if (!aName || !bName || aName === bName) return false;
  let found = null;
  for (let i = 0; i < ALL_IDS.length; i++) {
    const id = ALL_IDS[i];
    if (RESULTS[id] || liveResults[id]) continue; /* already final — finals path owns it */
    const parts = offParticipants(id);
    if (parts[0] && parts[1] && ((parts[0] === aName && parts[1] === bName) || (parts[0] === bName && parts[1] === aName))) { found = id; break; }
  }
  if (!found) return false;
  const parts = offParticipants(found);
  const byName = {};
  byName[aName] = ca; byName[bName] = cb;
  const compA = byName[parts[0]], compB = byName[parts[1]];
  if (!compA || !compB) return false;
  const setsA = compA.score != null ? +compA.score : 0;
  const setsB = compB.score != null ? +compB.score : 0;
  /* current set: ESPN's status.period + detail ("4th Set"); points only
   * while that set is in progress and both sides carry a linescore for it */
  const st = comp.status || {};
  const detail = st.type && st.type.detail ? String(st.type.detail) : '';
  const setLabel = detail.replace(/ set$/i, ' set');
  let pts = null;
  const m = /^(\d+)(?:st|nd|rd|th) set$/i.exec(detail.trim());
  if (m && st.period === +m[1]) {
    const la = (compA.linescores || [])[st.period - 1];
    const lb = (compB.linescores || [])[st.period - 1];
    if (la && lb && la.value != null && lb.value != null) pts = la.value + '-' + lb.value;
  }
  seenLive[found] = true;
  const prev = liveInProgress[found];
  if (prev && prev.a === setsA && prev.b === setsB && prev.setLabel === setLabel && prev.pts === pts) return false;
  liveInProgress[found] = { a: setsA, b: setsB, setLabel: setLabel, pts: pts };
  return true;
}

function pollLive() {
  if (live.fetching || !live.active) return;
  live.fetching = true;
  const ctl = new AbortController();
  const to = setTimeout(function () { ctl.abort(); }, LIVE_FETCH_TIMEOUT_MS);
  fetch(LIVE_API + '?dates=' + live.today, { headers: { accept: 'application/json' }, signal: ctl.signal })
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      clearTimeout(to);
      live.fetching = false;
      handleLiveData(data);
    })
    .catch(function () {
      clearTimeout(to);
      live.fetching = false;
      scheduleLivePoll(); /* keep last known state; retry on the next poll */
    });
}

function startLivePolling() {
  const today = etToday();
  if (!GAME_DAYS[today]) return; /* no games today — never poll */
  live.today = today;
  live.active = true;
  updateLiveLine(); /* show "Live · updated …" right away, before the first fetch lands */
  pollLive(); /* immediate first fetch so finals already in the books show at once */
}
document.addEventListener('visibilitychange', function () {
  if (!live.active) return;
  if (document.hidden) stopLiveTimer();
  else pollLive(); /* fetch immediately on return, then resume the 2-min cadence */
});

/* ---------- helpers ---------- */
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function $(sel) { return document.querySelector(sel); }
function pctNum(pctText) {
  const n = parseFloat(String(pctText).replace(/[≥%]/g, ''));
  return isNaN(n) ? 0 : n;
}

/* ---------- rendering ---------- */
function teamRowHTML(id, team, parts, mp, winner, gr) {
  const seed = SEEDS[team];
  const isModel = mp && mp.w === team;
  const isPick = state.picks[id] === team && parts.indexOf(state.picks[id]) !== -1;
  const isResult = gr && gr.w === team;
  const isLoser = winner && winner !== team;
  const cls = ['team-row'];
  if (isModel) cls.push('is-model');
  if (isPick) cls.push('is-pick');
  if (isResult) cls.push('is-result');
  if (isLoser) cls.push('is-loser');
  /* grade the model's pick once the game is final: green if the model
   * called the winner, red if it missed. */
  if (isModel && gr) cls.push(mp.w === gr.w ? 'pick-right' : 'pick-wrong');
  let marks = '';
  if (isModel && mp) marks += '<span class="score-pill' + (gr ? ' dim' : '') + '" title="Model set-score call">' + esc(mp.score) + '</span>';
  if (isModel) marks += '<span class="tag-model">MODEL</span>';
  if (isPick && !isModel) marks += '<span class="tag-you">YOU</span>';
  if (isPick && isModel) marks += '<span class="tag-you">YOU</span>';
  if (isResult) marks += '<span class="tag-result">✓</span>';
  const seedHtml = seed
    ? '<span class="seed' + (seed === 1 ? ' top' : '') + '">' + seed + '</span>'
    : '<span class="seed" style="visibility:hidden">–</span>';
  return '<button type="button" class="' + cls.join(' ') + '" data-id="' + id + '" data-team="' + esc(team) + '">'
    + seedHtml + '<span class="tname">' + esc(team) + '</span>'
    + '<span class="marks">' + marks + '</span></button>';
}

function matchWhenHTML(id) {
  const s = SCHEDULE[id];
  if (!s) return '';
  const time = s[1] == null ? 'time TBD'
    : (s[1].indexOf('after') === 0 ? s[1] + ' ends' : s[1] + ' ET');
  return '<div class="match-when">' + esc(s[0]) + ' · ' + esc(time) + '</div>';
}

function matchCardHTML(id) {
  const parts = participants(id);
  const mp = modelPick(id, parts);
  const winner = effWinner(id);
  const label = matchLabel(id);
  const tbd = !parts[0] || !parts[1];
  const gr = getResult(id);
  const whenHTML = matchWhenHTML(id);
  let head = '<div class="match-tag"><span>' + esc(label) + '</span>';
  if (mp) head += '<span class="model-pct">MODEL ' + esc(mp.pct) + '</span>';
  if (gr) {
    const graded = !!mp;
    const ok = graded && mp.w === gr.w;
    head += '<span class="result-badge' + (graded ? (ok ? ' ok' : ' miss') : '') + '">Final'
      + (gr.score ? ' ' + esc(gr.score) : '') + '</span>';
    /* exact set-score call: the model named the winner and the scoreline */
    if (mp && gr.score && mp.w === gr.w && mp.score === gr.score) head += '<span class="exact-badge" title="Model called the exact set score">EXACT</span>';
  } else {
    /* in progress right now: live set score, never graded, never tallied */
    const lv = liveInProgress[id];
    if (lv) {
      head += '<span class="live-badge"><span class="live-dot"></span>LIVE ' + esc(lv.a) + '-' + esc(lv.b)
        + ' · ' + esc(lv.setLabel) + (lv.pts ? ' ' + esc(lv.pts) : '') + '</span>';
    }
  }
  head += '</div>';
  let body = '';
  if (tbd) {
    body = '<div class="team-row is-tbd"><span class="seed" style="visibility:hidden">–</span><span class="tname">Winner TBD</span></div>'
      + '<div class="team-row is-tbd"><span class="seed" style="visibility:hidden">–</span><span class="tname">Winner TBD</span></div>';
  } else {
    body = teamRowHTML(id, parts[0], parts, mp, winner, gr) + teamRowHTML(id, parts[1], parts, mp, winner, gr);
  }
  const res = gr ? gr.w : null;
  const detailId = 'det-' + id;
  let detail = '';
  if (mp) {
    detail += '<div><b>Model:</b> ' + esc(mp.w) + ' wins ' + esc(mp.score)
      + ' (' + esc(mp.pct) + ' to win; ' + mp.exact.toFixed(1) + '% for that exact score)'
      + (mp.h2h ? ' — head-to-head number from the projection file.'
        : mp.derived ? ' — alternate-matchup price from the team strengths implied by the projection file.' : '') + '</div>';
    if (mp.fairML) detail += '<div><b>Fair ML (pre-odds):</b> ' + esc(mp.fairML) + ' on ' + esc(mp.w) + '.</div>';
    if (mp.close) detail += '<div class="warn">Close — top two scorelines within 8 pts; the scoreline is least certain here.</div>';
  } else if (!tbd) {
    detail += '<div>No direct model price for this matchup — the projection file never priced these two teams against each other. Your call.</div>';
  }
  if (gr) {
    const ok = mp && mp.w === gr.w;
    detail += '<div><b>Result:</b> ' + esc(gr.w) + ' won' + (gr.score ? ' ' + esc(gr.score) : '') + '. '
      + (mp ? (ok ? '<span class="good">Model got it right.</span>' : '<span class="bad">Model missed this one.</span>') : 'No model call to grade.')
      + (gr.official ? ' <span class="muted-note">(official final)</span>' : gr.live ? ' <span class="muted-note">(live — just finished)</span>' : ' <span class="muted-note">(marked by you)</span>') + '</div>';
  }
  if (!gr && !tbd) {
    const lv = liveInProgress[id];
    if (lv) {
      const leader = lv.a > lv.b ? parts[0] : lv.b > lv.a ? parts[1] : null;
      detail += '<div><b>Live:</b> ' + (leader ? esc(leader) + ' leads ' : 'Tied ') + esc(lv.a) + '–' + esc(lv.b)
        + ' in sets, ' + esc(lv.setLabel) + (lv.pts ? ' (' + esc(lv.pts) + ')' : '') + '.</div>';
    }
  }
  const foot = '<div class="match-foot">'
    + '<button type="button" class="mini-btn" data-act="detail" data-id="' + id + '">Details</button>'
    + (state.picks[id] ? '<button type="button" class="mini-btn" data-act="model" data-id="' + id + '">↺ Model pick</button>' : '')
    + '</div>';
  return '<div class="match' + (winner ? ' decided' : '') + '" data-match="' + id + '">' + head + whenHTML + body
    + '<div class="match-detail" id="' + detailId + '" hidden>' + detail + '</div>' + foot + '</div>';
}

/* Model record tally: overall + per round, shown on the bracket view. */
function modelTallyHTML() {
  const s = scores();
  if (s.mT === 0) {
    return '<div class="model-tally">Model so far: no finals yet — finished games turn green when the model called them right, red when it missed.</div>' + liveLineHTML();
  }
  const order = [['R1', ['R1']], ['R2', ['R2']], ['S16', ['S16']], ['E8', ['E8']], ['SF', ['SF1', 'SF2']], ['F', ['F']]];
  let chips = '';
  order.forEach(function (pair) {
    let c = 0, t = 0;
    pair[1].forEach(function (r) {
      const rb = s.byRound[r];
      if (rb) { c += rb.mC; t += rb.mT; }
    });
    if (t > 0) chips += '<span class="tally-chip">' + pair[0] + ' ' + c + '–' + (t - c) + '</span>';
  });
  return '<div class="model-tally"><b>Model so far: ' + s.mC + '–' + (s.mT - s.mC) + '</b>' + chips
    + '<span class="tally-chip" title="Exact set-score calls: hits of total graded finals">Exact ' + s.eC + '–' + s.eT + '</span></div>' + liveLineHTML();
}

function renderBracket() {
  const rg = REGIONS.find(function (r) { return r.id === state.region; });
  const rw = REGION_WIN[rg.id];
  let html = '<h2 class="view-title">' + esc(rg.full) + '</h2>'
    + '<p class="view-sub">Host: ' + esc(rg.host) + ' &middot; No. ' + rg.overall + ' overall seed '
    + esc(rg.name) + ' (' + esc(rg.record) + ') &middot; Model regional champ: <b>' + esc(rw[0]) + ' — ' + rw[1].toFixed(1) + '%</b></p>';
  html += '<div class="region-pills" role="tablist" aria-label="Regions">';
  REGIONS.forEach(function (r) {
    html += '<button type="button" class="pill' + (r.id === state.region ? ' active' : '') + '" data-region="' + r.id + '">'
      + esc(r.name) + '<small>#' + r.overall + '</small></button>';
  });
  html += '</div>';
  html += modelTallyHTML();
  html += '<div class="bracket-scroll"><div class="bracket-cols">';
  ['R1', 'R2', 'S16', 'E8'].forEach(function (round) {
    const count = round === 'R1' ? 8 : round === 'R2' ? 4 : round === 'S16' ? 2 : 1;
    html += '<div class="round-col"><div class="round-head">' + ROUND_LABELS[round][0]
      + '<span>' + ROUND_LABELS[round][1] + '</span></div><div class="round-matches">';
    for (let i = 0; i < count; i++) {
      html += matchCardHTML(rg.id + '-' + round + '-' + i);
    }
    html += '</div></div>';
  });
  html += '</div></div>';
  html += '<p class="caveat">Tap a team to pick it. Your pick flows into the next round. The gold <b>MODEL</b> tag is the projection&rsquo;s pick with its win % and set-score call. Switch to <b>Results</b> mode above to mark real winners as games finish.</p>';
  return html;
}

function renderFinalFour() {
  const champ = effWinner('F');
  let html = '<h2 class="view-title">Final Four — San Antonio</h2>'
    + '<p class="view-sub">Semifinals Thu Dec 17 &middot; Championship Sun Dec 20, 3:30 p.m. ET on ABC &middot; Alamodome</p>';
  html += '<div class="ff-grid">';
  html += '<div><p class="ff-card-title">Semifinal 1 <span>· Nebraska-reg vs Louisville-reg</span></p>' + matchCardHTML('SF1') + '</div>';
  html += '<div><p class="ff-card-title">Semifinal 2 <span>· Kentucky-reg vs Pitt-reg</span></p>' + matchCardHTML('SF2') + '</div>';
  html += '<div class="final-card"><p class="ff-card-title">Championship <span>· Sun Dec 20</span></p>' + matchCardHTML('F') + '</div>';
  html += '</div>';
  if (champ) {
    html += '<div class="champion-card"><h3>Your champion</h3><div class="champ-name">' + esc(champ) + '</div>'
      + '<p>Model champion: <b>Nebraska</b> (54.7% title odds).</p></div>';
  } else {
    html += '<div class="champion-card"><h3>Model champion</h3><div class="champ-name">Nebraska</div>'
      + '<p>54.7% title odds — beats Pitt 3-1 in the model&rsquo;s final (63.8% to win the match). Pick your own semifinal winners above and the champion updates.</p></div>';
  }
  html += '<div class="note-box"><b>About the semifinal pairing:</b> the projection file assumed Nebraska-region vs Pitt-region and Kentucky-region vs Louisville-region. The real bracket pairs <b>Nebraska-reg vs Louisville-reg</b> and <b>Kentucky-reg vs Pitt-reg</b>. Matchups the file priced directly keep its exact numbers; any other pairing is priced from the team strengths implied by those matchups, so every possible advancing team has model odds.</div>';
  return html;
}

function renderOdds() {
  let html = '<h2 class="view-title">Title odds — model</h2>'
    + '<p class="view-sub">Exact bracket calculation, every possible opponent weighted. Re-solved Dec 9 off the DraftKings Sweet 16 lines; Nebraska&rsquo;s 54.7% sits below the Kalshi title market (63&ndash;68%).</p>';
  html += '<div class="odds-list">';
  TITLE_ODDS.forEach(function (row, i) {
    const w = Math.max(2, row[1] / TITLE_ODDS[0][1] * 100);
    html += '<div class="odds-row' + (i === 0 ? ' top' : '') + '"><span class="oname">' + esc(row[0]) + '</span>'
      + '<span class="obar"><i style="width:' + w.toFixed(1) + '%"></i></span>'
      + '<span class="opct">' + row[1].toFixed(1) + '%</span></div>';
  });
  html += '</div>';
  html += '<p class="caveat">Re-solved Dec 9, 2026 off DraftKings Sweet 16 moneylines (BettingView NJ), ridge-regularized to the pre-tournament strengths; title odds by exact bracket enumeration from the new strengths. Nebraska&ndash;Texas had no DraftKings line yet, so both stay at pre-tournament strengths.</p>';
  html += '<h3 class="section-h">Chance to win the region</h3><div class="region-win">';
  REGIONS.forEach(function (r) {
    const rw = REGION_WIN[r.id];
    html += '<span class="rw-chip"><b>' + esc(rw[0]) + '</b> ' + rw[1].toFixed(1) + '%</span>';
  });
  html += '</div>';
  html += '<p class="caveat">Louisville&rsquo;s region is the toughest draw for a 1-seed (56.0% to win it), then Kentucky&rsquo;s (62.1%). Wisconsin has a 26.4% chance to win the region &mdash; the highest of any non-1-seed &mdash; and Kentucky is 75.4% in the Elite 8.</p>';
  return html;
}

function renderCompare() {
  const s = scores();
  let html = '<h2 class="view-title">Model vs you</h2>'
    + '<p class="view-sub">Your bracket starts as the model&rsquo;s — change any pick to make it yours. Mark real results in <b>Results</b> mode and the scores below update.</p>';
  html += '<div class="score-cards">'
    + '<div class="score-card model"><h3>Model</h3><div class="big">' + s.mC + ' / ' + s.mT + '</div><p>correct of matches called</p></div>'
    + '<div class="score-card you"><h3>You</h3><div class="big">' + s.yC + ' / ' + s.yT + '</div><p>correct of matches played</p></div>'
    + '</div>';
  /* disagreements */
  const diffs = [];
  ALL_IDS.forEach(function (id) {
    const parts = participants(id);
    if (!parts[0] || !parts[1]) return;
    const mp = modelPick(id, parts);
    if (!mp) return;
    const pk = state.picks[id];
    if (pk && parts.indexOf(pk) !== -1 && pk !== mp.w) {
      diffs.push({ id: id, you: pk, model: mp.w, pct: mp.pct, score: mp.score });
    }
  });
  html += '<h3 class="section-h">Where you disagree with the model (' + diffs.length + ')</h3>';
  if (!diffs.length) {
    html += '<p class="empty-note">No disagreements yet — your bracket matches the model everywhere. Tap any team in the bracket to overrule it.</p>';
  } else {
    html += '<div class="diff-list">';
    diffs.forEach(function (d) {
      html += '<div class="diff-row"><div class="dr-match">' + esc(matchLabel(d.id)) + '</div>'
        + 'You: <span class="you-pick">' + esc(d.you) + '</span> &nbsp;·&nbsp; Model: <span class="model-pick">'
        + esc(d.model) + ' ' + esc(d.score) + ' (' + esc(d.pct) + ')</span></div>';
    });
    html += '</div>';
  }
  html += '<h3 class="section-h">Where the bracket is most likely to break</h3><div class="upset-grid">';
  UPSET_WATCH.forEach(function (u) {
    html += '<div class="upset-card"><span class="u-pct">' + u.pct.toFixed(1) + '%</span>'
      + '<div class="u-round">' + esc(u.round) + '</div>' + esc(u.text) + '</div>';
  });
  html += '</div>';
  return html;
}

function renderScoreStrip() {
  const s = scores();
  const el = $('#scoreStrip');
  if (s.mT === 0) {
    el.innerHTML = '<span>No results yet — mark winners in <b>Results</b> mode as games finish.</span>';
  } else {
    el.innerHTML = '<span class="m">Model <b>' + s.mC + '/' + s.mT + '</b></span>'
      + '<span class="y">You <b>' + s.yC + '/' + s.yT + '</b></span>';
  }
  const champ = effWinner('F');
  const chip = $('#champChip');
  if (champ) {
    chip.hidden = false;
    chip.innerHTML = '<small>Your champion</small>' + esc(champ);
  } else {
    chip.hidden = true;
  }
}

function render() {
  document.querySelectorAll('.tab').forEach(function (t) {
    t.classList.toggle('active', t.dataset.view === state.view);
  });
  $('#modePicks').classList.toggle('active', state.mode === 'picks');
  $('#modeResults').classList.toggle('active', state.mode === 'results');
  $('#modeHint').innerHTML = state.mode === 'picks'
    ? '<b>My picks:</b> tap a team to advance it. Your bracket starts as the model&rsquo;s — overrule anything.'
    : '<b>Results:</b> tap the team that actually won. Results lock the bracket and grade the model (and you).';
  const v = $('#view');
  if (state.view === 'bracket') v.innerHTML = renderBracket();
  else if (state.view === 'finalfour') v.innerHTML = renderFinalFour();
  else if (state.view === 'odds') v.innerHTML = renderOdds();
  else v.innerHTML = renderCompare();
  renderScoreStrip();
}

/* ---------- events ---------- */
document.addEventListener('click', function (e) {
  const tab = e.target.closest('.tab');
  if (tab) { state.view = tab.dataset.view; save(); render(); return; }
  const pill = e.target.closest('.pill');
  if (pill) { state.region = pill.dataset.region; save(); render(); return; }
  const act = e.target.closest('[data-act]');
  if (act) {
    const id = act.dataset.id;
    if (act.dataset.act === 'detail') {
      const d = document.getElementById('det-' + id);
      if (d) d.hidden = !d.hidden;
    } else if (act.dataset.act === 'model') {
      delete state.picks[id];
      save(); render();
    }
    return;
  }
  const row = e.target.closest('.team-row[data-team]');
  if (row) {
    const id = row.dataset.id;
    const team = row.dataset.team;
    if (state.mode === 'results') {
      /* official and live finals are locked — tapping does nothing on those cards */
      if (RESULTS[id] || liveResults[id]) return;
      if (state.results[id] === team) delete state.results[id];
      else state.results[id] = team;
    } else {
      if (state.picks[id] === team) delete state.picks[id];
      else state.picks[id] = team;
    }
    save(); render();
  }
});

$('#modePicks').addEventListener('click', function () { state.mode = 'picks'; save(); render(); });
$('#modeResults').addEventListener('click', function () { state.mode = 'results'; save(); render(); });
$('#resetBtn').addEventListener('click', function () {
  if (confirm('Clear all your picks and results? The model bracket stays.')) {
    state.picks = {}; state.results = {}; save(); render();
  }
});

render();
startLivePolling();
