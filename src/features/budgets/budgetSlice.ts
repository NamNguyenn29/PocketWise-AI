import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Budget } from '../../domain/entities/budget';
import { getBudgetRepository } from '../../data/repositories/budget.factory';
import { getSyncQueue, getRemoteDatabase } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';
import { normalizeCategoryId } from '../../domain/constants/categories';

export type BudgetState = {
  items: Budget[];
  isLoading: boolean;
  error: string | null;
};

const initialState: BudgetState = {
  items: [],
  isLoading: false,
  error: null,
};

export const fetchBudgets = createAsyncThunk(
  'budgets/fetch',
  async ({ uid, month }: { uid: string; month: string }, { rejectWithValue }) => {
    try {
      const repo = getBudgetRepository();
      let items = await repo.getBudgets(uid, month);
      const localMap = new Map(items.map((b) => [b.id, b]));

      try {
        const remoteDb = getRemoteDatabase();
        const remoteMap = await remoteDb.get<Record<string, Budget>>(`/users/${uid}/budgets`);
        if (remoteMap) {
          let changed = false;
          for (const b of Object.values(remoteMap)) {
            if (b && b.id && b.month === month) {
              const localBudget = localMap.get(b.id);
              const remoteUpdated = b.updatedAt || b.createdAt || '';
              const localUpdated = localBudget?.updatedAt || localBudget?.createdAt || '';
              if (!localBudget || remoteUpdated >= localUpdated) {
                await repo.saveBudget(uid, {
                  ...b,
                  categoryId: normalizeCategoryId(b.categoryId),
                });
                changed = true;
              }
            }
          }
          if (changed) {
            items = await repo.getBudgets(uid, month);
          }
        }
      } catch {
        // Offline-first
      }

      return items;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không tải được ngân sách.';
      return rejectWithValue(message);
    }
  }
);

export const saveBudget = createAsyncThunk(
  'budgets/save',
  async ({ uid, budget }: { uid: string; budget: Budget }, { dispatch, rejectWithValue }) => {
    try {
      const normalizedBudget: Budget = {
        ...budget,
        categoryId: normalizeCategoryId(budget.categoryId),
        updatedAt: new Date().toISOString(),
      };
      const repo = getBudgetRepository();
      await repo.saveBudget(uid, normalizedBudget);

      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid,
          entityType: 'budget',
          entityId: normalizedBudget.id,
          action: 'upsert',
          payload: normalizedBudget,
        });
        dispatch(triggerSync(uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      return normalizedBudget;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không lưu được ngân sách.';
      return rejectWithValue(message);
    }
  }
);

export const budgetSlice = createSlice({
  name: 'budgets',
  initialState,
  reducers: {
    clearBudgets: (state) => {
      state.items = [];
      state.isLoading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchBudgets.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(fetchBudgets.fulfilled, (state, action: PayloadAction<Budget[]>) => {
      state.isLoading = false;
      state.items = action.payload;
      state.error = null;
    });
    builder.addCase(fetchBudgets.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    builder.addCase(saveBudget.fulfilled, (state, action: PayloadAction<Budget>) => {
      const idx = state.items.findIndex((b) => b.id === action.payload.id);
      if (idx >= 0) {
        state.items[idx] = action.payload;
      } else {
        state.items.push(action.payload);
      }
    });
  },
});

export const { clearBudgets } = budgetSlice.actions;

export default budgetSlice.reducer;
