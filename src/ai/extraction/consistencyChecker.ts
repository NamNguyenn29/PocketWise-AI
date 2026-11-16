import { ValidatedReceiptExtraction } from './extraction.schema';

export type ConsistencyReport = {
  isValid: boolean;
  itemSum: number;
  warnings: string[];
  totalMismatch: boolean;
};

export function checkReceiptConsistency(extraction: ValidatedReceiptExtraction): ConsistencyReport {
  const warnings: string[] = [];

  // 1. Calculate sum of items
  const itemSum = extraction.items.reduce((acc, item) => {
    return acc + (item.totalPrice || 0);
  }, 0);

  let totalMismatch = false;

  // 2. If total and items are both available
  if (extraction.total !== null && extraction.items.length > 0) {
    // If there is discount
    const expectedTotal = extraction.discount
      ? itemSum - extraction.discount
      : itemSum;

    if (Math.abs(extraction.total - expectedTotal) > 0) {
      totalMismatch = true;
      const detailStr = extraction.discount
        ? `tổng các món (${itemSum.toLocaleString()} ₫) trừ chiết khấu (${extraction.discount.toLocaleString()} ₫)`
        : `tổng các món hàng (${itemSum.toLocaleString()} ₫)`;
      warnings.push(
        `Tổng tiền (${extraction.total.toLocaleString()} ₫) không khớp với ${detailStr}. Vui lòng kiểm tra lại.`
      );
    }
  }

  // 3. Date check
  if (!extraction.receiptDate) {
    warnings.push('Hóa đơn chưa nhận diện được ngày giao dịch. Vui lòng chọn ngày.');
  }

  // 4. Total existence
  if (extraction.total === null || extraction.total <= 0) {
    warnings.push('Tổng tiền thanh toán chưa được xác định. Vui lòng nhập số tiền.');
  }

  return {
    isValid: warnings.length === 0,
    itemSum,
    warnings,
    totalMismatch,
  };
}
