import { StaffProfileView } from '@/components/profile/StaffProfileView';

export default function StaffProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <StaffProfileView
      params={params}
      backHref="/staff"
      backLabel="Kembali ke Daftar Staf"
    />
  );
}
