# Fidelity Portfolio Rebalancer Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a stateless, client-side Next.js web app that parses a Fidelity positions CSV and generates portfolio rebalancing instructions.

**Architecture:** Pure client-side single-page app. CSV parser and rebalancing engine are standalone TypeScript modules with no UI dependencies, tested via Vitest. React components consume these modules and orchestrate a step-by-step flow. No backend, no API routes, no database.

**Tech Stack:** Next.js 14 (static export), TypeScript, Tailwind CSS, Vitest, Papa Parse

**Spec:** `docs/superpowers/specs/2026-03-15-fidelity-rebalancer-design.md`

---

## File Structure

```
fidelity-rebalancer/
├── src/
│   ├── lib/
│   │   ├── types.ts              # Shared types (Holding, ParsedPortfolio, RebalanceResult, etc.)
│   │   ├── csv-parser.ts         # Fidelity CSV parsing logic
│   │   ├── csv-parser.test.ts    # CSV parser tests
│   │   ├── rebalancer.ts         # Rebalancing engine (both sell modes)
│   │   ├── rebalancer.test.ts    # Rebalancer tests
│   │   └── format.ts             # Currency/percentage formatting helpers
│   ├── components/
│   │   ├── CsvUpload.tsx         # Drag-and-drop CSV upload zone
│   │   ├── AllocationTable.tsx   # Current allocation display table
│   │   ├── ConfigPanel.tsx       # Target %, additional cash, sell toggle
│   │   ├── Recommendation.tsx    # Action list + case indicator
│   │   └── PreviewTable.tsx      # Before/after allocation comparison
│   └── app/
│       ├── page.tsx              # Main page orchestrating the flow
│       ├── layout.tsx            # App layout + metadata
│       └── globals.css           # Tailwind directives + minimal global styles
├── test/
│   └── fixtures/
│       ├── valid-portfolio.csv   # Sample Fidelity CSV (from user's upload)
│       ├── no-cash.csv           # Portfolio with $0 SPAXX
│       ├── single-ticker.csv     # One ETF + cash
│       └── invalid.csv           # Non-Fidelity CSV for rejection tests
├── next.config.js                # Static export config
├── tailwind.config.ts            # Tailwind config
├── tsconfig.json                 # TypeScript config
├── vitest.config.ts              # Vitest config
└── package.json
```

---

## Chunk 1: Project Setup + Types + CSV Parser

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `package.json`, `next.config.js`, `tsconfig.json`, `tailwind.config.ts`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`

- [ ] **Step 1: Create Next.js project with TypeScript and Tailwind**

```bash
npx create-next-app@latest fidelity-rebalancer --typescript --tailwind --eslint --app --src-dir --no-import-alias
cd fidelity-rebalancer
```

- [ ] **Step 2: Install dev dependencies**

```bash
npm install --save-dev vitest @testing-library/react @testing-library/jest-dom jsdom
npm install papaparse
npm install --save-dev @types/papaparse
```

- [ ] **Step 3: Create Vitest config**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
```

- [ ] **Step 4: Add test script to package.json**

Add to `scripts`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 5: Configure static export in next.config.js**

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
}

module.exports = nextConfig
```

- [ ] **Step 6: Verify setup**

```bash
npm run build
npm run test
```

Expected: Build succeeds with static export. Test command runs (no tests yet).

- [ ] **Step 7: Commit**

```bash
git init
git add .
git commit -m "chore: scaffold Next.js project with TypeScript, Tailwind, Vitest"
```

---

### Task 2: Define Shared Types

**Files:**
- Create: `src/lib/types.ts`

- [ ] **Step 1: Create types file**

```typescript
// src/lib/types.ts

export interface Holding {
  symbol: string;
  description: string;
  quantity: number;
  price: number;
  value: number;
  percentOfAccount: number;
}

export interface ParsedPortfolio {
  cash: number;
  holdings: Holding[];
  totalValue: number;
}

export interface RebalanceInput {
  holdings: Holding[];
  cash: number;
  additionalCash: number;
  targets: Record<string, number>;
  allowSelling: boolean;
}

export type RebalanceCase = 'full' | 'partial' | 'wait';

export interface TradeAction {
  type: 'buy' | 'sell';
  symbol: string;
  shares: number;
  pricePerShare: number;
  estimatedAmount: number;
}

export interface RebalanceResult {
  case: RebalanceCase;
  actions: TradeAction[];
  remainingCash: number;
  minAdditionalCashForFullRebalance: number;
  preview: AllocationPreview[];
}

export interface AllocationPreview {
  symbol: string;
  currentPercent: number;
  targetPercent: number;
  afterPercent: number;
}

export interface ParseError {
  type: 'missing_columns' | 'no_holdings' | 'invalid_format';
  message: string;
  missingColumns?: string[];
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/types.ts
git commit -m "feat: add shared TypeScript types for portfolio, rebalancing, and trade actions"
```

---

### Task 3: CSV Parser — Test Fixtures

**Files:**
- Create: `test/fixtures/valid-portfolio.csv`, `test/fixtures/no-cash.csv`, `test/fixtures/single-ticker.csv`, `test/fixtures/invalid.csv`

- [ ] **Step 1: Create valid portfolio fixture**

Copy the user's actual Fidelity CSV to `test/fixtures/valid-portfolio.csv`. Contents:

```csv
Account Number,Account Name,Symbol,Description,Quantity,Last Price,Last Price Change,Current Value,Today's Gain/Loss Dollar,Today's Gain/Loss Percent,Total Gain/Loss Dollar,Total Gain/Loss Percent,Percent Of Account,Cost Basis Total,Average Cost Basis,Type
Z23750460,Individual - TOD,SPAXX**,HELD IN MONEY MARKET,,,,$1120.58,,,,,2.14%,,,Cash,
Z23750460,Individual - TOD,BND,VANGUARD BD INDEX FDS TOTAL BND MRKT,170.317,$73.55,-$0.07,$12526.81,-$11.93,-0.10%,-$1545.37,-10.99%,23.88%,$14072.18,$82.62,Cash,
Z23750460,Individual - TOD,VNQ,VANGUARD REAL ESTATE ETF,9.726,$92.16,+$0.15,$896.34,+$1.45,+0.16%,+$102.24,+12.87%,1.71%,$794.10,$81.65,Cash,
Z23750460,Individual - TOD,VTI,VANGUARD INDEX FDS VANGUARD TOTAL STK MKT ETF,96.424,$326.13,-$1.79,$31446.75,-$172.60,-0.55%,+$13937.46,+79.60%,59.94%,$17509.29,$181.59,Cash,
Z23750460,Individual - TOD,VXUS,VANGUARD TOTAL INTERNATIONAL STOCK INDEX FUND,84.391,$76.74,-$0.73,$6476.16,-$61.61,-0.95%,+$2146.14,+49.56%,12.34%,$4330.02,$51.31,Cash,

"The data and information in this spreadsheet is provided to you solely for your use..."
```

- [ ] **Step 2: Create no-cash fixture**

`test/fixtures/no-cash.csv`:

```csv
Account Number,Account Name,Symbol,Description,Quantity,Last Price,Last Price Change,Current Value,Today's Gain/Loss Dollar,Today's Gain/Loss Percent,Total Gain/Loss Dollar,Total Gain/Loss Percent,Percent Of Account,Cost Basis Total,Average Cost Basis,Type
Z23750460,Individual - TOD,SPAXX**,HELD IN MONEY MARKET,,,,$0.00,,,,,0.00%,,,Cash,
Z23750460,Individual - TOD,VTI,VANGUARD INDEX FDS VANGUARD TOTAL STK MKT ETF,96.424,$326.13,-$1.79,$31446.75,-$172.60,-0.55%,+$13937.46,+79.60%,100.00%,$17509.29,$181.59,Cash,
```

- [ ] **Step 3: Create single-ticker fixture**

`test/fixtures/single-ticker.csv`:

```csv
Account Number,Account Name,Symbol,Description,Quantity,Last Price,Last Price Change,Current Value,Today's Gain/Loss Dollar,Today's Gain/Loss Percent,Total Gain/Loss Dollar,Total Gain/Loss Percent,Percent Of Account,Cost Basis Total,Average Cost Basis,Type
Z23750460,Individual - TOD,SPAXX**,HELD IN MONEY MARKET,,,,$500.00,,,,,5.00%,,,Cash,
Z23750460,Individual - TOD,VTI,VANGUARD INDEX FDS VANGUARD TOTAL STK MKT ETF,30.000,$326.13,-$1.79,$9783.90,-$53.70,-0.55%,+$4000.00,+69.12%,95.00%,$5783.90,$192.80,Cash,
```

- [ ] **Step 4: Create invalid fixture**

`test/fixtures/invalid.csv`:

```csv
Date,Transaction,Amount,Balance
2026-01-15,Deposit,$500.00,$10500.00
2026-02-01,Buy VTI,$500.00,$10000.00
```

- [ ] **Step 5: Commit**

```bash
git add test/fixtures/
git commit -m "test: add CSV fixture files for parser tests"
```

---

### Task 4: CSV Parser — Implementation (TDD)

**Files:**
- Create: `src/lib/csv-parser.ts`, `src/lib/csv-parser.test.ts`

- [ ] **Step 1: Write failing test — parses valid Fidelity CSV**

```typescript
// src/lib/csv-parser.test.ts
import { describe, it, expect } from 'vitest'
import { parseFidelityCsv } from './csv-parser'
import { readFileSync } from 'fs'
import path from 'path'

const loadFixture = (name: string) =>
  readFileSync(path.join(__dirname, '../../test/fixtures', name), 'utf-8')

describe('parseFidelityCsv', () => {
  it('parses valid portfolio CSV', () => {
    const csv = loadFixture('valid-portfolio.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return

    const portfolio = result.data
    expect(portfolio.cash).toBeCloseTo(1120.58, 2)
    expect(portfolio.holdings).toHaveLength(4)
    expect(portfolio.totalValue).toBeCloseTo(52466.64, 0)

    const vti = portfolio.holdings.find(h => h.symbol === 'VTI')
    expect(vti).toBeDefined()
    expect(vti!.quantity).toBeCloseTo(96.424, 3)
    expect(vti!.price).toBeCloseTo(326.13, 2)
    expect(vti!.value).toBeCloseTo(31446.75, 2)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/lib/csv-parser.test.ts
```

Expected: FAIL — `parseFidelityCsv` not found.

- [ ] **Step 3: Write failing test — rejects invalid CSV**

```typescript
  it('rejects CSV with wrong column headers', () => {
    const csv = loadFixture('invalid.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.type).toBe('missing_columns')
  })
```

- [ ] **Step 4: Write failing test — handles no-cash portfolio**

```typescript
  it('handles portfolio with $0 cash', () => {
    const csv = loadFixture('no-cash.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.cash).toBe(0)
    expect(result.data.holdings.length).toBeGreaterThan(0)
  })
```

- [ ] **Step 5: Write failing test — handles single ticker**

```typescript
  it('handles single ticker portfolio', () => {
    const csv = loadFixture('single-ticker.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.holdings).toHaveLength(1)
  })
```

- [ ] **Step 6: Write failing test — stops at blank row**

```typescript
  it('stops parsing at first blank row (ignores disclaimers)', () => {
    const csv = loadFixture('valid-portfolio.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    // Should only have 4 ETF holdings, not disclaimer text
    expect(result.data.holdings.length).toBe(4)
    expect(result.data.holdings.every(h => h.symbol.length <= 5)).toBe(true)
  })
```

- [ ] **Step 7: Implement csv-parser.ts**

```typescript
// src/lib/csv-parser.ts
import Papa from 'papaparse'
import type { Holding, ParsedPortfolio, ParseError } from './types'

type ParseSuccess = { success: true; data: ParsedPortfolio }
type ParseFailure = { success: false; error: ParseError }
export type ParseResult = ParseSuccess | ParseFailure

const REQUIRED_COLUMNS = ['Symbol', 'Quantity', 'Last Price', 'Current Value']

function cleanMoney(val: string): number {
  if (!val || val.trim() === '') return 0
  const cleaned = val.replace(/[$,+]/g, '').trim()
  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : Math.round(num * 100) / 100
}

function cleanPercent(val: string): number {
  if (!val || val.trim() === '') return 0
  const cleaned = val.replace(/[%+]/g, '').trim()
  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : num
}

function isCashRow(symbol: string): boolean {
  return symbol.endsWith('**')
}

export function parseFidelityCsv(csvText: string): ParseResult {
  // Split at first blank line to discard disclaimers
  const lines = csvText.split(/\r?\n/)
  const dataLines: string[] = []
  for (const line of lines) {
    if (line.trim() === '') break
    dataLines.push(line)
  }

  const cleaned = dataLines.join('\n')

  const parsed = Papa.parse(cleaned, {
    header: true,
    skipEmptyLines: true,
  })

  if (!parsed.meta.fields) {
    return {
      success: false,
      error: { type: 'invalid_format', message: 'Could not parse CSV headers.' },
    }
  }

  const fields = parsed.meta.fields
  const missing = REQUIRED_COLUMNS.filter(col => !fields.includes(col))
  if (missing.length > 0) {
    return {
      success: false,
      error: {
        type: 'missing_columns',
        message: `Missing columns: ${missing.join(', ')}. This doesn't look like a Fidelity positions CSV.`,
        missingColumns: missing,
      },
    }
  }

  let cash = 0
  const holdings: Holding[] = []

  for (const row of parsed.data as Record<string, string>[]) {
    const symbol = (row['Symbol'] || '').trim()
    if (!symbol) continue

    if (isCashRow(symbol)) {
      cash = cleanMoney(row['Current Value'])
      continue
    }

    const quantity = parseFloat(row['Quantity'] || '')
    const price = cleanMoney(row['Last Price'])
    const value = cleanMoney(row['Current Value'])

    // Skip rows with invalid data
    if (isNaN(quantity) || quantity <= 0 || price <= 0) continue

    holdings.push({
      symbol,
      description: (row['Description'] || '').trim(),
      quantity: Math.round(quantity * 1000) / 1000,
      price,
      value,
      percentOfAccount: cleanPercent(row['Percent Of Account']),
    })
  }

  if (holdings.length === 0) {
    return {
      success: false,
      error: { type: 'no_holdings', message: 'No valid holdings found in CSV.' },
    }
  }

  const totalValue = cash + holdings.reduce((sum, h) => sum + h.value, 0)

  return {
    success: true,
    data: { cash, holdings, totalValue },
  }
}
```

- [ ] **Step 8: Run all tests to verify they pass**

```bash
npx vitest run src/lib/csv-parser.test.ts
```

Expected: All 5 tests PASS.

- [ ] **Step 9: Commit**

```bash
git add src/lib/csv-parser.ts src/lib/csv-parser.test.ts
git commit -m "feat: implement Fidelity CSV parser with validation and edge case handling"
```

---

### Task 5: Formatting Utilities

**Files:**
- Create: `src/lib/format.ts`

- [ ] **Step 1: Create formatting helpers**

```typescript
// src/lib/format.ts

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`
}

export function formatShares(value: number): string {
  return value.toString()
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/format.ts
git commit -m "feat: add currency, percent, and share formatting utilities"
```

---

## Chunk 2: Rebalancing Engine

### Task 6: Rebalancer — Selling Disabled, Case 1 (Full Rebalance)

**Files:**
- Create: `src/lib/rebalancer.ts`, `src/lib/rebalancer.test.ts`

- [ ] **Step 1: Write failing test — full rebalance with enough cash**

```typescript
// src/lib/rebalancer.test.ts
import { describe, it, expect } from 'vitest'
import { rebalance } from './rebalancer'
import type { Holding } from './types'

const makeHoldings = (): Holding[] => [
  { symbol: 'VTI', description: '', quantity: 96, price: 100, value: 9600, percentOfAccount: 48 },
  { symbol: 'VXUS', description: '', quantity: 50, price: 50, value: 2500, percentOfAccount: 12.5 },
  { symbol: 'BND', description: '', quantity: 40, price: 50, value: 2000, percentOfAccount: 10 },
]

describe('rebalancer — selling disabled', () => {
  it('Case 1: full rebalance when cash covers all gaps', () => {
    // Portfolio: $14100 in holdings + $5900 cash = $20000 total
    // Targets: VTI 60%, VXUS 25%, BND 15%
    // Target values: VTI=$12000, VXUS=$5000, BND=$3000
    // Gaps: VTI=$2400, VXUS=$2500, BND=$1000 → total gaps=$5900
    // Cash exactly covers gaps
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 5900,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    expect(result.case).toBe('full')
    expect(result.actions.every(a => a.type === 'buy')).toBe(true)
    expect(result.actions).toHaveLength(3)

    const vtiBuy = result.actions.find(a => a.symbol === 'VTI')!
    expect(vtiBuy.shares).toBe(24) // floor(2400/100)

    const vxusBuy = result.actions.find(a => a.symbol === 'VXUS')!
    expect(vxusBuy.shares).toBe(50) // floor(2500/50)

    const bndBuy = result.actions.find(a => a.symbol === 'BND')!
    expect(bndBuy.shares).toBe(20) // floor(1000/50)

    expect(result.remainingCash).toBeGreaterThanOrEqual(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: FAIL — `rebalance` not found.

- [ ] **Step 3: Implement rebalancer — core structure + selling disabled Case 1**

```typescript
// src/lib/rebalancer.ts
import type {
  Holding, RebalanceInput, RebalanceResult,
  RebalanceCase, TradeAction, AllocationPreview,
} from './types'

interface TickerGap {
  symbol: string;
  currentValue: number;
  targetValue: number;
  gap: number;        // positive = underweight
  price: number;
  quantity: number;
}

function computeGaps(
  holdings: Holding[],
  targets: Record<string, number>,
  totalPortfolioValue: number,
): TickerGap[] {
  return holdings.map(h => {
    const targetPct = targets[h.symbol] ?? 0
    const targetValue = totalPortfolioValue * (targetPct / 100)
    return {
      symbol: h.symbol,
      currentValue: h.value,
      targetValue,
      gap: targetValue - h.value,
      price: h.price,
      quantity: h.quantity,
    }
  })
}

function sortByAbsGapDesc(gaps: TickerGap[]): TickerGap[] {
  return [...gaps].sort((a, b) => {
    const diff = Math.abs(b.gap) - Math.abs(a.gap)
    if (diff !== 0) return diff
    return a.symbol.localeCompare(b.symbol)
  })
}

function isAtTarget(gap: TickerGap): boolean {
  return Math.abs(gap.gap) < gap.price
}

function buildPreview(
  holdings: Holding[],
  actions: TradeAction[],
  targets: Record<string, number>,
  totalPortfolioValue: number,
): AllocationPreview[] {
  return holdings.map(h => {
    const action = actions.find(a => a.symbol === h.symbol)
    let afterValue = h.value
    if (action) {
      afterValue += action.type === 'buy'
        ? action.estimatedAmount
        : -action.estimatedAmount
    }
    return {
      symbol: h.symbol,
      currentPercent: Math.round((h.value / totalPortfolioValue) * 10000) / 100,
      targetPercent: targets[h.symbol] ?? 0,
      afterPercent: Math.round((afterValue / totalPortfolioValue) * 10000) / 100,
    }
  })
}

function computeMinAdditionalCash(
  gaps: TickerGap[],
  deployableCash: number,
  allowSelling: boolean,
): number {
  if (allowSelling) return 0
  const totalPositiveGaps = gaps
    .filter(g => g.gap > 0)
    .reduce((sum, g) => sum + g.gap, 0)
  return Math.max(0, Math.ceil(totalPositiveGaps - deployableCash))
}

export function rebalance(input: RebalanceInput): RebalanceResult {
  const { holdings, cash, additionalCash, targets, allowSelling } = input
  const deployableCash = cash + additionalCash
  const totalPortfolioValue = holdings.reduce((s, h) => s + h.value, 0) + deployableCash

  const gaps = computeGaps(holdings, targets, totalPortfolioValue)

  if (allowSelling) {
    return rebalanceWithSelling(gaps, holdings, targets, deployableCash, totalPortfolioValue)
  }

  return rebalanceNoSelling(gaps, holdings, targets, deployableCash, totalPortfolioValue)
}

function rebalanceNoSelling(
  gaps: TickerGap[],
  holdings: Holding[],
  targets: Record<string, number>,
  deployableCash: number,
  totalPortfolioValue: number,
): RebalanceResult {
  const underweight = sortByAbsGapDesc(gaps.filter(g => g.gap > 0 && !isAtTarget(g)))
  const totalGap = underweight.reduce((sum, g) => sum + g.gap, 0)

  const isFullRebalance = deployableCash >= totalGap
  const actions: TradeAction[] = []
  let remainingCash = deployableCash

  if (isFullRebalance) {
    // Case 1: buy exact shares for each underweight ticker
    for (const g of underweight) {
      const shares = Math.floor(g.gap / g.price)
      if (shares <= 0) continue
      const cost = shares * g.price
      actions.push({
        type: 'buy',
        symbol: g.symbol,
        shares,
        pricePerShare: g.price,
        estimatedAmount: Math.round(cost * 100) / 100,
      })
      remainingCash -= cost
    }
  } else {
    // Greedy: pour cash into most underweight first
    const sorted = sortByAbsGapDesc(underweight)
    for (const g of sorted) {
      if (remainingCash < g.price) continue
      const maxSharesByGap = Math.floor(g.gap / g.price)
      const maxSharesByCash = Math.floor(remainingCash / g.price)
      const shares = Math.min(maxSharesByGap, maxSharesByCash)
      if (shares <= 0) continue
      const cost = shares * g.price
      actions.push({
        type: 'buy',
        symbol: g.symbol,
        shares,
        pricePerShare: g.price,
        estimatedAmount: Math.round(cost * 100) / 100,
      })
      remainingCash -= cost
    }
  }

  // Evaluate case post-rounding
  let resultCase: RebalanceCase
  if (isFullRebalance) {
    resultCase = 'full'
  } else {
    const hasImpact = actions.some(
      a => (a.estimatedAmount / totalPortfolioValue) * 100 >= 0.5
    )
    resultCase = hasImpact ? 'partial' : 'wait'
  }

  // If wait, clear actions
  if (resultCase === 'wait') {
    remainingCash = deployableCash
    actions.length = 0
  }

  return {
    case: resultCase,
    actions,
    remainingCash: Math.round(remainingCash * 100) / 100,
    minAdditionalCashForFullRebalance: computeMinAdditionalCash(gaps, deployableCash, false),
    preview: buildPreview(holdings, actions, targets, totalPortfolioValue),
  }
}

function rebalanceWithSelling(
  gaps: TickerGap[],
  holdings: Holding[],
  targets: Record<string, number>,
  deployableCash: number,
  totalPortfolioValue: number,
): RebalanceResult {
  const overweight = sortByAbsGapDesc(gaps.filter(g => g.gap < 0 && !isAtTarget(g)))
  const underweight = sortByAbsGapDesc(gaps.filter(g => g.gap > 0 && !isAtTarget(g)))

  const actions: TradeAction[] = []

  // Step 2: Generate sell orders
  let cashFromSells = 0
  for (const g of overweight) {
    const sharesToSell = Math.floor(Math.abs(g.gap) / g.price)
    if (sharesToSell <= 0) continue
    const proceeds = sharesToSell * g.price
    actions.push({
      type: 'sell',
      symbol: g.symbol,
      shares: sharesToSell,
      pricePerShare: g.price,
      estimatedAmount: Math.round(proceeds * 100) / 100,
    })
    cashFromSells += proceeds
  }

  // Step 3: Total cash
  let remainingCash = deployableCash + cashFromSells

  // Step 4: Generate buy orders (greedy, most underweight first)
  for (const g of underweight) {
    if (remainingCash < g.price) continue
    const maxSharesByGap = Math.floor(g.gap / g.price)
    const maxSharesByCash = Math.floor(remainingCash / g.price)
    const shares = Math.min(maxSharesByGap, maxSharesByCash)
    if (shares <= 0) continue
    const cost = shares * g.price
    actions.push({
      type: 'buy',
      symbol: g.symbol,
      shares,
      pricePerShare: g.price,
      estimatedAmount: Math.round(cost * 100) / 100,
    })
    remainingCash -= cost
  }

  return {
    case: 'full',
    actions,
    remainingCash: Math.round(remainingCash * 100) / 100,
    minAdditionalCashForFullRebalance: 0,
    preview: buildPreview(holdings, actions, targets, totalPortfolioValue),
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/rebalancer.ts src/lib/rebalancer.test.ts
git commit -m "feat: implement rebalancing engine — selling disabled Case 1 (full rebalance)"
```

---

### Task 7: Rebalancer — Selling Disabled, Case 2 (Partial) and Case 3 (Wait)

**Files:**
- Modify: `src/lib/rebalancer.test.ts`

- [ ] **Step 1: Write failing test — Case 2 partial rebalance**

```typescript
  it('Case 2: partial rebalance when cash is insufficient but impactful', () => {
    // Portfolio: $14100 in holdings + $500 cash = $14600 total
    // VTI: $9600 (65.8%), target 50% → target $7300, overweight
    // VXUS: $2500 (17.1%), target 30% → target $4380, gap $1880
    // BND: $2000 (13.7%), target 20% → target $2920, gap $920
    // Cash $500 should go to VXUS first (largest gap)
    // $500 / $50 = 10 shares of VXUS = $500 → shift = 500/14600*100 = 3.4% > 0.5%
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 500,
      additionalCash: 0,
      targets: { VTI: 50, VXUS: 30, BND: 20 },
      allowSelling: false,
    })

    expect(result.case).toBe('partial')
    expect(result.actions.length).toBeGreaterThan(0)
    expect(result.actions[0].symbol).toBe('VXUS') // most underweight
    expect(result.actions[0].type).toBe('buy')
  })
```

- [ ] **Step 2: Run test to verify it fails or passes**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: PASS (logic already implemented in Task 6).

- [ ] **Step 3: Write failing test — Case 3 wait**

```typescript
  it('Case 3: suggests waiting when cash has negligible impact', () => {
    // Portfolio: $14100 in holdings + $5 cash = $14105 total
    // $5 can't buy any whole share, shift would be ~0%
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 5,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    expect(result.case).toBe('wait')
    expect(result.actions).toHaveLength(0)
    expect(result.minAdditionalCashForFullRebalance).toBeGreaterThan(0)
  })
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: PASS.

- [ ] **Step 5: Write test — minimum additional cash calculation**

```typescript
  it('computes minimum additional cash needed for full rebalance', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 100,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    // Total gaps should exceed $100, so min additional > 0
    expect(result.minAdditionalCashForFullRebalance).toBeGreaterThan(0)
  })
```

- [ ] **Step 6: Run all tests**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: All PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/rebalancer.test.ts
git commit -m "test: add Case 2 (partial), Case 3 (wait), and min-cash tests for rebalancer"
```

---

### Task 8: Rebalancer — Selling Enabled

**Files:**
- Modify: `src/lib/rebalancer.test.ts`

- [ ] **Step 1: Write failing test — selling enabled generates sell + buy orders**

```typescript
describe('rebalancer — selling enabled', () => {
  it('generates sell orders for overweight and buy orders for underweight', () => {
    // VTI is overweight at 48% (target 30%), VXUS underweight at 12.5% (target 40%)
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 0,
      additionalCash: 0,
      targets: { VTI: 30, VXUS: 40, BND: 30 },
      allowSelling: true,
    })

    expect(result.case).toBe('full')
    const sells = result.actions.filter(a => a.type === 'sell')
    const buys = result.actions.filter(a => a.type === 'buy')

    expect(sells.length).toBeGreaterThan(0)
    expect(buys.length).toBeGreaterThan(0)

    // VTI should be sold (overweight)
    expect(sells.some(a => a.symbol === 'VTI')).toBe(true)
    // VXUS should be bought (underweight)
    expect(buys.some(a => a.symbol === 'VXUS')).toBe(true)
  })

  it('never sells and buys the same ticker', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 1000,
      additionalCash: 0,
      targets: { VTI: 30, VXUS: 40, BND: 30 },
      allowSelling: true,
    })

    const soldSymbols = result.actions.filter(a => a.type === 'sell').map(a => a.symbol)
    const boughtSymbols = result.actions.filter(a => a.type === 'buy').map(a => a.symbol)

    const overlap = soldSymbols.filter(s => boughtSymbols.includes(s))
    expect(overlap).toHaveLength(0)
  })

  it('reports minAdditionalCash as 0 when selling is enabled', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 0,
      additionalCash: 0,
      targets: { VTI: 30, VXUS: 40, BND: 30 },
      allowSelling: true,
    })

    expect(result.minAdditionalCashForFullRebalance).toBe(0)
  })
})
```

- [ ] **Step 2: Run tests**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: All PASS (selling logic implemented in Task 6).

- [ ] **Step 3: Commit**

```bash
git add src/lib/rebalancer.test.ts
git commit -m "test: add selling-enabled tests for rebalancer (sell+buy, no overlap, min cash)"
```

---

### Task 9: Rebalancer — Edge Cases

**Files:**
- Modify: `src/lib/rebalancer.test.ts`

- [ ] **Step 1: Write edge case tests**

```typescript
describe('rebalancer — edge cases', () => {
  it('handles all tickers at target', () => {
    const holdings: Holding[] = [
      { symbol: 'VTI', description: '', quantity: 60, price: 100, value: 6000, percentOfAccount: 60 },
      { symbol: 'BND', description: '', quantity: 80, price: 50, value: 4000, percentOfAccount: 40 },
    ]
    const result = rebalance({
      holdings,
      cash: 0,
      additionalCash: 0,
      targets: { VTI: 60, BND: 40 },
      allowSelling: false,
    })

    expect(result.actions).toHaveLength(0)
  })

  it('handles single ticker portfolio', () => {
    const holdings: Holding[] = [
      { symbol: 'VTI', description: '', quantity: 100, price: 100, value: 10000, percentOfAccount: 100 },
    ]
    const result = rebalance({
      holdings,
      cash: 500,
      additionalCash: 0,
      targets: { VTI: 100 },
      allowSelling: false,
    })

    // VTI is 10000/10500 = 95.2%, target 100%, gap = $500
    expect(result.case).toBe('full')
    expect(result.actions).toHaveLength(1)
    expect(result.actions[0].symbol).toBe('VTI')
  })

  it('handles additional cash input', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 100,
      additionalCash: 5000,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    // $5100 total cash should enable near-full rebalance
    expect(result.actions.length).toBeGreaterThan(0)
  })

  it('handles target of 0% for a ticker when selling disabled', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 1000,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 40, BND: 0 },
      allowSelling: false,
    })

    // BND should not appear in actions (no buy at 0% target, no selling allowed)
    expect(result.actions.every(a => a.symbol !== 'BND')).toBe(true)
  })

  it('handles target of 0% for a ticker when selling enabled', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 0,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 40, BND: 0 },
      allowSelling: true,
    })

    // BND should be fully sold
    const bndSell = result.actions.find(a => a.symbol === 'BND' && a.type === 'sell')
    expect(bndSell).toBeDefined()
  })

  it('handles $0 deployable cash with selling disabled', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 0,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    // No cash = can't buy anything = wait
    expect(result.case).toBe('wait')
    expect(result.actions).toHaveLength(0)
    expect(result.minAdditionalCashForFullRebalance).toBeGreaterThan(0)
  })

  it('never sells and buys the same ticker (selling enabled, all targets)', () => {
    // Use a variety of targets to stress-test
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 500,
      additionalCash: 0,
      targets: { VTI: 45, VXUS: 35, BND: 20 },
      allowSelling: true,
    })

    const soldSymbols = result.actions.filter(a => a.type === 'sell').map(a => a.symbol)
    const boughtSymbols = result.actions.filter(a => a.type === 'buy').map(a => a.symbol)
    const overlap = soldSymbols.filter(s => boughtSymbols.includes(s))
    expect(overlap).toHaveLength(0)
  })

  it('computes fractional minimum additional cash correctly', () => {
    // Set up a scenario where the gap sum minus cash is fractional
    const holdings: Holding[] = [
      { symbol: 'VTI', description: '', quantity: 10, price: 100, value: 1000, percentOfAccount: 50 },
      { symbol: 'BND', description: '', quantity: 10, price: 50, value: 500, percentOfAccount: 25 },
    ]
    const result = rebalance({
      holdings,
      cash: 500,
      additionalCash: 0,
      targets: { VTI: 40, BND: 60 },
      allowSelling: false,
    })

    // minAdditionalCash should be a whole dollar (ceiling)
    expect(result.minAdditionalCashForFullRebalance).toBe(Math.ceil(result.minAdditionalCashForFullRebalance))
  })
})
```

- [ ] **Step 2: Run all tests**

```bash
npx vitest run src/lib/rebalancer.test.ts
```

Expected: All PASS.

- [ ] **Step 3: Fix any failures, then commit**

```bash
git add src/lib/rebalancer.test.ts src/lib/rebalancer.ts
git commit -m "test: add rebalancer edge case tests (at-target, single ticker, 0% target, additional cash)"
```

---

## Chunk 3: UI Components

### Task 10: CsvUpload Component

**Files:**
- Create: `src/components/CsvUpload.tsx`

- [ ] **Step 1: Implement drag-and-drop CSV upload**

```tsx
// src/components/CsvUpload.tsx
'use client'

import { useCallback, useState } from 'react'

interface CsvUploadProps {
  onFileLoaded: (csvText: string) => void
  error?: string | null
}

export default function CsvUpload({ onFileLoaded, error }: CsvUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) {
      return
    }
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      onFileLoaded(text)
    }
    reader.readAsText(file)
  }, [onFileLoaded])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }, [handleFile])

  return (
    <div>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <input
          type="file"
          accept=".csv"
          onChange={handleInputChange}
          className="hidden"
          id="csv-upload"
        />
        <label htmlFor="csv-upload" className="cursor-pointer">
          {fileName ? (
            <p className="text-sm text-gray-600">Loaded: <span className="font-medium">{fileName}</span></p>
          ) : (
            <>
              <p className="text-gray-500 mb-1">Drag and drop your Fidelity positions CSV here</p>
              <p className="text-sm text-gray-400">or click to browse</p>
            </>
          )}
        </label>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/CsvUpload.tsx
git commit -m "feat: add CsvUpload component with drag-and-drop and file input"
```

---

### Task 11: AllocationTable Component

**Files:**
- Create: `src/components/AllocationTable.tsx`

- [ ] **Step 1: Implement allocation table**

```tsx
// src/components/AllocationTable.tsx
'use client'

import type { ParsedPortfolio } from '@/lib/types'
import { formatCurrency, formatPercent } from '@/lib/format'

interface AllocationTableProps {
  portfolio: ParsedPortfolio
}

export default function AllocationTable({ portfolio }: AllocationTableProps) {
  return (
    <div>
      <div className="mb-4 flex justify-between items-center">
        <p className="text-sm text-gray-600">
          Available Cash (SPAXX): <span className="font-semibold">{formatCurrency(portfolio.cash)}</span>
        </p>
        <p className="text-sm text-gray-600">
          Total Portfolio: <span className="font-semibold">{formatCurrency(portfolio.totalValue)}</span>
        </p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-gray-500">
            <th className="py-2">Ticker</th>
            <th className="py-2">Description</th>
            <th className="py-2 text-right">Shares</th>
            <th className="py-2 text-right">Price</th>
            <th className="py-2 text-right">Value</th>
            <th className="py-2 text-right">Current %</th>
          </tr>
        </thead>
        <tbody>
          {portfolio.holdings.map(h => (
            <tr key={h.symbol} className="border-b">
              <td className="py-2 font-medium">{h.symbol}</td>
              <td className="py-2 text-gray-500 truncate max-w-[200px]">{h.description}</td>
              <td className="py-2 text-right">{h.quantity.toFixed(3)}</td>
              <td className="py-2 text-right">{formatCurrency(h.price)}</td>
              <td className="py-2 text-right">{formatCurrency(h.value)}</td>
              <td className="py-2 text-right">{formatPercent(h.percentOfAccount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/AllocationTable.tsx
git commit -m "feat: add AllocationTable component showing current holdings"
```

---

### Task 12: ConfigPanel Component

**Files:**
- Create: `src/components/ConfigPanel.tsx`

- [ ] **Step 1: Implement config panel with targets, additional cash, sell toggle**

```tsx
// src/components/ConfigPanel.tsx
'use client'

import { useState, useMemo } from 'react'
import type { Holding } from '@/lib/types'
import { formatCurrency } from '@/lib/format'

interface ConfigPanelProps {
  holdings: Holding[]
  cash: number
  onCalculate: (targets: Record<string, number>, additionalCash: number, allowSelling: boolean) => void
}

export default function ConfigPanel({ holdings, cash, onCalculate }: ConfigPanelProps) {
  const [targets, setTargets] = useState<Record<string, string>>(
    Object.fromEntries(holdings.map(h => [h.symbol, '']))
  )
  const [additionalCash, setAdditionalCash] = useState('')
  const [allowSelling, setAllowSelling] = useState(false)

  const totalTarget = useMemo(() => {
    return Object.values(targets).reduce((sum, v) => {
      const num = parseFloat(v)
      return sum + (isNaN(num) ? 0 : num)
    }, 0)
  }, [targets])

  const isValid = Math.abs(totalTarget - 100) < 0.01
  const additionalCashNum = Math.max(0, parseFloat(additionalCash) || 0)
  const deployableCash = cash + additionalCashNum

  const handleSubmit = () => {
    if (!isValid) return
    const parsedTargets: Record<string, number> = {}
    for (const [symbol, val] of Object.entries(targets)) {
      parsedTargets[symbol] = parseFloat(val) || 0
    }
    onCalculate(parsedTargets, additionalCashNum, allowSelling)
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Additional Cash</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={additionalCash}
          onChange={e => setAdditionalCash(e.target.value)}
          placeholder="0.00"
          className="border rounded px-3 py-2 w-48 text-sm"
        />
        <p className="text-sm text-gray-500 mt-1">
          Cash to deploy: <span className="font-medium">{formatCurrency(deployableCash)}</span>
        </p>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">Target Allocation</p>
        <div className="space-y-2">
          {holdings.map(h => (
            <div key={h.symbol} className="flex items-center gap-3">
              <span className="w-16 font-medium text-sm">{h.symbol}</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={targets[h.symbol]}
                onChange={e => setTargets(prev => ({ ...prev, [h.symbol]: e.target.value }))}
                placeholder="0"
                className="border rounded px-3 py-1.5 w-24 text-sm text-right"
              />
              <span className="text-sm text-gray-400">%</span>
            </div>
          ))}
        </div>
        <p className={`text-sm mt-2 ${isValid ? 'text-green-600' : 'text-red-600'}`}>
          Total: {totalTarget.toFixed(2)}% {isValid ? '' : `(${(100 - totalTarget).toFixed(2)}% remaining)`}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="allow-selling"
          checked={allowSelling}
          onChange={e => setAllowSelling(e.target.checked)}
          className="rounded"
        />
        <label htmlFor="allow-selling" className="text-sm">Allow selling (rebalance by selling overweight positions)</label>
      </div>
      {allowSelling && (
        <p className="text-sm text-amber-600 bg-amber-50 p-2 rounded">
          Selling may trigger capital gains tax. This is not tax advice.
        </p>
      )}

      <button
        onClick={handleSubmit}
        disabled={!isValid}
        className="px-4 py-2 bg-blue-600 text-white rounded text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
      >
        Calculate Rebalance
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/ConfigPanel.tsx
git commit -m "feat: add ConfigPanel with target allocation inputs, additional cash, and sell toggle"
```

---

### Task 13: Recommendation Component

**Files:**
- Create: `src/components/Recommendation.tsx`

- [ ] **Step 1: Implement recommendation display**

```tsx
// src/components/Recommendation.tsx
'use client'

import type { RebalanceResult } from '@/lib/types'
import { formatCurrency } from '@/lib/format'

interface RecommendationProps {
  result: RebalanceResult
  allowSelling: boolean
}

const CASE_LABELS: Record<string, { title: string; color: string }> = {
  full: { title: 'Full Rebalance', color: 'text-green-700 bg-green-50' },
  partial: { title: 'Partial Rebalance', color: 'text-blue-700 bg-blue-50' },
  wait: { title: 'Recommend Waiting', color: 'text-amber-700 bg-amber-50' },
}

export default function Recommendation({ result, allowSelling }: RecommendationProps) {
  const caseInfo = CASE_LABELS[result.case]
  const sells = result.actions.filter(a => a.type === 'sell')
  const buys = result.actions.filter(a => a.type === 'buy')

  return (
    <div className="space-y-4">
      <div className={`inline-block px-3 py-1 rounded text-sm font-medium ${caseInfo.color}`}>
        {caseInfo.title}
      </div>

      {result.case === 'wait' ? (
        <div className="space-y-2">
          <p className="text-sm text-gray-600">
            Your available cash would not shift any position by at least 0.5%. Consider waiting until next quarter.
          </p>
          <p className="text-sm text-gray-600">
            Minimum additional cash for full rebalance: <span className="font-semibold">{formatCurrency(result.minAdditionalCashForFullRebalance)}</span>
          </p>
        </div>
      ) : (
        <>
          {sells.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-1">Sell Orders</p>
              <ul className="space-y-1">
                {sells.map(a => (
                  <li key={a.symbol} className="text-sm text-red-700 bg-red-50 px-3 py-1.5 rounded">
                    Sell {a.shares} shares of {a.symbol} at ~{formatCurrency(a.pricePerShare)} — ~{formatCurrency(a.estimatedAmount)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {buys.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-1">Buy Orders</p>
              <ul className="space-y-1">
                {buys.map(a => (
                  <li key={a.symbol} className="text-sm text-green-700 bg-green-50 px-3 py-1.5 rounded">
                    Buy {a.shares} shares of {a.symbol} at ~{formatCurrency(a.pricePerShare)} — ~{formatCurrency(a.estimatedAmount)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-sm text-gray-500">
            Remaining cash after trades: {formatCurrency(result.remainingCash)}
          </p>

          {!allowSelling && result.minAdditionalCashForFullRebalance > 0 && (
            <p className="text-sm text-gray-500">
              Minimum additional cash for full rebalance: {formatCurrency(result.minAdditionalCashForFullRebalance)}
            </p>
          )}
        </>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/Recommendation.tsx
git commit -m "feat: add Recommendation component with case-specific action list display"
```

---

### Task 14: PreviewTable Component

**Files:**
- Create: `src/components/PreviewTable.tsx`

- [ ] **Step 1: Implement before/after preview table**

```tsx
// src/components/PreviewTable.tsx
'use client'

import type { RebalanceResult } from '@/lib/types'
import { formatPercent, formatCurrency } from '@/lib/format'

interface PreviewTableProps {
  result: RebalanceResult
}

export default function PreviewTable({ result }: PreviewTableProps) {
  if (result.case === 'wait') return null

  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-gray-500">
            <th className="py-2">Ticker</th>
            <th className="py-2 text-right">Current %</th>
            <th className="py-2 text-right">Target %</th>
            <th className="py-2 text-right">After Rebalance %</th>
          </tr>
        </thead>
        <tbody>
          {result.preview.map(p => (
            <tr key={p.symbol} className="border-b">
              <td className="py-2 font-medium">{p.symbol}</td>
              <td className="py-2 text-right">{formatPercent(p.currentPercent)}</td>
              <td className="py-2 text-right">{formatPercent(p.targetPercent)}</td>
              <td className="py-2 text-right">{formatPercent(p.afterPercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-gray-500 mt-2">
        Uninvested: {formatCurrency(result.remainingCash)}
      </p>
      <div className="mt-4 p-3 bg-gray-50 rounded text-xs text-gray-500">
        You are responsible for executing these trades on Fidelity. This tool provides suggestions only and is not financial advice.
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/PreviewTable.tsx
git commit -m "feat: add PreviewTable component with before/after allocation comparison"
```

---

## Chunk 4: Page Assembly + Integration

### Task 15: Main Page — Wire Everything Together

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Implement main page with progressive disclosure flow**

```tsx
// src/app/page.tsx
'use client'

import { useState } from 'react'
import CsvUpload from '@/components/CsvUpload'
import AllocationTable from '@/components/AllocationTable'
import ConfigPanel from '@/components/ConfigPanel'
import Recommendation from '@/components/Recommendation'
import PreviewTable from '@/components/PreviewTable'
import { parseFidelityCsv } from '@/lib/csv-parser'
import { rebalance } from '@/lib/rebalancer'
import type { ParsedPortfolio, RebalanceResult } from '@/lib/types'

type Step = 'upload' | 'allocation' | 'config' | 'result'

export default function Home() {
  const [step, setStep] = useState<Step>('upload')
  const [parseError, setParseError] = useState<string | null>(null)
  const [portfolio, setPortfolio] = useState<ParsedPortfolio | null>(null)
  const [result, setResult] = useState<RebalanceResult | null>(null)
  const [allowSelling, setAllowSelling] = useState(false)

  const handleCsvLoaded = (csvText: string) => {
    const parsed = parseFidelityCsv(csvText)
    if (!parsed.success) {
      setParseError(parsed.error.message)
      setPortfolio(null)
      setStep('upload')
      return
    }
    setParseError(null)
    setPortfolio(parsed.data)
    setStep('allocation')
  }

  const handleCalculate = (
    targets: Record<string, number>,
    additionalCash: number,
    selling: boolean,
  ) => {
    if (!portfolio) return
    setAllowSelling(selling)
    const res = rebalance({
      holdings: portfolio.holdings,
      cash: portfolio.cash,
      additionalCash,
      targets,
      allowSelling: selling,
    })
    setResult(res)
    setStep('result')
  }

  const handleReset = () => {
    setStep('upload')
    setPortfolio(null)
    setResult(null)
    setParseError(null)
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-1">Fidelity Portfolio Rebalancer</h1>
      <p className="text-sm text-gray-500 mb-6">
        Upload your Fidelity positions CSV, set target allocations, and get rebalancing instructions.
      </p>

      {/* Step 1: Upload */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">1. Upload Positions</h2>
        <CsvUpload onFileLoaded={handleCsvLoaded} error={parseError} />
      </section>

      {/* Step 2: Current Allocation */}
      {portfolio && step !== 'upload' && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">2. Current Allocation</h2>
          <AllocationTable portfolio={portfolio} />
        </section>
      )}

      {/* Step 3: Configuration */}
      {portfolio && step !== 'upload' && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">3. Configure Rebalance</h2>
          <ConfigPanel
            holdings={portfolio.holdings}
            cash={portfolio.cash}
            onCalculate={handleCalculate}
          />
        </section>
      )}

      {/* Step 4: Results */}
      {result && step === 'result' && (
        <>
          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-3">4. Recommendation</h2>
            <Recommendation result={result} allowSelling={allowSelling} />
          </section>

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-3">5. Allocation Preview</h2>
            <PreviewTable result={result} />
          </section>
        </>
      )}

      {step !== 'upload' && (
        <button
          onClick={handleReset}
          className="text-sm text-gray-500 hover:text-gray-700 underline"
        >
          Start over with a new CSV
        </button>
      )}
    </main>
  )
}
```

- [ ] **Step 2: Update layout.tsx with metadata**

```tsx
// src/app/layout.tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Fidelity Portfolio Rebalancer',
  description: 'Upload your Fidelity positions CSV and get rebalancing instructions.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/page.tsx src/app/layout.tsx
git commit -m "feat: wire up main page with progressive disclosure flow"
```

---

### Task 16: Build Verification

**Files:** None created — verification only.

- [ ] **Step 1: Run all unit tests**

```bash
npm run test
```

Expected: All tests PASS.

- [ ] **Step 2: Run build**

```bash
npm run build
```

Expected: Static export succeeds. Output in `out/` directory.

- [ ] **Step 3: Smoke test locally**

```bash
npx serve out
```

Open in browser. Upload the test CSV fixture. Verify:
- Holdings table renders correctly
- Target % inputs work and validate to 100%
- Calculate button produces recommendations
- All three cases (full/partial/wait) can be triggered

- [ ] **Step 4: Fix any issues found, commit**

```bash
git add -A
git commit -m "fix: address issues found during build verification"
```

---

### Task 17: Final Commit + Deploy Readiness

- [ ] **Step 1: Verify git log is clean**

```bash
git log --oneline
```

- [ ] **Step 2: Verify no uncommitted changes**

```bash
git status
```

- [ ] **Step 3: Confirm deploy readiness**

The app is ready for `vercel deploy` or connecting the GitHub repo to Vercel for automatic deployments. No environment variables needed. No `.env` file needed.
