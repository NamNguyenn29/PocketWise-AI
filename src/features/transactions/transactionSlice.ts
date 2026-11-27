import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Transaction } from '../../domain/entities/transaction';
import { getTransactionRepository } from '../../data/repositories/finance.factory';
import { getSyncQueue, getRemoteDatabase } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';
import { addRealNotification } from '../notifications/notificationSlice';
import { formatVND } from '../../shared/utils/currency';
import { normalizeCategoryId } from '../../domain/constants/categories';

export type TransactionState = {
  items: Transaction[];
  isLoading: boolean;
  error: string | null;
  searchKeyword: string;
  filterType: 'all' | 'expense' | 'income';
  filterCategory: string | null;
};

const initialState: TransactionState = {
  items: [],
  isLoading: false,
  error: null,
  searchKeyword: '',
  filterType: 'all',
  filterCategory: null,
};

export const loadTransactions = createAsyncThunk(
  'transactions/load',
  async (uid: string, { rejectWithValue }) => {
    try {
      const repo = getTransactionRepository();
      let items = await repo.getTransactions(uid);
      const localMap = new Map(items.map((t) => [t.id, t]));

      // Reconcile with remote Realtime Database using Last-Write-Wins on updatedAt
      try {
        const remoteDb = getRemoteDatabase();
        const remoteMap = await remoteDb.get<Record<string, Transaction>>(`/users/${uid}/transactions`);
        if (remoteMap) {
          let changed = false;
          for (const tx of Object.values(remoteMap)) {
            if (tx && tx.id) {
              const localTx = localMap.get(tx.id);
              const remoteUpdated = tx.updatedAt || tx.createdAt || '';
              const localUpdated = localTx?.updatedAt || localTx?.createdAt || '';
              if (!localTx || remoteUpdated >= localUpdated) {
                await repo.saveTransaction({
                  ...tx,
                  uid,
                  categoryId: normalizeCategoryId(tx.categoryId),
                });
                changed = true;
              }
            }
          }
          if (changed) {
            items = await repo.getTransactions(uid);
          }
        }
      } catch {
        // Offline-first: keep local records
      }

      return items;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không tải được giao dịch.';
      return rejectWithValue(message);
    }
  }
);

export const saveTransaction = createAsyncThunk(
  'transactions/save',
  async (transaction: Transaction, { dispatch, rejectWithValue }) => {
    try {
      const normalizedTx: Transaction = {
        ...transaction,
        categoryId: normalizeCategoryId(transaction.categoryId),
        updatedAt: new Date().toISOString(),
      };
      const repo = getTransactionRepository();
      await repo.saveTransaction(normalizedTx);

      // Enqueue to SyncQueue and trigger sync to Firebase RTDB
      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid: normalizedTx.uid,
          entityType: 'transaction',
          entityId: normalizedTx.id,
          action: 'upsert',
          payload: normalizedTx,
        });
        dispatch(triggerSync(normalizedTx.uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      // Emit real notification for non-receipt transactions
      if (normalizedTx.source !== 'receipt') {
        try {
          dispatch(
            addRealNotification({
              id: `notif_tx_${normalizedTx.id}`,
              uid: normalizedTx.uid,
              type: 'transaction_added',
              title: normalizedTx.type === 'expense' ? 'Khoản chi tiêu mới' : 'Khoản thu nhập mới',
              message: `Đã ghi nhận giao dịch "${normalizedTx.merchantName || normalizedTx.type}" trị giá ${formatVND(normalizedTx.amount)}.`,
              timestamp: normalizedTx.createdAt || new Date().toISOString(),
              isRead: false,
              relatedId: normalizedTx.id,
            })
          );
        } catch {
          // Notification emission failure should not block transaction save
        }
      }

      return normalizedTx;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không lưu được giao dịch.';
      return rejectWithValue(message);
    }
  }
);

export const removeTransaction = createAsyncThunk(
  'transactions/remove',
  async ({ uid, transactionId }: { uid: string; transactionId: string }, { dispatch, rejectWithValue }) => {
    try {
      const repo = getTransactionRepository();
      await repo.deleteTransaction(uid, transactionId);
      const allLocal = await repo.getTransactions(uid);
      const tombstoneTx = allLocal.find((t) => t.id === transactionId);

      // Sync soft-delete tombstone (deletedAt) so other devices learn about offline deletion
      try {
        const syncQueue = getSyncQueue();
        if (tombstoneTx) {
          await syncQueue.enqueue({
            uid,
            entityType: 'transaction',
            entityId: transactionId,
            action: 'upsert',
            payload: tombstoneTx,
          });
        } else {
          await syncQueue.enqueue({
            uid,
            entityType: 'transaction',
            entityId: transactionId,
            action: 'delete',
          });
        }
        dispatch(triggerSync(uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      return { transactionId, deletedAt: tombstoneTx?.deletedAt || new Date().toISOString() };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không xóa được giao dịch.';
      return rejectWithValue(message);
    }
  }
);

export const transactionSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {
    clearTransactions: (state) => {
      state.items = [];
      state.isLoading = false;
      state.error = null;
      state.searchKeyword = '';
      state.filterType = 'all';
      state.filterCategory = null;
    },
    upsertTransactionLocal: (state, action: PayloadAction<Transaction>) => {
      const index = state.items.findIndex((t) => t.id === action.payload.id);
      if (index >= 0) {
        state.items[index] = action.payload;
      } else {
        state.items.unshift(action.payload);
      }
      state.items.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
    },
    setSearchKeyword: (state, action: PayloadAction<string>) => {
      state.searchKeyword = action.payload;
    },
    setFilterType: (state, action: PayloadAction<'all' | 'expense' | 'income'>) => {
      state.filterType = action.payload;
    },
    setFilterCategory: (state, action: PayloadAction<string | null>) => {
      state.filterCategory = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadTransactions.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(loadTransactions.fulfilled, (state, action: PayloadAction<Transaction[]>) => {
      state.isLoading = false;
      state.items = action.payload;
      state.error = null;
    });
    builder.addCase(loadTransactions.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    builder.addCase(saveTransaction.fulfilled, (state, action: PayloadAction<Transaction>) => {
      const index = state.items.findIndex((t) => t.id === action.payload.id);
      if (index >= 0) {
        state.items[index] = action.payload;
      } else {
        state.items.unshift(action.payload);
      }
      state.items.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
    });

    builder.addCase(
      removeTransaction.fulfilled,
      (state, action: PayloadAction<{ transactionId: string; deletedAt: string }>) => {
        const index = state.items.findIndex((t) => t.id === action.payload.transactionId);
        if (index >= 0) {
          state.items[index].deletedAt = action.payload.deletedAt;
          state.items[index].updatedAt = action.payload.deletedAt;
        }
      }
    );
  },
});

export const {
  clearTransactions,
  upsertTransactionLocal,
  setSearchKeyword,
  setFilterType,
  setFilterCategory,
} = transactionSlice.actions;

export default transactionSlice.reducer;
