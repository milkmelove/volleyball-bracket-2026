#!/usr/bin/env node
/* Fetch completed NCAA women's volleyball games from the ESPN scoreboard
 * API and print (or --write) RESULTS entries for app.js.
 *
 * Usage:
 *   node tools/update-results.mjs 20261203 20261204        # print new entries
 *   node tools/update-results.mjs 20261203 --write         # write them into app.js
 *   node tools/update-results.mjs                          # defaults to today (ET)
 *
 * How it works: for each date it pulls
 *   site.api.espn.com/apis/site/v2/sports/volleyball/womens-college/scoreboard
 * and keeps events whose status is final. The winner and set score come
 * from the per-set linescores (3-0 / 3-1 / 3-2 from the winner's side).
 * Teams are matched to bracket display names. The alias table is read
 * from app.js (LIVE_ALIASES) — the same table the in-browser live poller
 * uses — so the two can never drift apart. ESPN's displayName carries
 * the mascot ("Miami Hurricanes"), which matches nothing, so names are
 * resolved from shortDisplayName first ("Miami", "Wright St",
 * "S Dakota St"), falling back to displayName.
 *
 * It never guesses: a completed game it cannot map (unknown team name,
 * or a matchup the bracket logic cannot place) is printed as a WARNING
 * for a manual add. Cross-check finals on NCAA.com live updates before
 * deploying. No secrets, no paid APIs — just the public ESPN scoreboard.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP_JS = join(ROOT, 'app.js');
const API = 'https://site.api.espn.com/apis/site/v2/sports/volleyball/womens-college-volleyball/scoreboard';

const REGIONS = ['NEB', 'PITT', 'UK', 'LOU'];
const ROUND_ORDER = ['R1', 'R2', 'S16', 'E8', 'SF1', 'SF2', 'F'];

function norm(name) {
  return String(name).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/* ---------- read the bracket out of app.js ---------- */
function extractConst(src, name) {
  const m = src.match(new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\n\\});'));
  if (!m) throw new Error('could not find const ' + name + ' in app.js');
  return new Function('return (' + m[1] + ')')();
}

const js = readFileSync(APP_JS, 'utf-8');
const R1 = extractConst(js, 'R1');
const R2 = extractConst(js, 'R2');
const S16 = extractConst(js, 'S16');
const E8 = extractConst(js, 'E8');
const H2H = extractConst(js, 'H2H');
const RESULTS = extractConst(js, 'RESULTS');
/* Alias table shared with the in-browser live poller (app.js LIVE_ALIASES)
 * — extracted, not copied, so the script and the poller can never drift. */
const ALIASES = extractConst(js, 'LIVE_ALIASES');

const ALL_IDS = [];
for (const r of REGIONS) {
  for (let i = 0; i < 8; i++) ALL_IDS.push(r + '-R1-' + i);
  for (let i = 0; i < 4; i++) ALL_IDS.push(r + '-R2-' + i);
  for (let i = 0; i < 2; i++) ALL_IDS.push(r + '-S16-' + i);
  ALL_IDS.push(r + '-E8-0');
}
ALL_IDS.push('SF1', 'SF2', 'F');

function parseId(id) {
  const m = id.match(/^([A-Z]+)-(R1|R2|S16|E8)-(\d+)$/);
  return m ? { region: m[1], round: m[2], idx: +m[3] } : null;
}

function modelPick(id, parts) {
  if (!parts || !parts[0] || !parts[1]) return null;
  const p = parseId(id);
  if (p) {
    if (p.round === 'R1') return { w: R1[p.region][p.idx][3] };
    const table = { R2, S16, E8 }[p.round];
    const row = table[p.region][p.idx];
    if (row && parts.includes(row[0]) && parts.includes(row[1])) return { w: row[0] };
    return null;
  }
  if (id === 'SF1' || id === 'SF2' || id === 'F') {
    const h = H2H[parts.slice().sort().join('|')];
    return h ? { w: h.w } : null;
  }
  return null;
}

function winnerOf(id, results) {
  const parts = participants(id, results);
  if (!parts[0] || !parts[1]) return null;
  if (results[id]) return results[id].w;
  const mp = modelPick(id, parts);
  return mp ? mp.w : null;
}

function participants(id, results) {
  const p = parseId(id);
  if (p) {
    if (p.round === 'R1') { const m = R1[p.region][p.idx]; return [m[0], m[2]]; }
    if (p.round === 'R2') return [winnerOf(p.region + '-R1-' + (2 * p.idx), results), winnerOf(p.region + '-R1-' + (2 * p.idx + 1), results)];
    if (p.round === 'S16') return [winnerOf(p.region + '-R2-' + (2 * p.idx), results), winnerOf(p.region + '-R2-' + (2 * p.idx + 1), results)];
    if (p.round === 'E8') return [winnerOf(p.region + '-S16-0', results), winnerOf(p.region + '-S16-1', results)];
  }
  if (id === 'SF1') return [winnerOf('NEB-E8-0', results), winnerOf('LOU-E8-0', results)];
  if (id === 'SF2') return [winnerOf('UK-E8-0', results), winnerOf('PITT-E8-0', results)];
  if (id === 'F') return [winnerOf('SF1', results), winnerOf('SF2', results)];
  return [null, null];
}

/* ---------- ESPN scoreboard ---------- */
const APP_TEAMS = new Set();
for (const r of REGIONS) for (const m of R1[r]) { APP_TEAMS.add(m[0]); APP_TEAMS.add(m[2]); }

function appName(espnName) {
  if (!espnName) return null;
  const n = norm(espnName);
  if (ALIASES[n]) return ALIASES[n];
  for (const t of APP_TEAMS) if (norm(t) === n) return t;
  return null;
}

function setScoreFromLinescores(a, b) {
  // a, b: { linescores: [{value}] } — sets won = sets with the higher score.
  if (!a.linescores || !b.linescores || a.linescores.length === 0) return null;
  let wa = 0, wb = 0;
  for (let i = 0; i < Math.min(a.linescores.length, b.linescores.length); i++) {
    const va = +a.linescores[i].value, vb = +b.linescores[i].value;
    if (va > vb) wa++; else if (vb > va) wb++;
  }
  if (wa === 3 || wb === 3) return wa > wb ? wa + '-' + wb : wb + '-' + wa;
  return null;
}

async function fetchDate(date) {
  const url = API + '?dates=' + date;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error('ESPN scoreboard ' + date + ' -> HTTP ' + res.status);
  return res.json();
}

function sortKey(id) {
  const p = parseId(id);
  if (p) return [ROUND_ORDER.indexOf(p.round), REGIONS.indexOf(p.region), p.idx];
  return [ROUND_ORDER.indexOf(id), 0, 0];
}

/* ---------- main ---------- */
const args = process.argv.slice(2);
const write = args.includes('--write');
const dates = args.filter(a => a !== '--write');
if (dates.length === 0) {
  const now = new Date();
  const et = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  dates.push(et.replace(/-/g, ''));
}

const merged = { ...RESULTS };
const added = [];
const warnings = [];
let completed = 0;

for (const date of dates) {
  let data;
  try {
    data = await fetchDate(date);
  } catch (e) {
    console.error('ERROR ' + date + ': ' + e.message);
    console.error('If the ESPN API is unreachable from here, check finals on NCAA.com and add RESULTS entries by hand.');
    process.exitCode = 1;
    continue;
  }
  for (const ev of data.events || []) {
    const comp = (ev.competitions || [])[0];
    if (!comp) continue;
    const st = comp.status && comp.status.type;
    if (!st || st.state !== 'post') continue;
    completed++;
    const [ca, cb] = comp.competitors || [];
    if (!ca || !cb) { warnings.push(date + ': event ' + (ev.id || '?') + ' has no competitors'); continue; }
    let winComp = ca.winner ? ca : cb.winner ? cb : null;
    if (!winComp && ca.score != null && cb.score != null && ca.score !== cb.score) {
      winComp = ca.score > cb.score ? ca : cb; // winner flag sometimes absent; sets won decides
    }
    const loseComp = winComp === ca ? cb : ca;
    if (!winComp) { warnings.push(date + ': completed game with no winner flag: ' + (ca.team && ca.team.displayName) + ' vs ' + (cb.team && cb.team.displayName)); continue; }
    /* Prefer shortDisplayName: displayName carries the mascot
     * ("Miami Hurricanes") and matches nothing. Same order as the
     * in-browser live poller (app.js). */
    const wName = appName(winComp.team.shortDisplayName) || appName(winComp.team.displayName);
    const lName = appName(loseComp.team.shortDisplayName) || appName(loseComp.team.displayName);
    if (!wName || !lName) {
      warnings.push(date + ': cannot map team name(s): ' + (winComp.team.displayName) + ' vs ' + (loseComp.team.displayName));
      continue;
    }
    let score = setScoreFromLinescores(winComp, loseComp);
    if (!score && winComp.score != null && loseComp.score != null) score = winComp.score + '-' + loseComp.score;
    if (!score) { warnings.push(date + ': no set score for ' + wName + ' vs ' + lName + ' (add manually)'); continue; }
    // find the match id by walking the bracket with merged results so far
    let found = null;
    for (const id of ALL_IDS) {
      const parts = participants(id, merged);
      if (parts[0] && parts[1] && ((parts[0] === wName && parts[1] === lName) || (parts[0] === lName && parts[1] === wName))) { found = id; break; }
    }
    if (!found) { warnings.push(date + ': cannot place ' + wName + ' ' + score + ' ' + lName + ' in the bracket (add manually)'); continue; }
    const prev = merged[found];
    if (prev && prev.w === wName && prev.score === score) continue; // already there
    merged[found] = { w: wName, score };
    added.push({ id: found, w: wName, score, updated: !!prev });
  }
}

added.sort((a, b) => {
  const ka = sortKey(a.id), kb = sortKey(b.id);
  return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
});

console.log('Completed games seen: ' + completed + ' across ' + dates.join(', '));
console.log('New/updated RESULTS entries: ' + added.length);
for (const a of added) {
  console.log("  '" + a.id + "': { w: '" + a.w + "', score: '" + a.score + "' }," + (a.updated ? '  // updated' : ''));
}
if (warnings.length) {
  console.log('Warnings (' + warnings.length + '):');
  for (const w of warnings) console.log('  ! ' + w);
}
if (!added.length && !warnings.length) console.log('Nothing to add — RESULTS is up to date for these dates.');

if (write && added.length) {
  const entries = Object.keys(merged).sort((a, b) => {
    const ka = sortKey(a), kb = sortKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  }).map(id => "  '" + id + "': { w: '" + merged[id].w + "', score: '" + merged[id].score + "' },");
  const next = js.replace(/const RESULTS = \{[\s\S]*?\n\};/, 'const RESULTS = {\n' + entries.join('\n') + '\n};');
  if (next === js) { console.error('ERROR: could not rewrite the RESULTS block in app.js'); process.exit(1); }
  writeFileSync(APP_JS, next);
  console.log('Wrote ' + added.length + ' entr' + (added.length === 1 ? 'y' : 'ies') + ' into app.js. Verify with: node --check app.js && python3 verify_data.py');
  console.log('Then deploy (push to main) and re-check the live site.');
}
