import { notFound } from "next/navigation";
import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { getHydratedPackBySlug, listWorkspaceNav } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { PackViewerClient } from "@/components/workspace/PackViewerClient";

export const dynamic = "force-dynamic";

export default async function PackPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const [pack, nav] = await Promise.all([
    getHydratedPackBySlug(slug, user?.id ?? null, guestSlugs.includes(slug)),
    listWorkspaceNav(user?.id ?? null, guestSlugs),
  ]);

  if (!pack) notFound();

  return (
    <AppWorkspaceShell user={user} nav={nav} activePackSlug={pack.slug}>
      <PackViewerClient pack={pack} user={user} />
    </AppWorkspaceShell>
  );
}
