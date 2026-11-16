import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import authReducer from '../features/auth/authSlice';
import transactionReducer from '../features/transactions/transactionSlice';
import incomeReducer from '../features/income/incomeSlice';
import receiptReducer from '../features/receipt-scan/receiptSlice';
import syncReducer from '../features/sync/syncSlice';
import budgetReducer from '../features/budgets/budgetSlice';
import settingsReducer from '../features/settings/settingsSlice';
import notificationReducer from '../features/notifications/notificationSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    transactions: transactionReducer,
    income: incomeReducer,
    receipt: receiptReducer,
    sync: syncReducer,
    budgets: budgetReducer,
    settings: settingsReducer,
    notifications: notificationReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: true,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
