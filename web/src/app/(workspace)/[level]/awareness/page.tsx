import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { AwarenessWorkspace } from "@/features/gov/AwarenessWorkspace";

export const metadata = { title: "Awareness & training" };

export default async function AwarenessPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<{ campaigns: any[]; sessions: any[] }>("/government/awareness");
  if (!data) return <Alert tone="warn" icon="flag" title="We could not load awareness activities.">Try again in a moment.</Alert>;
  return <AwarenessWorkspace initial={data} />;
}
