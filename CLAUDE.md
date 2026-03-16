# Fidelity Portfolio Rebalancer — Claude Code Handoff

## Project Status

Design and planning are complete. Project scaffolding (Tasks 1-3) is done. **Implementation starts at Task 4.**

## Completed Tasks

- **Task 1:** Next.js project scaffolded with TypeScript, Tailwind, Vitest
- **Task 2:** Shared types defined in `src/lib/types.ts`
- **Task 3:** Test fixtures created in `test/fixtures/`

## Remaining Dependencies to Install

Before starting Task 4, install:
```bash
npm install papaparse
npm install --save-dev @types/papaparse @testing-library/react @testing-library/jest-dom jsdom
```

## Documents

All in `docs/`:

- `2026-03-15-fidelity-rebalancer-design.md` — **Design spec** (reviewed and approved). Contains all requirements, algorithm definitions, edge cases, and UI flow.
- `2026-03-15-fidelity-rebalancer.md` — **Implementation plan** (reviewed and approved). Contains 17 tasks across 4 chunks with complete code, test cases, and exact file paths.
- `sample-fidelity-export.csv` — **Real Fidelity positions CSV** used as the `test/fixtures/valid-portfolio.csv` fixture.

## How to Execute

The implementation plan is designed for subagent-driven development with TDD. Use `superpowers:subagent-driven-development` to execute it.

**Start at Task 4** (CSV parser implementation). Tasks 1-3 are already committed.

## Remaining Tasks

### Chunk 1 (continued):
- Task 4: CSV parser implementation (TDD)
- Task 5: Formatting utilities

### Chunk 2 — Rebalancing Engine:
- Task 6: Rebalancer — selling disabled, Case 1 (full rebalance)
- Task 7: Rebalancer — Cases 2 (partial) and 3 (wait)
- Task 8: Rebalancer — selling enabled
- Task 9: Rebalancer — edge cases

### Chunk 3 — UI Components:
- Task 10: CsvUpload component
- Task 11: AllocationTable component
- Task 12: ConfigPanel component
- Task 13: Recommendation component
- Task 14: PreviewTable component

### Chunk 4 — Assembly:
- Task 15: Main page — wire everything together
- Task 16: Build verification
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
