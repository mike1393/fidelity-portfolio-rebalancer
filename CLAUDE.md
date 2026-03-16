# Fidelity Portfolio Rebalancer — Claude Code Handoff

## Project Status

All tasks complete. **Ready for final commit and deploy.**

## Completed Tasks

- **Task 1:** Next.js project scaffolded with TypeScript, Tailwind, Vitest
- **Task 2:** Shared types defined in `src/lib/types.ts`
- **Task 3:** Test fixtures created in `test/fixtures/`
- **Task 4:** CSV parser implemented with TDD (`src/lib/csv-parser.ts`, 5 tests passing)
- **Task 5:** Formatting utilities (`src/lib/format.ts`)
- **Task 6:** Rebalancer — selling disabled, Case 1 (full rebalance)
- **Task 7:** Rebalancer — Cases 2 (partial) and 3 (wait)
- **Task 8:** Rebalancer — selling enabled
- **Task 9:** Rebalancer — edge cases (20 total tests passing)
- **Task 10:** CsvUpload component
- **Task 11:** AllocationTable component
- **Task 12:** ConfigPanel component
- **Task 13:** Recommendation component
- **Task 14:** PreviewTable component
- **Task 15:** Main page wired up with progressive disclosure flow
- **Task 16:** Build verification — 20 tests pass, static export succeeds

## Environment Note

Use Linux-native Node.js in WSL: `export PATH="/home/mike/.local/node/bin:$PATH"` before running npm/npx.

## Documents

All in `docs/`:

- `2026-03-15-fidelity-rebalancer-design.md` — **Design spec** (reviewed and approved).
- `2026-03-15-fidelity-rebalancer.md` — **Implementation plan** (reviewed and approved).
- `sample-fidelity-export.csv` — **Real Fidelity positions CSV** used as the `test/fixtures/valid-portfolio.csv` fixture.

## Remaining Tasks

- Task 17: Final commit + deploy readiness

## Key Architecture Decisions

- Pure client-side Next.js static export — no backend, no API routes, no database, no auth
- CSV parser and rebalancing engine are standalone TypeScript modules tested via Vitest
- React components consume these modules in a progressive disclosure flow
- Deploy to Vercel free tier
- No external API calls — Fidelity CSV includes all needed price/value data

## Tech Stack

- Next.js (static export)
- TypeScript
- Tailwind CSS
- Vitest (testing)
- Papa Parse (CSV parsing)
