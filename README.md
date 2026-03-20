# Fidelity Portfolio Rebalancer

A client-side web app that reads your Fidelity positions CSV and tells you exactly what to buy (and optionally sell) to rebalance your portfolio to target allocations.

**Live app:** https://mike1393.github.io/fidelity-portfolio-rebalancer/

## How to Use

1. **Export your positions from Fidelity**
   - Log in to Fidelity.com
   - Go to **Accounts & Trade > Portfolio**
   - Click **Download** (top right of the positions table)
   - Save the CSV file

2. **Upload the CSV**
   - Drag and drop the file onto the upload zone, or click to browse

3. **Review your current allocation**
   - The app shows your holdings, cash balance (SPAXX), and current percentages

4. **Set target allocations**
   - Enter your desired percentage for each ticker (must sum to 100%)
   - Optionally enter additional cash you plan to deposit
   - Toggle "Allow selling" if you want to sell overweight positions

5. **Get recommendations**
   - The app calculates specific buy/sell orders with share counts and estimated costs
   - A before/after preview shows how your allocation shifts

## What to Expect

The app produces one of three outcomes:

| Case | When | What happens |
|------|------|-------------|
| **Full Rebalance** | Your cash covers all underweight gaps | Buy orders for every underweight ticker |
| **Partial Rebalance** | Cash is limited but can still make an impact (>0.5% shift) | Greedy allocation — most underweight tickers get filled first |
| **Wait** | Cash is too small to meaningfully shift any position | No trades suggested; shows how much additional cash you'd need |

With **selling enabled**, the app sells overweight positions and reinvests the proceeds into underweight ones, always producing a full rebalance.

## Keep in Mind

- **This is not financial advice.** The app generates suggestions — you are responsible for executing trades on Fidelity.
- **Whole shares only.** The app rounds down to whole shares, so there will always be some remaining cash.
- **Prices are snapshots.** The CSV contains last-traded prices, which may differ from execution prices.
- **Selling triggers taxes.** If you enable selling, be aware of capital gains implications. The app does not account for tax lots, wash sales, or cost basis.
- **No data leaves your browser.** The CSV is parsed entirely client-side. Nothing is uploaded to any server.

## Running the App

```bash
npm install
./start.sh
```

This builds the static site and serves it locally. Alternatively, run the steps manually:

```bash
npm run build          # Static export to out/
npx serve@latest out   # Serve at http://localhost:3000
```

## Development

```bash
npm run dev       # Start dev server at http://localhost:3000
npm run test      # Run unit tests (20 tests)
npm run build     # Static export to out/
```

## Tech Stack

- Next.js (static export) + TypeScript + Tailwind CSS
- Papa Parse for CSV parsing
- Vitest for testing
- No backend, no database, no API calls
