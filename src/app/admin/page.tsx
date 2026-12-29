import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { getAdminSessionStatus } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialAuth = await getAdminSessionStatus();
  return <AdminDashboardClient initialAuth={initialAuth} />;
}
