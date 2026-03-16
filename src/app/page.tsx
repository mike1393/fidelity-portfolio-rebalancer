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
