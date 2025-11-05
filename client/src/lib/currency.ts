// Currency utility functions

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '¥',
  CNY: '¥',
};

export function getCurrencySymbol(currencyCode: string): string {
  return CURRENCY_SYMBOLS[currencyCode] || currencyCode;
}

export function formatCurrency(amount: number | string, currencyCode: string = 'USD'): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  const symbol = getCurrencySymbol(currencyCode);
  
  // For Japanese Yen and Chinese Yuan, don't show decimal places
  if (currencyCode === 'JPY' || currencyCode === 'CNY') {
    return `${symbol}${Math.round(numAmount).toLocaleString()}`;
  }
  
  return `${symbol}${numAmount.toFixed(2)}`;
}
