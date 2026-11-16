import { configureStore } from '@reduxjs/toolkit';
import authReducer, {
  signInUser,
  signUpUser,
  signOutUser,
  clearCredentials,
  clearError,
} from '../src/features/auth/authSlice';
import { MockAuthRepository } from '../src/data/local/mockAuth.repository';
import { MockUserProfileRepository } from '../src/data/local/mockUserProfile.repository';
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
});
