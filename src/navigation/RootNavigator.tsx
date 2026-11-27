import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAppSelector, useAppDispatch } from '../app/store';
import { setCredentials, clearCredentials } from '../features/auth/authSlice';
import { loadTransactions, clearTransactions } from '../features/transactions/transactionSlice';
import {
  fetchMonthlyIncome,
  fetchAllMonthlyIncomes,
  clearIncome,
} from '../features/income/incomeSlice';
import { fetchBudgets, clearBudgets } from '../features/budgets/budgetSlice';
import { loadReceipts, clearReceipts } from '../features/receipt-scan/receiptSlice';
import { triggerSync, clearSyncState } from '../features/sync/syncSlice';
import {
  fetchNotifications,
  resetNotificationState,
} from '../features/notifications/notificationSlice';
import { getAuthRepository } from '../data/repositories/auth.factory';
import { AuthNavigator } from './AuthNavigator';
import { AppStackNavigator } from './AppStackNavigator';

export const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const previousUidRef = useRef<string | null>(null);

  useEffect(() => {
    const authRepo = getAuthRepository();
    const unsubscribe = authRepo.onAuthStateChanged((user) => {
      const prevUid = previousUidRef.current;

      // Strictly clear all user-scoped slices when signing out or switching accounts
      if (!user || (prevUid && prevUid !== user.uid)) {
        dispatch(clearTransactions());
        dispatch(clearIncome());
        dispatch(clearBudgets());
        dispatch(clearReceipts());
        dispatch(clearSyncState());
        dispatch(resetNotificationState());
      }

      if (user) {
        previousUidRef.current = user.uid;
        dispatch(
          setCredentials({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
          })
        );
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        dispatch(loadTransactions(user.uid));
        dispatch(loadReceipts(user.uid));
        dispatch(fetchMonthlyIncome({ uid: user.uid, month: currentMonth }));
        dispatch(fetchAllMonthlyIncomes(user.uid));
        dispatch(fetchBudgets({ uid: user.uid, month: currentMonth }));
        dispatch(fetchNotifications({ uid: user.uid, month: currentMonth }));
        dispatch(triggerSync(user.uid));
      } else {
        previousUidRef.current = null;
        dispatch(clearCredentials());
      }
    });

    return () => unsubscribe();
  }, [dispatch]);

  return (
    <NavigationContainer>
      {isAuthenticated ? <AppStackNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
};
