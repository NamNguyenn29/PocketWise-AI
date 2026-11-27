import { SyncQueue } from '../src/data/sync/syncQueue';
import { SyncEngine } from '../src/data/sync/syncEngine';
import { MockRemoteDatabase } from './testDoubles';

describe('Firebase Sync Engine & Offline Queue (Phase 5)', () => {
  let queue: SyncQueue;
  let remoteDb: MockRemoteDatabase;
  let engine: SyncEngine;

  beforeEach(async () => {
    queue = new SyncQueue(`@test/sync_queue_${Date.now()}_${Math.random()}`);
    await queue.clear();
    remoteDb = new MockRemoteDatabase();
    engine = new SyncEngine(queue, remoteDb);
  });

  it('enqueues transaction and syncs to authenticated user path', async () => {
    await queue.enqueue({
      uid: 'user_456',
      entityType: 'transaction',
      entityId: 'tx_999',
      action: 'upsert',
      payload: {
        id: 'tx_999',
        amount: 150000,
        merchantName: 'WinMart',
      },
    });

    const pendingBefore = await queue.getPendingCount('user_456');
    expect(pendingBefore).toBe(1);

    const result = await engine.processQueue('user_456');
    expect(result.successCount).toBe(1);
    expect(result.failureCount).toBe(0);

    // Verify stored in remote database at /users/{uid}/transactions/{id}
    const synced = await remoteDb.get<any>('/users/user_456/transactions/tx_999');
    expect(synced).not.toBeNull();
    expect(synced.amount).toBe(150000);

    const pendingAfter = await queue.getPendingCount('user_456');
    expect(pendingAfter).toBe(0);
  });

  it('preserves pending operations when offline and successfully syncs once online', async () => {
    remoteDb.setOnlineStatus(false);

    await queue.enqueue({
      uid: 'user_456',
      entityType: 'income',
      entityId: '2026-11',
      action: 'upsert',
      payload: { id: '2026-11', amount: 20000000 },
    });

    // Attempt sync while offline -> fails
    const failResult = await engine.processQueue('user_456');
    expect(failResult.failureCount).toBe(1);
    expect(failResult.successCount).toBe(0);

    // Operation must NOT be lost, stays in failed/pending queue
    const pending = await queue.getPendingOperations('user_456');
    expect(pending).toHaveLength(1);
    expect(pending[0].status).toBe('failed');
    expect(pending[0].retryCount).toBe(1);

    // Reconnect to network
    remoteDb.setOnlineStatus(true);
    const retryResult = await engine.processQueue('user_456');
    expect(retryResult.successCount).toBe(1);

    const remoteData = await remoteDb.get<any>('/users/user_456/monthlyIncomes/2026-11');
    expect(remoteData.amount).toBe(20000000);
  });

  it('enforces UID isolation and prevents writes outside /users/{uid}', async () => {
    // Attempt writing to an un-scoped path must throw security violation
    expect(() =>
      engine.getEntityRemotePath('user_123', 'invalid_type', 'item_1')
    ).toThrow('EntityType không hợp lệ');

    await expect(
      remoteDb.set('/global/transactions/tx_1', { data: 123 })
    ).rejects.toThrow('Security Violation');
  });

  it('performs idempotent sync without creating duplicates on retry', async () => {
    await queue.enqueue({
      uid: 'user_456',
      entityType: 'transaction',
      entityId: 'tx_stable_id',
      action: 'upsert',
      payload: { id: 'tx_stable_id', amount: 50000 },
    });

    await engine.processQueue('user_456');
    // Sync again (idempotent write)
    await engine.syncOperation({
      id: 'op_retry',
      uid: 'user_456',
      entityType: 'transaction',
      entityId: 'tx_stable_id',
      action: 'upsert',
      payload: { id: 'tx_stable_id', amount: 50000 },
      timestamp: new Date().toISOString(),
      status: 'pending',
      retryCount: 0,
    });

    const data = await remoteDb.get<any>('/users/user_456/transactions/tx_stable_id');
    expect(data.amount).toBe(50000);
  });

  it('rehydrates pending operations across SyncQueue restarts via AsyncStorage', async () => {
    const sharedKey = `@test/persist_queue_${Date.now()}`;
    const firstQueue = new SyncQueue(sharedKey);
    await firstQueue.enqueue({
      uid: 'user_restart',
      entityType: 'transaction',
      entityId: 'tx_offline_1',
      action: 'upsert',
      payload: { id: 'tx_offline_1', amount: 120000 },
    });

    // Simulate app restart with a brand new SyncQueue instance reading the same storage key
    const restartedQueue = new SyncQueue(sharedKey);
    const recoveredOps = await restartedQueue.getPendingOperations('user_restart');
    expect(recoveredOps).toHaveLength(1);
    expect(recoveredOps[0].entityId).toBe('tx_offline_1');
  });
});
