"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { TextAreaField } from "@/components/ui/Field";

export interface SettlementOfferItem {
  id: string;
  offerType: string;
  refundAmount?: number | string | null;
  termsDescription: string;
  status: string;
  expiresAt?: string | null;
  createdAt: string;
}

const OFFER_LABEL: Record<string, string> = {
  FULL_REFUND: "Full refund",
  PARTIAL_REFUND: "Partial refund",
  REPLACEMENT: "Replacement",
  REPAIR: "Repair",
  OTHER: "Other settlement",
};

const OFFER_TONE: Record<string, "warn" | "ok" | "bad" | "grey"> = {
  PENDING: "warn",
  ACCEPTED: "ok",
  REJECTED: "bad",
  EXPIRED: "grey",
};

const ESCALATABLE = new Set(["SUBMITTED_TO_BUSINESS", "BUSINESS_OFFER_PENDING"]);

export function ConsumerSettlementPanel({
  reference,
  initialStatus,
  initialOffers,
}: {
  reference: string;
  initialStatus: string;
  initialOffers: SettlementOfferItem[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [offers, setOffers] = useState<SettlementOfferItem[]>(initialOffers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [escalating, setEscalating] = useState(false);

  const refresh = async () => {
    const res = await apiGet<{ case: { status: string; offers?: SettlementOfferItem[] } }>(`/api/cases/${encodeURIComponent(reference)}`);
    if (res.ok && res.data?.case) {
      setStatus(res.data.case.status);
      setOffers(res.data.case.offers ?? []);
    }
    router.refresh();
  };

  const acceptOffer = async (offerId: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await apiPost(`/api/cases/${encodeURIComponent(reference)}/offers/${encodeURIComponent(offerId)}/accept`, {});
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice("Settlement offer accepted. Your complaint is now resolved.");
    await refresh();
  };

  const rejectOffer = async (e: FormEvent<HTMLFormElement>, offerId: string) => {
    e.preventDefault();
    if (busy) return;
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await apiPost(`/api/cases/${encodeURIComponent(reference)}/offers/${encodeURIComponent(offerId)}/reject`, {
      reason: reason || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setRejectingId(null);
    setNotice("Settlement offer rejected.");
    await refresh();
  };

  const escalate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await apiPost(`/api/cases/${encodeURIComponent(reference)}/escalate`, {
      reason: reason || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEscalating(false);
    setNotice("Complaint escalated to the government trade office.");
    await refresh();
  };

  return (
    <div className="card stack">
      <h2>Settlement offers</h2>
      {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}

      {offers.length === 0 ? (
        <p className="muted mb-0">No settlement offers have been made yet.</p>
      ) : (
        <ul className="picked">
          {offers.map(o => (
            <li key={o.id} className="picked__row" style={{ flexDirection: "column", alignItems: "stretch", gap: "var(--s2)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--s2)", flexWrap: "wrap" }}>
                <b>
                  {OFFER_LABEL[o.offerType] ?? o.offerType}
                  {o.refundAmount != null && Number(o.refundAmount) > 0 ? ` · ${Number(o.refundAmount).toLocaleString("en")} ETB` : ""}
                </b>
                <StatusPill tone={OFFER_TONE[o.status] ?? "grey"}>{o.status}</StatusPill>
              </div>
              <p className="mb-0">{o.termsDescription}</p>
              <small className="muted">
                Proposed {niceDate(o.createdAt, true)}
                {o.expiresAt ? ` · Expires ${niceDate(o.expiresAt)}` : ""}
              </small>
              {o.status === "PENDING" && (
                <div className="stack">
                  <div className="btn-row">
                    <button type="button" className="btn btn--accent btn--sm" disabled={busy} onClick={() => acceptOffer(o.id)}>
                      {busy ? "Working…" : "Accept offer"}
                    </button>
                    <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => setRejectingId(rejectingId === o.id ? null : o.id)}>
                      Reject offer
                    </button>
                  </div>
                  {rejectingId === o.id && (
                    <form onSubmit={e => rejectOffer(e, o.id)} className="stack">
                      <TextAreaField id={`reject-reason-${o.id}`} label="Reason for rejecting (optional)" name="reason" maxLength={1000} />
                      <div className="btn-row">
                        <button type="submit" className="btn btn--secondary btn--sm" disabled={busy}>Confirm rejection</button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRejectingId(null)} disabled={busy}>Cancel</button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {ESCALATABLE.has(status) && (
        <div className="stack">
          {!escalating ? (
            <div>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => setEscalating(true)} disabled={busy}>
                Escalate to government office
              </button>
            </div>
          ) : (
            <form onSubmit={escalate} className="stack">
              <TextAreaField id="escalate-reason" label="Why are you escalating? (optional)" name="reason" maxLength={1000} />
              <div className="btn-row">
                <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? "Escalating…" : "Confirm escalation"}</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEscalating(false)} disabled={busy}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
