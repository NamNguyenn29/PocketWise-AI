import { Receipt } from '../entities/receipt';

export interface IReceiptRepository {
  getReceipts(uid: string): Promise<Receipt[]>;
  getReceiptById(uid: string, receiptId: string): Promise<Receipt | null>;
  saveReceipt(receipt: Receipt): Promise<void>;
  deleteReceipt(uid: string, receiptId: string): Promise<void>;
}
