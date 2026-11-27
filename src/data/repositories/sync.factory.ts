import { SyncQueue, syncQueueInstance } from '../sync/syncQueue';
import { SyncEngine } from '../sync/syncEngine';
import { IRemoteDatabase } from '../firebase/remoteDatabase.interface';
import { FirebaseRemoteDatabase } from '../firebase/firebaseRemoteDatabase';

let remoteDbInstance: IRemoteDatabase = new FirebaseRemoteDatabase();

let syncEngineInstance = new SyncEngine(syncQueueInstance, remoteDbInstance);

export const getRemoteDatabase = (): IRemoteDatabase => remoteDbInstance;
export const setRemoteDatabase = (db: IRemoteDatabase): void => {
  remoteDbInstance = db;
  syncEngineInstance = new SyncEngine(syncQueueInstance, remoteDbInstance);
};

export const getSyncEngine = (): SyncEngine => syncEngineInstance;
export const getSyncQueue = (): SyncQueue => syncQueueInstance;
