import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { getSyncEngine, getSyncQueue } from '../../data/repositories/sync.factory';

export type SyncState = {
  pendingCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  error: string | null;
};

const initialState: SyncState = {
  pendingCount: 0,
  isSyncing: false,
  lastSyncedAt: null,
  error: null,
};

export const triggerSync = createAsyncThunk(
  'sync/trigger',
  async (uid: string, { rejectWithValue }) => {
    try {
      const engine = getSyncEngine();
      const result = await engine.processQueue(uid);
      const queue = getSyncQueue();
      const remainingCount = await queue.getPendingCount(uid);

      return {
        successCount: result.successCount,
        failureCount: result.failureCount,
        remainingCount,
        syncedAt: new Date().toISOString(),
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đồng bộ thất bại.';
      return rejectWithValue(message);
    }
  }
);

export const refreshPendingCount = createAsyncThunk(
  'sync/refreshCount',
  async (uid: string) => {
    const queue = getSyncQueue();
    return await queue.getPendingCount(uid);
  }
);

export const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {
    clearSyncState: (state) => {
      state.pendingCount = 0;
      state.isSyncing = false;
      state.lastSyncedAt = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(triggerSync.pending, (state) => {
      state.isSyncing = true;
      state.error = null;
    });
    builder.addCase(triggerSync.fulfilled, (state, action) => {
      state.isSyncing = false;
      state.pendingCount = action.payload.remainingCount;
      if (action.payload.successCount > 0) {
        state.lastSyncedAt = action.payload.syncedAt;
      }
      if (action.payload.failureCount > 0) {
        state.error = `Một số mục chưa đồng bộ được (${action.payload.failureCount}). Sẽ tự động thử lại.`;
      } else {
        state.error = null;
      }
    });
    builder.addCase(triggerSync.rejected, (state, action) => {
      state.isSyncing = false;
      state.error = action.payload as string;
    });

    builder.addCase(refreshPendingCount.fulfilled, (state, action: PayloadAction<number>) => {
      state.pendingCount = action.payload;
    });
  },
});

export const { clearSyncState } = syncSlice.actions;

export default syncSlice.reducer;
