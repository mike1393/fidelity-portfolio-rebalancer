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
