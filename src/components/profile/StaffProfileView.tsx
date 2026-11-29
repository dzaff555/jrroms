import Link from 'next/link';
import { notFound } from 'next/navigation';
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
import { query } from '@/lib/database/db';
import { UserRole } from '@/types';
import { countWeekendDaysSince, getDateAfter, getLastCompletedAttendanceDate } from '@/lib/attendance/stats';
import { formatIndonesianDate } from '@/lib/utils/date';
import { ProfileContentProtection } from '@/components/profile/ProfileContentProtection';
import { StaffProfilePhoto } from '@/components/profile/StaffProfilePhoto';
import { StaffProfileBackground } from '@/components/profile/StaffProfileBackground';

interface StaffProfile {
  id: number;
  username: string;
  role: UserRole;
  attendance_role: string | null;
  nip: string | null;
  has_profile_photo: boolean;
  has_profile_background: boolean;
  profile_photo_version: string;
  roblox_username: string | null;
  discord_username: string | null;
  joined_at: string;
  absence_reset_date: string | null;
  attendance_count: number;
  permission_count: number;
  weekend_attendance_count: number;
  warning_count: number;
  last_attendance: string | null;
  last_attendance_status: string | null;
}

export async function StaffProfileView({
  params,
  backHref,
  backLabel,
}: {
  params: Promise<{ id: string }>;
  backHref?: string;
  backLabel?: string;
}) {
  const { id } = await params;
  const staffId = Number.parseInt(id, 10);
  if (!Number.isInteger(staffId)) notFound();

  const attendanceThroughDate = getLastCompletedAttendanceDate();
  const staffRows = await query<StaffProfile[]>(
    `SELECT u.id, u.username, u.role, u.attendance_role, u.nip,
      u.profile_photo IS NOT NULL AS has_profile_photo,
      u.profile_background IS NOT NULL AND u.profile_background <> '' AS has_profile_background,
      u.updated_at AS profile_photo_version,
      u.roblox_username, u.discord_username,
      DATE_FORMAT(u.absence_reset_date, '%Y-%m-%d') AS absence_reset_date,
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
         AND DAYOFWEEK(a.attendance_date) IN (1, 6, 7)) AS weekend_attendance_count,
      (SELECT COUNT(*) FROM staff_warnings w WHERE w.user_id = u.id) AS warning_count,
      (SELECT DATE_FORMAT(a.attendance_date, '%Y-%m-%d') FROM attendance a
       WHERE a.user_id = u.id ORDER BY a.attendance_date DESC, a.attendance_time DESC LIMIT 1) AS last_attendance,
      (SELECT a.status FROM attendance a
       WHERE a.user_id = u.id ORDER BY a.attendance_date DESC, a.attendance_time DESC LIMIT 1) AS last_attendance_status
     FROM users u
     WHERE u.id = ? AND u.status = 'ACTIVE' LIMIT 1`,
    [attendanceThroughDate, staffId]
  );
  const staff = staffRows[0];
  if (!staff) notFound();
  const absenceCountStartDate = staff.absence_reset_date
    ? getDateAfter(staff.absence_reset_date)
    : staff.joined_at.slice(0, 10);
  const calculatedMissedAttendanceCount = Math.max(
    0,
    countWeekendDaysSince(staff.joined_at, attendanceThroughDate, absenceCountStartDate) -
      Number(staff.weekend_attendance_count)
  );
  const missedAttendanceCount = calculatedMissedAttendanceCount;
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
      ? [
        {
          label: 'Peringatan',
          value: Number(staff.warning_count),
          icon: <AlertTriangle className="h-4 w-4" />,
          color: 'text-orange-600',
          background: 'bg-orange-50',
        },
      ]
      : [];

  return (
    <>
      <div className="w-full space-y-5">
        {backHref && backLabel && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        )}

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
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-100">Profil Staf</p>
                <h1 className="mt-1 truncate text-xl font-extrabold sm:text-2xl">{staff.username}</h1>
                <div className="mt-2 flex flex-wrap gap-2">
                  {staff.role === 'USER' && (
                    <span className="rounded-full bg-blue-500/30 px-2.5 py-1 text-[11px] font-semibold text-blue-50">
                      {staff.attendance_role || 'Peran belum ditentukan'}
                    </span>
                  )}
                  <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
                    {staff.role === 'ADMIN'
                      ? 'Administrator'
                      : staff.role === 'DEVELOPER'
                        ? 'Developer'
                        : staff.role === 'INACTIVE'
                          ? 'Nonaktif'
                          : 'Pengguna'}
                  </span>
                </div>
              </div>
              <span className="mb-1 hidden shrink-0 rounded-full bg-emerald-400/20 px-3 py-1.5 text-xs font-bold text-emerald-100 sm:inline-flex">
                Aktif
              </span>
            </div>
          </div>

          <div className="px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
            <span className="mb-4 inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 sm:hidden">
              Aktif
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
                  <UserRound className="h-4 w-4" /> NIP
                </div>
                <p className="mt-2 break-words text-sm font-bold text-slate-800">{staff.nip || 'Belum ditetapkan'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <ShieldCheck className="h-4 w-4" /> Peran Sistem
                </div>
                <p className="mt-2 text-sm font-bold text-slate-800">
                  {staff.role === 'ADMIN'
                    ? 'Administrator'
                    : staff.role === 'DEVELOPER'
                      ? 'Developer'
                      : staff.role === 'INACTIVE'
                        ? 'Nonaktif'
                      : 'Pengguna'}
                </p>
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
      </div>
    </>
  );
}