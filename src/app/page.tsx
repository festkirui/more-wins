import HomeClient from "@/components/HomeClient";
import { getSessionUser } from "@/lib/auth";
import { getCatalogSnapshot } from "@/lib/store";
import { computePerformance } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [catalog, user] = await Promise.all([
    getCatalogSnapshot(),
    getSessionUser(),
  ]);
  const performance = computePerformance(catalog.editions);

  return (
    <HomeClient
      todayDate={catalog.todayDate}
      initialEditions={catalog.editions}
      initialPerformance={performance}
      initialUser={user}
    />
  );
}
