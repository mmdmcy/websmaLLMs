# Data

## Session bundle

This site now consumes the exported benchmark session bundle from `smaLLMs`.

Primary file:

- `public/data/latest-session.json`

Agent harness file:

- `public/data/agent-harness/latest.json`

Codex reasoning-effort file:

- `public/data/reasoning-efforts/latest.json`

The benchmark repo can mirror that file automatically when it exports a run:

- `../smaLLMs/website_exports/latest/session.json`
- mirrored to `public/data/latest-session.json`
- mirrored agent-harness summaries to `public/data/agent-harness/latest.json`
- mirrored Codex reasoning-effort sweeps to `public/data/reasoning-efforts/latest.json`

The UI supports two data paths:

- auto-load the mirrored `public/data/latest-session.json`
- manually import any exported `session.json` from the toolbar

## What the site renders

The session bundle is intentionally dense. The site reads and displays:

- run metadata and reproducibility info
- leaderboard rows across all models
- per-benchmark coverage and metric matrix
- per-evaluation metrics and artifact paths
- sample-level prompt, response, parsed answer, correctness, latency, tokens, and raw provider metadata
- coding-agent harness summaries with findings, pass/fail, duration, reported token usage, peak RSS, changed files, and quality signals
- Codex model/effort sweeps with per-variant pass rate, duration, reported tokens, file-scope signals, and explicit temperature metadata
