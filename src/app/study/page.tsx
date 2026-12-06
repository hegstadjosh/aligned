import { getCurrentUser, getGuestRecentSlugs } from "@/server/auth";
import { getHydratedPackBySlug, getStudyHubData, listWorkspaceNav } from "@/server/packs";
import { AppWorkspaceShell } from "@/components/workspace/AppWorkspaceShell";
import { StudyHubClient } from "@/components/workspace/StudyHubClient";
import type { ReviewDeckItem } from "@/components/ReviewDeckView";

export const dynamic = "force-dynamic";

export default async function StudyPage() {
  const user = await getCurrentUser();
  const guestSlugs = !user ? await getGuestRecentSlugs() : [];
  const [nav, hub] = await Promise.all([
    listWorkspaceNav(user?.id ?? null, guestSlugs),
    getStudyHubData(user?.id ?? null, guestSlugs),
  ]);

  let demoCards: ReviewDeckItem[] = [];
  if (!hub.hasPersonalData && nav.flagships.length > 0) {
    const samplePacks = await Promise.all(
      nav.flagships.slice(0, 3).map((p) => getHydratedPackBySlug(p.slug, null)),
    );
    for (const sp of samplePacks) {
      if (sp) demoCards.push(...sp.reviewItems.slice(0, 2));
    }
    demoCards = demoCards.slice(0, 5);
  }

  return (
    <AppWorkspaceShell user={user} nav={nav}>
      <StudyHubClient user={user} hub={hub} demoCards={demoCards} />
    </AppWorkspaceShell>
  );
}
