
export type TenorType = '1M' | '3M' | '6M' | '9M' | '1Y';

export interface ExpiryConfig {
  tenor: TenorType;
  date: string; // e.g., 2025/10/16
  weekday: string; // e.g., 周四
}

export interface BankInfo {
  name: string;
  rating: 'AAA' | 'AA+';
}

export interface Quote {
  id: string;
  bankName: string;
  rating: 'AAA' | 'AA+';
  nextWorkday: string; // e.g., 周一
  tenor: TenorType;
  yield: number;
  amount?: string; // e.g., 40e +
  rawText?: string;
  isIncreased?: boolean;
  updatedAt: number;
}

export interface ParsedQuote {
  bankName: string;
  tenor: TenorType;
  yield: number;
  amount?: string;
  rating?: 'AAA' | 'AA+';
}
