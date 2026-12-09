# NCAA Volleyball Bracket 2026 — Interactive Model Bracket

Interactive 64-team bracket for the 2026 NCAA DI Women's Volleyball
Tournament, with the Volleyball Ratings model picks pre-filled.

**Live:** https://milkmelove.github.io/volleyball-bracket-2026/

## What it does

- **Bracket view** — all four regionals, tap a team to advance it. Model
  picks (win % + set-score call) are pre-filled in gold; your picks flow
  into the next round. If an upset or your pick changes a later matchup,
  that pairing is priced from the implied team strengths, so every slot
  always has model odds.
- **Final Four view** — semifinals (Thu Dec 17) and championship
  (Sun Dec 20, 3:30 p.m. ET, ABC, Alamodome, San Antonio), plus the
  model champion card.
- **Title Odds view** — model title odds (top 10) and chance to win
  each region.
- **Compare view** — model vs your score once results are marked, every
  place you disagree with the model, and the 8 matches where the bracket
  is most likely to break.
- **Results mode** — tap the team that actually won. Results lock the
  bracket and grade the model (and you). Picks and results save on the
  device (localStorage).

## Data — verified against source

- `ncaa-bracket-projection-2026-11-29.md` — all 63 set-score calls,
  title odds, region win %.
- `ncaa-r1-preodds-2026-11-29.md` — Round 1 calibrated win % and fair
  moneyline prices.
- Dec 1 corrected title odds (top 4 only) — Nebraska 60.2, Pitt 20.7,
  Louisville 7.4, Kentucky 6.7 — recomputed from the correct semifinal
  pairing (Nebraska-reg vs Louisville-reg, Kentucky-reg vs Pitt-reg).
  The remaining title odds are the Nov 29 file.
- Dec 9, 2026 re-solve (resolve-dec9.py / resolve-dec9.json): strengths,
  S16/E8 picks, H2H, title odds and region win re-solved off the 7 priced
  DraftKings Sweet 16 moneylines (BettingView NJ), ridge-regularized
  (lambda=1.0) to the Nov 29 strengths. S16 pairings are the actual Round 2
  winners — Kansas beat Minnesota, Indiana beat Vanderbilt — and Nebraska–
  Texas had no line yet, so both stay at pre-tournament strengths. Title
  odds now Nebraska 54.7, Pitt 21.6, Kentucky 9.2, Louisville 8.3.
  `verify_data.py` checks S16/E8/H2H/title/region against the Dec 9
  re-solve; `shot.py` render-tests the refreshed app.
- `verify_data.py` cross-checks every matchup, set score, win %, fair
  price, title odd and region win % in this app against those files
  (plus the bracket generator in `~/workspace/volleyball/bracket-widget/`).
  Run it with `python3 verify_data.py` — it must print ALL DATA CHECKS PASSED.

## One correction worth knowing

The projection file assumed the semifinals pair Nebraska-region vs
Pitt-region and Kentucky-region vs Louisville-region. The real bracket
pairs **Nebraska-reg vs Louisville-reg** and **Kentucky-reg vs Pitt-reg**
(overall seeds 1v4 and 2v3). This app uses the real pairing. Semifinal
and final win % shown are the model's head-to-head numbers for that exact
matchup, wherever the file priced it. Every alternate pairing is priced
from the team strengths implied by the 63 priced matchups (solving their
win % as logistic strength differences reproduces each priced matchup),
so whichever team advances in any slot has model odds and a set-score call.

## Model caveats

Ratings refit through Sat Nov 28 finals (4,947 games), all matches
neutral-site. Regular-season ratings on single-elimination games are a
starting point, not locks. Nebraska's 60.2% title odds are probably too
high (stretched tail). 25 of 63 matches are flagged Close.

## Results — grading the model as games finish

Official finals live in `RESULTS` in `app.js` (`{ w: winner, score: '3-1' }`,
keyed by match id, e.g. `'NEB-R1-0'`). A finished game shows a
`Final 3-1` badge on its card and the model's pick turns green (right)
or red (wrong); the bracket view carries a "Model so far: W–L" tally,
overall and per round, plus an "Exact H–T" chip counting exact
set-score calls (hits of total graded finals — winners are 10-0 so
far, exact only 5-10). A final where the model called the exact
scoreline also gets a small EXACT marker on its card. Official results
lock the bracket and are never cleared by Reset (that only clears your
picks/results). Refresh after each round with:

```sh
node tools/update-results.mjs 20261203 20261204   # print new RESULTS entries
node tools/update-results.mjs 20261203 --write    # write them into app.js
```

The script fetches the ESPN scoreboard JSON for the given dates, maps
completed games to bracket rows by team name, and prints (or writes)
the entries to add. It never guesses a score: games it cannot map are
listed as warnings for a manual add. Cross-check finals on
[NCAA.com live updates](https://www.ncaa.com/live-updates/volleyball-women/d1/ncaa-womens-volleyball-regionals-live-updates-bracket-scores)
before deploying.

## Live scores — the app polls ESPN itself

On tournament game days (Dec 3–6, 10–13, 17, 20) the app fetches the
same ESPN scoreboard JSON directly in the browser every 2 minutes
while any of today's games is in progress or still to play, and a game
that goes final renders immediately — same `Final 3-1` badge, green/red
model grade, and updated tally — with no reload and no deploy. Games
still playing show a live set score instead: an amber pulsing
`LIVE 2-1 · 4th set 18-15` badge on the card (set score in card order,
current set, and the current set's running points where the feed
carries them — verified Dec 3 against the real feed: each team's
per-set `linescores` hold the running points, and `competitor.score`
holds sets won). Between sets the badge shows the set score and label
only ("End of 2nd set", no points — the last completed set's points
are not current). A live score is never graded and never counts toward
either tally; it flips to the Final badge the moment the game ends.
ESPN sends `Access-Control-Allow-Origin: *` on that endpoint, so the
cross-origin fetch works from the GitHub Pages origin. A failed fetch
keeps the last known state and retries on the next poll; polling pauses
while the tab is hidden and stops once all of today's games are final
(or on non-game days, when it never starts). Live finals lock the
bracket the same way official ones do, and a baked-in `RESULTS` entry
always wins if the two ever disagree. A "Live · updated H:MM ET" line
sits under the tally while polling is active.

**Fixed Dec 3:** `tools/update-results.mjs` used to read
`team.displayName` ("Miami Hurricanes"), which matches neither its
alias table nor the app's team names — run against Dec 3 it mapped 0
of the 5 finals, all warnings. It now extracts the alias table from
app.js (`LIVE_ALIASES`, the same table the in-browser poller uses) and
reads `shortDisplayName` first ("Miami", "Wright St", "S Dakota St"),
falling back to `displayName` — verified Dec 3: 5 of 5 finals mapped
with the right winner and set score, and the twice-daily crons now bake
finals in as they land.

## Run locally / verify rendering

```sh
node --check app.js
python3 verify_data.py            # data cross-check
~/workspace/booktok/render/venv/bin/python shot.py   # Playwright screenshots + interaction tests
```

## Deploy

GitHub Pages via `.github/workflows/deploy.yml` (official Pages flow:
upload-pages-artifact + deploy-pages). Push to `main` deploys.
