import { Receipt } from '../../domain/entities/receipt';
import { IReceiptRepository } from '../../domain/repositories/receipt.repository';

export class LocalReceiptRepository implements IReceiptRepository {
  private receipts: Map<string, Receipt> = new Map();

  async getReceipts(uid: string): Promise<Receipt[]> {
    const list: Receipt[] = [];
    for (const r of this.receipts.values()) {
      if (r.uid === uid) {
        list.push({ ...r });
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getReceiptById(uid: string, receiptId: string): Promise<Receipt | null> {
    const r = this.receipts.get(receiptId);
    return r && r.uid === uid ? { ...r } : null;
  }

  async saveReceipt(receipt: Receipt): Promise<void> {
    this.receipts.set(receipt.id, { ...receipt, updatedAt: new Date().toISOString() });
  }

  async deleteReceipt(uid: string, receiptId: string): Promise<void> {
    const existing = this.receipts.get(receiptId);
    if (existing && existing.uid === uid) {
      this.receipts.delete(receiptId);
    }
  }

  clear(): void {
    this.receipts.clear();
  }
}
