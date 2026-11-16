import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from './types';
import { HomeScreen } from '../features/dashboard/screens/HomeScreen';
import { ScanScreen } from '../features/receipt-scan/screens/ScanScreen';
import { TransactionsScreen } from '../features/transactions/screens/TransactionsScreen';
import { AnalyticsScreen } from '../features/analytics/screens/AnalyticsScreen';
import { AIAssistantScreen } from '../features/ai-assistant/screens/AIAssistantScreen';
import { SettingsScreen } from '../features/settings/screens/SettingsScreen';
import { Home, ScanLine, ReceiptText, PieChart, Sparkles, Settings } from 'lucide-react-native';
import { colors } from '../theme/tokens';
import { useI18n } from '../i18n/useI18n';
import { HeaderRightActions } from '../shared/components/HeaderRightActions';

const Tab = createBottomTabNavigator<MainTabParamList>();

type TabIconProps = {
  color: string;
  size: number;
};

const renderHomeIcon = ({ color, size }: TabIconProps) => <Home color={color} size={size} />;
const renderScanIcon = ({ color, size }: TabIconProps) => <ScanLine color={color} size={size} />;
const renderTransactionsIcon = ({ color, size }: TabIconProps) => (
  <ReceiptText color={color} size={size} />
);
const renderAnalyticsIcon = ({ color, size }: TabIconProps) => (
  <PieChart color={color} size={size} />
);
const renderAIIcon = ({ color, size }: TabIconProps) => <Sparkles color={color} size={size} />;
const renderSettingsIcon = ({ color, size }: TabIconProps) => (
  <Settings color={color} size={size} />
);

const renderHeaderRight = () => <HeaderRightActions />;

export const MainTabNavigator: React.FC = () => {
  const { t } = useI18n();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        headerRight: renderHeaderRight,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.outlineVariant,
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTitleStyle: {
          fontWeight: '600',
          color: colors.onSurface,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: t.tabs.dashboard,
          tabBarLabel: t.tabs.dashboard,
          tabBarIcon: renderHomeIcon,
        }}
      />
      <Tab.Screen
        name="ScanTab"
        component={ScanScreen}
        options={{
          title: t.tabs.scan,
          tabBarLabel: t.tabs.scan,
          tabBarIcon: renderScanIcon,
        }}
      />
      <Tab.Screen
        name="TransactionsTab"
        component={TransactionsScreen}
        options={{
          title: t.tabs.transactions,
          tabBarLabel: t.tabs.transactions,
          tabBarIcon: renderTransactionsIcon,
        }}
      />
      <Tab.Screen
        name="AnalyticsTab"
        component={AnalyticsScreen}
        options={{
          title: t.tabs.analytics,
          tabBarLabel: t.tabs.analytics,
          tabBarIcon: renderAnalyticsIcon,
        }}
      />
      <Tab.Screen
        name="AIAssistantTab"
        component={AIAssistantScreen}
        options={{
          title: t.tabs.aiAssistant,
          tabBarLabel: t.tabs.aiAssistant,
          tabBarIcon: renderAIIcon,
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{
          title: t.tabs.settings,
          tabBarLabel: t.tabs.settings,
          tabBarIcon: renderSettingsIcon,
        }}
      />
    </Tab.Navigator>
  );
};
