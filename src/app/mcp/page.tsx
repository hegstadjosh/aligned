import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { listWorkspaceNav } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { McpClient } from "@/components/workspace/McpClient";

export const dynamic = "force-dynamic";

export default async function McpPage() {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const nav = await listWorkspaceNav(user?.id ?? null, guestSlugs);

  return (
    <AppWorkspaceShell user={user} nav={nav}>
      <McpClient user={user} />
    </AppWorkspaceShell>
  );
}
