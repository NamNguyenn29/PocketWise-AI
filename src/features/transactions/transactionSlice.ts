import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Transaction } from '../../domain/entities/transaction';
import { getTransactionRepository } from '../../data/repositories/finance.factory';
import { getSyncQueue, getRemoteDatabase } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';
import { addRealNotification } from '../notifications/notificationSlice';
import { formatVND } from '../../shared/utils/currency';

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

      // On load, reconcile with remote Realtime Database if accessible
      try {
        const remoteDb = getRemoteDatabase();
        const remoteMap = await remoteDb.get<Record<string, Transaction>>(`/users/${uid}/transactions`);
        if (remoteMap) {
          for (const tx of Object.values(remoteMap)) {
            if (tx && tx.id) {
              await repo.saveTransaction(tx);
            }
          }
          items = await repo.getTransactions(uid);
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
      const repo = getTransactionRepository();
      await repo.saveTransaction(transaction);

      // Enqueue to SyncQueue and trigger sync to Firebase RTDB
      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid: transaction.uid,
          entityType: 'transaction',
          entityId: transaction.id,
          action: 'upsert',
          payload: transaction,
        });
        dispatch(triggerSync(transaction.uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      // Emit real notification for non-receipt transactions
      if (transaction.source !== 'receipt') {
        try {
          dispatch(
            addRealNotification({
              id: `notif_tx_${transaction.id}`,
              uid: transaction.uid,
              type: 'transaction_added',
              title: transaction.type === 'expense' ? 'Khoản chi tiêu mới' : 'Khoản thu nhập mới',
              message: `Đã ghi nhận giao dịch "${transaction.merchantName || transaction.type}" trị giá ${formatVND(transaction.amount)}.`,
              timestamp: transaction.createdAt || new Date().toISOString(),
              isRead: false,
              relatedId: transaction.id,
            })
          );
        } catch {
          // Notification emission failure should not block transaction save
        }
      }

      return transaction;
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

      // Enqueue deletion to SyncQueue and trigger sync to Firebase RTDB
      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid,
          entityType: 'transaction',
          entityId: transactionId,
          action: 'delete',
        });
        dispatch(triggerSync(uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      return transactionId;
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
    // load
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

    // save
    builder.addCase(saveTransaction.fulfilled, (state, action: PayloadAction<Transaction>) => {
      const index = state.items.findIndex((t) => t.id === action.payload.id);
      if (index >= 0) {
        state.items[index] = action.payload;
      } else {
        state.items.unshift(action.payload);
      }
      state.items.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
    });

    // remove
    builder.addCase(removeTransaction.fulfilled, (state, action: PayloadAction<string>) => {
      const index = state.items.findIndex((t) => t.id === action.payload);
      if (index >= 0) {
        state.items[index].deletedAt = new Date().toISOString();
      }
    });
  },
});

export const { clearTransactions, setSearchKeyword, setFilterType, setFilterCategory } =
  transactionSlice.actions;

export default transactionSlice.reducer;
