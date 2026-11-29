'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { ProfileForm, ProfileFormValues } from '@/components/profile/ProfileForm';
import { Modal } from '@/components/ui/Modal';
import { AuthSession } from '@/types';
import { useToast } from '@/components/ui/Toast';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { useAutoRefresh } from '@/components/profile/AutoRefresh';

export default function ProfilePage() {
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<AuthSession | null>(null);
  const [realName, setRealName] = useState('');
  const [nip, setNip] = useState<string | null>(null);
  const [profileBackgroundUrl, setProfileBackgroundUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isProfileDirty, setIsProfileDirty] = useState(false);
  const [isLeaveConfirmationOpen, setIsLeaveConfirmationOpen] = useState(false);
  const pendingExit = useRef<
    | { type: 'link'; href: string }
    | { type: 'logout'; button: HTMLButtonElement }
    | null
  >(null);
  const hasUnsavedChanges = isProfileDirty || Boolean(
    currentPassword || newPassword || confirmNewPassword
  );
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  const allowNextClickRef = useRef(false);

  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (allowNextClickRef.current) {
        allowNextClickRef.current = false;
        return;
      }
      if (!hasUnsavedChangesRef.current || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target;
      if (!(target instanceof Element)) return;

      const link = target.closest<HTMLAnchorElement>('a[href]');
      if (link && !link.hasAttribute('download') &&
        (!link.target || link.target === '_self')) {
        const destination = new URL(link.href, window.location.href);
        if (destination.origin === window.location.origin &&
          destination.pathname !== window.location.pathname) {
          event.preventDefault();
          event.stopPropagation();
          pendingExit.current = {
            type: 'link',
            href: `${destination.pathname}${destination.search}${destination.hash}`,
          };
          setIsLeaveConfirmationOpen(true);
          return;
        }
      }

      const button = target.closest<HTMLButtonElement>('button');
      if (button && (
        button.title.trim().toLowerCase() === 'keluar' ||
        button.textContent?.trim().toLowerCase() === 'keluar' ||
        button.textContent?.trim().toLowerCase() === 'logout'
      )) {
        event.preventDefault();
        event.stopImmediatePropagation();
        pendingExit.current = { type: 'logout', button };
        setIsLeaveConfirmationOpen(true);
      }
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChangesRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };

    document.addEventListener('click', handleClick, true);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const continueEditing = () => {
    pendingExit.current = null;
    setIsLeaveConfirmationOpen(false);
  };

  const leaveWithoutSaving = () => {
    const exit = pendingExit.current;
    pendingExit.current = null;
    setIsLeaveConfirmationOpen(false);

    if (exit?.type === 'logout') {
      allowNextClickRef.current = true;
      exit.button.click();
      return;
    }

    hasUnsavedChangesRef.current = false;
    setIsProfileDirty(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');

    if (exit?.type === 'link') {
      router.push(exit.href);
    }
  };

  useAutoRefresh(() => {
    void (async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await response.json();
        if (!data.success) return;

        setUser(data.data);
        const profileResponse = await fetch('/api/profile', { cache: 'no-store' });
        const profileData = await profileResponse.json();
        if (profileResponse.ok && profileData.success) {
          setProfileBackgroundUrl(profileData.data.profile_background_preview || '');
          if (data.data.role !== 'ADMIN') {
            setRealName(profileData.data.real_name || '');
          }
          setNip(profileData.data.nip || null);
        }
      } catch (error: unknown) {
        console.error('Failed to refresh profile:', error);
      }
    })();
  });

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (!data.success) {
          router.replace('/login');
          return;
        }
        setUser(data.data);

        const profileRes = await fetch('/api/profile');
        const profileData = await profileRes.json();
        if (!profileRes.ok || !profileData.success) {
          throw new Error(profileData.error || 'Data profil tidak dapat dimuat.');
        }
        if (data.data.role !== 'ADMIN') {
          setRealName(profileData.data.real_name || '');
        }
        setProfileBackgroundUrl(profileData.data.profile_background_preview || '');
        setNip(profileData.data.nip || null);
      } catch (error: unknown) {
        console.error('Failed to load profile:', error);
        router.replace('/login');
      } finally {
        setIsLoading(false);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [router]);

  const handleSubmit = async (values: ProfileFormValues): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error('Gagal Menyimpan', data.error || 'Tidak dapat memperbarui biodata.');
        return false;
      }

      toast.success('Biodata Diperbarui', 'Perubahan profil berhasil disimpan.');
      if (user?.role === 'ADMIN') {
        setUser((currentUser) => currentUser ? {
          ...currentUser,
          username: values.username || currentUser.username,
          profile_photo: values.profile_photo || null,
          roblox_username: values.roblox_username || null,
          discord_username: values.discord_username || null,
        } : currentUser);
        if (Object.hasOwn(values, 'profile_background')) {
          setProfileBackgroundUrl(values.profile_background || '');
        }
        router.refresh();
      } else {
        router.push(user?.role === 'DEVELOPER' ? '/developer/tasks' : '/dashboard');
      }
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan profil.';
      toast.error('Gagal', message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsChangingPassword(true);

    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        toast.error('Gagal Mengubah Kata Sandi', data.error || 'Tidak dapat mengubah kata sandi.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Kata Sandi Berhasil Diubah', 'Gunakan kata sandi baru saat masuk berikutnya.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat mengubah password.';
      toast.error('Gagal Mengubah Kata Sandi', message);
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
            <p className="mt-4 text-sm text-slate-500">Memuat profil Anda...</p>
          </div>
        </div>
      </>
    );
  }

  const isAdmin = user?.role === 'ADMIN';

  return (
    <>
      <div className="w-full space-y-6 py-2">
        {isAdmin ? (
          <ProfileForm
            initialValues={{
              profile_photo: user?.profile_photo || '',
              profile_background_preview: profileBackgroundUrl,
              attendance_role: user?.attendance_role || 'CSOT',
              roblox_username: user?.roblox_username || '',
              discord_username: user?.discord_username || '',
              username: user?.username || '',
            }}
            onSubmit={handleSubmit}
            onDirtyChange={setIsProfileDirty}
            isSubmitting={isSubmitting}
            submitLabel="Simpan Perubahan"
            showUsername
          />
        ) : (
          <ProfileForm
            initialValues={{
              profile_photo: user?.profile_photo || '',
              profile_background_preview: profileBackgroundUrl,
              attendance_role: user?.attendance_role || 'CSOT',
              roblox_username: user?.roblox_username || '',
              discord_username: user?.discord_username || '',
              username: user?.username || '',
            }}
            onSubmit={handleSubmit}
            onDirtyChange={setIsProfileDirty}
            isSubmitting={isSubmitting}
            submitLabel="Simpan Perubahan"
            showRole={false}
            showProfileHeader
            profileRoleLabels={user?.role === 'DEVELOPER'
              ? ['Developer']
              : user?.role === 'INACTIVE'
                ? ['Nonaktif']
                : user?.role === 'ADMIN'
                  ? ['Administrator']
                  : [user?.attendance_role || 'Peran belum ditentukan', 'Pengguna']}
            requireSocials
          >
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-blue-800">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="text-xs font-medium sm:text-sm">
                  Foto profil, nama pengguna Roblox, dan nama pengguna Discord dapat diubah. Nama asli, NIP, dan peran hanya dapat diubah oleh administrator.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nama Asli</p>
                  <p className="mt-1 break-words text-sm font-bold text-slate-800">
                    {realName || 'Belum ditetapkan administrator'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">NIP</p>
                  <p className="mt-1 break-words text-sm font-bold text-slate-800">
                    {nip || 'Belum ditetapkan administrator'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">NIP hanya dapat diubah oleh administrator.</p>
                </div>
              </div>
            </div>
          </ProfileForm>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <KeyRound className="h-5 w-5 text-blue-600" />
              Ganti Kata Sandi
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Masukkan password saat ini, lalu password baru dan konfirmasinya.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <PasswordInput
                label="Kata Sandi Saat Ini"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
              <PasswordInput
                label="Kata Sandi Baru"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
              <PasswordInput
                label="Konfirmasi Kata Sandi Baru"
                autoComplete="new-password"
                minLength={8}
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                required
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" isLoading={isChangingPassword} loadingText="Menyimpan...">
                Simpan Kata Sandi Baru
              </Button>
            </div>
          </form>
        </section>
      </div>
      <Modal
        isOpen={isLeaveConfirmationOpen}
        onClose={continueEditing}
        title="Perubahan belum di simpan"
        description="Perubahan belum di simpan, apakah anda ingin melanjutkan?"
        maxWidth="md"
      >
        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Button type="button" variant="outline" onClick={continueEditing}>
            Lanjutkan Mengedit
          </Button>
          <Button type="button" variant="danger" onClick={leaveWithoutSaving}>
            Tidak Melanjutkan
          </Button>
        </div>
      </Modal>
    </>
  );
}
