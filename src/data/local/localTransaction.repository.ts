import { Transaction } from '../../domain/entities/transaction';
import { ITransactionRepository } from '../../domain/repositories/transaction.repository';
import { readPersistedMap, writePersistedMap, removePersistedKey } from './persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/local_transactions_v1';

export class LocalTransactionRepository implements ITransactionRepository {
  private transactions: Map<string, Transaction> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<Transaction>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.transactions.has(k)) {
        this.transactions.set(k, v);
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.transactions);
  }

  async getTransactions(uid: string): Promise<Transaction[]> {
    await this.ensureHydrated();
    const list: Transaction[] = [];
    for (const tx of this.transactions.values()) {
      if (tx.uid === uid) {
        list.push({ ...tx });
      }
    }
    return list.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  }

  async saveTransaction(transaction: Transaction): Promise<void> {
    await this.ensureHydrated();
    const updatedAt = transaction.updatedAt || new Date().toISOString();
    this.transactions.set(transaction.id, { ...transaction, updatedAt });
    await this.persist();
  }

  async deleteTransaction(uid: string, transactionId: string): Promise<void> {
    await this.ensureHydrated();
    const existing = this.transactions.get(transactionId);
    if (existing && existing.uid === uid) {
      const now = new Date().toISOString();
      this.transactions.set(transactionId, {
        ...existing,
        deletedAt: now,
        updatedAt: now,
      });
      await this.persist();
    }
  }

  clear(): void {
    this.transactions.clear();
    this.hydrated = true;
    removePersistedKey(this.storageKey).catch(() => {});
  }
}
