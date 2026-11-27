import React from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Check,
  ChevronDown,
  ChevronRight,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  Search,
} from 'lucide-react-native';
import { store } from '../store';
import { paperTheme } from '../../theme/paperTheme';

type Props = {
  children: React.ReactNode;
};

const renderLucidePaperIcon = ({
  name,
  size = 16,
  color = '#065F46',
}: {
  name: string;
  size?: number;
  color?: string;
}) => {
  switch (name) {
    case 'check':
      return <Check size={size} color={color} />;
    case 'eye':
      return <Eye size={size} color={color} />;
    case 'eye-off':
      return <EyeOff size={size} color={color} />;
    case 'magnify':
      return <Search size={size} color={color} />;
    case 'close':
    case 'close-circle':
    case 'close-circle-outline':
      return <X size={size} color={color} />;
    case 'chevron-down':
    case 'menu-down':
      return <ChevronDown size={size} color={color} />;
    case 'chevron-right':
      return <ChevronRight size={size} color={color} />;
    case 'alert-circle':
    case 'alert-circle-outline':
      return <AlertCircle size={size} color={color} />;
    default:
      return <Check size={size} color={color} />;
  }
};

export const AppProviders: React.FC<Props> = ({ children }) => {
  return (
    <SafeAreaProvider>
      <ReduxProvider store={store}>
        <PaperProvider
          theme={paperTheme}
          settings={{
            icon: renderLucidePaperIcon,
          }}
        >
          {children}
        </PaperProvider>
      </ReduxProvider>
    </SafeAreaProvider>
  );
};
