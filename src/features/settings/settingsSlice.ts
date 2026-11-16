import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Language } from '../../i18n/translations';

export type SettingsState = {
  language: Language;
  receiptBackupEnabled: boolean;
};

const initialState: SettingsState = {
  language: 'vi',
  receiptBackupEnabled: false,
};

export const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setLanguage: (state, action: PayloadAction<Language>) => {
      state.language = action.payload;
    },
    setReceiptBackupEnabled: (state, action: PayloadAction<boolean>) => {
      state.receiptBackupEnabled = action.payload;
    },
  },
});

export const { setLanguage, setReceiptBackupEnabled } = settingsSlice.actions;

export default settingsSlice.reducer;
