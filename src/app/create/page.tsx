import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { listLibraryData } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { CreateClient } from "@/components/workspace/CreateClient";

export const dynamic = "force-dynamic";

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ sources?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const data = await listLibraryData(user?.id ?? null, guestSlugs);
  const initialSelectedSourceIds = (sp.sources || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s));

  return (
    <AppWorkspaceShell
      user={user}
      nav={{
        folders: data.folders,
        userPacks: data.userPacks,
        guestPacks: data.guestPacks,
        flagships: data.flagships,
      }}
    >
      <CreateClient
        user={user}
        folders={data.folders}
        sources={data.sources}
        initialSelectedSourceIds={initialSelectedSourceIds}
      />
    </AppWorkspaceShell>
  );
}
