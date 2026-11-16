import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAppSelector, useAppDispatch } from '../app/store';
import { setCredentials, clearCredentials } from '../features/auth/authSlice';
import { loadTransactions } from '../features/transactions/transactionSlice';
import { fetchMonthlyIncome, fetchAllMonthlyIncomes } from '../features/income/incomeSlice';
import { fetchBudgets } from '../features/budgets/budgetSlice';
import { triggerSync } from '../features/sync/syncSlice';
import { fetchNotifications } from '../features/notifications/notificationSlice';
import { getAuthRepository } from '../data/repositories/auth.factory';
import { AuthNavigator } from './AuthNavigator';
import { AppStackNavigator } from './AppStackNavigator';

export const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  useEffect(() => {
    const authRepo = getAuthRepository();
    const unsubscribe = authRepo.onAuthStateChanged((user) => {
      if (user) {
        dispatch(
          setCredentials({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
          })
        );
        // Load initial data and trigger background sync with Firebase RTDB
        dispatch(loadTransactions(user.uid));
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        dispatch(fetchMonthlyIncome({ uid: user.uid, month: currentMonth }));
        dispatch(fetchAllMonthlyIncomes(user.uid));
        dispatch(fetchBudgets({ uid: user.uid, month: currentMonth }));
        dispatch(fetchNotifications({ uid: user.uid, month: currentMonth }));
        dispatch(triggerSync(user.uid));
      } else {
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
