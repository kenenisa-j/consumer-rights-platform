import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { TipsBoard, type OfficeTip } from "@/features/gov/TipsBoard";

export const metadata = { title: "Tips" };

const INTRO = {
  woreda: "Market problems reported to your Woreda. Kept apart from complaints.",
  subcity: "Market problems reported in your Sub-City and its Woredas. Kept apart from complaints.",
  bureau: "Market problems reported across the city. Kept apart from complaints."
} as const;

// Prototype: woreda|subcity|bureau/tips.html. Read from the database. An anonymous tip carries no identity at all.
export default async function TipsPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const tips = await serverGet<OfficeTip[]>("/office/tips");
  return (
    <>
      <div className="ws-title"><div><h1>Tips</h1><p>{INTRO[level]}</p></div></div>
      {tips === null ? (
        <Alert tone="warn" icon="flag" title="We could not load the tips.">Try again in a moment.</Alert>
      ) : (
        <TipsBoard level={level} initialTips={tips} />
      )}
    </>
  );
}
