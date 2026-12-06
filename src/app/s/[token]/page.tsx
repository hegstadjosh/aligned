import { notFound } from "next/navigation";
import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { getSharedPackByToken, listWorkspaceNav } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { PackViewerClient } from "@/components/workspace/PackViewerClient";

export const dynamic = "force-dynamic";

export default async function SharedPackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const [shared, nav] = await Promise.all([
    getSharedPackByToken(token, user?.id ?? null),
    listWorkspaceNav(user?.id ?? null, guestSlugs),
  ]);

  if (!shared) notFound();

  return (
    <AppWorkspaceShell user={user} nav={nav} activePackSlug={shared.pack.slug}>
      <PackViewerClient
        pack={shared.pack}
        user={user}
        sharedBanner={{
          token: shared.token,
          permission: shared.permission,
          viewsCount: shared.viewsCount,
        }}
      />
    </AppWorkspaceShell>
  );
}
