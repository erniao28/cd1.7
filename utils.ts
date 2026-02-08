
import { ALL_BANKS, TENOR_MAP } from './constants';
import { TenorType } from './types';

export const getNextWorkday = (date: Date = new Date()): string => {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  const day = next.getDay();
  // If Saturday, go to Monday
  if (day === 6) next.setDate(next.getDate() + 2);
  // If Sunday, go to Monday
  else if (day === 0) next.setDate(next.getDate() + 1);
  
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekDays[next.getDay()];
};

export const fuzzyMatchBank = (input: string) => {
  if (!input) return null;
  // Try exact match first
  const exact = ALL_BANKS.find(b => b.name === input);
  if (exact) return exact;

  // Try partial match
  const partial = ALL_BANKS.find(b => b.name.includes(input) || input.includes(b.name));
  return partial || null;
};

export const parseYield = (input: string): number => {
  const cleaned = input.replace('%', '').trim();
  return parseFloat(cleaned);
};

export const normalizeTenor = (input: string): TenorType | null => {
  const lower = input.toLowerCase().trim();
  return (TENOR_MAP[lower] as TenorType) || null;
};

export const formatDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
};

export const getDayOfWeek = (dateStr: string): string => {
    const date = new Date(dateStr);
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return weekDays[date.getDay()];
};
