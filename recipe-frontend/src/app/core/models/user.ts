import { Role } from './role';

export interface User {
  id: number;
  username: string;
  email: string;
  role: Role;
  enabled: boolean;
  profileImage?: string;
  region?: string;
  biography?: string;
}

export interface UserProfile {
  id: number;
  username: string;
  profileImage: string | null;
  region: string | null;
  biography: string | null;
  recipeCount: number;
}

export interface UpdateProfileRequest {
  region: string;
  biography: string;
}