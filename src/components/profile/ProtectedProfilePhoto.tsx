'use client';

import Image from 'next/image';
import type { SyntheticEvent } from 'react';

interface ProtectedProfilePhotoProps {
  src: string;
  alt: string;
  className: string;
  loading?: 'eager' | 'lazy';
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
}

export function ProtectedProfilePhoto({ src, alt, className, loading, onError }: ProtectedProfilePhotoProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={256}
      height={256}
      unoptimized
      loading={loading}
      draggable={false}
      onError={onError}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      className={`${className} select-none`}
    />
  );
}
