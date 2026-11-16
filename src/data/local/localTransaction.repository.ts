import { Transaction } from '../../domain/entities/transaction';
import { ITransactionRepository } from '../../domain/repositories/transaction.repository';

export class LocalTransactionRepository implements ITransactionRepository {
  private transactions: Map<string, Transaction> = new Map();

  async getTransactions(uid: string): Promise<Transaction[]> {
    const list: Transaction[] = [];
    for (const tx of this.transactions.values()) {
      if (tx.uid === uid) {
        list.push({ ...tx });
      }
    }
    // Return newest transaction first
    return list.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  }

  async saveTransaction(transaction: Transaction): Promise<void> {
    this.transactions.set(transaction.id, { ...transaction, updatedAt: new Date().toISOString() });
  }

  async deleteTransaction(uid: string, transactionId: string): Promise<void> {
    const existing = this.transactions.get(transactionId);
    if (existing && existing.uid === uid) {
      this.transactions.set(transactionId, {
        ...existing,
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  // Helper for test reset
  clear(): void {
    this.transactions.clear();
  }
}
