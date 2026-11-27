'use client';

import React from 'react';
import { AlertTriangle, CalendarDays, FileText, Plus, ShieldAlert } from 'lucide-react';
import { IssueWarningForm } from '@/components/profile/IssueWarningForm';
import { formatIndonesianDate, formatIndonesianDateTime } from '@/lib/utils/date';

interface PermissionRecord {
  attendance_date: string;
  attendance_reason: string | null;
}

interface StaffWarning {
  warning_number: number;
  reason: string;
  warning_date: string;
  warning_time: string;
  issued_by_username: string | null;
}

interface StaffHistoryPanelProps {
  permissions: PermissionRecord[];
  warnings: StaffWarning[];
  permissionCount: number;
  warningCount: number;
  userId: number;
  warningPermission: string;
}

export function StaffHistoryPanel({
  permissions,
  warnings,
  permissionCount,
  warningCount,
  userId,
  warningPermission,
}: StaffHistoryPanelProps) {
  const [activeTab, setActiveTab] = React.useState<'permissions' | 'warnings'>('permissions');
  const [isWarningFormOpen, setIsWarningFormOpen] = React.useState(false);

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 gap-5" role="tablist" aria-label="Riwayat pengguna">
          <button
            type="button"
            id="tab-permissions"
            aria-controls="panel-permissions"
            onClick={() => setActiveTab('permissions')}
            className={`relative whitespace-nowrap pb-3 text-sm font-bold transition ${
              activeTab === 'permissions'
                ? 'text-blue-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            aria-selected={activeTab === 'permissions'}
            role="tab"
          >
            Riwayat Izin
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              {permissionCount}
            </span>
            {activeTab === 'permissions' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            )}
          </button>
          <button
            type="button"
            id="tab-warnings"
            aria-controls="panel-warnings"
            onClick={() => setActiveTab('warnings')}
            className={`relative whitespace-nowrap pb-3 text-sm font-bold transition ${
              activeTab === 'warnings'
                ? 'text-blue-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            aria-selected={activeTab === 'warnings'}
            role="tab"
          >
            Riwayat Peringatan
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              {warningCount}
            </span>
            {activeTab === 'warnings' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            )}
          </button>
        </div>

        {warningPermission ? (
          <button
            type="button"
            disabled
            title={warningPermission}
            className="mb-3 inline-flex shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-amber-500/60 px-3.5 py-2 text-xs font-bold text-white opacity-70 sm:mb-0"
          >
            <Plus className="h-4 w-4" />
            Beri Peringatan
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsWarningFormOpen((isOpen) => !isOpen)}
            className="mb-3 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-600 sm:mb-0"
            aria-expanded={isWarningFormOpen}
          >
            <Plus className="h-4 w-4" />
            {isWarningFormOpen ? 'Tutup Form' : 'Beri Peringatan'}
          </button>
        )}
      </div>

      <div
        id={activeTab === 'permissions' ? 'panel-permissions' : 'panel-warnings'}
        aria-labelledby={activeTab === 'permissions' ? 'tab-permissions' : 'tab-warnings'}
        className="p-5 sm:p-6"
        role="tabpanel"
      >
        {isWarningFormOpen && !warningPermission && (
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="mb-3 flex items-start gap-2 text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="text-xs font-medium leading-relaxed">
                Peringatan akan tersimpan di riwayat profil dan menambah jumlah peringatan pengguna.
              </p>
            </div>
            <IssueWarningForm userId={userId} />
          </div>
        )}

        {activeTab === 'permissions' ? (
          permissions.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <FileText className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada riwayat izin</p>
              <p className="mt-1 text-xs text-slate-500">Catatan izin pengguna akan muncul di sini.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {permissions.map((permission, index) => (
                <li key={`${permission.attendance_date}-${index}`} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800">{formatIndonesianDate(permission.attendance_date)}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">
                      {permission.attendance_reason || 'Alasan tidak tersedia.'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : warnings.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada riwayat peringatan</p>
            <p className="mt-1 text-xs text-slate-500">Peringatan yang diberikan akan dicatat di sini.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {warnings.map((warning, index) => (
              <li key={`${warning.warning_date}-${warning.warning_time}-${index}`} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800">Peringatan #{warning.warning_number}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{warning.reason}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatIndonesianDateTime(warning.warning_date, warning.warning_time)} · Oleh {warning.issued_by_username || 'Administrator'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {activeTab === 'permissions' && permissionCount > permissions.length && (
          <p className="mt-4 text-xs text-slate-500">
            Menampilkan {permissions.length} dari {permissionCount} catatan izin terbaru.
          </p>
        )}
        {activeTab === 'warnings' && warningCount > warnings.length && (
          <p className="mt-4 text-xs text-slate-500">
            Menampilkan {warnings.length} dari {warningCount} peringatan terbaru.
          </p>
        )}
      </div>
    </section>
  );
}
