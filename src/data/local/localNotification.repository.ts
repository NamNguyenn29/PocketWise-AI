import { AppNotification } from '../../domain/entities/notification';
import { INotificationRepository } from '../../domain/repositories/notification.repository';

export class LocalNotificationRepository implements INotificationRepository {
  private notifications: Map<string, AppNotification> = new Map();

  async getNotifications(uid: string): Promise<AppNotification[]> {
    const list: AppNotification[] = [];
    for (const item of this.notifications.values()) {
      if (item.uid === uid) {
        list.push({ ...item });
      }
    }
    // Newest first
    return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async saveNotification(notification: AppNotification): Promise<void> {
    this.notifications.set(notification.id, { ...notification });
  }

  async saveNotifications(notifications: AppNotification[]): Promise<void> {
    for (const n of notifications) {
      // Don't overwrite isRead if already marked as read
      const existing = this.notifications.get(n.id);
      if (existing) {
        this.notifications.set(n.id, {
          ...n,
          isRead: existing.isRead,
        });
      } else {
        this.notifications.set(n.id, { ...n });
      }
    }
  }

  async markAsRead(uid: string, notificationId: string): Promise<void> {
    const existing = this.notifications.get(notificationId);
    if (existing && existing.uid === uid) {
      this.notifications.set(notificationId, { ...existing, isRead: true });
    }
  }

  async markAllAsRead(uid: string): Promise<void> {
    for (const [id, item] of this.notifications.entries()) {
      if (item.uid === uid) {
        this.notifications.set(id, { ...item, isRead: true });
      }
    }
  }

  async deleteNotification(uid: string, notificationId: string): Promise<void> {
    const existing = this.notifications.get(notificationId);
    if (existing && existing.uid === uid) {
      this.notifications.delete(notificationId);
    }
  }

  async clearAll(uid: string): Promise<void> {
    for (const [id, item] of this.notifications.entries()) {
      if (item.uid === uid) {
        this.notifications.delete(id);
      }
    }
  }

  clear(): void {
    this.notifications.clear();
  }
}
