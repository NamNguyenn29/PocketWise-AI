import { SyncOperation, SyncStatus } from './sync.types';

export class SyncQueue {
  private queue: Map<string, SyncOperation> = new Map();

  async enqueue(
    op: Omit<SyncOperation, 'id' | 'status' | 'retryCount' | 'timestamp'>
  ): Promise<SyncOperation> {
    const operation: SyncOperation = {
      ...op,
      id: `sync_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      status: 'pending',
      retryCount: 0,
      timestamp: new Date().toISOString(),
    };
    this.queue.set(operation.id, operation);
    return operation;
  }

  async getPendingOperations(uid: string): Promise<SyncOperation[]> {
    const list: SyncOperation[] = [];
    for (const op of this.queue.values()) {
      if (op.uid === uid && (op.status === 'pending' || op.status === 'failed')) {
        list.push({ ...op });
      }
    }
    return list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  async markOperationStatus(id: string, status: SyncStatus, error?: string): Promise<void> {
    const op = this.queue.get(id);
    if (op) {
      op.status = status;
      if (status === 'failed') {
        op.retryCount += 1;
        op.lastError = error;
      } else if (status === 'synced') {
        op.lastError = undefined;
      }
      this.queue.set(id, { ...op });
    }
  }

  async getPendingCount(uid: string): Promise<number> {
    let count = 0;
    for (const op of this.queue.values()) {
      if (op.uid === uid && op.status === 'pending') {
        count += 1;
      }
    }
    return count;
  }

  async clear(): Promise<void> {
    this.queue.clear();
  }
}

export const syncQueueInstance = new SyncQueue();
