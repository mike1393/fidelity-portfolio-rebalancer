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
