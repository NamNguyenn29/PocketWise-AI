import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { UserProfile } from '../../domain/entities/user';
import { AuthUser } from '../../domain/repositories/auth.repository';
import { getAuthRepository, getUserProfileRepository } from '../../data/repositories/auth.factory';
import { AUTH_CANCELLED_CODE } from '../../data/firebase/firebaseAuth.repository';

export type AuthState = {
  isAuthenticated: boolean;
  uid: string | null;
  email: string | null;
  displayName: string | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isGoogleLoading: boolean;
  error: string | null;
};

const initialState: AuthState = {
  isAuthenticated: false,
  uid: null,
  email: null,
  displayName: null,
  profile: null,
  isLoading: false,
  isGoogleLoading: false,
  error: null,
};

async function syncOrInitUserProfile(user: AuthUser): Promise<UserProfile> {
  const profileRepo = getUserProfileRepository();
  const now = new Date().toISOString();
  let profile: UserProfile = {
    uid: user.uid,
    email: user.email || undefined,
    displayName: user.displayName || undefined,
    currency: 'VND',
    locale: 'vi-VN',
    timezone: 'Asia/Ho_Chi_Minh',
    createdAt: now,
    updatedAt: now,
  };

  try {
    const remoteProfile = await profileRepo.getProfile(user.uid);
    if (remoteProfile) {
      profile = {
        ...remoteProfile,
        email: remoteProfile.email || user.email || undefined,
        displayName: remoteProfile.displayName || user.displayName || undefined,
      };
    } else {
      await profileRepo.saveProfile(profile);
    }
  } catch (profileErr) {
    console.warn('Realtime database profile sync skipped or timed out:', profileErr);
  }

  return profile;
}

export const signInUser = createAsyncThunk(
  'auth/signIn',
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const authRepo = getAuthRepository();
      const user = await authRepo.signIn(email, password);
      const profile = await syncOrInitUserProfile(user);
      return { user, profile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng nhập không thành công.';
      return rejectWithValue(message);
    }
  }
);

export const signInWithGoogleUser = createAsyncThunk(
  'auth/signInWithGoogle',
  async (_, { rejectWithValue }) => {
    try {
      const authRepo = getAuthRepository();
      const user = await authRepo.signInWithGoogle();
      const profile = await syncOrInitUserProfile(user);
      return { user, profile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng nhập bằng Google không thành công.';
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
        console.warn('Realtime database profile save skipped or timed out:', profileErr);
      }

      return { user, profile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng ký không thành công.';
      return rejectWithValue(message);
    }
  }
);

export const updateUserProfile = createAsyncThunk(
  'auth/updateProfile',
  async (
    {
      uid,
      email,
      displayName,
      phoneNumber,
      existingProfile,
    }: {
      uid: string;
      email: string | null;
      displayName: string;
      phoneNumber?: string;
      existingProfile?: UserProfile | null;
    },
    { rejectWithValue }
  ) => {
    try {
      const trimmedName = displayName.trim();
      const authRepo = getAuthRepository();
      if (trimmedName) {
        await authRepo.updateDisplayName(trimmedName);
      }

      const now = new Date().toISOString();
      const updatedProfile: UserProfile = {
        uid,
        email: email || existingProfile?.email,
        displayName: trimmedName || existingProfile?.displayName,
        phoneNumber: phoneNumber?.trim() || existingProfile?.phoneNumber,
        currency: 'VND',
        locale: existingProfile?.locale || 'vi-VN',
        timezone: existingProfile?.timezone || 'Asia/Ho_Chi_Minh',
        createdAt: existingProfile?.createdAt || now,
        updatedAt: now,
      };

      try {
        const profileRepo = getUserProfileRepository();
        await profileRepo.saveProfile(updatedProfile);
      } catch (profileErr) {
        console.warn('Profile remote save skipped (offline):', profileErr);
      }

      return updatedProfile;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Cập nhật hồ sơ thất bại.';
      return rejectWithValue(message);
    }
  }
);

export const requestPasswordReset = createAsyncThunk(
  'auth/requestPasswordReset',
  async (email: string, { rejectWithValue }) => {
    try {
      const authRepo = getAuthRepository();
      await authRepo.sendPasswordReset(email);
      return true;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gửi yêu cầu đặt lại mật khẩu thất bại.';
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
      state.isGoogleLoading = false;
      state.error = null;
    },
    clearCredentials: (state) => {
      state.isAuthenticated = false;
      state.uid = null;
      state.email = null;
      state.displayName = null;
      state.profile = null;
      state.isLoading = false;
      state.isGoogleLoading = false;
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
      state.displayName = action.payload.profile.displayName || action.payload.user.displayName;
      state.profile = action.payload.profile;
      state.error = null;
    });
    builder.addCase(signInUser.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // signInWithGoogle
    builder.addCase(signInWithGoogleUser.pending, (state) => {
      state.isGoogleLoading = true;
      state.error = null;
    });
    builder.addCase(signInWithGoogleUser.fulfilled, (state, action) => {
      state.isGoogleLoading = false;
      state.isAuthenticated = true;
      state.uid = action.payload.user.uid;
      state.email = action.payload.user.email;
      state.displayName = action.payload.profile.displayName || action.payload.user.displayName;
      state.profile = action.payload.profile;
      state.error = null;
    });
    builder.addCase(signInWithGoogleUser.rejected, (state, action) => {
      state.isGoogleLoading = false;
      const payloadMsg = action.payload as string;
      // Do not show a red error banner if the user simply dismissed the Google account picker
      state.error = payloadMsg === AUTH_CANCELLED_CODE ? null : payloadMsg;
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

    // updateProfile
    builder.addCase(updateUserProfile.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(updateUserProfile.fulfilled, (state, action) => {
      state.isLoading = false;
      state.profile = action.payload;
      if (action.payload.displayName) {
        state.displayName = action.payload.displayName;
      }
      state.error = null;
    });
    builder.addCase(updateUserProfile.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // password reset
    builder.addCase(requestPasswordReset.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(requestPasswordReset.fulfilled, (state) => {
      state.isLoading = false;
      state.error = null;
    });
    builder.addCase(requestPasswordReset.rejected, (state, action) => {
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
      state.isGoogleLoading = false;
      state.error = null;
    });
  },
});

export const { setCredentials, clearCredentials, clearError } = authSlice.actions;

export default authSlice.reducer;
