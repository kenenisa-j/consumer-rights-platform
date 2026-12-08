import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { Alert } from "@/components/ui/Display";
import { isGovLevel } from "@/features/gov/levels";
import { PricesWorkspace, type PricesData } from "@/features/gov/PricesWorkspace";

export const metadata = { title: "Market prices" };

export default async function GovPricesPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();
  const data = await serverGet<PricesData>("/government/prices");
  if (!data) {
    return (
      <>
        <div className="ws-title"><div><h1>Market prices</h1></div></div>
        <Alert tone="warn" icon="flag" title="We could not load market prices.">Try again in a moment.</Alert>
      </>
    );
  }
  return <PricesWorkspace initial={data} />;
}
