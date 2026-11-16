import { Budget } from '../../domain/entities/budget';
import { IBudgetRepository } from '../../domain/repositories/budget.repository';

export class LocalBudgetRepository implements IBudgetRepository {
  private budgets: Map<string, Budget & { uid: string }> = new Map();

  async getBudgets(uid: string, month: string): Promise<Budget[]> {
    const list: Budget[] = [];
    for (const b of this.budgets.values()) {
      if (b.uid === uid && b.month === month) {
        list.push({ ...b });
      }
    }
    return list;
  }

  async saveBudget(uid: string, budget: Budget): Promise<void> {
    this.budgets.set(`${uid}_${budget.id}`, {
      ...budget,
      uid,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteBudget(uid: string, budgetId: string): Promise<void> {
    this.budgets.delete(`${uid}_${budgetId}`);
  }

  clear(): void {
    this.budgets.clear();
  }
}
