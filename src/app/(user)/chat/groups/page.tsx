import { redirect } from 'next/navigation';
import { getActiveSession } from '@/lib/auth/active-session';

export default async function ChatGroupsPage() {
  const active = await getActiveSession();
  if (!active) redirect('/login');
  if (active.role === 'INACTIVE') redirect('/chat');
  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">Grup Chat</h1>
    </main>
  );
}
