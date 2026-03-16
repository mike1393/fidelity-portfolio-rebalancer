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
