import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { AppNotification } from '../../domain/entities/notification';
import { getNotificationRepository } from '../../data/repositories/notification.factory';
import { getRemoteDatabase } from '../../data/repositories/sync.factory';
import { generateRealNotifications } from '../../domain/services/notificationGenerator';
import type { RootState } from '../../app/store';

export type NotificationState = {
  items: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
};

const initialState: NotificationState = {
  items: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
};

export const fetchNotifications = createAsyncThunk<
  AppNotification[],
  { uid: string; month?: string },
  { state: RootState }
>('notifications/fetch', async ({ uid, month }, { getState, rejectWithValue }) => {
  try {
    const state = getState();
    const repo = getNotificationRepository();
    const selectedMonth = month || state.income.selectedMonth || new Date().toISOString().substring(0, 7);
    const language = state.settings?.language || 'vi';

    // 1. Generate real notifications from active financial state
    const generated = generateRealNotifications({
      uid,
      selectedMonth,
      income: state.income.currentMonthIncome,
      budgets: state.budgets.items,
      transactions: state.transactions.items,
      language,
    });

    // 2. Fetch existing saved notifications from local repo
    const existing = await repo.getNotifications(uid);
    const existingMap = new Map<string, AppNotification>();
    for (const item of existing) {
      existingMap.set(item.id, item);
    }

    // Also attempt remote reconciliation with Firebase RTDB
    try {
      const remoteDb = getRemoteDatabase();
      const remoteMap = await remoteDb.get<Record<string, AppNotification>>(`/users/${uid}/notifications`);
      if (remoteMap && typeof remoteMap === 'object') {
        for (const [id, rNotif] of Object.entries(remoteMap)) {
          if (rNotif && rNotif.id) {
            existingMap.set(id, rNotif);
          }
        }
      }
    } catch {
      // Offline-first: continue with local records
    }

    // Merge: preserve isRead state of existing notifications
    const mergedList: AppNotification[] = [];
    const seenIds = new Set<string>();

    for (const g of generated) {
      const prev = existingMap.get(g.id);
      const finalItem = prev ? { ...g, isRead: prev.isRead } : g;
      mergedList.push(finalItem);
      seenIds.add(g.id);
    }

    // Append any extra non-generated notifications (e.g. manual receipt scans or system notes)
    for (const [id, prev] of existingMap.entries()) {
      if (!seenIds.has(id)) {
        mergedList.push(prev);
        seenIds.add(id);
      }
    }

    // Save merged set into local repository
    await repo.saveNotifications(mergedList);

    // Save to Firebase RTDB in background
    try {
      const remoteDb = getRemoteDatabase();
      const recordToSync: Record<string, AppNotification> = {};
      for (const item of mergedList) {
        recordToSync[item.id] = item;
      }
      remoteDb.set(`/users/${uid}/notifications`, recordToSync).catch(() => {});
    } catch {
      // Ignore background sync errors
    }

    return mergedList.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi tải thông báo.';
    return rejectWithValue(message);
  }
});

export const markNotificationRead = createAsyncThunk<
  string,
  { uid: string; notificationId: string }
>('notifications/markRead', async ({ uid, notificationId }, { rejectWithValue }) => {
  try {
    const repo = getNotificationRepository();
    await repo.markAsRead(uid, notificationId);

    try {
      const remoteDb = getRemoteDatabase();
      remoteDb.set(`/users/${uid}/notifications/${notificationId}/isRead`, true).catch(() => {});
    } catch {
      // Ignore remote sync failure
    }

    return notificationId;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi đánh dấu đã đọc.';
    return rejectWithValue(message);
  }
});

export const markAllNotificationsRead = createAsyncThunk<
  void,
  { uid: string },
  { state: RootState }
>('notifications/markAllRead', async ({ uid }, { getState, rejectWithValue }) => {
  try {
    const repo = getNotificationRepository();
    await repo.markAllAsRead(uid);

    try {
      const state = getState();
      const remoteDb = getRemoteDatabase();
      const updatedMap: Record<string, boolean> = {};
      for (const item of state.notifications.items) {
        updatedMap[`/users/${uid}/notifications/${item.id}/isRead`] = true;
      }
      // Update remotely
      for (const item of state.notifications.items) {
        remoteDb.set(`/users/${uid}/notifications/${item.id}/isRead`, true).catch(() => {});
      }
    } catch {
      // Ignore
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi đánh dấu tất cả đã đọc.';
    return rejectWithValue(message);
  }
});

export const deleteNotification = createAsyncThunk<
  string,
  { uid: string; notificationId: string }
>('notifications/delete', async ({ uid, notificationId }, { rejectWithValue }) => {
  try {
    const repo = getNotificationRepository();
    await repo.deleteNotification(uid, notificationId);

    try {
      const remoteDb = getRemoteDatabase();
      remoteDb.remove(`/users/${uid}/notifications/${notificationId}`).catch(() => {});
    } catch {
      // Ignore
    }

    return notificationId;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi xóa thông báo.';
    return rejectWithValue(message);
  }
});

export const clearAllNotifications = createAsyncThunk<
  void,
  { uid: string }
>('notifications/clearAll', async ({ uid }, { rejectWithValue }) => {
  try {
    const repo = getNotificationRepository();
    await repo.clearAll(uid);

    try {
      const remoteDb = getRemoteDatabase();
      remoteDb.remove(`/users/${uid}/notifications`).catch(() => {});
    } catch {
      // Ignore
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi xóa toàn bộ thông báo.';
    return rejectWithValue(message);
  }
});

export const addRealNotification = createAsyncThunk<
  AppNotification,
  AppNotification
>('notifications/addReal', async (notification) => {
  const repo = getNotificationRepository();
  await repo.saveNotification(notification);

  try {
    const remoteDb = getRemoteDatabase();
    remoteDb.set(`/users/${notification.uid}/notifications/${notification.id}`, notification).catch(() => {});
  } catch {
    // Ignore
  }

  return notification;
});

export const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    resetNotificationState: (state) => {
      state.items = [];
      state.unreadCount = 0;
      state.isLoading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch
      .addCase(fetchNotifications.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action: PayloadAction<AppNotification[]>) => {
        state.isLoading = false;
        state.items = action.payload;
        state.unreadCount = action.payload.filter((n) => !n.isRead).length;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.isLoading = false;
        state.error = (action.payload as string) || 'Lỗi nạp thông báo';
      })
      // Mark Read
      .addCase(markNotificationRead.fulfilled, (state, action: PayloadAction<string>) => {
        const item = state.items.find((n) => n.id === action.payload);
        if (item && !item.isRead) {
          item.isRead = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      // Mark All Read
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        for (const item of state.items) {
          item.isRead = true;
        }
        state.unreadCount = 0;
      })
      // Delete
      .addCase(deleteNotification.fulfilled, (state, action: PayloadAction<string>) => {
        const index = state.items.findIndex((n) => n.id === action.payload);
        if (index !== -1) {
          if (!state.items[index].isRead) {
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
          state.items.splice(index, 1);
        }
      })
      // Clear All
      .addCase(clearAllNotifications.fulfilled, (state) => {
        state.items = [];
        state.unreadCount = 0;
      })
      // Add Real Notification
      .addCase(addRealNotification.fulfilled, (state, action: PayloadAction<AppNotification>) => {
        const existsIndex = state.items.findIndex((n) => n.id === action.payload.id);
        if (existsIndex >= 0) {
          state.items[existsIndex] = action.payload;
        } else {
          state.items.unshift(action.payload);
          if (!action.payload.isRead) {
            state.unreadCount += 1;
          }
        }
      });
  },
});

export const { resetNotificationState } = notificationSlice.actions;

export default notificationSlice.reducer;
