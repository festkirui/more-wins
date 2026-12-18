import AdminDeskClient from "@/components/AdminDeskClient";
import { getSessionUser } from "@/lib/auth";
import {
  getCatalogSnapshot,
  listPayAfterMatches,
  listPayAfterPayments,
  listUsersForPayAfterAdmin,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [user, catalog] = await Promise.all([
    getSessionUser(),
    getCatalogSnapshot(),
  ]);

  const isAnalyst = user?.role === "analyst";
  const [payAfterMatches, payAfterPayments, payAfterUsers] = isAnalyst
    ? await Promise.all([
        listPayAfterMatches(),
        listPayAfterPayments(),
        listUsersForPayAfterAdmin(),
      ])
    : [[], [], []];

  return (
    <AdminDeskClient
      initialUser={user}
      initialTodayDate={catalog.todayDate}
      initialEditions={catalog.editions}
      initialPayAfterMatches={payAfterMatches}
      initialPayAfterPayments={payAfterPayments}
      initialPayAfterUsers={payAfterUsers}
    />
  );
}
