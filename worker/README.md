# Make a Lesson server

A Cloudflare Worker that asks Claude for a lesson or a quick check and returns it. It keeps no
uploads and no lessons, only counters (lessons per family per month, requests per day).

- `POST /v1/lesson` body `{ mode: own | upload | book | check, grade, subject, minutes, note, topic, book, files, check }`
- `POST /v1/check` body `{ grade, subject, count, note }`
- `GET /v1/usage` this family's count this month
- `GET /v1/health`

Every call except health needs an allowed `Origin` and an `X-Family` code (a random code the app makes).
Settings are in `wrangler.toml`. Secrets: `ANTHROPIC_API_KEY`, and later `PASS_SECRET`.

Run locally: put `ANTHROPIC_API_KEY=...` in `worker/.dev.vars` (never commit it), then `npx wrangler dev`.
For tests without a key, also set `ANTHROPIC_BASE` to a stand-in server.

Publishing: `.github/workflows/deploy-lesson-server.yml`, see `docs/make-a-lesson-handoff.md`.
