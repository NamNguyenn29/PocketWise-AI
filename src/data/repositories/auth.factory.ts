import { IAuthRepository } from '../../domain/repositories/auth.repository';
import { IUserProfileRepository } from '../../domain/repositories/userProfile.repository';
import { MockAuthRepository } from '../local/mockAuth.repository';
import { MockUserProfileRepository } from '../local/mockUserProfile.repository';
import { FirebaseAuthRepository } from '../firebase/firebaseAuth.repository';
import { FirebaseUserProfileRepository } from '../firebase/firebaseUserProfile.repository';
import { getRemoteDatabase } from './sync.factory';

// In Jest unit test runner, use mocks for deterministic assertions
const isTestEnv = typeof jest !== 'undefined';

let authRepositoryInstance: IAuthRepository = isTestEnv
  ? new MockAuthRepository()
  : new FirebaseAuthRepository();

let userProfileRepositoryInstance: IUserProfileRepository = isTestEnv
  ? new MockUserProfileRepository()
  : new FirebaseUserProfileRepository(getRemoteDatabase());

export const getAuthRepository = (): IAuthRepository => authRepositoryInstance;
export const setAuthRepository = (repo: IAuthRepository): void => {
  authRepositoryInstance = repo;
};

export const getUserProfileRepository = (): IUserProfileRepository => userProfileRepositoryInstance;
export const setUserProfileRepository = (repo: IUserProfileRepository): void => {
  userProfileRepositoryInstance = repo;
};
