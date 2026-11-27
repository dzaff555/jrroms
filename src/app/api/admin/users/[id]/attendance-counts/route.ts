import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/auth';
import { getDbPool, query } from '@/lib/database/db';
import { resolveAttendanceDateRange } from '@/lib/admin/attendance-report';
import { getJakartaDateString, getJakartaTimeString } from '@/lib/utils/date';
import {
  getDailyAttendanceEditAction,
  type DailyAttendanceStatus,
} from '@/lib/attendance/daily-edit';

interface AttendanceEditUser {
  id: number;
  username: string;
  attendance_role: string;
  discord_username: string;
  roblox_username: string;
  joined_date: string;
}

interface ExistingAttendance {
  id: number;
  status: DailyAttendanceStatus;
}

async function getTargetUser(userId: number) {
  return query<{ id: number }[]>(
    "SELECT id FROM users WHERE id = ? AND role = 'USER' LIMIT 1",
    [userId]
  );
}

function resolveSelectedDate(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new RangeError('Pilih tanggal absensi yang ingin diedit.');
  }
  const { startDate } = resolveAttendanceDateRange(value, value);
  if (startDate > getJakartaDateString()) {
    throw new RangeError('Tanggal absensi tidak boleh di masa depan.');
  }
  return startDate;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak. Izin Administrator diperlukan.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const userId = Number.parseInt(id, 10);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return NextResponse.json({ success: false, error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const attendanceDate = resolveSelectedDate(searchParams.get('date'));
    const records = await query<{
      id: number;
      username: string;
      joined_date: string;
      attendance_id: number | null;
      attendance_status: DailyAttendanceStatus | null;
    }[]>(
      `SELECT
         u.id,
         u.username,
         TO_CHAR(u.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS joined_date,
         a.id AS attendance_id,
         a.status AS attendance_status
       FROM users u
       LEFT JOIN attendance a
         ON a.user_id = u.id AND a.attendance_date = ?
       WHERE u.id = ? AND u.role = 'USER'
       LIMIT 1`,
      [attendanceDate, userId]
    );
    const record = records[0];
    if (!record) {
      return NextResponse.json(
        { success: false, error: 'Pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }
    if (attendanceDate < record.joined_date) {
      return NextResponse.json(
        { success: false, error: 'Tanggal tersebut lebih awal dari tanggal akun dibuat.' },
        { status: 400 }
      );
    }

    const status = record.attendance_status || 'Belum Absen';
    if (status !== 'Hadir' && status !== 'Izin' && status !== 'Belum Absen') {
      return NextResponse.json(
        { success: false, error: 'Status absensi pada tanggal tersebut tidak didukung untuk edit.' },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { date: attendanceDate, status },
    });
  } catch (error: unknown) {
    if (error instanceof RangeError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error('[Admin Daily Attendance Read Error]:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat absensi pada tanggal tersebut.' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak. Izin Administrator diperlukan.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const userId = Number.parseInt(id, 10);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return NextResponse.json({ success: false, error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    let parsedBody: unknown;
    try {
      parsedBody = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Format data tidak valid.' }, { status: 400 });
    }
    if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
      return NextResponse.json({ success: false, error: 'Format data tidak valid.' }, { status: 400 });
    }
    const body = parsedBody as Record<string, unknown>;
    const attendanceDate = resolveSelectedDate(body.date);
    if (
      body.status !== 'Hadir' &&
      body.status !== 'Izin' &&
      body.status !== 'Belum Absen'
    ) {
      return NextResponse.json(
        { success: false, error: 'Pilih status Hadir, Izin, atau Belum Absen.' },
        { status: 400 }
      );
    }
    const requestedStatus = body.status as DailyAttendanceStatus;

    const connection = await getDbPool().getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const [userResult] = await connection.query(
        `SELECT
           u.id,
           u.username,
           u.attendance_role,
           COALESCE(u.discord_username, '') AS discord_username,
           COALESCE(u.roblox_username, '') AS roblox_username,
           TO_CHAR(u.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS joined_date
         FROM users u
         WHERE u.id = ? AND u.role = 'USER'
         FOR UPDATE`,
        [userId]
      );
      const user = userResult.rows[0] as AttendanceEditUser | undefined;
      if (!user) {
        await connection.rollback();
        transactionStarted = false;
        return NextResponse.json(
          { success: false, error: 'Pengguna tidak ditemukan.' },
          { status: 404 }
        );
      }
      if (attendanceDate < user.joined_date) {
        throw new RangeError('Tanggal tersebut lebih awal dari tanggal akun dibuat.');
      }

      const [attendanceResult] = await connection.query(
        `SELECT id, status
         FROM attendance
         WHERE user_id = ? AND attendance_date = ?
         FOR UPDATE`,
        [userId, attendanceDate]
      );
      const currentAttendance = attendanceResult.rows[0] as ExistingAttendance | undefined;
      const currentStatus = currentAttendance?.status || 'Belum Absen';
      if (currentStatus !== 'Hadir' && currentStatus !== 'Izin' && currentStatus !== 'Belum Absen') {
        throw new RangeError('Status absensi pada tanggal tersebut tidak didukung untuk edit.');
      }

      const action = getDailyAttendanceEditAction(currentStatus, requestedStatus);
      if (action === 'delete' && currentAttendance) {
        await connection.query('DELETE FROM attendance WHERE id = ?', [currentAttendance.id]);
      } else if (action === 'update' && currentAttendance) {
        await connection.query(
          `UPDATE attendance
           SET status = ?,
               attendance_reason = CASE
                 WHEN ? = 'Izin' THEN 'Koreksi manual oleh admin'
                 ELSE NULL
               END
           WHERE id = ?`,
          [requestedStatus, requestedStatus, currentAttendance.id]
        );
      } else if (action === 'insert') {
        await connection.query(
          `INSERT INTO attendance
             (user_id, name, attendance_role, discord_username, roblox_username,
              attendance_date, attendance_time, status, attendance_reason)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            user.id,
            user.username,
            user.attendance_role,
            user.discord_username,
            user.roblox_username,
            attendanceDate,
            getJakartaTimeString(),
            requestedStatus,
            requestedStatus === 'Izin' ? 'Koreksi manual oleh admin' : null,
          ]
        );
      }

      await connection.query('DELETE FROM attendance_count_adjustments WHERE user_id = ?', [userId]);
      await connection.commit();
      transactionStarted = false;

      return NextResponse.json(
        {
          success: true,
          message: action === 'unchanged'
            ? 'Status absensi pada tanggal tersebut tidak berubah.'
            : 'Absensi harian berhasil diperbarui.',
          data: { date: attendanceDate, status: requestedStatus },
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    } catch (error: unknown) {
      if (transactionStarted) {
        try {
          await connection.rollback();
        } catch (rollbackError: unknown) {
          console.error('[Admin Attendance Count Rollback Error]:', rollbackError);
        }
      }
      throw error;
    } finally {
      connection.release();
    }
  } catch (error: unknown) {
    if (error instanceof RangeError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    const errorCode = typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;
    if (errorCode === '23505') {
      return NextResponse.json(
        { success: false, error: 'Catatan absensi berubah bersamaan. Muat ulang statistik lalu coba lagi.' },
        { status: 409 }
      );
    }
    console.error('[Admin Attendance Count Update Error]:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memperbarui catatan absensi harian.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak. Izin Administrator diperlukan.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const userId = Number.parseInt(id, 10);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return NextResponse.json({ success: false, error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const users = await getTargetUser(userId);
    if (users.length === 0) {
      return NextResponse.json({ success: false, error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    await query('DELETE FROM attendance_count_adjustments WHERE user_id = ?', [userId]);

    return NextResponse.json(
      { success: true, message: 'Angka absensi kembali mengikuti riwayat asli.' },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: unknown) {
    console.error('[Admin Attendance Count Reset Error]:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal mengembalikan angka absensi ke riwayat asli.' },
      { status: 500 }
    );
  }
}
