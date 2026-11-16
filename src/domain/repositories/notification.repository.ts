import { AppNotification } from '../entities/notification';

export interface INotificationRepository {
  getNotifications(uid: string): Promise<AppNotification[]>;
  saveNotification(notification: AppNotification): Promise<void>;
  saveNotifications(notifications: AppNotification[]): Promise<void>;
  markAsRead(uid: string, notificationId: string): Promise<void>;
  markAllAsRead(uid: string): Promise<void>;
  deleteNotification(uid: string, notificationId: string): Promise<void>;
  clearAll(uid: string): Promise<void>;
}
