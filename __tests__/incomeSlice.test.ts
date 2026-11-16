import { configureStore } from '@reduxjs/toolkit';
import incomeReducer, {
  fetchMonthlyIncome,
  updateMonthlyIncome,
  setSelectedMonth,
} from '../src/features/income/incomeSlice';
import { LocalIncomeRepository } from '../src/data/local/localIncome.repository';
import { setIncomeRepository } from '../src/data/repositories/finance.factory';
import { MonthlyIncome } from '../src/domain/entities/income';

describe('Income Slice & Repository (Phase 2)', () => {
  let incomeRepo: LocalIncomeRepository;

  beforeEach(() => {
    incomeRepo = new LocalIncomeRepository();
    setIncomeRepository(incomeRepo);
  });

  const createTestStore = () =>
    configureStore({
      reducer: {
        income: incomeReducer,
      },
    });

  it('updates and persists monthly income', async () => {
    const store = createTestStore();
    const income: MonthlyIncome = {
      id: '2026-11',
      amount: 25000000,
      otherIncome: 3000000,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };

    await store.dispatch(updateMonthlyIncome({ uid: 'user_123', income }));

    const state = store.getState().income;
    expect(state.currentMonthIncome?.amount).toBe(25000000);
    expect(state.currentMonthIncome?.otherIncome).toBe(3000000);

    const inRepo = await incomeRepo.getMonthlyIncome('user_123', '2026-11');
    expect(inRepo?.amount).toBe(25000000);
  });

  it('fetches existing income for a given month', async () => {
    await incomeRepo.saveMonthlyIncome('user_123', {
      id: '2026-10',
      amount: 18000000,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    });

    const store = createTestStore();
    await store.dispatch(fetchMonthlyIncome({ uid: 'user_123', month: '2026-10' }));

    const state = store.getState().income;
    expect(state.currentMonthIncome?.amount).toBe(18000000);
  });

  it('changes selected month', () => {
    const store = createTestStore();
    store.dispatch(setSelectedMonth('2026-12'));
    expect(store.getState().income.selectedMonth).toBe('2026-12');
  });
});
