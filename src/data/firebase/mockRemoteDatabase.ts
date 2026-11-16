import { IRemoteDatabase } from './remoteDatabase.interface';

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
