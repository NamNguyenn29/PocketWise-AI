import { UserProfile } from '../../domain/entities/user';
import { IUserProfileRepository } from '../../domain/repositories/userProfile.repository';

export class MockUserProfileRepository implements IUserProfileRepository {
  private profiles: Map<string, UserProfile> = new Map();

  async getProfile(uid: string): Promise<UserProfile | null> {
    return this.profiles.get(uid) || null;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    this.profiles.set(profile.uid, { ...profile });
  }

  async deleteProfile(uid: string): Promise<void> {
    this.profiles.delete(uid);
  }
}
