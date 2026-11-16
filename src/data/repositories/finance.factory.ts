import { ITransactionRepository } from '../../domain/repositories/transaction.repository';
import { IMonthlyIncomeRepository } from '../../domain/repositories/income.repository';
import { LocalTransactionRepository } from '../local/localTransaction.repository';
import { LocalIncomeRepository } from '../local/localIncome.repository';

let transactionRepoInstance: ITransactionRepository = new LocalTransactionRepository();
let incomeRepoInstance: IMonthlyIncomeRepository = new LocalIncomeRepository();

export const getTransactionRepository = (): ITransactionRepository => transactionRepoInstance;
export const setTransactionRepository = (repo: ITransactionRepository): void => {
  transactionRepoInstance = repo;
};

export const getIncomeRepository = (): IMonthlyIncomeRepository => incomeRepoInstance;
export const setIncomeRepository = (repo: IMonthlyIncomeRepository): void => {
  incomeRepoInstance = repo;
};
