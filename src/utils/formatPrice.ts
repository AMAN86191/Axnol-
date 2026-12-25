export const formatCurrency = (value: number): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  const sign = safeValue < 0 ? '−' : '';
  return `${sign}₹${Math.abs(safeValue).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatPrice = (value: number): string =>
  `₹${Math.round(value).toLocaleString('en-IN')}`;

export const formatPriceParts = (
  value: number,
): {symbol: string; amount: string} => ({
  symbol: '₹',
  amount: Math.round(value).toLocaleString('en-IN'),
});
