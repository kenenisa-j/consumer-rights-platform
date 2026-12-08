import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { SurveillanceWorkspace, type SurveillanceData } from "@/features/gov/SurveillanceWorkspace";

export const metadata = { title: "Market surveillance" };

export default async function SurveillancePage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();

  const [report, activities, inspections, correctiveActions, enforcements] = await Promise.all([
    serverGet<SurveillanceData["report"]>("/government/surveillance/reports"),
    serverGet<any[]>("/government/surveillance/activities"),
    serverGet<any[]>("/government/surveillance/inspections"),
    serverGet<any[]>("/government/surveillance/corrective-actions"),
    serverGet<any[]>("/government/surveillance/enforcements"),
  ]);

  if (!report || !activities || !inspections || !correctiveActions || !enforcements) {
    return (
      <>
        <div className="ws-title"><div><h1>Market surveillance</h1></div></div>
        <Alert tone="warn" icon="flag" title="We could not load market surveillance data.">Try again in a moment.</Alert>
      </>
    );
  }

  return <SurveillanceWorkspace initial={{ report, activities, inspections, correctiveActions, enforcements }} />;
}
