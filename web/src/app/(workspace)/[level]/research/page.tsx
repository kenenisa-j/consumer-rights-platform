import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { ResearchWorkspace } from "@/features/gov/ResearchWorkspace";

export const metadata = { title: "Research & knowledge" };

export default async function ResearchPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<{ projects: any[]; documents: any[] }>("/government/research");
  if (!data) return <Alert tone="warn" icon="flag" title="We could not load research and documents.">Try again in a moment.</Alert>;
  return <ResearchWorkspace initial={data} />;
}
