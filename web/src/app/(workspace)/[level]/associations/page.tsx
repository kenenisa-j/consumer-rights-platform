import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { AssociationsWorkspace } from "@/features/gov/AssociationsWorkspace";

export const metadata = { title: "Consumer associations" };

export default async function AssociationsPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<any[]>("/government/associations");
  if (!data) return <Alert tone="warn" icon="flag" title="We could not load consumer associations.">Try again in a moment.</Alert>;
  return <AssociationsWorkspace initial={data} />;
}
