import { NextResponse } from 'next/server';
import { getActiveSession } from '@/lib/auth/active-session';
import { query } from '@/lib/database/db';
import { countWeekendDaysSince, getDateAfter, getLastCompletedAttendanceDate } from '@/lib/attendance/stats';

interface AttendanceSummaryRecord {
  joined_at: string;
  absence_reset_date: string | null;
  attendance_count: number;
  permission_count: number;
  weekend_attendance_count: number;
}

export async function GET() {
  try {
    const active = await getActiveSession();
    if (!active) {
      return NextResponse.json(
        { success: false, error: 'Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }
    if (active.role !== 'USER') {
      return NextResponse.json(
        { success: false, error: 'Ringkasan absensi tidak tersedia untuk peran ini.' },
        { status: 403 }
      );
    }

    const attendanceThroughDate = getLastCompletedAttendanceDate();
    const rows = await query<AttendanceSummaryRecord[]>(
      `SELECT
         DATE_FORMAT(
           CONVERT_TZ(u.created_at, @@session.time_zone, '+07:00'),
           '%Y-%m-%d %H:%i:%s'
         ) AS joined_at,
         DATE_FORMAT(u.absence_reset_date, '%Y-%m-%d') AS absence_reset_date,
         COUNT(CASE WHEN a.status = 'Hadir' THEN 1 END) AS attendance_count,
         COUNT(CASE WHEN a.status = 'Izin' THEN 1 END) AS permission_count,
         COUNT(DISTINCT CASE
           WHEN a.status IN ('Hadir', 'Izin')
             AND a.attendance_date BETWEEN DATE(
               CONVERT_TZ(u.created_at, @@session.time_zone, '+07:00')
             ) AND ?
             AND (u.absence_reset_date IS NULL OR a.attendance_date > u.absence_reset_date)
             AND DAYOFWEEK(a.attendance_date) IN (1, 6, 7)
           THEN a.attendance_date
         END) AS weekend_attendance_count
       FROM users u
       LEFT JOIN attendance a ON a.user_id = u.id
       WHERE u.id = ?
       GROUP BY u.id, u.created_at, u.absence_reset_date`,
      [attendanceThroughDate, active.session.id]
    );
    const summary = rows[0];
    if (!summary) {
      throw new Error('Data ringkasan absensi pengguna tidak ditemukan.');
    }

    const absenceCountStartDate = summary.absence_reset_date
      ? getDateAfter(summary.absence_reset_date)
      : summary.joined_at.slice(0, 10);
    const absenceCount = Math.max(
      0,
      countWeekendDaysSince(summary.joined_at, attendanceThroughDate, absenceCountStartDate) -
        Number(summary.weekend_attendance_count)
    );

    return NextResponse.json({
      success: true,
      data: {
        attendanceCount: Number(summary.attendance_count),
        permissionCount: Number(summary.permission_count),
        absenceCount,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil ringkasan absensi.';
    console.error('[Attendance Summary Error]:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
