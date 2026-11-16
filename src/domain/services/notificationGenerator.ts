import { AppNotification } from '../entities/notification';
import { Transaction } from '../entities/transaction';
import { Budget } from '../entities/budget';
import { MonthlyIncome } from '../entities/income';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { formatVND } from '../../shared/utils/currency';

export type NotificationContext = {
  uid: string;
  selectedMonth: string; // YYYY-MM
  income: MonthlyIncome | null;
  budgets: Budget[];
  transactions: Transaction[];
  language?: 'vi' | 'en';
};

/**
 * Generate real actionable notifications derived directly from user's confirmed financial records.
 * Uses deterministic IDs so that notifications remain idempotent across evaluation cycles.
 */
export function generateRealNotifications(context: NotificationContext): AppNotification[] {
  const { uid, selectedMonth, income, budgets, transactions, language = 'vi' } = context;
  const isVi = language === 'vi';
  const notifications: AppNotification[] = [];

  const monthTransactions = transactions.filter(
    (t) => !t.deletedAt && t.transactionDate.startsWith(selectedMonth)
  );

  // 1. Budget Alerts (Exceeded or >= 80% threshold)
  for (const b of budgets) {
    if (b.month && b.month !== selectedMonth) continue;

    const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || b.categoryId;
    const spent = monthTransactions
      .filter((t) => t.type === 'expense' && t.categoryId === b.categoryId)
      .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? Math.round(t.amount) : 0), 0);

    if (b.limitAmount > 0 && spent > b.limitAmount) {
      const overAmount = spent - b.limitAmount;
      notifications.push({
        id: `notif_budget_over_${b.categoryId}_${selectedMonth}`,
        uid,
        type: 'budget_exceeded',
        title: isVi ? 'Cảnh báo vượt ngân sách' : 'Budget Exceeded Alert',
        message: isVi
          ? `Danh mục "${catName}" đã chi ${formatVND(spent)} / Hạn mức ${formatVND(b.limitAmount)} (Vượt ${formatVND(overAmount)}).`
          : `Category "${catName}" reached ${formatVND(spent)} / ${formatVND(b.limitAmount)} (Over by ${formatVND(overAmount)}).`,
        timestamp: new Date().toISOString(),
        isRead: false,
        relatedId: b.id,
        data: { spent, limit: b.limitAmount, overAmount },
      });
    } else if (b.limitAmount > 0 && spent >= b.limitAmount * 0.8) {
      const percent = Math.round((spent / b.limitAmount) * 100);
      notifications.push({
        id: `notif_budget_warn_${b.categoryId}_${selectedMonth}`,
        uid,
        type: 'budget_warning',
        title: isVi ? `Ngân sách chạm ${percent}% hạn mức` : `Budget Reached ${percent}% Threshold`,
        message: isVi
          ? `Danh mục "${catName}" đã tiêu ${formatVND(spent)} / ${formatVND(b.limitAmount)}. Bạn nên cân nhắc chi tiêu hợp lý.`
          : `Category "${catName}" spent ${formatVND(spent)} / ${formatVND(b.limitAmount)}. Please monitor further spending.`,
        timestamp: new Date().toISOString(),
        isRead: false,
        relatedId: b.id,
        data: { spent, limit: b.limitAmount, percent },
      });
    }
  }

  // 2. Income Reminder Alert (if user has not set monthly income for current viewing month)
  if (!income || income.amount <= 0) {
    notifications.push({
      id: `notif_income_reminder_${selectedMonth}`,
      uid,
      type: 'income_reminder',
      title: isVi ? `Nhập thu nhập tháng ${selectedMonth}` : `Set Income for ${selectedMonth}`,
      message: isVi
        ? `Bạn chưa cập nhật thu nhập tháng ${selectedMonth}. Hãy cập nhật để PocketWise tính toán dòng tiền và gợi ý tiết kiệm chính xác.`
        : `You haven't set income for ${selectedMonth}. Please update it so PocketWise can accurately compute your net cash flow.`,
      timestamp: new Date().toISOString(),
      isRead: false,
    });
  }

  // 3. Recent Transactions & Receipt Confirmation Alerts (Top 3 newest active transactions)
  const recentSorted = [...monthTransactions]
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  for (const tx of recentSorted) {
    if (tx.source === 'receipt') {
      notifications.push({
        id: `notif_tx_rcpt_${tx.id}`,
        uid,
        type: 'receipt_scanned',
        title: isVi ? 'Hóa đơn đã được ghi nhận' : 'Receipt Confirmed',
        message: isVi
          ? `Hóa đơn "${tx.merchantName || 'Mua sắm'}" trị giá ${formatVND(tx.amount)} đã được bóc tách và lưu vào sổ chi tiêu.`
          : `Receipt "${tx.merchantName || 'Purchase'}" of ${formatVND(tx.amount)} was verified and recorded into your transactions.`,
        timestamp: tx.createdAt || new Date().toISOString(),
        isRead: false,
        relatedId: tx.id,
      });
    } else {
      notifications.push({
        id: `notif_tx_manual_${tx.id}`,
        uid,
        type: 'transaction_added',
        title: isVi
          ? tx.type === 'expense'
            ? 'Khoản chi tiêu mới'
            : 'Khoản thu nhập mới'
          : tx.type === 'expense'
          ? 'New Expense Recorded'
          : 'New Income Recorded',
        message: isVi
          ? `Giao dịch "${tx.merchantName || (tx.type === 'expense' ? 'Chi tiêu' : 'Thu nhập')}" trị giá ${formatVND(tx.amount)} đã được ghi sổ.`
          : `Transaction "${tx.merchantName || tx.type}" of ${formatVND(tx.amount)} was successfully saved.`,
        timestamp: tx.createdAt || new Date().toISOString(),
        isRead: false,
        relatedId: tx.id,
      });
    }
  }

  // 4. Return newest notifications first
  return notifications.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
