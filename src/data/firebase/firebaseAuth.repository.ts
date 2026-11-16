import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
  User,
} from '@react-native-firebase/auth';
import { AuthUser, IAuthRepository } from '../../domain/repositories/auth.repository';

export class FirebaseAuthRepository implements IAuthRepository {
  private mapFirebaseUser(user: User | null): AuthUser | null {
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
    };
  }

  private handleAuthError(err: unknown, defaultMessage: string): never {
    const error = err as { code?: string; message?: string };
    switch (error?.code) {
      case 'auth/email-already-in-use':
        throw new Error('Email này đã được sử dụng.');
      case 'auth/invalid-email':
        throw new Error('Địa chỉ email không hợp lệ.');
      case 'auth/weak-password':
        throw new Error('Mật khẩu quá yếu (yêu cầu tối thiểu 6 ký tự).');
      case 'auth/user-not-found':
        throw new Error('Tài khoản không tồn tại.');
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        throw new Error('Email hoặc mật khẩu không chính xác.');
      case 'auth/network-request-failed':
        throw new Error('Lỗi kết nối mạng tới máy chủ Firebase.');
      case 'auth/too-many-requests':
        throw new Error('Quá nhiều yêu cầu đăng nhập thất bại. Vui lòng thử lại sau.');
      default:
        throw new Error(error?.message || defaultMessage);
    }
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    try {
      const auth = getAuth();
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      const mapped = this.mapFirebaseUser(userCredential.user);
      if (!mapped) {
        throw new Error('Đăng nhập thất bại.');
      }
      return mapped;
    } catch (err) {
      this.handleAuthError(err, 'Đăng nhập thất bại.');
    }
  }

  async signUp(email: string, password: string, displayName?: string): Promise<AuthUser> {
    try {
      const auth = getAuth();
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      if (displayName?.trim() && userCredential.user) {
        await updateProfile(userCredential.user, {
          displayName: displayName.trim(),
        });
      }
      const mapped = this.mapFirebaseUser(userCredential.user);
      if (!mapped) {
        throw new Error('Đăng ký thất bại.');
      }
      return mapped;
    } catch (err) {
      this.handleAuthError(err, 'Đăng ký thất bại.');
    }
  }

  async signOut(): Promise<void> {
    try {
      const auth = getAuth();
      await signOut(auth);
    } catch (err) {
      this.handleAuthError(err, 'Đăng xuất thất bại.');
    }
  }

  getCurrentUser(): AuthUser | null {
    const auth = getAuth();
    return this.mapFirebaseUser(auth.currentUser);
  }

  async sendPasswordReset(email: string): Promise<void> {
    try {
      const auth = getAuth();
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err) {
      this.handleAuthError(err, 'Gửi email đặt lại mật khẩu thất bại.');
    }
  }

  onAuthStateChanged(callback: (user: AuthUser | null) => void): () => void {
    const auth = getAuth();
    return onAuthStateChanged(auth, (user) => {
      callback(this.mapFirebaseUser(user));
    });
  }
}
