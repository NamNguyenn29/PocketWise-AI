import { MonthlyIncome } from '../../domain/entities/income';
import { IMonthlyIncomeRepository } from '../../domain/repositories/income.repository';
import { readPersistedMap, writePersistedMap, removePersistedKey } from './persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/local_incomes_v1';

export class LocalIncomeRepository implements IMonthlyIncomeRepository {
  // key: `${uid}_${month}`
  private incomes: Map<string, MonthlyIncome> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<MonthlyIncome>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.incomes.has(k)) {
        this.incomes.set(k, v);
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.incomes);
  }

  async getMonthlyIncomes(uid: string): Promise<MonthlyIncome[]> {
    await this.ensureHydrated();
    const list: MonthlyIncome[] = [];
    for (const [key, inc] of this.incomes.entries()) {
      if (key.startsWith(`${uid}_`)) {
        list.push({ ...inc });
      }
    }
    return list;
  }

  async getMonthlyIncome(uid: string, month: string): Promise<MonthlyIncome | null> {
    await this.ensureHydrated();
    const found = this.incomes.get(`${uid}_${month}`);
    return found ? { ...found } : null;
  }

  async saveMonthlyIncome(uid: string, income: MonthlyIncome): Promise<void> {
    await this.ensureHydrated();
    const updatedAt = income.updatedAt || new Date().toISOString();
    this.incomes.set(`${uid}_${income.id}`, { ...income, updatedAt });
    await this.persist();
  }

  clear(): void {
    this.incomes.clear();
    this.hydrated = true;
    removePersistedKey(this.storageKey).catch(() => {});
  }
}
