import { Receipt } from '../../domain/entities/receipt';
import { IReceiptRepository } from '../../domain/repositories/receipt.repository';
import { readPersistedMap, writePersistedMap, removePersistedKey } from './persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/local_receipts_v1';

export class LocalReceiptRepository implements IReceiptRepository {
  private receipts: Map<string, Receipt> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<Receipt>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.receipts.has(k)) {
        this.receipts.set(k, v);
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.receipts);
  }

  async getReceipts(uid: string): Promise<Receipt[]> {
    await this.ensureHydrated();
    const list: Receipt[] = [];
    for (const r of this.receipts.values()) {
      if (r.uid === uid) {
        list.push({ ...r });
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getReceiptById(uid: string, receiptId: string): Promise<Receipt | null> {
    await this.ensureHydrated();
    const r = this.receipts.get(receiptId);
    return r && r.uid === uid ? { ...r } : null;
  }

  async saveReceipt(receipt: Receipt): Promise<void> {
    await this.ensureHydrated();
    const updatedAt = receipt.updatedAt || new Date().toISOString();
    this.receipts.set(receipt.id, { ...receipt, updatedAt });
    await this.persist();
  }

  async deleteReceipt(uid: string, receiptId: string): Promise<void> {
    await this.ensureHydrated();
    const existing = this.receipts.get(receiptId);
    if (existing && existing.uid === uid) {
      this.receipts.delete(receiptId);
      await this.persist();
    }
  }

  clear(): void {
    this.receipts.clear();
    this.hydrated = true;
    removePersistedKey(this.storageKey).catch(() => {});
  }
}
