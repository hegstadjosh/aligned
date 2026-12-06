import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function StudioRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ compose?: string; drawer?: string }>;
}) {
  const sp = await searchParams;
  if (sp.compose === "1") redirect("/create");
  if (sp.drawer === "connect") redirect("/mcp");
  if (sp.drawer === "account") {
    const user = await getCurrentUser();
    redirect(user ? "/settings" : "/signin");
  }
  redirect("/library");
}
