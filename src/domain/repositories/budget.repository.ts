import { Budget } from '../entities/budget';

export interface IBudgetRepository {
  getBudgets(uid: string, month: string): Promise<Budget[]>;
  saveBudget(uid: string, budget: Budget): Promise<void>;
  deleteBudget(uid: string, budgetId: string): Promise<void>;
}
