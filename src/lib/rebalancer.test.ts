import { describe, it, expect } from 'vitest'
import { rebalance } from './rebalancer'
import type { Holding } from './types'

const makeHoldings = (): Holding[] => [
  { symbol: 'VTI', description: '', quantity: 96, price: 100, value: 9600, percentOfAccount: 48 },
  { symbol: 'VXUS', description: '', quantity: 50, price: 50, value: 2500, percentOfAccount: 12.5 },
  { symbol: 'BND', description: '', quantity: 40, price: 50, value: 2000, percentOfAccount: 10 },
]

// Task 6: Selling disabled, Case 1
describe('rebalancer — selling disabled', () => {
  it('Case 1: full rebalance when cash covers all gaps', () => {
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
    expect(vtiBuy.shares).toBe(24)

    const vxusBuy = result.actions.find(a => a.symbol === 'VXUS')!
    expect(vxusBuy.shares).toBe(50)

    const bndBuy = result.actions.find(a => a.symbol === 'BND')!
    expect(bndBuy.shares).toBe(20)

    expect(result.remainingCash).toBeGreaterThanOrEqual(0)
  })

  // Task 7: Cases 2 and 3
  it('Case 2: partial rebalance when cash is insufficient but impactful', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 500,
      additionalCash: 0,
      targets: { VTI: 50, VXUS: 30, BND: 20 },
      allowSelling: false,
    })

    expect(result.case).toBe('partial')
    expect(result.actions.length).toBeGreaterThan(0)
    expect(result.actions[0].symbol).toBe('VXUS')
    expect(result.actions[0].type).toBe('buy')
  })

  it('Case 3: suggests waiting when cash has negligible impact', () => {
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

  it('computes minimum additional cash needed for full rebalance', () => {
    const result = rebalance({
      holdings: makeHoldings(),
      cash: 100,
      additionalCash: 0,
      targets: { VTI: 60, VXUS: 25, BND: 15 },
      allowSelling: false,
    })

    expect(result.minAdditionalCashForFullRebalance).toBeGreaterThan(0)
  })
})

// Task 8: Selling enabled
describe('rebalancer — selling enabled', () => {
  it('generates sell orders for overweight and buy orders for underweight', () => {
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

    expect(sells.some(a => a.symbol === 'VTI')).toBe(true)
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

// Task 9: Edge cases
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

    expect(result.case).toBe('wait')
    expect(result.actions).toHaveLength(0)
    expect(result.minAdditionalCashForFullRebalance).toBeGreaterThan(0)
  })

  it('never sells and buys the same ticker (selling enabled, all targets)', () => {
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

    expect(result.minAdditionalCashForFullRebalance).toBe(Math.ceil(result.minAdditionalCashForFullRebalance))
  })
})
