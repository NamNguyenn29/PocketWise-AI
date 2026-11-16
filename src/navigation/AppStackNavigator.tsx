import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppStackParamList } from './types';
import { MainTabNavigator } from './MainTabNavigator';
import { ProfileScreen } from '../features/profile/screens/ProfileScreen';
import { EditProfileScreen } from '../features/profile/screens/EditProfileScreen';
import { TransactionDetailScreen } from '../features/transactions/screens/TransactionDetailScreen';
import { AddTransactionScreen } from '../features/transactions/screens/AddTransactionScreen';
import { EditTransactionScreen } from '../features/transactions/screens/EditTransactionScreen';
import { SearchFilterScreen } from '../features/transactions/screens/SearchFilterScreen';
import { BudgetScreen } from '../features/budgets/screens/BudgetScreen';
import { AddBudgetScreen } from '../features/budgets/screens/AddBudgetScreen';
import { IncomeScreen } from '../features/income/screens/IncomeScreen';
import { ReceiptHistoryScreen } from '../features/receipt-scan/screens/ReceiptHistoryScreen';
import { ReceiptDetailScreen } from '../features/receipt-scan/screens/ReceiptDetailScreen';
import { NotificationsScreen } from '../features/notifications/screens/NotificationsScreen';
import { HelpSupportScreen } from '../features/settings/screens/HelpSupportScreen';
import { AboutScreen } from '../features/settings/screens/AboutScreen';
import { colors } from '../theme/tokens';
import { useI18n } from '../i18n/useI18n';

const Stack = createNativeStackNavigator<AppStackParamList>();

export const AppStackNavigator: React.FC = () => {
  const { t } = useI18n();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.primary,
        headerTitleStyle: {
          fontWeight: '700',
          color: colors.onSurface,
        },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: t.profile.title }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: t.profile.editTitle }}
      />
      <Stack.Screen
        name="TransactionDetail"
        component={TransactionDetailScreen}
        options={{ title: t.transactions.detailTitle }}
      />
      <Stack.Screen
        name="AddTransaction"
        component={AddTransactionScreen}
        options={{ title: t.transactions.addTransaction }}
      />
      <Stack.Screen
        name="EditTransaction"
        component={EditTransactionScreen}
        options={{ title: t.transactions.editTransaction }}
      />
      <Stack.Screen
        name="SearchFilter"
        component={SearchFilterScreen}
        options={{ title: t.common.filter }}
      />
      <Stack.Screen
        name="Budget"
        component={BudgetScreen}
        options={{ title: t.budget.title }}
      />
      <Stack.Screen
        name="AddBudget"
        component={AddBudgetScreen}
        options={{ title: t.budget.addTitle }}
      />
      <Stack.Screen
        name="Income"
        component={IncomeScreen}
        options={{ title: t.dashboard.income }}
      />
      <Stack.Screen
        name="ReceiptHistory"
        component={ReceiptHistoryScreen}
        options={{ title: t.scan.historyTitle }}
      />
      <Stack.Screen
        name="ReceiptDetail"
        component={ReceiptDetailScreen}
        options={{ title: t.scan.receiptDetailTitle }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: t.notifications.title }}
      />
      <Stack.Screen
        name="HelpSupport"
        component={HelpSupportScreen}
        options={{ title: t.help.title }}
      />
      <Stack.Screen
        name="About"
        component={AboutScreen}
        options={{ title: t.about.title }}
      />
    </Stack.Navigator>
  );
};
