import { redirect } from 'next/navigation';
import { getActiveSession } from '@/lib/auth/active-session';
import ProfilePage from '@/components/profile/ProfilePage';

export default async function UserProfilePage() {
  const active = await getActiveSession();
  if (!active) redirect('/login');
  if (active.role === 'INACTIVE') redirect('/chat');
  return <ProfilePage />;
}
