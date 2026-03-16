// src/lib/types.ts

export interface Holding {
  symbol: string;
  description: string;
  quantity: number;
  price: number;
  value: number;
  percentOfAccount: number;
}

export interface ParsedPortfolio {
  cash: number;
  holdings: Holding[];
  totalValue: number;
}

export interface RebalanceInput {
  holdings: Holding[];
  cash: number;
  additionalCash: number;
  targets: Record<string, number>;
  allowSelling: boolean;
}

export type RebalanceCase = 'full' | 'partial' | 'wait';

export interface TradeAction {
  type: 'buy' | 'sell';
  symbol: string;
  shares: number;
  pricePerShare: number;
  estimatedAmount: number;
}

export interface RebalanceResult {
  case: RebalanceCase;
  actions: TradeAction[];
  remainingCash: number;
  minAdditionalCashForFullRebalance: number;
  preview: AllocationPreview[];
}

export interface AllocationPreview {
  symbol: string;
  currentPercent: number;
  targetPercent: number;
  afterPercent: number;
}

export interface ParseError {
  type: 'missing_columns' | 'no_holdings' | 'invalid_format';
  message: string;
  missingColumns?: string[];
}
