export function getProfileImageVersion(version: Date | string) {
  const timestamp = new Date(version).getTime();
  return Number.isFinite(timestamp) ? String(timestamp) : String(version);
}
