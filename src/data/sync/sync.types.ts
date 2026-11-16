export type SyncEntityType = 'transaction' | 'income' | 'receipt' | 'budget';
export type SyncAction = 'upsert' | 'delete';
export type SyncStatus = 'pending' | 'in_progress' | 'failed' | 'synced';

export type SyncOperation = {
  id: string;
  uid: string;
  entityType: SyncEntityType;
  entityId: string;
  action: SyncAction;
  payload?: unknown;
  timestamp: string;
  status: SyncStatus;
  retryCount: number;
  lastError?: string;
};
