import AdminDeskClient from "@/components/AdminDeskClient";
import { getSessionUser } from "@/lib/auth";
import { getCatalogSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [user, catalog] = await Promise.all([
    getSessionUser(),
    getCatalogSnapshot(),
  ]);

  return (
    <AdminDeskClient
      initialUser={user}
      initialTodayDate={catalog.todayDate}
      initialEditions={catalog.editions}
    />
  );
}
