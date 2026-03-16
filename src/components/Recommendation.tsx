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
