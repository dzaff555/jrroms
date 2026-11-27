const PROFILE_BACKGROUND_PATTERN = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i;
export const MAX_PROFILE_BACKGROUND_LENGTH = 3_000_000;

export function parseProfileBackgroundDataUrl(value: string) {
  if (value.length > MAX_PROFILE_BACKGROUND_LENGTH) return null;
  const match = PROFILE_BACKGROUND_PATTERN.exec(value);
  if (!match) return null;
  return { mimeType: match[1].toLowerCase(), base64: match[2] };
}

export function isValidProfileBackgroundDataUrl(value: string) {
  return parseProfileBackgroundDataUrl(value) !== null;
}
