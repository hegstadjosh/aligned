import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { listLibraryData } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { ChatClient } from "@/components/workspace/ChatClient";

export const dynamic = "force-dynamic";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ sources?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const data = await listLibraryData(user?.id ?? null, guestSlugs);
  const initialSourceIds = (sp.sources || "")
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
      <ChatClient
        user={user}
        folders={data.folders}
        sources={data.sources}
        userPacks={data.userPacks}
        guestPacks={data.guestPacks}
        flagships={data.flagships}
        initialSourceIds={initialSourceIds}
      />
    </AppWorkspaceShell>
  );
}
