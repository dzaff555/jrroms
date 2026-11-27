interface ClientRequestCache {
  cachedRequests: Map<string, { value: unknown; cachedAt: number }>;
  inFlightRequests: Map<string, Promise<unknown>>;
  generation: number;
}

const CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_CACHED_REQUESTS = 50;

declare global {
  interface Window {
    __jrrClientRequestCache?: ClientRequestCache;
  }
}

function getClientCache(): ClientRequestCache | null {
  if (typeof window === 'undefined') return null;
  window.__jrrClientRequestCache ??= {
    cachedRequests: new Map(),
    inFlightRequests: new Map(),
    generation: 0,
  };
  return window.__jrrClientRequestCache;
}

export function getCachedRequest<T>(key: string): T | undefined {
  const cache = getClientCache();
  const entry = cache?.cachedRequests.get(key);
  if (!cache || !entry) return undefined;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    cache.cachedRequests.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function fetchCachedRequest<T>(
  key: string,
  fetcher: () => Promise<T>,
  shouldCache: (value: T) => boolean = () => true
): Promise<T> {
  const cache = getClientCache();
  if (!cache) return fetcher();

  const cached = getCachedRequest<T>(key);
  if (cached !== undefined) return Promise.resolve(cached);

  const inFlight = cache.inFlightRequests.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const requestGeneration = cache.generation;
  const request = fetcher()
    .then((value) => {
      if (requestGeneration === cache.generation && shouldCache(value)) {
        cache.cachedRequests.delete(key);
        if (cache.cachedRequests.size >= MAX_CACHED_REQUESTS) {
          const oldestKey = cache.cachedRequests.keys().next().value;
          if (oldestKey !== undefined) cache.cachedRequests.delete(oldestKey);
        }
        cache.cachedRequests.set(key, { value, cachedAt: Date.now() });
      }
      return value;
    })
    .finally(() => {
      if (cache.inFlightRequests.get(key) === request) {
        cache.inFlightRequests.delete(key);
      }
    });

  cache.inFlightRequests.set(key, request);
  return request;
}

export function clearCachedRequests(): void {
  const cache = getClientCache();
  if (!cache) return;
  cache.generation += 1;
  cache.cachedRequests.clear();
  cache.inFlightRequests.clear();
}
