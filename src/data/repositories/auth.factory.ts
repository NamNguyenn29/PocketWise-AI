import { IAuthRepository } from '../../domain/repositories/auth.repository';
import { IUserProfileRepository } from '../../domain/repositories/userProfile.repository';
import { FirebaseAuthRepository } from '../firebase/firebaseAuth.repository';
import { FirebaseUserProfileRepository } from '../firebase/firebaseUserProfile.repository';
import { getRemoteDatabase } from './sync.factory';

let authRepositoryInstance: IAuthRepository = new FirebaseAuthRepository();
let userProfileRepositoryInstance: IUserProfileRepository = new FirebaseUserProfileRepository(getRemoteDatabase());

export const getAuthRepository = (): IAuthRepository => authRepositoryInstance;
export const setAuthRepository = (repo: IAuthRepository): void => {
  authRepositoryInstance = repo;
};

export const getUserProfileRepository = (): IUserProfileRepository => userProfileRepositoryInstance;
export const setUserProfileRepository = (repo: IUserProfileRepository): void => {
  userProfileRepositoryInstance = repo;
};
