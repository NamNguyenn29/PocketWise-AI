import { IBudgetRepository } from '../../domain/repositories/budget.repository';
import { LocalBudgetRepository } from '../local/localBudget.repository';

let budgetRepoInstance: IBudgetRepository = new LocalBudgetRepository();

export const getBudgetRepository = (): IBudgetRepository => budgetRepoInstance;
export const setBudgetRepository = (repo: IBudgetRepository): void => {
  budgetRepoInstance = repo;
};
