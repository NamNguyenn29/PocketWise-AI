import { AppNotification } from '../../domain/entities/notification';
import { INotificationRepository } from '../../domain/repositories/notification.repository';
import { readPersistedMap, writePersistedMap, removePersistedKey } from './persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/local_notifications_v1';

export class LocalNotificationRepository implements INotificationRepository {
  private notifications: Map<string, AppNotification> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<AppNotification>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.notifications.has(k)) {
        this.notifications.set(k, v);
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.notifications);
  }

  async getNotifications(uid: string): Promise<AppNotification[]> {
    await this.ensureHydrated();
    const list: AppNotification[] = [];
    for (const item of this.notifications.values()) {
      if (item.uid === uid) {
        list.push({ ...item });
      }
    }
    return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async saveNotification(notification: AppNotification): Promise<void> {
    await this.ensureHydrated();
    this.notifications.set(notification.id, { ...notification });
    await this.persist();
  }

  async saveNotifications(notifications: AppNotification[]): Promise<void> {
    await this.ensureHydrated();
    for (const n of notifications) {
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
    await this.persist();
  }

  async markAsRead(uid: string, notificationId: string): Promise<void> {
    await this.ensureHydrated();
    const existing = this.notifications.get(notificationId);
    if (existing && existing.uid === uid) {
      this.notifications.set(notificationId, { ...existing, isRead: true });
      await this.persist();
    }
  }

  async markAllAsRead(uid: string): Promise<void> {
    await this.ensureHydrated();
    for (const [id, item] of this.notifications.entries()) {
      if (item.uid === uid) {
        this.notifications.set(id, { ...item, isRead: true });
      }
    }
    await this.persist();
  }

  async deleteNotification(uid: string, notificationId: string): Promise<void> {
    await this.ensureHydrated();
    const existing = this.notifications.get(notificationId);
    if (existing && existing.uid === uid) {
      this.notifications.delete(notificationId);
      await this.persist();
    }
  }

  async clearAll(uid: string): Promise<void> {
    await this.ensureHydrated();
    for (const [id, item] of this.notifications.entries()) {
      if (item.uid === uid) {
        this.notifications.delete(id);
      }
    }
    await this.persist();
  }

  clear(): void {
    this.notifications.clear();
    this.hydrated = true;
    removePersistedKey(this.storageKey).catch(() => {});
  }
}
