'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Camera, ShieldCheck, Trash2 } from 'lucide-react';
import { ProfilePhotoField } from '@/components/profile/ProfilePhotoField';
import { ProfileBackgroundUpload } from '@/components/profile/ProfileBackgroundUpload';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ATTENDANCE_ROLES, isAttendanceRole } from '@/types';
import { useToast } from '@/components/ui/Toast';

export interface ProfileFormValues {
  profile_photo: string;
  attendance_role: string;
  roblox_username: string;
  discord_username: string;
  username?: string;
  profile_background?: string;
  profile_background_preview?: string;
}

interface ProfileFormProps {
  initialValues?: Partial<ProfileFormValues>;
  children?: React.ReactNode;
  submitLabel?: string;
  onSubmit: (values: ProfileFormValues) => void | boolean | Promise<void | boolean>;
  onDirtyChange?: (isDirty: boolean) => void;
  isSubmitting?: boolean;
  showRole?: boolean;
  photoOnly?: boolean;
  showUsername?: boolean;
  showProfileHeader?: boolean;
  profileRoleLabels?: string[];
  requireSocials?: boolean;
}

export function ProfileForm({
  initialValues,
  children,
  submitLabel = 'Simpan & Lanjutkan',
  onSubmit,
  onDirtyChange,
  isSubmitting = false,
  showRole = true,
  photoOnly = false,
  showUsername = false,
  showProfileHeader = false,
  profileRoleLabels = [],
  requireSocials = true,
}: ProfileFormProps) {
  const toast = useToast();
  const [profilePhoto, setProfilePhoto] = useState<string>(initialValues?.profile_photo || '');
  const [attendanceRole, setAttendanceRole] = useState<string>(initialValues?.attendance_role || 'CSOT');
  const [robloxUsername, setRobloxUsername] = useState<string>(initialValues?.roblox_username || '');
  const [discordUsername, setDiscordUsername] = useState<string>(initialValues?.discord_username || '');
  const [username, setUsername] = useState<string>(initialValues?.username || '');
  const [profileBackground, setProfileBackground] = useState<string>(initialValues?.profile_background || '');
  const [profileBackgroundPreview, setProfileBackgroundPreview] = useState<string>(
    initialValues?.profile_background_preview || ''
  );
  const [hasBackgroundChanged, setHasBackgroundChanged] = useState(false);
  const [backgroundError, setBackgroundError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const hasLocalChanges = useRef(false);

  useEffect(() => {
    if (hasLocalChanges.current) return;
    setProfilePhoto(initialValues?.profile_photo || '');
    setAttendanceRole(initialValues?.attendance_role || 'CSOT');
    setRobloxUsername(initialValues?.roblox_username || '');
    setDiscordUsername(initialValues?.discord_username || '');
    setUsername(initialValues?.username || '');
    setProfileBackground(initialValues?.profile_background || '');
    setProfileBackgroundPreview(initialValues?.profile_background_preview || '');
  }, [initialValues]);

  const markLocalChanges = () => {
    hasLocalChanges.current = true;
    onDirtyChange?.(true);
  };

  const handleBackgroundError = (error: string) => {
    setBackgroundError(error);
    if (error) toast.error('Background tidak dapat diproses', error);
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};

    if (!photoOnly && requireSocials && !robloxUsername.trim()) nextErrors.roblox_username = 'Nama pengguna Roblox wajib diisi.';
    if (!photoOnly && requireSocials && !discordUsername.trim()) nextErrors.discord_username = 'Nama pengguna Discord wajib diisi.';
    if (showUsername && !username.trim()) nextErrors.username = 'Nama pengguna admin wajib diisi.';

    if (!photoOnly && showRole && !isAttendanceRole(attendanceRole)) {
      nextErrors.attendance_role = 'Peran tidak valid.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const saved = await onSubmit({
      profile_photo: profilePhoto,
      attendance_role: attendanceRole,
      roblox_username: robloxUsername.trim(),
      discord_username: discordUsername.trim(),
      ...(showUsername ? { username: username.trim() } : {}),
      ...(hasBackgroundChanged ? { profile_background: profileBackground } : {}),
    });
    if (saved !== false) {
      hasLocalChanges.current = false;
      setHasBackgroundChanged(false);
      setBackgroundError('');
      onDirtyChange?.(false);
    }
  };

  if (showUsername) {
    return (
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-slate-800 via-blue-900 to-indigo-900 sm:h-48">
          {(profileBackground || profileBackgroundPreview) && (
            <Image
              src={profileBackground || profileBackgroundPreview}
              alt=""
              width={1920}
              height={500}
              unoptimized
              loading="eager"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/10" />
          <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-white/15" />
          <div className="absolute -right-2 -top-14 h-44 w-44 rounded-full border border-white/15" />
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {(profileBackground || profileBackgroundPreview) && (
              <button
                type="button"
                onClick={() => {
                  markLocalChanges();
                  setProfileBackground('');
                  setProfileBackgroundPreview('');
                  setHasBackgroundChanged(true);
                  setBackgroundError('');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-slate-950/35 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-slate-950/55"
              >
                <Trash2 className="h-4 w-4" />
                Hapus
              </button>
            )}
            <ProfileBackgroundUpload
              error={backgroundError}
              onError={handleBackgroundError}
              onChange={(background) => {
                markLocalChanges();
                setProfileBackground(background);
                setProfileBackgroundPreview(background);
                setHasBackgroundChanged(true);
              }}
            />
          </div>
        </div>

        <div className="relative z-10 -mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 sm:px-7">
          <ProfilePhotoField
            photo={profilePhoto}
            compact
            onChange={(photo) => {
              markLocalChanges();
              setProfilePhoto(photo);
              setErrors((previous) => ({ ...previous, profile_photo: '' }));
            }}
            error={errors.profile_photo}
          />
          <div className="min-w-0 text-left">
            <p className="text-lg font-extrabold text-slate-900">{username || 'Administrator'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-700">
                Administrator
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-5 px-5 pb-6 pt-6 sm:px-7">
          <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-blue-800">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-xs font-medium leading-relaxed sm:text-sm">
              Perbarui informasi profil, foto, dan background administrator. Gambar background hanya dapat dilihat oleh pengguna yang masuk.
            </p>
          </div>

          <Input
            label="Nama pengguna admin"
            value={username}
            onChange={(event) => {
              markLocalChanges();
              setUsername(event.target.value);
            }}
            error={errors.username}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Nama Pengguna Roblox"
              placeholder="Masukkan nama pengguna Roblox"
              value={robloxUsername}
              onChange={(event) => {
                markLocalChanges();
                setRobloxUsername(event.target.value);
              }}
              error={errors.roblox_username}
            />
            <Input
              label="Nama Pengguna Discord"
              placeholder="Masukkan nama pengguna Discord"
              value={discordUsername}
              onChange={(event) => {
                markLocalChanges();
                setDiscordUsername(event.target.value);
              }}
              error={errors.discord_username}
            />
          </div>

          {backgroundError && <p className="text-xs font-medium text-rose-600">{backgroundError}</p>}
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
                <Camera className="mr-1 inline h-3.5 w-3.5" />
                Background JPG, PNG, atau WebP · gambar asli maksimal 4MB
            </p>
            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} loadingText="Menyimpan...">
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  if (showProfileHeader) {
    return (
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-slate-800 via-blue-900 to-indigo-900 sm:h-48">
          {(profileBackground || profileBackgroundPreview) && (
            <Image
              src={profileBackground || profileBackgroundPreview}
              alt=""
              width={1920}
              height={500}
              unoptimized
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/10" />
          <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-white/15" />
          <div className="absolute -right-2 -top-14 h-44 w-44 rounded-full border border-white/15" />
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {(profileBackground || profileBackgroundPreview) && (
              <button
                type="button"
                onClick={() => {
                  markLocalChanges();
                  setProfileBackground('');
                  setProfileBackgroundPreview('');
                  setHasBackgroundChanged(true);
                  setBackgroundError('');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-slate-950/35 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-slate-950/55"
              >
                <Trash2 className="h-4 w-4" />
                Hapus
              </button>
            )}
            <ProfileBackgroundUpload
              error={backgroundError}
              onError={handleBackgroundError}
              onChange={(background) => {
                markLocalChanges();
                setProfileBackground(background);
                setProfileBackgroundPreview(background);
                setHasBackgroundChanged(true);
              }}
            />
          </div>
        </div>

        <div className="relative z-10 -mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 sm:px-7">
          <ProfilePhotoField
            photo={profilePhoto}
            compact
            onChange={(photo) => {
              markLocalChanges();
              setProfilePhoto(photo);
              setErrors((previous) => ({ ...previous, profile_photo: '' }));
            }}
            error={errors.profile_photo}
          />
          <div className="min-w-0 text-left">
            <h2 className="truncate text-lg font-extrabold text-slate-900">
              {username || 'Profil Pengguna'}
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {profileRoleLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-700"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5 px-5 pb-6 pt-6 sm:px-7">
          {children}

          <div className="grid gap-4 sm:grid-cols-2">
            {showRole && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Peran
                </label>
                <select
                  value={attendanceRole}
                  onChange={(event) => {
                    markLocalChanges();
                    setAttendanceRole(event.target.value);
                  }}
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none"
                >
                  {ATTENDANCE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                  {isAttendanceRole(attendanceRole) &&
                    !ATTENDANCE_ROLES.includes(attendanceRole as (typeof ATTENDANCE_ROLES)[number]) && (
                      <option value={attendanceRole}>{attendanceRole}</option>
                    )}
                </select>
                <p className="text-[11px] text-slate-500">
                  Peran telah ditentukan admin saat akun dibuat dan tidak dapat diubah.
                </p>
                {errors.attendance_role && (
                  <p className="text-xs text-rose-600">{errors.attendance_role}</p>
                )}
              </div>
            )}

            <Input
              label="Nama Pengguna Roblox"
              placeholder="Masukkan nama pengguna Roblox"
              value={robloxUsername}
              onChange={(event) => {
                markLocalChanges();
                setRobloxUsername(event.target.value);
              }}
              error={errors.roblox_username}
            />
            <Input
              label="Nama Pengguna Discord"
              placeholder="Masukkan nama pengguna Discord"
              value={discordUsername}
              onChange={(event) => {
                markLocalChanges();
                setDiscordUsername(event.target.value);
              }}
              error={errors.discord_username}
            />
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-blue-700">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span className="text-xs font-medium">
              Data Anda akan disimpan dan dipakai saat absensi hari ini.
            </span>
          </div>

          {backgroundError && <p className="text-xs font-medium text-rose-600">{backgroundError}</p>}
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              <Camera className="mr-1 inline h-3.5 w-3.5" />
              Background JPG, PNG, atau WebP · gambar asli maksimal 4MB
            </p>
            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} loadingText="Menyimpan...">
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className={photoOnly ? 'mx-auto w-full max-w-sm' : 'grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]'}>
        <ProfilePhotoField
          photo={profilePhoto}
          onChange={(photo) => {
            markLocalChanges();
            setProfilePhoto(photo);
            setErrors((previous) => ({ ...previous, profile_photo: '' }));
          }}
          error={errors.profile_photo}
        />

        {!photoOnly && <div className="space-y-4">
          {showUsername && (
            <Input
              label="Nama pengguna admin"
              value={username}
              onChange={(event) => {
                markLocalChanges();
                setUsername(event.target.value);
              }}
              error={errors.username}
              required
            />
          )}
          {showRole && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Peran
              </label>
              <select
                value={attendanceRole}
                onChange={(e) => {
                  markLocalChanges();
                  setAttendanceRole(e.target.value);
                }}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none"
              >
                {ATTENDANCE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
                {isAttendanceRole(attendanceRole) && !ATTENDANCE_ROLES.includes(attendanceRole as (typeof ATTENDANCE_ROLES)[number]) && (
                  <option value={attendanceRole}>{attendanceRole}</option>
                )}
              </select>
              <p className="text-[11px] text-slate-500">Peran telah ditentukan admin saat akun dibuat dan tidak dapat diubah.</p>
              {errors.attendance_role && (
                <p className="text-xs text-rose-600">{errors.attendance_role}</p>
              )}
            </div>
          )}

          <Input
            label="Nama Pengguna Roblox"
            placeholder="Masukkan nama pengguna Roblox"
            value={robloxUsername}
            onChange={(e) => {
              markLocalChanges();
              setRobloxUsername(e.target.value);
            }}
            error={errors.roblox_username}
          />

          <Input
            label="Nama Pengguna Discord"
            placeholder="Masukkan nama pengguna Discord"
            value={discordUsername}
            onChange={(e) => {
              markLocalChanges();
              setDiscordUsername(e.target.value);
            }}
            error={errors.discord_username}
          />
        </div>}
      </div>

      {!photoOnly && <div className="flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
        <div className="flex items-center gap-2 text-blue-700">
          <ShieldCheck className="h-4 w-4" />
          <span className="text-xs font-medium">
            {showUsername
              ? 'Informasi profil administrator Anda akan diperbarui.'
              : 'Data Anda akan disimpan dan dipakai saat absensi hari ini.'}
          </span>
        </div>
      </div>}

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} loadingText="Menyimpan...">
          {submitLabel}
        </Button>
      </div>

    </form>
  );
}
