import { Budget } from '../../domain/entities/budget';
import { IBudgetRepository } from '../../domain/repositories/budget.repository';
import { readPersistedMap, writePersistedMap, removePersistedKey } from './persistentStorage';

const DEFAULT_STORAGE_KEY = '@pocketwise/local_budgets_v1';

export class LocalBudgetRepository implements IBudgetRepository {
  private budgets: Map<string, Budget & { uid: string }> = new Map();
  private hydrated = false;

  constructor(private readonly storageKey: string = DEFAULT_STORAGE_KEY) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) {
      return;
    }
    const stored = await readPersistedMap<Budget & { uid: string }>(this.storageKey);
    for (const [k, v] of stored.entries()) {
      if (!this.budgets.has(k)) {
        this.budgets.set(k, v);
      }
    }
    this.hydrated = true;
  }

  private async persist(): Promise<void> {
    await writePersistedMap(this.storageKey, this.budgets);
  }

  async getBudgets(uid: string, month: string): Promise<Budget[]> {
    await this.ensureHydrated();
    const list: Budget[] = [];
    for (const b of this.budgets.values()) {
      if (b.uid === uid && b.month === month) {
        list.push({ ...b });
      }
    }
    return list;
  }

  async saveBudget(uid: string, budget: Budget): Promise<void> {
    await this.ensureHydrated();
    const updatedAt = budget.updatedAt || new Date().toISOString();
    this.budgets.set(`${uid}_${budget.id}`, {
      ...budget,
      uid,
      updatedAt,
    });
    await this.persist();
  }

  async deleteBudget(uid: string, budgetId: string): Promise<void> {
    await this.ensureHydrated();
    this.budgets.delete(`${uid}_${budgetId}`);
    await this.persist();
  }

  clear(): void {
    this.budgets.clear();
    this.hydrated = true;
    removePersistedKey(this.storageKey).catch(() => {});
  }
}
