'use client';

import { useState } from 'react';
import Image from 'next/image';
import { getProfileImageVersion } from '@/lib/profile/image-version';

interface StaffProfileBackgroundProps {
  userId: number;
  hasBackground: boolean;
  version: string;
  className: string;
}

export function StaffProfileBackground({
  userId,
  hasBackground,
  version,
  className,
}: StaffProfileBackgroundProps) {
  const backgroundUrl = `/api/staff/${userId}/background?v=${encodeURIComponent(getProfileImageVersion(version))}`;
  const [loadedBackgroundUrl, setLoadedBackgroundUrl] = useState('');
  const [failedBackgroundUrl, setFailedBackgroundUrl] = useState('');
  const isLoaded = loadedBackgroundUrl === backgroundUrl;
  const hasLoadError = failedBackgroundUrl === backgroundUrl;

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-slate-800 via-blue-900 to-indigo-900 ${className}`} aria-hidden="true">
      {hasBackground && !hasLoadError && (
        <Image
          src={backgroundUrl}
          alt=""
          width={1920}
          height={500}
          unoptimized
          loading="eager"
          onLoad={() => setLoadedBackgroundUrl(backgroundUrl)}
          onError={() => {
            setFailedBackgroundUrl(backgroundUrl);
            console.error(`[Staff Profile Background Error: ${userId}] Failed to load the profile background.`);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      {(!hasBackground || hasLoadError || !isLoaded) && (
        <>
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div className="absolute -right-2 -top-12 h-48 w-48 rounded-full border border-white/10" />
          <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-blue-400/10 blur-2xl" />
        </>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" />
    </div>
  );
}
