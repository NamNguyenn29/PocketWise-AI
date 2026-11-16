export type MonthlyIncome = {
  id: string; // YYYY-MM or stable ID
  amount: number; // integer VND
  otherIncome?: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
};
