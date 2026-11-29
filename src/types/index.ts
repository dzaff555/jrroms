export type UserRole = 'USER' | 'ADMIN' | 'DEVELOPER' | 'INACTIVE';
export type UserStatus = 'ACTIVE' | 'DISABLED';
export const ATTENDANCE_ROLES = [
  'Pusat Kendali',
  'PPKA',
  'Masinis Madya',
  'Masinis Muda',
  'Masinis Pertama',
  'CSOT',
  'Security',
  'Magang',
  'PJL',
  'Masa Pendidikan',
] as const;
export type AttendanceRole =
  | (typeof ATTENDANCE_ROLES)[number]
  | 'MASINIS'
  | 'PKD';

export function isAttendanceRole(value: unknown): value is AttendanceRole {
  return typeof value === 'string' && (
    (ATTENDANCE_ROLES as readonly string[]).includes(value) ||
    value === 'MASINIS' ||
    value === 'PKD'
  );
}

export interface User {
  id: number;
  username: string;
  email: string | null;
  password?: string;
  role: UserRole;
  status: UserStatus;
  attendance_role?: AttendanceRole;
  profile_photo?: string | null;
  has_profile_photo?: boolean;
  has_profile_background?: boolean;
  profile_photo_version?: string;
  roblox_username?: string | null;
  discord_username?: string | null;
  profile_completed?: boolean;
  created_at: string;
  updated_at: string;
  last_attendance?: string | null;
}

export interface Attendance {
  id: number;
  user_id: number;
  name: string;
  attendance_role: AttendanceRole;
  discord_username: string;
  roblox_username: string;
  attendance_date: string; // YYYY-MM-DD
  attendance_time: string; // HH:mm:ss
  status: 'Hadir' | 'Izin';
  attendance_reason: string | null;
  created_at: string;
  username?: string;
  email?: string;
}

export interface DashboardStats {
  totalUsers: number;
  attendedToday: number;
  permissionToday: number;
  notAttendedToday: number;
  attendanceRate: number; // percentage e.g. 92.5
  recentDaysTrend: {
    day: string; // e.g. "Senin", "Selasa"
    date: string; // YYYY-MM-DD
    count: number;
  }[];
  statusDistribution: {
    attended: number;
    permission: number;
    absent: number;
  };
}

export interface AuthSession {
  id: number;
  username: string;
  email?: string;
  role: UserRole;
  status: UserStatus;
  attendance_role?: AttendanceRole;
  profile_photo?: string | null;
  has_profile_photo?: boolean;
  has_profile_background?: boolean;
  profile_photo_version?: string;
  roblox_username?: string | null;
  discord_username?: string | null;
  profile_completed?: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}
