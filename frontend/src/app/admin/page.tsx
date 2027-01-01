import { fetchAdminKarya, fetchAdminSession, fetchAdminSettings } from '@/lib/api';
import { AdminClient } from '@/components/AdminClient';
import { AdminLogin } from '@/components/AdminLogin';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const authenticated = await fetchAdminSession();
  if (!authenticated) {
    return <AdminLogin />;
  }

  const [projects, settings] = await Promise.all([fetchAdminKarya(), fetchAdminSettings()]);
  return <AdminClient initialProjects={projects} initialSettings={settings} />;
}
