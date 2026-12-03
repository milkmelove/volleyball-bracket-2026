/* 2026 NCAA DI Women's Volleyball — interactive bracket app
 * Data: ncaa-bracket-projection-2026-11-29.md + ncaa-r1-preodds-2026-11-29.md
 * (Volleyball Ratings project, refit through Sat Nov 28 finals).
 * Semifinal pairing uses the REAL bracket: Nebraska-reg vs Louisville-reg,
 * Kentucky-reg vs Pitt-reg (the projection file assumed the other pairing).
 * SF/final win % are the model's head-to-head numbers for that exact matchup.
 * Title odds: top 4 are the Dec 1 corrected run (correct semifinal pairing);
 * the rest are the Nov 29 projection file.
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

/* Later-round model picks: [winner, loser, win %, set score, exact %, close] */
const R2 = {
  NEB: [
    ['Nebraska', 'Miami (FL)', 99.4, '3-0', 85.6, false],
    ['Texas', 'TCU', 60.7, '3-1', 25.3, true],
    ['Oregon', 'Missouri', 66.6, '3-1', 28.3, false],
    ['Penn State', 'Western Kentucky', 71.4, '3-1', 30.3, false],
  ],
  PITT: [
    ['Pitt', 'Michigan State', 95.1, '3-0', 57.5, false],
    ['Minnesota', 'Kansas', 53.1, '3-2', 21.6, true],
    ['BYU', 'Texas A&M', 67.5, '3-1', 28.8, false],
    ['Florida', 'Stanford', 73.6, '3-1', 31.1, false],
  ],
  UK: [
    ['Kentucky', 'Washington', 90.1, '3-0', 43.4, false],
    ['Purdue', 'Baylor', 63.2, '3-1', 26.8, false],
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
    ['Penn State', 'Oregon', 52.6, '3-2', 21.6, true],
  ],
  PITT: [
    ['Pitt', 'Minnesota', 87.3, '3-0', 37.9, true],
    ['Florida', 'BYU', 51.1, '3-2', 21.5, true],
  ],
  UK: [
    ['Kentucky', 'Purdue', 75.0, '3-1', 31.5, true],
    ['Wisconsin', 'Vanderbilt', 73.0, '3-1', 30.9, false],
  ],
  LOU: [
    ['Louisville', 'Tennessee', 72.5, '3-1', 30.7, false],
    ['Arizona State', 'SMU', 54.0, '3-1', 21.8, true],
  ],
};
const E8 = {
  NEB: [['Nebraska', 'Penn State', 96.8, '3-0', 65.1, false]],
  PITT: [['Pitt', 'Florida', 75.9, '3-1', 31.8, true]],
  UK: [['Kentucky', 'Wisconsin', 64.2, '3-1', 27.0, false]],
  LOU: [['Louisville', 'Arizona State', 69.5, '3-1', 29.6, false]],
};

/* Head-to-head model numbers the projection file priced (round-independent,
 * neutral-site). Used for the Final Four, where the real pairing differs
 * from the pairing the file assumed. */
const H2H = {
  'Louisville|Nebraska': { w: 'Nebraska', pct: 76.0, score: '3-1', exact: 31.8 },
  'Nebraska|Pitt': { w: 'Nebraska', pct: 64.9, score: '3-1', exact: 27.6 },
  'Kentucky|Louisville': { w: 'Louisville', pct: 54.9, score: '3-1', exact: 22.3 },
};

const REGIONS = [
  { id: 'NEB', name: 'Nebraska', full: 'Nebraska Regional', pos: 'Top Left', host: 'Lincoln, Neb.', overall: 1, record: '31-0' },
  { id: 'PITT', name: 'Pittsburgh', full: 'Pittsburgh Regional', pos: '', host: 'Pittsburgh, Pa.', overall: 2, record: '29-1' },
  { id: 'UK', name: 'Kentucky', full: 'Kentucky Regional', pos: '', host: 'Lexington, Ky.', overall: 3, record: '23-5' },
  { id: 'LOU', name: 'Louisville', full: 'Louisville Regional', pos: 'Bottom Left', host: 'Louisville, Ky.', overall: 4, record: '28-4' },
];

const TITLE_ODDS = [
  ['Nebraska', 60.2], ['Pitt', 20.7], ['Louisville', 7.4], ['Kentucky', 6.7],
  ['Wisconsin', 2.0], ['Arizona State', 0.7], ['Florida', 0.7], ['SMU', 0.6],
  ['BYU', 0.5], ['Tennessee', 0.5],
];
const REGION_WIN = { NEB: ['Nebraska', 95.2], PITT: ['Pitt', 68.0], UK: ['Kentucky', 53.9], LOU: ['Louisville', 55.6] };

/* Official results, verified against the source (ESPN/NCAA scoreboard).
 * Key: match id (e.g. 'NEB-R1-0'). Value: { w: winner, score: '3-1' }.
 * Round-agnostic — R2/S16/E8/SF/F use the same shape. Empty until games finish.
 * Refresh after each round with tools/update-results.mjs. Official results
 * lock the bracket and grade the model; the Reset button only clears YOUR
 * picks/results (localStorage), never these. */
const RESULTS = {
};

const UPSET_WATCH = [
  { round: 'Sweet 16', text: 'Florida over BYU', pct: 51.1 },
  { round: 'Sweet 16', text: 'Penn State over Oregon', pct: 52.6 },
  { round: 'Sweet 16', text: 'Arizona State over SMU', pct: 54.0 },
  { round: 'Round 1', text: 'UCLA over Colorado State', pct: 51.2 },
  { round: 'Round 1', text: 'Missouri over Hawaii', pct: 52.8 },
  { round: 'Round 2', text: 'Minnesota over Kansas', pct: 53.1 },
  { round: 'Round 2', text: 'Vanderbilt over Indiana', pct: 57.2 },
  { round: 'Final', text: 'Louisville over Kentucky (if they meet)', pct: 54.9 },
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
    return null;
  }
  if (id === 'SF1' || id === 'SF2' || id === 'F') {
    const key = parts.slice().sort().join('|');
    const h = H2H[key];
    if (h) return { w: h.w, pct: h.pct.toFixed(1) + '%', pctNum: h.pct, score: h.score, exact: h.exact, close: false, h2h: true };
    return null;
  }
  return null;
}

/* Actual result for a match: official RESULTS first (verified finals),
 * then a result the user marked in Results mode (winner only, no score).
 * Official results are locked — tapping a team on an officially graded
 * match does nothing. */
function getResult(id) {
  const off = RESULTS[id];
  if (off) return { w: off.w, score: off.score, official: true };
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
  let mC = 0, mT = 0, yC = 0, yT = 0;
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
    }
    if (userPicked || mp) {
      yT++; rb.yT++;
      const yours = userPicked ? pk : mp.w;
      if (yours === res) { yC++; rb.yC++; }
    }
  });
  return { mC: mC, mT: mT, yC: yC, yT: yT, byRound: byRound };
}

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

function matchCardHTML(id) {
  const parts = participants(id);
  const mp = modelPick(id, parts);
  const winner = effWinner(id);
  const label = matchLabel(id);
  const tbd = !parts[0] || !parts[1];
  const gr = getResult(id);
  let head = '<div class="match-tag"><span>' + esc(label) + '</span>';
  if (mp) head += '<span class="model-pct">MODEL ' + esc(mp.pct) + '</span>';
  if (gr) {
    const graded = !!mp;
    const ok = graded && mp.w === gr.w;
    head += '<span class="result-badge' + (graded ? (ok ? ' ok' : ' miss') : '') + '">Final'
      + (gr.score ? ' ' + esc(gr.score) : '') + '</span>';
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
      + (mp.h2h ? ' — head-to-head number from the projection file.' : '') + '</div>';
    if (mp.fairML) detail += '<div><b>Fair ML (pre-odds):</b> ' + esc(mp.fairML) + ' on ' + esc(mp.w) + '.</div>';
    if (mp.close) detail += '<div class="warn">Close — top two scorelines within 8 pts; the scoreline is least certain here.</div>';
  } else if (!tbd) {
    detail += '<div>No direct model price for this matchup — the projection file never priced these two teams against each other. Your call.</div>';
  }
  if (gr) {
    const ok = mp && mp.w === gr.w;
    detail += '<div><b>Result:</b> ' + esc(gr.w) + ' won' + (gr.score ? ' ' + esc(gr.score) : '') + '. '
      + (mp ? (ok ? '<span class="good">Model got it right.</span>' : '<span class="bad">Model missed this one.</span>') : 'No model call to grade.')
      + (gr.official ? ' <span class="muted-note">(official final)</span>' : ' <span class="muted-note">(marked by you)</span>') + '</div>';
  }
  const foot = '<div class="match-foot">'
    + '<button type="button" class="mini-btn" data-act="detail" data-id="' + id + '">Details</button>'
    + (state.picks[id] ? '<button type="button" class="mini-btn" data-act="model" data-id="' + id + '">↺ Model pick</button>' : '')
    + '</div>';
  return '<div class="match' + (winner ? ' decided' : '') + '" data-match="' + id + '">' + head + body
    + '<div class="match-detail" id="' + detailId + '" hidden>' + detail + '</div>' + foot + '</div>';
}

/* Model record tally: overall + per round, shown on the bracket view. */
function modelTallyHTML() {
  const s = scores();
  if (s.mT === 0) {
    return '<div class="model-tally">Model so far: no finals yet — finished games turn green when the model called them right, red when it missed.</div>';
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
  return '<div class="model-tally"><b>Model so far: ' + s.mC + '–' + (s.mT - s.mC) + '</b>' + chips + '</div>';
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
      + '<p>Model champion: <b>Nebraska</b> (60.2% title odds — probably too high).</p></div>';
  } else {
    html += '<div class="champion-card"><h3>Model champion</h3><div class="champ-name">Nebraska</div>'
      + '<p>60.2% title odds — beats Louisville 3-1 in the model&rsquo;s final (76.0% to win the match). Pick your own semifinal winners above and the champion updates.</p></div>';
  }
  html += '<div class="note-box"><b>About the semifinal pairing:</b> the projection file assumed Nebraska-region vs Pitt-region and Kentucky-region vs Louisville-region. The real bracket pairs <b>Nebraska-reg vs Louisville-reg</b> and <b>Kentucky-reg vs Pitt-reg</b>. The file never priced Kentucky vs Pitt directly, so Semifinal 2 has no model pick — it&rsquo;s your call. Win % shown on the other Final Four matches are the model&rsquo;s head-to-head numbers for those exact matchups.</div>';
  return html;
}

function renderOdds() {
  let html = '<h2 class="view-title">Title odds — model</h2>'
    + '<p class="view-sub">Exact bracket calculation, every possible opponent weighted. Nebraska&rsquo;s 60.2% is probably too high — the model&rsquo;s stretched tail inflates the top seed.</p>';
  html += '<div class="odds-list">';
  TITLE_ODDS.forEach(function (row, i) {
    const w = Math.max(2, row[1] / 60.2 * 100);
    html += '<div class="odds-row' + (i === 0 ? ' top' : '') + '"><span class="oname">' + esc(row[0]) + '</span>'
      + '<span class="obar"><i style="width:' + w.toFixed(1) + '%"></i></span>'
      + '<span class="opct">' + row[1].toFixed(1) + '%</span></div>';
  });
  html += '</div>';
  html += '<p class="caveat">Top 4 are the Dec 1 corrected run (correct semifinal pairing: Nebraska-reg vs Louisville-reg, Kentucky-reg vs Pitt-reg). The rest are the Nov 29 projection file.</p>';
  html += '<h3 class="section-h">Chance to win the region</h3><div class="region-win">';
  REGIONS.forEach(function (r) {
    const rw = REGION_WIN[r.id];
    html += '<span class="rw-chip"><b>' + esc(rw[0]) + '</b> ' + rw[1].toFixed(1) + '%</span>';
  });
  html += '</div>';
  html += '<p class="caveat">Kentucky&rsquo;s region is the softest for a 1-seed: Wisconsin has a 28.3% chance to win the region — the highest of any non-1-seed — and Kentucky is only 64.2% in the Elite 8. Pittsburgh&rsquo;s region is the second-toughest draw for its 1-seed (68.0% to win it).</p>';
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
      /* official finals are locked — tapping does nothing on those cards */
      if (RESULTS[id]) return;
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
