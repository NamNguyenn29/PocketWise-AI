export interface IRemoteDatabase {
  set(path: string, data: unknown): Promise<void>;
  get<T>(path: string): Promise<T | null>;
  remove(path: string): Promise<void>;
}
