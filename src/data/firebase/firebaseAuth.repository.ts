import {
  getAuth,
  signInWithEmailAndPassword,
  signInWithCredential,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
  User,
} from '@react-native-firebase/auth';
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { AuthUser, IAuthRepository } from '../../domain/repositories/auth.repository';
import { GOOGLE_WEB_CLIENT_ID } from '../../shared/constants/googleAuthConfig';

export const AUTH_CANCELLED_CODE = 'AUTH_CANCELLED';

let googleSignInConfigured = false;

export class FirebaseAuthRepository implements IAuthRepository {
  private ensureGoogleConfigured(): void {
    if (googleSignInConfigured) {
      return;
    }
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID || undefined,
      offlineAccess: false,
    });
    googleSignInConfigured = true;
  }

  private mapFirebaseUser(user: User | null): AuthUser | null {
    if (!user) {
      return null;
    }
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
    };
  }

  private handleAuthError(err: unknown, defaultMessage: string): never {
    if (isErrorWithCode(err)) {
      switch (err.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          throw new Error(AUTH_CANCELLED_CODE);
        case statusCodes.IN_PROGRESS:
          throw new Error('Đang xử lý đăng nhập Google, vui lòng đợi.');
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          throw new Error('Thiết bị chưa cài đặt hoặc cần cập nhật Google Play Services.');
        default:
          break;
      }
    }

    const error = err as { code?: string; message?: string };
    if (error?.message === AUTH_CANCELLED_CODE) {
      throw new Error(AUTH_CANCELLED_CODE);
    }

    // Common misconfiguration code 10 (DEVELOPER_ERROR) when SHA-1 / webClientId is missing in Firebase Console
    if (
      String(error?.code) === '10' ||
      error?.message?.includes('DEVELOPER_ERROR') ||
      error?.message?.includes('apiException: 10')
    ) {
      throw new Error(
        'Chưa cấu hình SHA-1 hoặc GOOGLE_WEB_CLIENT_ID trên Firebase Console cho Google Sign-In (xem SETUP_GUIDE.md).'
      );
    }

    switch (error?.code) {
      case 'auth/email-already-in-use':
        throw new Error('Email này đã được sử dụng.');
      case 'auth/account-exists-with-different-credential':
        throw new Error('Email này đã được đăng ký bằng phương thức đăng nhập khác.');
      case 'auth/invalid-email':
        throw new Error('Địa chỉ email không hợp lệ.');
      case 'auth/weak-password':
        throw new Error('Mật khẩu quá yếu (yêu cầu tối thiểu 6 ký tự).');
      case 'auth/user-not-found':
        throw new Error('Tài khoản không tồn tại.');
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        throw new Error('Thông tin xác thực không chính xác.');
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

  async signInWithGoogle(): Promise<AuthUser> {
    try {
      this.ensureGoogleConfigured();
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      const signInResult = await GoogleSignin.signIn();
      if (signInResult.type === 'cancelled') {
        throw new Error(AUTH_CANCELLED_CODE);
      }

      const idToken = signInResult.data?.idToken;
      if (!idToken) {
        throw new Error(
          'Không nhận được Google ID Token. Vui lòng kiểm tra GOOGLE_WEB_CLIENT_ID trong googleAuthConfig.ts.'
        );
      }

      const auth = getAuth();
      const googleCredential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, googleCredential);
      const mapped = this.mapFirebaseUser(userCredential.user);
      if (!mapped) {
        throw new Error('Đăng nhập Google thất bại.');
      }
      return mapped;
    } catch (err) {
      this.handleAuthError(err, 'Đăng nhập bằng Google thất bại.');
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
      try {
        this.ensureGoogleConfigured();
        await GoogleSignin.signOut();
      } catch {
        // Ignore if user was not signed in via Google
      }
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

  async updateDisplayName(displayName: string): Promise<void> {
    try {
      const auth = getAuth();
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: displayName.trim() });
      }
    } catch (err) {
      this.handleAuthError(err, 'Cập nhật tên hiển thị thất bại.');
    }
  }

  onAuthStateChanged(callback: (user: AuthUser | null) => void): () => void {
    const auth = getAuth();
    return onAuthStateChanged(auth, (user) => {
      callback(this.mapFirebaseUser(user));
    });
  }
}
