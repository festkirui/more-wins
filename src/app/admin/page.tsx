import AdminDeskClient from "@/components/AdminDeskClient";
import { getSessionUser } from "@/lib/auth";
import { DEFAULT_SITE_SETTINGS } from "@/lib/seed";
import {
  getCatalogSnapshot,
  getSiteSettings,
  listAdminMessages,
  listAllUsersForAdmin,
  listPayAfterMatches,
  listPayAfterPayments,
  listUsersForPayAfterAdmin,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [user, catalog, siteSettings] = await Promise.all([
    getSessionUser(),
    getCatalogSnapshot(),
    getSiteSettings(),
  ]);

  const isAnalyst = user?.role === "analyst";
  const [
    payAfterMatches,
    payAfterPayments,
    payAfterUsers,
    adminMessages,
    adminUsers,
  ] = isAnalyst
    ? await Promise.all([
        listPayAfterMatches(),
        listPayAfterPayments(),
        listUsersForPayAfterAdmin(),
        listAdminMessages(),
        listAllUsersForAdmin(),
      ])
    : [[], [], [], [], []];

  return (
    <AdminDeskClient
      initialUser={user}
      initialTodayDate={catalog.todayDate}
      initialEditions={catalog.editions}
      initialPayAfterMatches={payAfterMatches}
      initialPayAfterPayments={payAfterPayments}
      initialPayAfterUsers={payAfterUsers}
      initialAdminMessages={adminMessages}
      initialAdminUsers={adminUsers}
      initialSiteSettings={siteSettings ?? DEFAULT_SITE_SETTINGS}
    />
  );
}
