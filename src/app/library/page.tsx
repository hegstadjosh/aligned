import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { listLibraryData } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { LibraryClient } from "@/components/workspace/LibraryClient";

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const data = await listLibraryData(user?.id ?? null, guestSlugs);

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
      <LibraryClient
        user={user}
        initialFolders={data.folders}
        initialSources={data.sources}
        userPacks={data.userPacks}
        guestPacks={data.guestPacks}
        flagships={data.flagships}
      />
    </AppWorkspaceShell>
  );
}
