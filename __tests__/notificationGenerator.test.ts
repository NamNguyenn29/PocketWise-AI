import { generateRealNotifications } from '../src/domain/services/notificationGenerator';
import { Budget } from '../src/domain/entities/budget';
import { Transaction } from '../src/domain/entities/transaction';
import { MonthlyIncome } from '../src/domain/entities/income';

describe('NotificationGenerator (Real Financial Alerts)', () => {
  const dummyBudgets: Budget[] = [
    {
      id: 'b_food',
      categoryId: 'cat_food',
      month: '2026-11',
      limitAmount: 5000000,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
    {
      id: 'b_shopping',
      categoryId: 'cat_shopping',
      month: '2026-11',
      limitAmount: 2000000,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ];

  it('generates budget_exceeded notification when spent > limit', () => {
    const transactions: Transaction[] = [
      {
        id: 'tx_1',
        uid: 'user_1',
        type: 'expense',
        amount: 5500000, // exceeds 5m limit
        categoryId: 'cat_food',
        merchantName: 'Siêu thị WinMart',
        transactionDate: '2026-11-10',
        source: 'manual',
        createdAt: '2026-11-10T10:00:00Z',
        updatedAt: '2026-11-10T10:00:00Z',
      },
    ];

    const notifs = generateRealNotifications({
      uid: 'user_1',
      selectedMonth: '2026-11',
      income: { id: '2026-11', amount: 20000000, otherIncome: 0, createdAt: '', updatedAt: '' },
      budgets: dummyBudgets,
      transactions,
      language: 'vi',
    });

    const budgetOver = notifs.find((n) => n.type === 'budget_exceeded');
    expect(budgetOver).toBeDefined();
    expect(budgetOver?.title).toContain('vượt ngân sách');
    expect(budgetOver?.message).toContain('5.500.000');
    expect(budgetOver?.message).toContain('5.000.000');
  });

  it('generates budget_warning notification when spent is between 80% and 100%', () => {
    const transactions: Transaction[] = [
      {
        id: 'tx_2',
        uid: 'user_1',
        type: 'expense',
        amount: 1700000, // 85% of 2m limit
        categoryId: 'cat_shopping',
        merchantName: 'Uniqlo',
        transactionDate: '2026-11-12',
        source: 'manual',
        createdAt: '2026-11-12T10:00:00Z',
        updatedAt: '2026-11-12T10:00:00Z',
      },
    ];

    const notifs = generateRealNotifications({
      uid: 'user_1',
      selectedMonth: '2026-11',
      income: { id: '2026-11', amount: 20000000, otherIncome: 0, createdAt: '', updatedAt: '' },
      budgets: dummyBudgets,
      transactions,
      language: 'vi',
    });

    const budgetWarn = notifs.find((n) => n.type === 'budget_warning');
    expect(budgetWarn).toBeDefined();
    expect(budgetWarn?.title).toContain('85%');
    expect(budgetWarn?.message).toContain('1.700.000');
  });

  it('generates income_reminder when monthly income is missing', () => {
    const notifs = generateRealNotifications({
      uid: 'user_1',
      selectedMonth: '2026-11',
      income: null,
      budgets: [],
      transactions: [],
      language: 'vi',
    });

    const incomeNotif = notifs.find((n) => n.type === 'income_reminder');
    expect(incomeNotif).toBeDefined();
    expect(incomeNotif?.title).toContain('thu nhập tháng 2026-11');
  });

  it('generates receipt_scanned notification for receipt-sourced transactions', () => {
    const transactions: Transaction[] = [
      {
        id: 'tx_rcpt_1',
        uid: 'user_1',
        type: 'expense',
        amount: 385000,
        categoryId: 'cat_food',
        merchantName: 'Lẩu 79K & Trái Cây Chấm Muối',
        transactionDate: '2026-11-15',
        source: 'receipt',
        createdAt: '2026-11-15T18:00:00Z',
        updatedAt: '2026-11-15T18:00:00Z',
      },
    ];

    const notifs = generateRealNotifications({
      uid: 'user_1',
      selectedMonth: '2026-11',
      income: { id: '2026-11', amount: 20000000, otherIncome: 0, createdAt: '', updatedAt: '' },
      budgets: [],
      transactions,
      language: 'vi',
    });

    const rcptNotif = notifs.find((n) => n.type === 'receipt_scanned');
    expect(rcptNotif).toBeDefined();
    expect(rcptNotif?.title).toContain('Hóa đơn');
    expect(rcptNotif?.message).toContain('Lẩu 79K & Trái Cây Chấm Muối');
    expect(rcptNotif?.message).toContain('385.000');
  });

  it('supports English language output for notifications', () => {
    const notifs = generateRealNotifications({
      uid: 'user_1',
      selectedMonth: '2026-11',
      income: null,
      budgets: [],
      transactions: [],
      language: 'en',
    });

    const incomeNotif = notifs.find((n) => n.type === 'income_reminder');
    expect(incomeNotif?.title).toContain('Set Income');
    expect(incomeNotif?.message).toContain('PocketWise');
  });
});
