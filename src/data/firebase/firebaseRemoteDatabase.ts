import {
  getDatabase,
  ref,
  set,
  get,
  remove,
  setPersistenceEnabled,
} from '@react-native-firebase/database';
import { IRemoteDatabase } from './remoteDatabase.interface';

const FIREBASE_RTDB_URL =
  'https://pocketwise-ai-87c67-default-rtdb.asia-southeast1.firebasedatabase.app';

let persistenceInitialized = false;

export class FirebaseRemoteDatabase implements IRemoteDatabase {
  private getDb() {
    const db = getDatabase(undefined, FIREBASE_RTDB_URL);
    if (!persistenceInitialized) {
      try {
        setPersistenceEnabled(db, true).catch(() => {});
        persistenceInitialized = true;
      } catch {
        // persistence already initialized or not supported
      }
    }
    return db;
  }

  private validatePath(path: string): void {
    if (!path.startsWith('/users/')) {
      throw new Error(
        `Security Boundary Violation: Đường dẫn dữ liệu bắt buộc phải nằm trong /users/{uid}/... (nhận: ${path})`
      );
    }
  }

  private async withTimeout<T>(promise: Promise<T>, ms = 6000): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Timeout sau ${ms}ms khi kết nối Realtime Database`)),
            ms
          );
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  async set(path: string, data: unknown): Promise<void> {
    this.validatePath(path);
    try {
      const db = this.getDb();
      const nodeRef = ref(db, path);
      const cleanData = JSON.parse(JSON.stringify(data));
      await this.withTimeout(set(nodeRef, cleanData));
    } catch (err: unknown) {
      const error = err as Error;
      throw new Error(`Firebase RTDB write error at [${path}]: ${error?.message || 'Lỗi ghi dữ liệu'}`);
    }
  }

  async get<T>(path: string): Promise<T | null> {
    this.validatePath(path);
    try {
      const db = this.getDb();
      const nodeRef = ref(db, path);
      const snapshot = await this.withTimeout(get(nodeRef));
      return snapshot.exists() ? (snapshot.val() as T) : null;
    } catch (err: unknown) {
      const error = err as Error;
      throw new Error(`Firebase RTDB read error at [${path}]: ${error?.message || 'Lỗi đọc dữ liệu'}`);
    }
  }

  async remove(path: string): Promise<void> {
    this.validatePath(path);
    try {
      const db = this.getDb();
      const nodeRef = ref(db, path);
      await this.withTimeout(remove(nodeRef));
    } catch (err: unknown) {
      const error = err as Error;
      throw new Error(`Firebase RTDB delete error at [${path}]: ${error?.message || 'Lỗi xóa dữ liệu'}`);
    }
  }
}
