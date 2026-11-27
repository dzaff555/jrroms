import { StaffProfileView } from '@/components/profile/StaffProfileView';

export default function DeveloperStaffProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <StaffProfileView
      params={params}
      backHref="/developer/tasks"
      backLabel="Kembali ke Menu Developer"
    />
  );
}
