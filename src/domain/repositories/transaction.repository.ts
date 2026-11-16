import { Transaction } from '../entities/transaction';

export interface ITransactionRepository {
  getTransactions(uid: string): Promise<Transaction[]>;
  saveTransaction(transaction: Transaction): Promise<void>;
  deleteTransaction(uid: string, transactionId: string): Promise<void>; // soft delete
}
