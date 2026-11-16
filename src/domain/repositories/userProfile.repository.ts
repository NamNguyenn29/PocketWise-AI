import { UserProfile } from '../entities/user';

export interface IUserProfileRepository {
  getProfile(uid: string): Promise<UserProfile | null>;
  saveProfile(profile: UserProfile): Promise<void>;
  deleteProfile(uid: string): Promise<void>;
}
