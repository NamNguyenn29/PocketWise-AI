import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  ScanTab: undefined;
  TransactionsTab: undefined;
  AnalyticsTab: undefined;
  AIAssistantTab: undefined;
  SettingsTab: undefined;
};

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  Profile: undefined;
  EditProfile: undefined;
  TransactionDetail: { transactionId: string };
  AddTransaction: undefined;
  EditTransaction: { transactionId: string };
  SearchFilter: undefined;
  Budget: undefined;
  AddBudget: undefined;
  Income: undefined;
  ReceiptHistory: undefined;
  ReceiptDetail: { receiptId: string };
  Notifications: undefined;
  HelpSupport: undefined;
  About: undefined;
  CategoryManagement: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  App: NavigatorScreenParams<AppStackParamList>;
};
