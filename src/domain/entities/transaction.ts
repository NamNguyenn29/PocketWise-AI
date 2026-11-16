export type TransactionItem = {
  id: string;
  transactionId: string;
  name: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice: number;
  categoryId?: string;
};

export type Transaction = {
  id: string;
  uid: string;
  receiptId?: string;
  type: 'expense' | 'income';
  merchantName?: string;
  categoryId: string;
  amount: number; // positive integer VND
  transactionDate: string; // YYYY-MM-DD
  note?: string;
  source: 'receipt' | 'manual';
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type Category = {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: string; // Lucide icon key from allowlist
  colorToken: string; // theme token key
  isDefault: boolean;
};
