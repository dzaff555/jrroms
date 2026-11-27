export function calculateAttendanceCountDelta(baseCount: number, editedCount: number): number {
  return editedCount - baseCount;
}

export function applyAttendanceCountDelta(baseCount: number, delta: number): number {
  return Math.max(0, baseCount + delta);
}
