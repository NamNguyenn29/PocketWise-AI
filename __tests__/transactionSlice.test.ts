import { configureStore } from '@reduxjs/toolkit';
import transactionReducer, {
  loadTransactions,
  saveTransaction,
  removeTransaction,
} from '../src/features/transactions/transactionSlice';
import { LocalTransactionRepository } from '../src/data/local/localTransaction.repository';
import { setTransactionRepository } from '../src/data/repositories/finance.factory';
import { Transaction } from '../src/domain/entities/transaction';

describe('Transaction Slice & Repository (Phase 2)', () => {
  let localRepo: LocalTransactionRepository;

  beforeEach(() => {
    localRepo = new LocalTransactionRepository(`@test/tx_${Date.now()}_${Math.random()}`);
    localRepo.clear();
    setTransactionRepository(localRepo);
  });

  const createTestStore = () =>
    configureStore({
      reducer: {
        transactions: transactionReducer,
      },
    });

  const sampleTx: Transaction = {
    id: 'tx_test_1',
    uid: 'user_123',
    type: 'expense',
    categoryId: 'cat_food',
    amount: 60000,
    transactionDate: '2026-11-14',
    merchantName: 'Highlands Coffee',
    source: 'manual',
    createdAt: '2026-11-14T08:00:00Z',
    updatedAt: '2026-11-14T08:00:00Z',
  };

  it('saves transaction to repository and updates Redux state', async () => {
    const store = createTestStore();
    await store.dispatch(saveTransaction(sampleTx));

    const state = store.getState().transactions;
    expect(state.items).toHaveLength(1);
    expect(state.items[0].id).toBe('tx_test_1');
    expect(state.items[0].amount).toBe(60000);

    // Verify stored in repository
    const stored = await localRepo.getTransactions('user_123');
    expect(stored).toHaveLength(1);
    expect(stored[0].merchantName).toBe('Highlands Coffee');
  });

  it('loads transactions for a specific authenticated user', async () => {
    await localRepo.saveTransaction(sampleTx);
    await localRepo.saveTransaction({
      ...sampleTx,
      id: 'tx_other_user',
      uid: 'other_user_456',
    });

    const store = createTestStore();
    await store.dispatch(loadTransactions('user_123'));

    const state = store.getState().transactions;
    expect(state.items).toHaveLength(1);
    expect(state.items[0].uid).toBe('user_123');
  });

  it('soft-deletes transaction by marking deletedAt and preserves tombstone', async () => {
    const store = createTestStore();
    await store.dispatch(saveTransaction(sampleTx));

    await store.dispatch(
      removeTransaction({ uid: 'user_123', transactionId: 'tx_test_1' })
    );

    const state = store.getState().transactions;
    expect(state.items[0].deletedAt).toBeDefined();

    // Verify in repo
    const inRepo = await localRepo.getTransactions('user_123');
    expect(inRepo[0].deletedAt).toBeDefined();
  });
});
