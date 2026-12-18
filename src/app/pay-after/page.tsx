import PayAfterClient from "@/components/PayAfterClient";
import { getSessionUser } from "@/lib/auth";
import { listPayAfterMatches, listPayAfterPayments } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PayAfterPage() {
  const user = await getSessionUser();
  const hasAccess = Boolean(
    user && (user.payAfterAccess || user.role === "analyst")
  );

  const [matches, payments] = hasAccess && user
    ? await Promise.all([
        listPayAfterMatches(),
        listPayAfterPayments(user.id),
      ])
    : [[], []];

  return (
    <PayAfterClient
      initialUser={user}
      initialHasAccess={hasAccess}
      initialMatches={matches}
      initialPayments={payments}
    />
  );
}
