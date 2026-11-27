import { SyncOperation, SyncStatus } from './sync.types';
import { readPersistedMap, writePersistedMap, removePersistedKey } from '../local/persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/sync_queue_v1';

export class SyncQueue {
  private queue: Map<string, SyncOperation> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<SyncOperation>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.queue.has(k)) {
        // Recover interrupted in_progress operations back to pending after restart
        const status: SyncStatus = v.status === 'in_progress' ? 'pending' : v.status;
        this.queue.set(k, { ...v, status });
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.queue);
  }

  async enqueue(
    op: Omit<SyncOperation, 'id' | 'status' | 'retryCount' | 'timestamp'>
  ): Promise<SyncOperation> {
    await this.ensureHydrated();

    // Coalesce pending/failed operations targeting the same user + entityType + entityId
    for (const [existingId, existingOp] of this.queue.entries()) {
      if (
        existingOp.uid === op.uid &&
        existingOp.entityType === op.entityType &&
        existingOp.entityId === op.entityId &&
        (existingOp.status === 'pending' || existingOp.status === 'failed')
      ) {
        const merged: SyncOperation = {
          ...existingOp,
          action: op.action,
          payload: op.payload,
          status: 'pending',
          retryCount: 0,
          lastError: undefined,
          timestamp: new Date().toISOString(),
        };
        this.queue.set(existingId, merged);
        await this.persist();
        return merged;
      }
    }

    const operation: SyncOperation = {
      ...op,
      id: `sync_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      status: 'pending',
      retryCount: 0,
      timestamp: new Date().toISOString(),
    };
    this.queue.set(operation.id, operation);
    await this.persist();
    return operation;
  }

  async getPendingOperations(uid: string): Promise<SyncOperation[]> {
    await this.ensureHydrated();
    const list: SyncOperation[] = [];
    for (const op of this.queue.values()) {
      if (op.uid === uid && (op.status === 'pending' || op.status === 'failed')) {
        list.push({ ...op });
      }
    }
    return list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  async markOperationStatus(id: string, status: SyncStatus, error?: string): Promise<void> {
    await this.ensureHydrated();
    const op = this.queue.get(id);
    if (op) {
      const updated: SyncOperation = { ...op, status };
      if (status === 'failed') {
        updated.retryCount += 1;
        updated.lastError = error;
      } else if (status === 'synced') {
        updated.lastError = undefined;
      }
      this.queue.set(id, updated);
      await this.persist();
    }
  }

  async getPendingCount(uid: string): Promise<number> {
    await this.ensureHydrated();
    let count = 0;
    for (const op of this.queue.values()) {
      if (op.uid === uid && (op.status === 'pending' || op.status === 'failed')) {
        count += 1;
      }
    }
    return count;
  }

  async clear(): Promise<void> {
    this.queue.clear();
    this.hydrated = true;
    await removePersistedKey(this.storageKey);
  }
}

export const syncQueueInstance = new SyncQueue();
