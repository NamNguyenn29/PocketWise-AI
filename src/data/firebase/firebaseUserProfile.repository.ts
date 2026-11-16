import { IUserProfileRepository } from '../../domain/repositories/userProfile.repository';
import { UserProfile } from '../../domain/entities/user';
import { IRemoteDatabase } from './remoteDatabase.interface';

export class FirebaseUserProfileRepository implements IUserProfileRepository {
  constructor(private readonly remoteDb: IRemoteDatabase) {}

  async getProfile(uid: string): Promise<UserProfile | null> {
    return this.remoteDb.get<UserProfile>(`/users/${uid}/profile`);
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    await this.remoteDb.set(`/users/${profile.uid}/profile`, profile);
  }

  async deleteProfile(uid: string): Promise<void> {
    await this.remoteDb.remove(`/users/${uid}/profile`);
  }
}
