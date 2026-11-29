import { redirect } from 'next/navigation';
import { getActiveSession } from '@/lib/auth/active-session';
import { InformationAndRules } from '@/components/information/InformationAndRules';

export default async function InformationPage() {
  const active = await getActiveSession();
  if (!active) redirect('/login');
  return <InformationAndRules />;
}
