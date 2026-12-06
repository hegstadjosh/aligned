import { notFound } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getHydratedPackBySlug, listStudioSidebar } from "@/server/packs";
import { StudioShell } from "@/components/StudioShell";

export const dynamic = "force-dynamic";

export default async function PackPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const [pack, sidebar] = await Promise.all([
    getHydratedPackBySlug(slug, user?.id ?? null),
    listStudioSidebar(user?.id ?? null),
  ]);

  if (!pack) notFound();

  return <StudioShell initialPack={pack} sidebar={sidebar} initialUser={user} />;
}
