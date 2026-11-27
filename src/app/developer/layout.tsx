import { redirect } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { getSessionUser } from '@/lib/auth/auth';
import { query } from '@/lib/database/db';
import { AuthSession } from '@/types';

interface DeveloperLayoutUser extends AuthSession {
  has_profile_photo: boolean;
  has_profile_background: boolean;
  profile_photo_version: string;
}

export default async function DeveloperLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionUser();
  if (!session) redirect('/login');

  const users = await query<DeveloperLayoutUser[]>(
    `SELECT id, username, role, status, attendance_role,
      profile_photo IS NOT NULL AS has_profile_photo,
      profile_background IS NOT NULL AND profile_background <> '' AS has_profile_background,
      updated_at AS profile_photo_version, roblox_username, discord_username, profile_completed
     FROM users
     WHERE id = ? AND status = 'ACTIVE'
     LIMIT 1`,
    [session.id]
  );
  const user = users[0];
  if (!user) redirect('/login');
  if (user.role !== 'DEVELOPER') {
    redirect(user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard');
  }

  return <AppLayout user={user}>{children}</AppLayout>;
}
