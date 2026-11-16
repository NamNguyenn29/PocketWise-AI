import { MonthlyIncome } from '../../domain/entities/income';
import { IMonthlyIncomeRepository } from '../../domain/repositories/income.repository';

export class LocalIncomeRepository implements IMonthlyIncomeRepository {
  // key: `${uid}_${month}`
  private incomes: Map<string, MonthlyIncome> = new Map();

  async getMonthlyIncomes(uid: string): Promise<MonthlyIncome[]> {
    const list: MonthlyIncome[] = [];
    for (const [key, inc] of this.incomes.entries()) {
      if (key.startsWith(`${uid}_`)) {
        list.push({ ...inc });
      }
    }
    return list;
  }

  async getMonthlyIncome(uid: string, month: string): Promise<MonthlyIncome | null> {
    const found = this.incomes.get(`${uid}_${month}`);
    return found ? { ...found } : null;
  }

  async saveMonthlyIncome(uid: string, income: MonthlyIncome): Promise<void> {
    this.incomes.set(`${uid}_${income.id}`, { ...income, updatedAt: new Date().toISOString() });
  }

  clear(): void {
    this.incomes.clear();
  }
}
