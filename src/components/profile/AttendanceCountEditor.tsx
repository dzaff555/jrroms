'use client';

import React from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { getJakartaDateString } from '@/lib/utils/date';

interface AttendanceCountEditorProps {
  userId: number;
  username: string;
  onSaved: () => void;
}

type AttendanceStatus = 'Hadir' | 'Izin' | 'Belum Absen';

export function AttendanceCountEditor({
  userId,
  username,
  onSaved,
}: AttendanceCountEditorProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState('');
  const [originalStatus, setOriginalStatus] = React.useState<AttendanceStatus | null>(null);
  const [status, setStatus] = React.useState<AttendanceStatus | ''>('');
  const [isLoadingDate, setIsLoadingDate] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isSubmittingRef = React.useRef(false);
  const dateRequestVersionRef = React.useRef(0);
  const toast = useToast();
  const hasEdits = Boolean(selectedDate && status && status !== originalStatus);

  const loadDate = async (date: string) => {
    const requestVersion = ++dateRequestVersionRef.current;
    setSelectedDate(date);
    setOriginalStatus(null);
    setStatus('');
    if (!date) {
      setIsLoadingDate(false);
      return;
    }

    setIsLoadingDate(true);
    try {
      const response = await fetch(
        `/api/admin/users/${userId}/attendance-counts?date=${encodeURIComponent(date)}`,
        { cache: 'no-store' }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Gagal memuat absensi tanggal tersebut.');
      }

      if (
        requestVersion === dateRequestVersionRef.current &&
        ['Hadir', 'Izin', 'Belum Absen'].includes(result.data.status)
      ) {
        setOriginalStatus(result.data.status as AttendanceStatus);
        setStatus(result.data.status as AttendanceStatus);
      } else if (requestVersion === dateRequestVersionRef.current) {
        throw new Error('Status absensi tidak dikenali.');
      }
    } catch (error: unknown) {
      if (requestVersion === dateRequestVersionRef.current) {
        toast.error(
          'Tanggal tidak dapat dimuat',
          error instanceof Error ? error.message : 'Silakan pilih tanggal lain.'
        );
      }
    } finally {
      if (requestVersion === dateRequestVersionRef.current) setIsLoadingDate(false);
    }
  };

  const saveCounts = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;
    if (!selectedDate || !status || !hasEdits) {
      toast.error('Belum ada perubahan', 'Pilih tanggal dan ubah status absensi terlebih dahulu.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admin/users/${userId}/attendance-counts`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          status,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        toast.error('Absensi gagal diperbarui', result.error || 'Silakan coba lagi.');
        return;
      }

      toast.success('Absensi diperbarui', result.message || 'Catatan pada tanggal tersebut sudah diperbarui.');
      setIsOpen(false);
      onSaved();
    } catch (error: unknown) {
      toast.error(
        'Absensi gagal diperbarui',
        error instanceof Error ? error.message : 'Periksa koneksi lalu coba lagi.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        icon={<Pencil className="h-3.5 w-3.5" />}
        onClick={() => {
          void loadDate('');
          setIsOpen(true);
        }}
      >
        Edit tanggal
      </Button>
      <Modal
        isOpen={isOpen}
        onClose={() => {
          if (!isSubmitting) setIsOpen(false);
        }}
        title="Edit Absensi Harian"
        description={`Pilih tanggal dan ubah status untuk akun @${username}.`}
        maxWidth="md"
        scrollable
        portal
      >
        <form onSubmit={saveCounts} className="space-y-4">
          <p className="text-sm text-slate-500">
            Pilih tanggal absensi secara manual. Hanya catatan pada tanggal yang dipilih yang akan
            diubah; tanggal lain tidak tersentuh.
          </p>
          <label className="block space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Tanggal absensi
            </span>
            <input
              type="date"
              max={getJakartaDateString()}
              disabled={isSubmitting}
              value={selectedDate}
              onChange={(event) => void loadDate(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Status
            </span>
            <select
              disabled={!selectedDate || isLoadingDate || isSubmitting}
              value={status}
              onChange={(event) => setStatus(event.target.value as AttendanceStatus)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="">
                {isLoadingDate ? 'Memuat status...' : 'Pilih status absensi'}
              </option>
              <option value="Hadir">Hadir</option>
              <option value="Izin">Izin</option>
              <option value="Belum Absen">Belum Absen (hapus catatan)</option>
            </select>
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!hasEdits}
              isLoading={isSubmitting}
              loadingText="Menyimpan..."
            >
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
