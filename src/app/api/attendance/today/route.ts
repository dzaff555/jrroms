import { NextResponse } from 'next/server';
import { getActiveSession } from '@/lib/auth/active-session';
import { query } from '@/lib/database/db';
import { getJakartaDateString } from '@/lib/utils/date';
import { getCurrentAttendanceAvailability } from '@/lib/attendance/availability';
import { Attendance } from '@/types';

export async function GET() {
  try {
    const active = await getActiveSession();
    if (!active) {
      return NextResponse.json(
        { success: false, error: 'Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }
    if (active.role === 'INACTIVE') {
      return NextResponse.json(
        { success: false, error: 'Role Nonaktif tidak memiliki akses absensi.' },
        { status: 403 }
      );
    }
    const { session } = active;

    const todayDate = getJakartaDateString();

    const records = await query<Attendance[]>(
      'SELECT * FROM attendance WHERE user_id = ? AND attendance_date = ? LIMIT 1',
      [session.id, todayDate]
    );

    const hasAttended = records && records.length > 0;
    const attendance = hasAttended ? records[0] : null;
    const availability = await getCurrentAttendanceAvailability();

    return NextResponse.json({
      success: true,
      hasAttended,
      attendanceWindowOpen: availability.isOpen,
      attendanceWindowMessage: availability.message,
      attendanceMode: availability.mode,
      todayDate,
      attendance,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengecek status absensi hari ini.';
    console.error('[Attendance Today Error]:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
