import { AuthUser, IAuthRepository } from '../src/domain/repositories/auth.repository';
import { UserProfile } from '../src/domain/entities/user';
import { IUserProfileRepository } from '../src/domain/repositories/userProfile.repository';
import { IRemoteDatabase } from '../src/data/firebase/remoteDatabase.interface';
import { IOcrService, OcrResult } from '../src/ai/ocr/ocr.interface';

type StoredUser = AuthUser & {
  passwordHash: string;
};

export class MockAuthRepository implements IAuthRepository {
  private users: Map<string, StoredUser> = new Map();
  private currentUser: AuthUser | null = null;
  private listeners: Set<(user: AuthUser | null) => void> = new Set();
  private mockGoogleUser: AuthUser | null = {
    uid: 'google-uid-001',
    email: 'google.user@gmail.com',
    displayName: 'Google PocketWise User',
  };
  private shouldCancelGoogle = false;

  setGoogleOutcome(user: AuthUser | null, cancelled = false): void {
    this.mockGoogleUser = user;
    this.shouldCancelGoogle = cancelled;
  }

  seedUser(user: AuthUser, password: string): void {
    this.users.set(user.email!.toLowerCase(), {
      ...user,
      passwordHash: password,
    });
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = this.users.get(normalizedEmail);

    if (!user || user.passwordHash !== password) {
      throw new Error('Email hoặc mật khẩu không chính xác.');
    }

    this.currentUser = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
    };

    this.notifyListeners();
    return this.currentUser;
  }

  async signInWithGoogle(): Promise<AuthUser> {
    if (this.shouldCancelGoogle) {
      throw new Error('AUTH_CANCELLED');
    }
    if (!this.mockGoogleUser) {
      throw new Error('Đăng nhập bằng Google thất bại.');
    }
    this.currentUser = { ...this.mockGoogleUser };
    this.notifyListeners();
    return this.currentUser;
  }

  async signUp(email: string, password: string, displayName?: string): Promise<AuthUser> {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.users.has(normalizedEmail)) {
      throw new Error('Email này đã được sử dụng.');
    }

    const newUser: StoredUser = {
      uid: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      email: normalizedEmail,
      displayName: displayName?.trim() || null,
      passwordHash: password,
    };

    this.users.set(normalizedEmail, newUser);
    this.currentUser = {
      uid: newUser.uid,
      email: newUser.email,
      displayName: newUser.displayName,
    };

    this.notifyListeners();
    return this.currentUser;
  }

  async signOut(): Promise<void> {
    this.currentUser = null;
    this.notifyListeners();
  }

  getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  async sendPasswordReset(email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!this.users.has(normalizedEmail)) {
      throw new Error('Không tìm thấy tài khoản với email này.');
    }
  }

  async updateDisplayName(displayName: string): Promise<void> {
    if (this.currentUser) {
      this.currentUser = {
        ...this.currentUser,
        displayName: displayName.trim(),
      };
      const emailKey = this.currentUser.email?.toLowerCase();
      if (emailKey && this.users.has(emailKey)) {
        const existing = this.users.get(emailKey)!;
        this.users.set(emailKey, { ...existing, displayName: displayName.trim() });
      }
      this.notifyListeners();
    }
  }

  onAuthStateChanged(callback: (user: AuthUser | null) => void): () => void {
    this.listeners.add(callback);
    callback(this.currentUser);
    return () => {
      this.listeners.delete(callback);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.currentUser);
    }
  }
}

export class MockUserProfileRepository implements IUserProfileRepository {
  private profiles: Map<string, UserProfile> = new Map();

  async getProfile(uid: string): Promise<UserProfile | null> {
    return this.profiles.get(uid) || null;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    this.profiles.set(profile.uid, { ...profile });
  }

  async deleteProfile(uid: string): Promise<void> {
    this.profiles.delete(uid);
  }
}

export class MockRemoteDatabase implements IRemoteDatabase {
  private storage: Map<string, unknown> = new Map();
  private isOnline = true;

  setOnlineStatus(online: boolean): void {
    this.isOnline = online;
  }

  private validatePath(path: string): void {
    if (!path.startsWith('/users/')) {
      throw new Error(`Security Violation: Dữ liệu phải nằm trong path /users/{uid}/... (nhận: ${path})`);
    }
  }

  async set(path: string, data: unknown): Promise<void> {
    if (!this.isOnline) {
      throw new Error('Lỗi kết nối mạng: Không thể kết nối tới Firebase.');
    }
    this.validatePath(path);
    this.storage.set(path, JSON.parse(JSON.stringify(data)));
  }

  async get<T>(path: string): Promise<T | null> {
    if (!this.isOnline) {
      throw new Error('Lỗi kết nối mạng: Không thể kết nối tới Firebase.');
    }
    this.validatePath(path);
    const item = this.storage.get(path);
    return item ? (JSON.parse(JSON.stringify(item)) as T) : null;
  }

  async remove(path: string): Promise<void> {
    if (!this.isOnline) {
      throw new Error('Lỗi kết nối mạng: Không thể kết nối tới Firebase.');
    }
    this.validatePath(path);
    this.storage.delete(path);
  }

  clear(): void {
    this.storage.clear();
  }
}

export class MockOcrService implements IOcrService {
  private fixtureText: string | null = null;

  setFixtureText(text: string | null): void {
    this.fixtureText = text;
  }

  async recognize(_imageUri: string): Promise<OcrResult> {
    return {
      text: this.fixtureText || '',
      language: 'vi',
    };
  }
}

describe('Test Doubles Helper Suite', () => {
  it('instantiates valid test doubles for isolated unit assertions', () => {
    const auth = new MockAuthRepository();
    expect(auth.getCurrentUser()).toBeNull();
  });
});
