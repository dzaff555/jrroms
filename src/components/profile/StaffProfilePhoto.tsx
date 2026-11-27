'use client';

import { useState } from 'react';
import { ProtectedProfilePhoto } from '@/components/profile/ProtectedProfilePhoto';
import { prefetchProfileImages } from '@/lib/profile/image-prefetch';
import { getProfileImageVersion } from '@/lib/profile/image-version';

interface StaffProfilePhotoProps {
  userId: number;
  username: string;
  photoVersion: string;
  className: string;
  hasBackground?: boolean;
}

export function StaffProfilePhoto({
  userId,
  username,
  photoVersion,
  className,
  hasBackground = false,
}: StaffProfilePhotoProps) {
  const photoUrl = `/api/staff/${userId}/photo?v=${encodeURIComponent(getProfileImageVersion(photoVersion))}`;
  const [failedPhotoUrl, setFailedPhotoUrl] = useState('');
  const hasLoadError = failedPhotoUrl === photoUrl;

  return (
    <div
      className={`relative ${className}`}
      data-profile-photo-user-id={userId}
      data-profile-photo-version={photoVersion}
      data-profile-has-background={hasBackground}
      onPointerEnter={() => prefetchProfileImages(userId, photoVersion, { hasPhoto: true, hasBackground })}
    >
      {!hasLoadError ? (
        <ProtectedProfilePhoto
          src={photoUrl}
          alt={`Foto profil ${username}`}
          className="h-full w-full rounded-[inherit] object-cover"
          onError={() => {
            setFailedPhotoUrl(photoUrl);
            console.error(`[Staff Profile Photo Error: ${username}] Failed to load the profile photo.`);
          }}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-[inherit] bg-blue-600/30 text-xs font-bold text-blue-200">
          {username.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}
