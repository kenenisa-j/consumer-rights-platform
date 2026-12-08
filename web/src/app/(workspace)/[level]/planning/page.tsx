import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { PlanningWorkspace, type PlanningData } from "@/features/gov/PlanningWorkspace";

export const metadata = { title: "Planning & KPIs" };

export default async function PlanningPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<PlanningData>("/government/planning");
  if (!data) return <Alert tone="warn" icon="flag" title="We could not load planning and KPIs.">Try again in a moment.</Alert>;
  return <PlanningWorkspace initial={data} />;
}
