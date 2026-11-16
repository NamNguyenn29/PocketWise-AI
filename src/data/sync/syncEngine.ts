import { SyncQueue } from './syncQueue';
import { IRemoteDatabase } from '../firebase/remoteDatabase.interface';
import { SyncOperation } from './sync.types';

export class SyncEngine {
  constructor(
    private queue: SyncQueue,
    private remoteDb: IRemoteDatabase
  ) {}

  getEntityRemotePath(uid: string, entityType: string, entityId: string): string {
    switch (entityType) {
      case 'transaction':
        return `/users/${uid}/transactions/${entityId}`;
      case 'income':
        return `/users/${uid}/monthlyIncomes/${entityId}`;
      case 'receipt':
        return `/users/${uid}/receipts/${entityId}`;
      case 'budget':
        return `/users/${uid}/budgets/${entityId}`;
      default:
        throw new Error(`EntityType không hợp lệ: ${entityType}`);
    }
  }

  async syncOperation(op: SyncOperation): Promise<void> {
    const path = this.getEntityRemotePath(op.uid, op.entityType, op.entityId);

    if (op.action === 'upsert') {
      await this.remoteDb.set(path, op.payload);
    } else if (op.action === 'delete') {
      await this.remoteDb.remove(path);
    }
  }

  async processQueue(uid: string): Promise<{ successCount: number; failureCount: number }> {
    const pending = await this.queue.getPendingOperations(uid);
    let successCount = 0;
    let failureCount = 0;

    for (const op of pending) {
      // Exponential backoff check: don't retry if retried too many times recently
      if (op.retryCount >= 5) {
        failureCount += 1;
        continue;
      }

      await this.queue.markOperationStatus(op.id, 'in_progress');

      try {
        await this.syncOperation(op);
        await this.queue.markOperationStatus(op.id, 'synced');
        successCount += 1;
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : 'Lỗi đồng bộ';
        await this.queue.markOperationStatus(op.id, 'failed', errorMsg);
        failureCount += 1;
      }
    }

    return { successCount, failureCount };
  }
}
