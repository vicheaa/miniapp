import { api } from './request';
import { mobileHeaders } from './mobileHeaders';

export interface Shop {
  shopId: string;
  shopName: string;
  status: string;
  location?: {
    address: string;
    province: string;
    district: string;
    commune: string;
    latitude: number;
    longitude: number;
  } | null;
}

export interface Profile {
  userId: string;
  fullName: string;
  phoneNumber: string;
  accountStatus: string;
  phoneVerified: boolean;
  shops: Shop[];
}

export async function fetchProfile() {
  const response = await api.get<{ success: boolean; data: Profile }>('/mobile/user-info/', {
    headers: mobileHeaders(),
    cache: 'no-store',
  });
  const user = response?.data;
  if (!response?.success || !user || typeof user.fullName !== 'string' ||
      typeof user.phoneNumber !== 'string' || !Array.isArray(user.shops)) {
    throw new Error('Invalid user profile');
  }
  return user;
}
