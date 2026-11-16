import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { MonthlyIncome } from '../../domain/entities/income';
import { getIncomeRepository } from '../../data/repositories/finance.factory';
import { getSyncQueue, getRemoteDatabase } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';

export type IncomeState = {
  currentMonthIncome: MonthlyIncome | null;
  incomesByMonth: Record<string, MonthlyIncome>;
  selectedMonth: string; // YYYY-MM
  isLoading: boolean;
  error: string | null;
};

// Default current month in YYYY-MM format
const getCurrentMonthString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const initialState: IncomeState = {
  currentMonthIncome: null,
  incomesByMonth: {},
  selectedMonth: getCurrentMonthString(),
  isLoading: false,
  error: null,
};

export const fetchMonthlyIncome = createAsyncThunk(
  'income/fetchMonthly',
  async ({ uid, month }: { uid: string; month: string }, { rejectWithValue }) => {
    try {
      const repo = getIncomeRepository();
      let income = await repo.getMonthlyIncome(uid, month);

      if (!income) {
        try {
          const remoteDb = getRemoteDatabase();
          const remoteIncome = await remoteDb.get<MonthlyIncome>(`/users/${uid}/monthlyIncomes/${month}`);
          if (remoteIncome) {
            await repo.saveMonthlyIncome(uid, remoteIncome);
            income = remoteIncome;
          }
        } catch {
          // Offline-first fallback
        }
      }

      return { month, income };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không tải được thu nhập.';
      return rejectWithValue(message);
    }
  }
);

export const fetchAllMonthlyIncomes = createAsyncThunk(
  'income/fetchAllMonthly',
  async (uid: string) => {
    try {
      const repo = getIncomeRepository();
      const remoteDb = getRemoteDatabase();
      const remoteMap = await remoteDb.get<Record<string, MonthlyIncome>>(`/users/${uid}/monthlyIncomes`);
      if (remoteMap) {
        for (const inc of Object.values(remoteMap)) {
          if (inc && inc.id) {
            await repo.saveMonthlyIncome(uid, inc);
          }
        }
        return remoteMap;
      }
      return {};
    } catch {
      return {};
    }
  }
);

export const updateMonthlyIncome = createAsyncThunk(
  'income/updateMonthly',
  async (
    { uid, income }: { uid: string; income: MonthlyIncome },
    { dispatch, rejectWithValue }
  ) => {
    try {
      const repo = getIncomeRepository();
      await repo.saveMonthlyIncome(uid, income);

      // Enqueue to SyncQueue and trigger sync to Firebase RTDB
      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid,
          entityType: 'income',
          entityId: income.id,
          action: 'upsert',
          payload: income,
        });
        dispatch(triggerSync(uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      return income;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không lưu được thu nhập.';
      return rejectWithValue(message);
    }
  }
);

export const incomeSlice = createSlice({
  name: 'income',
  initialState,
  reducers: {
    setSelectedMonth: (state, action: PayloadAction<string>) => {
      state.selectedMonth = action.payload;
      state.currentMonthIncome = state.incomesByMonth[action.payload] || null;
    },
    clearIncome: (state) => {
      state.currentMonthIncome = null;
      state.incomesByMonth = {};
      state.isLoading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchMonthlyIncome.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(
      fetchMonthlyIncome.fulfilled,
      (state, action: PayloadAction<{ month: string; income: MonthlyIncome | null }>) => {
        state.isLoading = false;
        const { month, income } = action.payload;
        if (income) {
          state.incomesByMonth[month] = income;
        }
        state.currentMonthIncome = income;
        state.error = null;
      }
    );
    builder.addCase(fetchMonthlyIncome.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    builder.addCase(fetchAllMonthlyIncomes.fulfilled, (state, action) => {
      state.incomesByMonth = { ...state.incomesByMonth, ...action.payload };
      if (state.incomesByMonth[state.selectedMonth]) {
        state.currentMonthIncome = state.incomesByMonth[state.selectedMonth];
      }
    });

    builder.addCase(updateMonthlyIncome.fulfilled, (state, action: PayloadAction<MonthlyIncome>) => {
      const inc = action.payload;
      state.incomesByMonth[inc.id] = inc;
      if (state.selectedMonth === inc.id) {
        state.currentMonthIncome = inc;
      }
    });
  },
});

export const { setSelectedMonth, clearIncome } = incomeSlice.actions;

export default incomeSlice.reducer;
