import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug, listStudioSidebar } from "@/server/packs";
import { StudioShell } from "@/components/StudioShell";

export const dynamic = "force-dynamic";

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ compose?: string; drawer?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const sidebar = await listStudioSidebar(user?.id ?? null);
  const defaultSlug = sidebar.userPacks[0]?.slug ?? sidebar.flagships[0]?.slug ?? null;
  const initialPack = defaultSlug ? await getHydratedPackBySlug(defaultSlug, user?.id ?? null) : null;

  const initialDrawer =
    sp.drawer === "connect" || sp.drawer === "account" || sp.drawer === "tutor"
      ? sp.drawer
      : null;

  return (
    <StudioShell
      initialPack={initialPack}
      sidebar={sidebar}
      initialUser={user}
      initialCompose={sp.compose === "1"}
      initialDrawer={initialDrawer}
    />
  );
}
