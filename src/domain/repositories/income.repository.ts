import { MonthlyIncome } from '../entities/income';

export interface IMonthlyIncomeRepository {
  getMonthlyIncomes(uid: string): Promise<MonthlyIncome[]>;
  getMonthlyIncome(uid: string, month: string): Promise<MonthlyIncome | null>;
  saveMonthlyIncome(uid: string, income: MonthlyIncome): Promise<void>;
}
