'use client';

import dynamic from 'next/dynamic';
import { UserRole } from '@/types';

const ChatRoom = dynamic(
  () => import('@/components/chat/ChatRoom').then((module) => module.ChatRoom),
  {
    loading: () => (
      <div className="flex h-full min-h-96 items-center justify-center text-sm text-slate-500">
        Memuat chat...
      </div>
    ),
  }
);

export function ChatRoomLoader({
  currentUserId,
  currentUserRole,
}: {
  currentUserId: number;
  currentUserRole: UserRole;
}) {
  return <ChatRoom currentUserId={currentUserId} currentUserRole={currentUserRole} />;
}
