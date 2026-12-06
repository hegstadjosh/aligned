import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { listWorkspaceNav } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { SettingsClient } from "@/components/workspace/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const nav = await listWorkspaceNav(user?.id ?? null, guestSlugs);

  return (
    <AppWorkspaceShell user={user} nav={nav}>
      <SettingsClient initialUser={user} />
    </AppWorkspaceShell>
  );
}
