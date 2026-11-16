import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { UserProfile } from '../../domain/entities/user';
import { getAuthRepository, getUserProfileRepository } from '../../data/repositories/auth.factory';

export type AuthState = {
  isAuthenticated: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  profile: UserProfile | null;
  isLoading: boolean;
  error: string | null;
};

const initialState: AuthState = {
  isAuthenticated: false,
  uid: null,
  email: null,
  displayName: null,
  profile: null,
  isLoading: false,
  error: null,
};

export const signInUser = createAsyncThunk(
  'auth/signIn',
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const authRepo = getAuthRepository();
      const user = await authRepo.signIn(email, password);

      const profileRepo = getUserProfileRepository();
      let profile: UserProfile = {
        uid: user.uid,
        email: user.email || undefined,
        displayName: user.displayName || undefined,
        currency: 'VND',
        locale: 'vi-VN',
        timezone: 'Asia/Ho_Chi_Minh',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      try {
        const remoteProfile = await profileRepo.getProfile(user.uid);
        if (remoteProfile) {
          profile = remoteProfile;
        } else {
          await profileRepo.saveProfile(profile);
        }
      } catch (profileErr) {
        // Log warning but allow login to proceed offline-first
        console.warn('Realtime database profile sync skipped or timed out:', profileErr);
      }

      return { user, profile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng nhập không thành công.';
      return rejectWithValue(message);
    }
  }
);

export const signUpUser = createAsyncThunk(
  'auth/signUp',
  async (
    { email, password, displayName }: { email: string; password: string; displayName?: string },
    { rejectWithValue }
  ) => {
    try {
      const authRepo = getAuthRepository();
      const user = await authRepo.signUp(email, password, displayName);

      const profileRepo = getUserProfileRepository();
      const profile: UserProfile = {
        uid: user.uid,
        email: user.email || undefined,
        displayName: user.displayName || undefined,
        currency: 'VND',
        locale: 'vi-VN',
        timezone: 'Asia/Ho_Chi_Minh',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      try {
        await profileRepo.saveProfile(profile);
      } catch (profileErr) {
        // Log warning but allow sign up to proceed offline-first
        console.warn('Realtime database profile save skipped or timed out:', profileErr);
      }

      return { user, profile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng ký không thành công.';
      return rejectWithValue(message);
    }
  }
);

export const signOutUser = createAsyncThunk('auth/signOut', async (_, { rejectWithValue }) => {
  try {
    const authRepo = getAuthRepository();
    await authRepo.signOut();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Đăng xuất thất bại.';
    return rejectWithValue(message);
  }
});

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ uid: string; email: string | null; displayName: string | null }>
    ) => {
      state.isAuthenticated = true;
      state.uid = action.payload.uid;
      state.email = action.payload.email;
      state.displayName = action.payload.displayName;
      state.isLoading = false;
      state.error = null;
    },
    clearCredentials: (state) => {
      state.isAuthenticated = false;
      state.uid = null;
      state.email = null;
      state.displayName = null;
      state.profile = null;
      state.isLoading = false;
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // signIn
    builder.addCase(signInUser.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(signInUser.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.uid = action.payload.user.uid;
      state.email = action.payload.user.email;
      state.displayName = action.payload.user.displayName;
      state.profile = action.payload.profile;
      state.error = null;
    });
    builder.addCase(signInUser.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // signUp
    builder.addCase(signUpUser.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(signUpUser.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.uid = action.payload.user.uid;
      state.email = action.payload.user.email;
      state.displayName = action.payload.user.displayName;
      state.profile = action.payload.profile;
      state.error = null;
    });
    builder.addCase(signUpUser.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // signOut
    builder.addCase(signOutUser.fulfilled, (state) => {
      state.isAuthenticated = false;
      state.uid = null;
      state.email = null;
      state.displayName = null;
      state.profile = null;
      state.isLoading = false;
      state.error = null;
    });
  },
});

export const { setCredentials, clearCredentials, clearError } = authSlice.actions;

export default authSlice.reducer;
