import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { StakeholdersWorkspace } from "@/features/gov/StakeholdersWorkspace";

export const metadata = { title: "Stakeholders & referrals" };

export default async function StakeholdersPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<{ organizations: any[]; referrals: any[] }>("/government/stakeholders");
  if (!data) return <Alert tone="warn" icon="flag" title="We could not load stakeholders.">Try again in a moment.</Alert>;
  return <StakeholdersWorkspace initial={data} />;
}
