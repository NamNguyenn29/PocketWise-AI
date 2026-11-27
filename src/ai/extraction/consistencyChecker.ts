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

  // 2. If total and items are both available, check against itemSum - discount + tax
  if (extraction.total !== null && extraction.items.length > 0 && itemSum > 0) {
    const discount = extraction.discount || 0;
    const tax = extraction.tax || 0;
    const expectedTotal = Math.max(0, itemSum - discount + tax);

    if (Math.abs(extraction.total - expectedTotal) > 0) {
      totalMismatch = true;
      const parts: string[] = [`tổng các món hàng (${itemSum.toLocaleString('vi-VN')} ₫)`];
      if (discount > 0) {
        parts.push(`trừ chiết khấu (${discount.toLocaleString('vi-VN')} ₫)`);
      }
      if (tax > 0) {
        parts.push(`cộng thuế (${tax.toLocaleString('vi-VN')} ₫)`);
      }
      warnings.push(
        `Tổng tiền (${extraction.total.toLocaleString('vi-VN')} ₫) chưa khớp với ${parts.join(' ')}. Vui lòng kiểm tra lại.`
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
