import MemberPortalClient from "@/components/MemberPortalClient";
import { getSessionUser } from "@/lib/auth";
import { getCatalogSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function MemberPage() {
  const [user, catalog] = await Promise.all([
    getSessionUser(),
    getCatalogSnapshot(),
  ]);

  return <MemberPortalClient initialUser={user} editions={catalog.editions} />;
}
