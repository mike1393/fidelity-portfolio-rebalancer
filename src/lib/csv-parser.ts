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
