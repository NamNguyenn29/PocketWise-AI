export type Budget = {
  id: string;
  month: string; // YYYY-MM
  categoryId: string;
  limitAmount: number; // positive integer VND
  createdAt: string;
  updatedAt: string;
};

export type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number; // positive integer VND
  currentAmount: number; // non-negative integer VND
  targetDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
};
