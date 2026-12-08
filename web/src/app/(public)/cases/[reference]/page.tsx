import { requirePortal } from "@/lib/session";
import Link from "next/link";
import { notFound } from "next/navigation";
import { REFERENCE_PATTERNS } from "@consumer-rights/contracts";
import { freeCallNumber } from "@/lib/config";
import { serverGet } from "@/lib/server-api";
import { toCaseData, type ApiCase } from "@/lib/case-data";
import { CaseView } from "@/features/cases/CaseView";
import { AddEvidence } from "@/features/cases/AddEvidence";
import { ConsumerSettlementPanel, type SettlementOfferItem } from "@/features/cases/ConsumerSettlementPanel";
import { SatisfactionSurveyPanel } from "@/features/cases/SatisfactionSurveyPanel";

type Props = { params: Promise<{ reference: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: `Case ${(await params).reference}` };
}

// One screen for every state: it draws from the case's status in the database. Only the person who made the complaint can open it.
export default async function CasePage({ params }: Props) {
  const { reference } = await params;
  await requirePortal("consumer", `/cases/${reference}`);
  if (!REFERENCE_PATTERNS.complaint.test(reference)) notFound();
  const [found, caseDetail] = await Promise.all([
    serverGet<ApiCase>(`/complaints/${reference}`),
    serverGet<{ case: { status: string; offers?: SettlementOfferItem[] } }>(`/cases/${reference}`),
  ]);
  if (!found) notFound();
  return (
    <>
      <div className="container" style={{ paddingTop: "var(--s4)" }}>
        <nav aria-label="You are here"><ol className="crumbs">
          <li><Link href="/">Home</Link></li><li><Link href="/my-cases">My cases</Link></li><li aria-current="page">{reference}</li>
        </ol></nav>
      </div>
      <CaseView initial={toCaseData(found)} freeCall={freeCallNumber()} />
      <div className="container stack">
        <ConsumerSettlementPanel
          reference={reference}
          initialStatus={caseDetail?.case?.status ?? found.status}
          initialOffers={caseDetail?.case?.offers ?? []}
        />
        {found.status.startsWith("CLOSED") || found.status.startsWith("RESOLVED") ? (
          <SatisfactionSurveyPanel />
        ) : (
          <AddEvidence reference={reference} existing={found.evidence.length} />
        )}
      </div>
    </>
  );
}
