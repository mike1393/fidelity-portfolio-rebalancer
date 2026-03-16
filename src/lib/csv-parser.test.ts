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

  it('rejects CSV with wrong column headers', () => {
    const csv = loadFixture('invalid.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.type).toBe('missing_columns')
  })

  it('handles portfolio with $0 cash', () => {
    const csv = loadFixture('no-cash.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.cash).toBe(0)
    expect(result.data.holdings.length).toBeGreaterThan(0)
  })

  it('handles single ticker portfolio', () => {
    const csv = loadFixture('single-ticker.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.holdings).toHaveLength(1)
  })

  it('stops parsing at first blank row (ignores disclaimers)', () => {
    const csv = loadFixture('valid-portfolio.csv')
    const result = parseFidelityCsv(csv)

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.holdings.length).toBe(4)
    expect(result.data.holdings.every(h => h.symbol.length <= 5)).toBe(true)
  })
})
