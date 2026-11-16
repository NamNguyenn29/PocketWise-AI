/**
 * Format an integer amount in VND with locale-aware thousand separators.
 * Example: 50000 -> "50.000 ₫"
 */
export function formatVND(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '0 ₫';
  }
  const rounded = Math.round(amount);
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(rounded);
}

/**
 * Format an integer amount in compact form for small badges or graphs.
 * Example: 1500000 -> "1,5 tr ₫"
 */
export function formatCompactVND(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '0 ₫';
  }
  const rounded = Math.round(amount);
  if (Math.abs(rounded) >= 1_000_000_000) {
    return `${(rounded / 1_000_000_000).toFixed(1)} tỷ ₫`.replace('.0', '');
  }
  if (Math.abs(rounded) >= 1_000_000) {
    return `${(rounded / 1_000_000).toFixed(1)} tr ₫`.replace('.0', '');
  }
  if (Math.abs(rounded) >= 1_000) {
    return `${(rounded / 1_000).toFixed(0)} k ₫`;
  }
  return formatVND(rounded);
}
