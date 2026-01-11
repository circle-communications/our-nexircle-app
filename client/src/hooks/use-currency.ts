import { useQuery } from "@tanstack/react-query";
import type { CompanySettings } from "@shared/schema";
import { getCurrencySymbol, formatCurrency, CURRENCY_SYMBOLS, CURRENCY_NAMES } from "@/lib/currency";

export function useCurrency() {
  const { data: companySettings, isLoading } = useQuery<CompanySettings>({
    queryKey: ["/api/company-settings"],
  });

  const baseCurrency = companySettings?.currency || "USD";
  const currencySymbol = getCurrencySymbol(baseCurrency);

  const format = (amount: number | string, overrideCurrency?: string) => {
    const currency = overrideCurrency || baseCurrency;
    return formatCurrency(amount, currency);
  };

  const getSymbol = (currencyCode?: string) => {
    return getCurrencySymbol(currencyCode || baseCurrency);
  };

  const getName = (currencyCode?: string) => {
    const code = currencyCode || baseCurrency;
    return CURRENCY_NAMES[code] || code;
  };

  const convertAmount = (amount: number, exchangeRate: number = 1) => {
    return amount * exchangeRate;
  };

  const currencyOptions = Object.keys(CURRENCY_SYMBOLS).map(code => ({
    value: code,
    label: `${code} - ${CURRENCY_NAMES[code] || code}`,
    symbol: CURRENCY_SYMBOLS[code],
  }));

  return {
    baseCurrency,
    currencySymbol,
    format,
    getSymbol,
    getName,
    convertAmount,
    isLoading,
    availableCurrencies: Object.keys(CURRENCY_SYMBOLS),
    currencyOptions,
  };
}
