import type {
  Holding, RebalanceInput, RebalanceResult,
  RebalanceCase, TradeAction, AllocationPreview,
} from './types'

interface TickerGap {
  symbol: string;
  currentValue: number;
  targetValue: number;
  gap: number;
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
  }

  let resultCase: RebalanceCase
  if (isFullRebalance) {
    resultCase = 'full'
  } else {
    const hasImpact = actions.some(
      a => (a.estimatedAmount / totalPortfolioValue) * 100 >= 0.5
    )
    resultCase = hasImpact ? 'partial' : 'wait'
  }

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

  let remainingCash = deployableCash + cashFromSells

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

  const allUnderweightCovered = underweight.every(g => {
    const bought = actions.find(a => a.symbol === g.symbol && a.type === 'buy')
    const sharesBought = bought?.shares ?? 0
    return sharesBought >= Math.floor(g.gap / g.price)
  })

  return {
    case: allUnderweightCovered ? 'full' : 'partial',
    actions,
    remainingCash: Math.round(remainingCash * 100) / 100,
    minAdditionalCashForFullRebalance: 0,
    preview: buildPreview(holdings, actions, targets, totalPortfolioValue),
  }
}
