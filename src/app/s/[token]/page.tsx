import { notFound } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getSharedPackByToken, listStudioSidebar } from "@/server/packs";
import { StudioShell } from "@/components/StudioShell";

export const dynamic = "force-dynamic";

export default async function SharedPackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getCurrentUser();
  const [shared, sidebar] = await Promise.all([
    getSharedPackByToken(token, user?.id ?? null),
    listStudioSidebar(user?.id ?? null),
  ]);

  if (!shared) notFound();

  return (
    <StudioShell
      initialPack={shared.pack}
      sidebar={sidebar}
      initialUser={user}
      sharedBanner={{
        token: shared.token,
        permission: shared.permission,
        viewsCount: shared.viewsCount,
      }}
    />
  );
}
