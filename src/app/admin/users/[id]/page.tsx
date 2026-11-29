import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Gamepad2,
  MessageCircle,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { getSessionUser } from '@/lib/auth/auth';
import { query } from '@/lib/database/db';
import { ProfileContentProtection } from '@/components/profile/ProfileContentProtection';
import { StaffProfilePhoto } from '@/components/profile/StaffProfilePhoto';
import { StaffProfileBackground } from '@/components/profile/StaffProfileBackground';
import { StaffHistoryPanel } from '@/components/profile/StaffHistoryPanel';
import { countWeekendDaysSince, getDateAfter, getLastCompletedAttendanceDate } from '@/lib/attendance/stats';
import { formatIndonesianDate } from '@/lib/utils/date';
import { UserRole } from '@/types';

interface StaffProfile {
  id: number;
  username: string;
  real_name: string | null;
  nip: string | null;
  role: UserRole;
  status: 'ACTIVE' | 'DISABLED';
  attendance_role: string | null;
  has_profile_photo: boolean;
  has_profile_background: boolean;
  profile_photo_version: string;
  roblox_username: string | null;
  discord_username: string | null;
  profile_completed: number | boolean;
  created_at: string;
  joined_at: string;
  absence_reset_date: string | null;
  disabled_at: Date | string | null;
  attendance_count: number;
  permission_count: number;
  weekend_attendance_count: number;
  warning_count: number;
  last_attendance: string | null;
  last_attendance_status: string | null;
}

interface StaffWarning {
  warning_number: number;
  reason: string;
  warning_date: string;
  warning_time: string;
  issued_by_username: string | null;
}

interface PermissionRecord {
  attendance_date: string;
  attendance_reason: string | null;
}

export default async function AdminStaffProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSessionUser();
  if (!session || session.role !== 'ADMIN') redirect('/login');

  const { id } = await params;
  const userId = Number.parseInt(id, 10);
  if (!Number.isInteger(userId)) notFound();

  const attendanceThroughDate = getLastCompletedAttendanceDate();
  const users = await query<StaffProfile[]>(
    `SELECT u.id, u.username, u.real_name, u.nip, u.role, u.status, u.attendance_role,
      u.profile_photo IS NOT NULL AS has_profile_photo,
      u.profile_background IS NOT NULL AND u.profile_background <> '' AS has_profile_background,
      u.updated_at AS profile_photo_version,
      u.roblox_username, u.discord_username, u.profile_completed,
      DATE_FORMAT(u.absence_reset_date, '%Y-%m-%d') AS absence_reset_date,
      u.disabled_at,
      DATE_FORMAT(u.created_at, '%Y-%m-%d %H:%i') AS created_at,
      DATE_FORMAT(
        CONVERT_TZ(u.created_at, @@session.time_zone, '+07:00'),
        '%Y-%m-%d %H:%i:%s'
      ) AS joined_at,
      (SELECT COUNT(*) FROM attendance a
       WHERE a.user_id = u.id AND a.status = 'Hadir') AS attendance_count,
      (SELECT COUNT(*) FROM attendance a
       WHERE a.user_id = u.id AND a.status = 'Izin') AS permission_count,
      (SELECT COUNT(*) FROM attendance a
       WHERE a.user_id = u.id AND a.status IN ('Hadir', 'Izin')
         AND a.attendance_date BETWEEN DATE(
           CONVERT_TZ(u.created_at, @@session.time_zone, '+07:00')
         ) AND ?
         AND (u.absence_reset_date IS NULL OR a.attendance_date > u.absence_reset_date)
         AND (
           u.status = 'ACTIVE'
           OR (
             u.disabled_at IS NOT NULL
             AND (
               a.attendance_date < DATE(u.disabled_at AT TIME ZONE 'Asia/Jakarta')
               OR (
                 a.attendance_date = DATE(u.disabled_at AT TIME ZONE 'Asia/Jakarta')
                 AND CAST(u.disabled_at AT TIME ZONE 'Asia/Jakarta' AS TIME) >= TIME '18:00:00'
               )
             )
           )
         )
         AND DAYOFWEEK(a.attendance_date) IN (1, 6, 7)) AS weekend_attendance_count,
      (SELECT COUNT(*) FROM staff_warnings w WHERE w.user_id = u.id) AS warning_count,
      (SELECT DATE_FORMAT(a.attendance_date, '%Y-%m-%d') FROM attendance a
       WHERE a.user_id = u.id ORDER BY a.attendance_date DESC, a.attendance_time DESC LIMIT 1) AS last_attendance,
      (SELECT a.status FROM attendance a
       WHERE a.user_id = u.id ORDER BY a.attendance_date DESC, a.attendance_time DESC LIMIT 1) AS last_attendance_status
     FROM users u WHERE u.id = ? LIMIT 1`,
    [attendanceThroughDate, userId]
  );
  const staff = users[0];
  if (!staff) notFound();
  const absenceCountStartDate = staff.absence_reset_date
    ? getDateAfter(staff.absence_reset_date)
    : staff.joined_at.slice(0, 10);
  const absenceThroughDate = staff.status === 'DISABLED'
    ? staff.disabled_at
      ? getLastCompletedAttendanceDate(new Date(staff.disabled_at))
      : null
    : attendanceThroughDate;
  const calculatedMissedAttendanceCount = absenceThroughDate
    ? Math.max(
      0,
      countWeekendDaysSince(staff.joined_at, absenceThroughDate, absenceCountStartDate) -
        Number(staff.weekend_attendance_count)
    )
    : 0;
  const missedAttendanceCount = calculatedMissedAttendanceCount;
  const warnings = await query<StaffWarning[]>(
    `SELECT
       (SELECT COUNT(*) FROM staff_warnings previous
        WHERE previous.user_id = w.user_id
          AND (previous.created_at < w.created_at
            OR (previous.created_at = w.created_at AND previous.id <= w.id))) AS warning_number,
       w.reason, DATE_FORMAT(w.created_at, '%Y-%m-%d') AS warning_date,
       DATE_FORMAT(w.created_at, '%H:%i:%s') AS warning_time,
       issuer.username AS issued_by_username
     FROM staff_warnings w
     LEFT JOIN users issuer ON issuer.id = w.issued_by
     WHERE w.user_id = ?
     ORDER BY w.created_at DESC, w.id DESC
     LIMIT 5`,
    [userId]
  );
  const permissions = staff.role === 'USER'
    ? await query<PermissionRecord[]>(
      `SELECT DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date, attendance_reason
       FROM attendance
       WHERE user_id = ? AND status = 'Izin'
       ORDER BY attendance_date DESC, attendance_time DESC
       LIMIT 10`,
      [userId]
    )
    : [];

  const systemRole = staff.role === 'ADMIN'
    ? 'Administrator'
    : staff.role === 'DEVELOPER'
      ? 'Developer'
      : staff.role === 'INACTIVE'
        ? 'Nonaktif'
        : 'Pengguna';
  const profileStats = staff.role === 'USER'
    ? [
      {
        label: 'Hadir',
        value: Number(staff.attendance_count),
        icon: <CheckCircle2 className="h-4 w-4" />,
        color: 'text-emerald-600',
        background: 'bg-emerald-50',
      },
      {
        label: 'Izin',
        value: Number(staff.permission_count),
        icon: <CalendarDays className="h-4 w-4" />,
        color: 'text-amber-600',
        background: 'bg-amber-50',
      },
      {
        label: 'Tidak Hadir',
        value: missedAttendanceCount,
        icon: <XCircle className="h-4 w-4" />,
        color: 'text-rose-600',
        background: 'bg-rose-50',
      },
      {
        label: 'Peringatan',
        value: Number(staff.warning_count),
        icon: <AlertTriangle className="h-4 w-4" />,
        color: 'text-orange-600',
        background: 'bg-orange-50',
      },
    ]
    : staff.role === 'DEVELOPER'
      ? [{
        label: 'Peringatan',
        value: Number(staff.warning_count),
        icon: <AlertTriangle className="h-4 w-4" />,
        color: 'text-orange-600',
        background: 'bg-orange-50',
      }]
      : [];
  const warningPermission = staff.status !== 'ACTIVE'
    ? 'Akun nonaktif tidak dapat diberi peringatan.'
    : session.id === staff.id
      ? 'Anda tidak dapat memberi peringatan pada akun sendiri.'
      : '';

  return (
    <div className="w-full space-y-5">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Kelola Pengguna
      </Link>

      <ProfileContentProtection>
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative">
            <StaffProfileBackground
              userId={staff.id}
              hasBackground={staff.has_profile_background}
              version={staff.profile_photo_version}
              className="h-48 sm:h-56"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 px-5 pb-5 sm:px-7">
              {staff.has_profile_photo ? (
                <StaffProfilePhoto
                  userId={staff.id}
                  username={staff.username}
                  photoVersion={staff.profile_photo_version}
                  hasBackground={staff.has_profile_background}
                  className="h-24 w-24 shrink-0 rounded-full border-4 border-white bg-slate-200 object-cover shadow-lg"
                />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-white bg-blue-700 text-3xl font-bold text-white shadow-lg">
                  {staff.username.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1 pb-1 text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-100">Profil Pengguna</p>
                <h1 className="mt-1 truncate text-xl font-extrabold sm:text-2xl">{staff.username}</h1>
                <div className="mt-2 flex flex-wrap gap-2">
                  {staff.role === 'USER' && (
                    <span className="rounded-full bg-blue-500/30 px-2.5 py-1 text-[11px] font-semibold text-blue-50">
                      {staff.attendance_role || 'Peran belum ditentukan'}
                    </span>
                  )}
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
                    {systemRole}
                  </span>
                </div>
              </div>
              <span className={`mb-1 hidden shrink-0 rounded-full px-3 py-1.5 text-xs font-bold sm:inline-flex ${staff.status === 'ACTIVE' ? 'bg-emerald-400/20 text-emerald-100' : 'bg-rose-400/20 text-rose-100'}`}>
                {staff.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          </div>

          <div className="px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
            <span className={`mb-4 inline-flex rounded-full px-3 py-1.5 text-xs font-bold sm:hidden ${staff.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {staff.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
            </span>

            {profileStats.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {profileStats.map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}>
                        {stat.icon}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">{stat.label}</span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-slate-900">{stat.value}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <UserRound className="h-4 w-4" /> Nama Asli
                </div>
                <p className="mt-2 break-words text-sm font-bold text-slate-800">{staff.real_name || 'Belum diisi'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <UserRound className="h-4 w-4" /> NIP
                </div>
                <p className="mt-2 break-words text-sm font-bold text-slate-800">{staff.nip || 'Belum ditetapkan admin'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <ShieldCheck className="h-4 w-4" /> Peran Sistem
                </div>
                <p className="mt-2 text-sm font-bold text-slate-800">{systemRole}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Gamepad2 className="h-4 w-4" /> Nama pengguna Roblox
                </div>
                <p className="mt-2 break-words text-sm font-bold text-slate-800">{staff.roblox_username || '-'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <MessageCircle className="h-4 w-4" /> Nama pengguna Discord
                </div>
                <p className="mt-2 break-words text-sm font-bold text-slate-800">{staff.discord_username || '-'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CalendarDays className="h-4 w-4" /> Terdaftar Sejak
                </div>
                <p className="mt-2 text-sm font-bold text-slate-800">
                  {formatIndonesianDate(staff.created_at.slice(0, 10))} · {staff.created_at.slice(11, 16)}
                </p>
              </div>
              {staff.role === 'USER' && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <CalendarDays className="h-4 w-4" /> Absensi Terakhir
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-800">
                    {staff.last_attendance
                      ? `${formatIndonesianDate(staff.last_attendance)} · ${staff.last_attendance_status || 'Tercatat'}`
                      : 'Belum Absen'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </ProfileContentProtection>

      {staff.role !== 'ADMIN' && (
        <StaffHistoryPanel
          permissions={permissions}
          warnings={warnings}
          permissionCount={Number(staff.permission_count)}
          warningCount={Number(staff.warning_count)}
          userId={staff.id}
          warningPermission={warningPermission}
        />
      )}
    </div>
  );
}