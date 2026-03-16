# Fidelity Portfolio Rebalancer — Design Spec

**Date:** 2026-03-15
**Author:** Mike + Claude
**Status:** Draft

---

## Problem Statement

Fidelity does not offer portfolio rebalancing tools to free-tier users. Mike holds several ETFs in a traditional brokerage account and dollar-cost averages quarterly. Each time new cash is added, he wants to rebalance his portfolio toward target allocations without paying for a premium tool.

## Solution

A stateless, client-side Next.js web app deployed on Vercel. No backend, no database, no authentication. The user uploads a Fidelity positions CSV, sets target allocations, and receives actionable rebalancing instructions to execute manually on Fidelity.

---

## Architecture

- **Framework:** Next.js (static export)
- **Hosting:** Vercel free tier
- **Backend:** None. All logic runs client-side.
- **External APIs:** None. Fidelity's CSV includes current prices and values.
- **Persistence:** None. Stateless per session.
- **Auth:** None.

---

## User Flow

1. Drag-and-drop upload of Fidelity positions CSV
2. App parses CSV and displays current allocation table
3. SPAXX balance shown as "Available Cash"
4. User optionally enters an "Additional Cash" amount (default: $0)
5. User enters target % per ticker (must sum to 100%)
6. User toggles "Allow Selling" (default: off)
7. App runs rebalancing engine and displays recommendation
8. User reviews action list + before/after allocation preview
9. User manually executes trades on Fidelity

---

## CSV Parser

### Input Format

Fidelity exports positions as CSV with the following columns:

```
Account Number, Account Name, Symbol, Description, Quantity, Last Price,
Last Price Change, Current Value, Today's Gain/Loss Dollar,
Today's Gain/Loss Percent, Total Gain/Loss Dollar, Total Gain/Loss Percent,
Percent Of Account, Cost Basis Total, Average Cost Basis, Type
```

### Parsing Rules

- **Row classification:** Each row is either a cash position or an ETF holding.
- **Cash detection:** Identified by symbol ending in `**` (e.g., `SPAXX**`). Has no Quantity or Last Price — only Current Value. This value becomes base deployable cash.
- **Value extraction:** Strip `$`, `+`, `,` from monetary fields. Strip `%`, `+` from percentage fields.
- **Termination:** Stop parsing at the first blank row. Everything after is legal disclaimers.
- **Required columns:** Symbol, Quantity, Last Price, Current Value. All others are informational.
- **Trailing comma:** Each data row has a trailing comma after the Type column — parser must handle this.

### Output Structure

```typescript
interface ParsedPortfolio {
  cash: number;            // SPAXX Current Value
  holdings: Holding[];
  totalValue: number;      // Sum of all Current Values including cash
}

interface Holding {
  symbol: string;          // e.g., "VTI"
  description: string;     // e.g., "VANGUARD INDEX FDS..."
  quantity: number;        // e.g., 96.424
  price: number;           // Last Price, e.g., 326.13
  value: number;           // Current Value, e.g., 31446.75
  percentOfAccount: number; // e.g., 59.94
}
```

### Validation

- Reject files that don't contain expected column headers. Show: "Missing columns: [list]. This doesn't look like a Fidelity positions CSV."
- Reject transaction history CSVs (different column structure).
- Require at least one non-cash holding.
- Skip rows with missing/zero/negative Quantity or Price (treat as unparseable, warn user).
- All monetary math uses 2 decimal places (cents). Share quantities preserve up to 3 decimal places (matching Fidelity's format).

---

## Rebalancing Engine

### Inputs

- `holdings: Holding[]` — parsed ETF positions
- `cash: number` — SPAXX balance
- `additionalCash: number` — user-entered additional cash (default: 0)
- `targets: Record<string, number>` — target % per ticker (must sum to 100)
- `allowSelling: boolean` — whether sell orders are permitted (default: false)

### Derived Values

- `deployableCash = cash + additionalCash`
- `totalPortfolioValue = sum of all holding values + deployableCash`

### Common Rules

**Ordering:** Whenever tickers must be sorted (for buy or sell priority), sort by absolute gap size (largest first). Tiebreaker: alphabetical by symbol. This rule applies to both selling-disabled and selling-enabled algorithms.

**Greedy allocation:** "Greedy" means: take the first ticker in the sorted list, buy as many whole shares as `floor(remainingCash / price)` allows, subtract the cost from remaining cash, then move to the next ticker. If a ticker gets 0 shares (price exceeds remaining cash), skip it and try the next. Stop when cash is exhausted or no ticker can receive >= 1 share.

**Rounding tolerance:** A ticker is considered "at target" if its gap (absolute value) is less than the price of one share of that ticker. Such tickers are skipped — no buy or sell is generated.

### Algorithm: Selling Disabled (default)

**Step 1 — Compute gaps:**

For each ticker, calculate:
- `targetValue = totalPortfolioValue * (target% / 100)`
- `gap = targetValue - currentValue`
- Positive gap = underweight, negative gap = overweight

**Step 2 — Tentatively allocate shares:**

Sort underweight tickers by gap size (largest gap first). Tiebreaker: alphabetical by symbol.

For Case 1 (full rebalance): compute `sharesToBuy = floor(gap / price)` for each underweight ticker. For Case 2 (greedy): pour all cash into the most underweight ticker first — `sharesToBuy = floor(remainingCash / price)` — then move to the next until cash is exhausted.

**Step 3 — Round to whole shares and evaluate impact:**

All share counts are rounded down (floor). After rounding, compute the actual allocation shift each buy would produce: `shift = (sharesToBuy * price) / totalPortfolioValue * 100`.

**Step 4 — Determine case (post-rounding):**

The 0.5% threshold is evaluated AFTER rounding to whole shares. This prevents recommending trades that look good in theory but produce negligible impact after rounding.

- **Case 1 (Full rebalance):** `deployableCash >= sum of all positive gaps`
  - Buy `floor(gap / price)` shares for each underweight ticker
  - Overweight tickers are left alone (no selling)
  - Report leftover cash after rounding

- **Case 2 (Partial, worthwhile):** Cash doesn't cover all gaps, but at least one buy (after rounding) shifts that ticker's allocation by >= 0.5 percentage points
  - Use greedy allocation from Step 2
  - If a buy rounds down to 0 shares for a ticker, skip it and move remaining cash to the next ticker
  - Continue until cash is exhausted or no more tickers can receive >= 1 share

- **Case 3 (Wait):** No buy of any underweight ticker (after rounding to whole shares) would shift its allocation by >= 0.5 percentage points
  - Suggest waiting until next quarter
  - Display minimum additional cash needed for full rebalance

### Algorithm: Selling Enabled

**Step 1 — Compute ideal allocation:**

For each ticker, compute `idealValue = totalPortfolioValue * (target% / 100)`.

**Step 2 — Generate sell orders (overweight positions only):**

For tickers where `currentValue > idealValue`, compute `sharesToSell = floor((currentValue - idealValue) / price)`. Process sells from most overweight to least overweight.

A ticker is never both sold and bought. If a ticker is overweight, it only appears as a sell. If underweight, only as a buy. If at target (within rounding tolerance), it is skipped.

**Step 3 — Compute available cash after sells:**

`totalCash = deployableCash + sum(sharesToSell * price for each sell)`

**Step 4 — Generate buy orders (underweight positions only):**

For tickers where `currentValue < idealValue`, compute `sharesToBuy = floor(gap / price)`. Allocate from most underweight first (same greedy logic as selling-disabled Case 2) using `totalCash` from Step 3.

**Step 5 — Constraints:**
- A ticker appears in EITHER sell list or buy list, never both
- Display a tax disclaimer: "Selling may trigger capital gains tax. This is not tax advice."
- Report leftover cash after all rounding

### Minimum Cash Calculator

When selling is disabled: compute and display the minimum additional cash (beyond current SPAXX) needed for a full rebalance without selling. Formula: `max(0, sum of all positive gaps - deployableCash)`, rounded up to the nearest dollar.

When selling is enabled: display "N/A — selling covers the rebalance" since overweight positions fund underweight ones.

---

## UI Design

Single page with progressive disclosure — sections reveal as the user completes each step.

### Step 1: Upload

- Drag-and-drop zone for CSV file
- Accepts `.csv` files only
- Error message if file doesn't match Fidelity format

### Step 2: Current Allocation

- Table: Ticker | Description | Shares | Price | Value | Current %
- SPAXX shown separately above the table as "Available Cash: $X,XXX.XX"
- Total portfolio value displayed

### Step 3: Configuration

- "Additional Cash" input field (default: $0)
- Total deployable cash displayed: "Cash to deploy: $[SPAXX + additional]"
- Target % input field per ticker
- Running total with validation (must equal 100%)
- "Allow Selling" checkbox (default: unchecked)
- Tax reminder shown when selling is enabled

### Step 4: Recommendation

- Case indicator (full rebalance / partial buy / wait)
- Action list: "Buy X shares of [TICKER] at ~$[PRICE] — ~$[AMOUNT]"
- If selling enabled: "Sell X shares of [TICKER]" listed first
- Remaining cash after rounding
- Minimum additional cash needed for full rebalance (always shown)

### Step 5: Preview & Confirmation

- Side-by-side table: Ticker | Current % | Target % | After Rebalance %
- Remaining cash shown as "Uninvested: $X.XX"
- Copyable/printable action list
- Disclaimer: "You are responsible for executing these trades on Fidelity."
- No execution button — instructions only

---

## Edge Cases

| Case | Behavior |
|------|----------|
| Invalid CSV format | Error: "This doesn't look like a Fidelity positions CSV" |
| Transaction history CSV uploaded | Error: different column structure detected |
| No cash (SPAXX = $0, additional = $0) | Show allocation only; suggest adding cash or enabling selling |
| Single ticker + cash | Recommend buying more of that ticker |
| Targets don't sum to 100% | Disable calculate button, show remaining %. Tolerance: must be exactly 100.00% (2 decimal places). Form-level validation prevents submission by any means. |
| Negative additional cash entered | Reject. Minimum value is $0. |
| Target of 0% for a held ticker | Allowed. When selling disabled, ticker is ignored (no buys). When selling enabled, entire position is sold. |
| All tickers at target | "Your portfolio is balanced. No action needed." |
| Sell-and-rebuy same ticker | Never generated, even with selling enabled |
| Fractional share rounding | Round down, report leftover cash |

---

## Security

- No credentials stored or transmitted
- No API keys (no external API calls)
- No backend server
- CSV parsed entirely client-side in the browser
- No data leaves the user's browser
- Static site — no server-side code execution

---

## Out of Scope (v1)

- Automated trade execution via Fidelity API
- Account authentication / Plaid integration
- Historical rebalance tracking
- Multi-account support
- Asset-class-based allocation (ticker-level only)
- Fractional share support
- Tax-lot optimization for sells

---

## Tech Stack

| Component | Choice |
|-----------|--------|
| Framework | Next.js (static export) |
| Language | TypeScript |
| Styling | TBD (Tailwind CSS likely) |
| Hosting | Vercel free tier |
| Testing | TBD |
| CSV parsing | Client-side (Papa Parse or custom) |
