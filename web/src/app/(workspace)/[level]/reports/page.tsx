import { notFound } from "next/navigation";
import { serverGet } from "@/lib/server-api";
import { statusOf } from "@/lib/case-status";
import { Alert, EmptyState } from "@/components/ui/Display";
import { ReportsView, type Report, type ReportSection } from "@/features/gov/ReportsView";
import { isGovLevel } from "@/features/gov/levels";

export const metadata = { title: "Reports" };

interface OverviewData {
  totalComplaints: number;
  openCount: number;
  resolvedCount: number;
  closedCount: number;
  overdueCount: number;
  averageResolutionDays: number;
  slaComplianceRatePercent: number;
}

interface CategoryItem {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  count: number;
  totalDisputedAmount: number;
}

interface StatusItem {
  status: string;
  count: number;
  percentage: number;
}

// Prototype: woreda|subcity|bureau/reports.html. Scoped to the level: Woreda, Sub-City or the whole city.
export default async function ReportsPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!isGovLevel(level)) notFound();

  const [overview, categories, statuses] = await Promise.all([
    serverGet<OverviewData>("/government/reports/overview"),
    serverGet<CategoryItem[]>("/government/reports/cases-by-category"),
    serverGet<StatusItem[]>("/government/reports/cases-by-status"),
  ]);

  if (overview === null) {
    return (
      <>
        <div className="ws-title"><div><h1>Reports</h1><p>Live operational summary</p></div></div>
        <Alert tone="warn" icon="flag" title="We could not load the reports.">Try again in a moment.</Alert>
      </>
    );
  }

  if (overview.totalComplaints === 0) {
    return (
      <>
        <div className="ws-title"><div><h1>Reports</h1><p>Live operational summary</p></div></div>
        <EmptyState title="No complaints recorded yet">
          <p className="muted mb-0">Figures will appear here once complaints are submitted in your jurisdiction.</p>
        </EmptyState>
      </>
    );
  }

  const sections: ReportSection[] = [];
  if (Array.isArray(categories) && categories.length > 0) {
    sections.push({
      title: "By category",
      note: "Live complaint count and disputed amount by category.",
      bars: categories.map(c => ({ label: c.categoryName || c.categoryCode || "Other", value: c.count })),
      table: {
        head: ["Category", "Cases", "Disputed (ETB)"],
        rows: categories.map(c => [c.categoryName || c.categoryCode, String(c.count), c.totalDisputedAmount.toLocaleString("en")]),
      },
    });
  }

  if (Array.isArray(statuses) && statuses.length > 0) {
    sections.push({
      title: "By status",
      note: "Current distribution of complaints across workflow statuses.",
      bars: statuses.map(s => ({ label: statusOf(s.status).label, value: s.count })),
    });
  }

  const report: Report = {
    range: `Live Operational Report · ${new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`,
    tiles: [
      { value: String(overview.totalComplaints), label: "Received" },
      { value: String(overview.resolvedCount), label: "Resolved" },
      { value: `${overview.slaComplianceRatePercent}%`, label: "SLA compliance" },
      { value: `${overview.averageResolutionDays} days`, label: "Average to resolve" },
    ],
    sections,
  };

  return <ReportsView level={level} report={report} />;
}
