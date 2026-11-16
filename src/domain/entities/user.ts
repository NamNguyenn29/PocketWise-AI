export type UserProfile = {
  uid: string;
  displayName?: string;
  email?: string;
  currency: 'VND';
  locale: 'vi-VN' | 'en-US';
  timezone: string;
  createdAt: string;
  updatedAt: string;
};
