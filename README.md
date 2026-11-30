# NCAA Volleyball Bracket 2026 — Interactive Model Bracket

Interactive 64-team bracket for the 2026 NCAA DI Women's Volleyball
Tournament, with the Volleyball Ratings model picks pre-filled.

**Live:** https://milkmelove.github.io/volleyball-bracket-2026/

## What it does

- **Bracket view** — all four regionals, tap a team to advance it. Model
  picks (win % + set-score call) are pre-filled in gold; your picks flow
  into the next round. If your early pick changes a later matchup so the
  model never priced it, the app says so instead of inventing a number.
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
matchup, wherever the file priced it. The file never priced Kentucky vs
Pitt directly, so Semifinal 2 has no model pick — it's your call.

## Model caveats

Ratings refit through Sat Nov 28 finals (4,947 games), all matches
neutral-site. Regular-season ratings on single-elimination games are a
starting point, not locks. Nebraska's 58% title odds are probably too
high (stretched tail). 25 of 63 matches are flagged Close.

## Run locally / verify rendering

```sh
node --check app.js
python3 verify_data.py            # data cross-check
~/workspace/booktok/render/venv/bin/python shot.py   # Playwright screenshots + interaction tests
```

## Deploy

GitHub Pages via `.github/workflows/deploy.yml` (official Pages flow:
upload-pages-artifact + deploy-pages). Push to `main` deploys.
