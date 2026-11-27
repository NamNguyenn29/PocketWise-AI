import { configureStore } from '@reduxjs/toolkit';
import authReducer, {
  signInUser,
  signInWithGoogleUser,
  signUpUser,
  signOutUser,
  updateUserProfile,
  requestPasswordReset,
  clearCredentials,
  clearError,
} from '../src/features/auth/authSlice';
import { MockAuthRepository, MockUserProfileRepository } from './testDoubles';
import {
  setAuthRepository,
  setUserProfileRepository,
} from '../src/data/repositories/auth.factory';

describe('Auth & Profile Integration (Phase 1)', () => {
  let mockAuth: MockAuthRepository;
  let mockProfile: MockUserProfileRepository;

  beforeEach(() => {
    mockAuth = new MockAuthRepository();
    mockAuth.seedUser(
      {
        uid: 'user-demo-001',
        email: 'demo@pocketwise.ai',
        displayName: 'PocketWise Demo',
      },
      'password123'
    );
    mockProfile = new MockUserProfileRepository();
    setAuthRepository(mockAuth);
    setUserProfileRepository(mockProfile);
  });

  const createTestStore = () =>
    configureStore({
      reducer: {
        auth: authReducer,
      },
    });

  it('fails sign-in with wrong password and updates error state', async () => {
    const store = createTestStore();
    await store.dispatch(
      signInUser({ email: 'demo@pocketwise.ai', password: 'wrongpassword' })
    );

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.error).toBe('Email hoặc mật khẩu không chính xác.');
  });

  it('successfully signs in demo user and establishes profile', async () => {
    const store = createTestStore();
    await store.dispatch(
      signInUser({ email: 'demo@pocketwise.ai', password: 'password123' })
    );

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.uid).toBe('user-demo-001');
    expect(state.email).toBe('demo@pocketwise.ai');
    expect(state.profile?.currency).toBe('VND');
    expect(state.profile?.locale).toBe('vi-VN');
    expect(state.error).toBeNull();
  });

  it('signs up a new user, creates profile, and sets authenticated state', async () => {
    const store = createTestStore();
    await store.dispatch(
      signUpUser({
        email: 'newuser@pocketwise.ai',
        password: 'securepass123',
        displayName: 'Nguyễn Văn A',
      })
    );

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.email).toBe('newuser@pocketwise.ai');
    expect(state.displayName).toBe('Nguyễn Văn A');
    expect(state.profile?.currency).toBe('VND');

    // Duplicate email fails
    const store2 = createTestStore();
    await store2.dispatch(
      signUpUser({
        email: 'newuser@pocketwise.ai',
        password: 'anotherpass',
      })
    );
    expect(store2.getState().auth.isAuthenticated).toBe(false);
    expect(store2.getState().auth.error).toBe('Email này đã được sử dụng.');
  });

  it('signs out user and resets authentication state', async () => {
    const store = createTestStore();
    await store.dispatch(
      signInUser({ email: 'demo@pocketwise.ai', password: 'password123' })
    );
    expect(store.getState().auth.isAuthenticated).toBe(true);

    await store.dispatch(signOutUser());
    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.uid).toBeNull();
    expect(state.profile).toBeNull();
  });

  it('clearError resets error state', () => {
    const store = createTestStore();
    store.dispatch(clearCredentials());
    store.dispatch(clearError());
    expect(store.getState().auth.error).toBeNull();
  });

  it('updates user profile displayName and phoneNumber and persists to repository', async () => {
    const store = createTestStore();
    await store.dispatch(
      signInUser({ email: 'demo@pocketwise.ai', password: 'password123' })
    );
    const current = store.getState().auth;
    await store.dispatch(
      updateUserProfile({
        uid: current.uid!,
        email: current.email,
        displayName: 'Nguyễn Minh Nam',
        phoneNumber: '0909123456',
        existingProfile: current.profile,
      })
    );

    const updated = store.getState().auth;
    expect(updated.displayName).toBe('Nguyễn Minh Nam');
    expect(updated.profile?.phoneNumber).toBe('0909123456');

    const storedProfile = await mockProfile.getProfile('user-demo-001');
    expect(storedProfile?.displayName).toBe('Nguyễn Minh Nam');
    expect(storedProfile?.phoneNumber).toBe('0909123456');
  });

  it('sends password reset for registered email and surfaces error for unknown email', async () => {
    const store = createTestStore();
    const okRes = await store.dispatch(requestPasswordReset('demo@pocketwise.ai'));
    expect(requestPasswordReset.fulfilled.match(okRes)).toBe(true);

    const failRes = await store.dispatch(requestPasswordReset('unknown@pocketwise.ai'));
    expect(requestPasswordReset.rejected.match(failRes)).toBe(true);
    expect(store.getState().auth.error).toContain('Không tìm thấy tài khoản');
  });

  it('signs in with Google account and initializes VND user profile', async () => {
    const store = createTestStore();
    await store.dispatch(signInWithGoogleUser());

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.uid).toBe('google-uid-001');
    expect(state.email).toBe('google.user@gmail.com');
    expect(state.displayName).toBe('Google PocketWise User');
    expect(state.profile?.currency).toBe('VND');
    expect(state.error).toBeNull();

    const savedProfile = await mockProfile.getProfile('google-uid-001');
    expect(savedProfile?.email).toBe('google.user@gmail.com');
  });

  it('gracefully ignores user-cancelled Google sign-in without displaying error banner', async () => {
    mockAuth.setGoogleOutcome(null, true);
    const store = createTestStore();

    await store.dispatch(signInWithGoogleUser());
    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(false);
    expect(state.isGoogleLoading).toBe(false);
    expect(state.error).toBeNull();
  });
});
