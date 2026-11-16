import { SyncQueue, syncQueueInstance } from '../sync/syncQueue';
import { SyncEngine } from '../sync/syncEngine';
import { IRemoteDatabase } from '../firebase/remoteDatabase.interface';
import { MockRemoteDatabase } from '../firebase/mockRemoteDatabase';
import { FirebaseRemoteDatabase } from '../firebase/firebaseRemoteDatabase';

const isTestEnv = typeof jest !== 'undefined';

let remoteDbInstance: IRemoteDatabase = isTestEnv
  ? new MockRemoteDatabase()
  : new FirebaseRemoteDatabase();

let syncEngineInstance = new SyncEngine(syncQueueInstance, remoteDbInstance);

export const getRemoteDatabase = (): IRemoteDatabase => remoteDbInstance;
export const setRemoteDatabase = (db: IRemoteDatabase): void => {
  remoteDbInstance = db;
  syncEngineInstance = new SyncEngine(syncQueueInstance, remoteDbInstance);
};

export const getSyncEngine = (): SyncEngine => syncEngineInstance;
export const getSyncQueue = (): SyncQueue => syncQueueInstance;
