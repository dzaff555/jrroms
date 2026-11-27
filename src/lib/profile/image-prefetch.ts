import { getProfileImageVersion } from '@/lib/profile/image-version';

const prefetchedImages = new Set<string>();
const MAX_PREFETCHED_IMAGES = 100;
let pendingPrefetchTimer: number | null = null;
let pendingImageUrls: string[] = [];

function prefetchImage(url: string) {
  if (prefetchedImages.has(url)) return;

  prefetchedImages.add(url);
  if (prefetchedImages.size > MAX_PREFETCHED_IMAGES) {
    const oldestUrl = prefetchedImages.values().next().value;
    if (oldestUrl) prefetchedImages.delete(oldestUrl);
  }

  const image = new window.Image();
  image.decoding = 'async';
  image.fetchPriority = 'low';
  image.onerror = () => {
    prefetchedImages.delete(url);
    console.error(`[Profile Image Prefetch Error] Failed to preload ${url}.`);
  };
  image.src = url;
}

export function prefetchProfileImages(
  userId: number,
  version: string,
  options: { hasPhoto?: boolean; hasBackground?: boolean } = {}
) {
  if (typeof window === 'undefined' || !version) return;

  const versionQuery = `?v=${encodeURIComponent(getProfileImageVersion(version))}`;
  const imageUrls: string[] = [];
  if (options.hasPhoto) {
    imageUrls.push(`/api/staff/${userId}/photo${versionQuery}`);
  }
  if (options.hasBackground) {
    imageUrls.push(`/api/staff/${userId}/background${versionQuery}`);
  }
  if (imageUrls.length === 0) return;

  pendingImageUrls = imageUrls;
  if (pendingPrefetchTimer !== null) window.clearTimeout(pendingPrefetchTimer);
  pendingPrefetchTimer = window.setTimeout(() => {
    pendingPrefetchTimer = null;
    for (const url of pendingImageUrls) prefetchImage(url);
    pendingImageUrls = [];
  }, 150);
}
