import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { SigninClient } from "@/components/workspace/SigninClient";

export const dynamic = "force-dynamic";

export default async function SigninPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const sp = await searchParams;
  const returnTo = sp.returnTo && sp.returnTo.startsWith("/") ? sp.returnTo : "/library";
  const user = await getCurrentUser();
  if (user) redirect(returnTo);

  return <SigninClient returnTo={returnTo} />;
}
