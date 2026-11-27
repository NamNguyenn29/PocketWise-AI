import { configureStore } from '@reduxjs/toolkit';
import notificationReducer, {
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
  addRealNotification,
} from '../src/features/notifications/notificationSlice';
import { AppNotification } from '../src/domain/entities/notification';
import { LocalNotificationRepository } from '../src/data/local/localNotification.repository';
import { setNotificationRepository } from '../src/data/repositories/notification.factory';

describe('Notification Redux Slice', () => {
  let mockRepo: LocalNotificationRepository;

  beforeEach(() => {
    mockRepo = new LocalNotificationRepository();
    setNotificationRepository(mockRepo);
  });

  const dummyNotification: AppNotification = {
    id: 'n_1',
    uid: 'user_1',
    type: 'budget_exceeded',
    title: 'Cảnh báo vượt ngân sách',
    message: 'Chi tiêu Ăn uống đã vượt mức cho phép.',
    timestamp: '2026-11-16T08:00:00Z',
    isRead: false,
  };

  const dummyNotification2: AppNotification = {
    id: 'n_2',
    uid: 'user_1',
    type: 'receipt_scanned',
    title: 'Hóa đơn đã được ghi nhận',
    message: 'Hóa đơn Highlands Coffee đã lưu.',
    timestamp: '2026-11-16T09:00:00Z',
    isRead: false,
  };

  it('adds real notification and increments unread count', async () => {
    const store = configureStore({
      reducer: { notifications: notificationReducer },
    });

    await store.dispatch(addRealNotification(dummyNotification));

    const state = store.getState().notifications;
    expect(state.items).toHaveLength(1);
    expect(state.unreadCount).toBe(1);
    expect(state.items[0].id).toBe('n_1');
  });

  it('marks a single notification as read and decrements unread count', async () => {
    const store = configureStore({
      reducer: { notifications: notificationReducer },
    });

    await store.dispatch(addRealNotification(dummyNotification));
    await store.dispatch(addRealNotification(dummyNotification2));
    expect(store.getState().notifications.unreadCount).toBe(2);

    await store.dispatch(markNotificationRead({ uid: 'user_1', notificationId: 'n_1' }));

    const state = store.getState().notifications;
    expect(state.unreadCount).toBe(1);
    const n1 = state.items.find((item) => item.id === 'n_1');
    expect(n1?.isRead).toBe(true);
  });

  it('marks all notifications as read', async () => {
    const store = configureStore({
      reducer: { notifications: notificationReducer },
    });
    const dispatch = store.dispatch as any;

    await dispatch(addRealNotification(dummyNotification));
    await dispatch(addRealNotification(dummyNotification2));

    await dispatch(markAllNotificationsRead({ uid: 'user_1' }));

    const state = store.getState().notifications;
    expect(state.unreadCount).toBe(0);
    expect(state.items.every((n) => n.isRead)).toBe(true);
  });

  it('deletes a notification and updates unread count', async () => {
    const store = configureStore({
      reducer: { notifications: notificationReducer },
    });
    const dispatch = store.dispatch as any;

    await dispatch(addRealNotification(dummyNotification));
    await dispatch(addRealNotification(dummyNotification2));

    await dispatch(deleteNotification({ uid: 'user_1', notificationId: 'n_1' }));

    const state = store.getState().notifications;
    expect(state.items).toHaveLength(1);
    expect(state.items[0].id).toBe('n_2');
    expect(state.unreadCount).toBe(1);
  });

  it('clears all notifications', async () => {
    const store = configureStore({
      reducer: { notifications: notificationReducer },
    });
    const dispatch = store.dispatch as any;

    await dispatch(addRealNotification(dummyNotification));
    await dispatch(addRealNotification(dummyNotification2));

    await dispatch(clearAllNotifications({ uid: 'user_1' }));

    const state = store.getState().notifications;
    expect(state.items).toHaveLength(0);
    expect(state.unreadCount).toBe(0);
  });
});
