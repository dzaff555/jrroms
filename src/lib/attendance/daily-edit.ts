export type DailyAttendanceStatus = 'Hadir' | 'Izin' | 'Belum Absen';

export type DailyAttendanceEditAction = 'unchanged' | 'insert' | 'update' | 'delete';

export function getDailyAttendanceEditAction(
  currentStatus: DailyAttendanceStatus,
  requestedStatus: DailyAttendanceStatus
): DailyAttendanceEditAction {
  if (currentStatus === requestedStatus) return 'unchanged';
  if (requestedStatus === 'Belum Absen') return 'delete';
  if (currentStatus === 'Belum Absen') return 'insert';
  return 'update';
}
