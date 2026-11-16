import { AuthUser, IAuthRepository } from '../../domain/repositories/auth.repository';

type StoredUser = AuthUser & {
  passwordHash: string;
};

export class MockAuthRepository implements IAuthRepository {
  private users: Map<string, StoredUser> = new Map();
  private currentUser: AuthUser | null = null;
  private listeners: Set<(user: AuthUser | null) => void> = new Set();

  constructor() {
    // Empty map - no mock users hardcoded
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
