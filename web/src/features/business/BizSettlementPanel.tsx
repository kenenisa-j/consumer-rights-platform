"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import type { SettlementOfferItem } from "@/features/cases/ConsumerSettlementPanel";

const OFFER_TYPES = [
  { value: "FULL_REFUND", label: "Full refund" },
  { value: "PARTIAL_REFUND", label: "Partial refund" },
  { value: "REPLACEMENT", label: "Replacement" },
  { value: "REPAIR", label: "Repair" },
  { value: "OTHER", label: "Other settlement" },
];

const CAN_OFFER = new Set(["SUBMITTED_TO_BUSINESS", "BUSINESS_OFFER_PENDING"]);
const GOV_ACTIVE = new Set(["UNDER_INITIAL_REVIEW", "OFFICER_ASSIGNED", "INSPECTION_PENDING", "INSPECTION_ACTIVE"]);

export function BizSettlementPanel({
  reference,
  initialStatus,
  disputedAmount,
  initialOffers,
}: {
  reference: string;
  initialStatus: string;
  disputedAmount: number;
  initialOffers: SettlementOfferItem[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [offers, setOffers] = useState<SettlementOfferItem[]>(initialOffers);
  const [offerType, setOfferType] = useState("FULL_REFUND");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const needsAmount = offerType === "FULL_REFUND" || offerType === "PARTIAL_REFUND";

  const refresh = async () => {
    const res = await apiGet<{ complaint: { status: string; offers?: SettlementOfferItem[] } }>(`/api/business/cases/${encodeURIComponent(reference)}`);
    if (res.ok && res.data?.complaint) {
      setStatus(res.data.complaint.status);
      setOffers(res.data.complaint.offers ?? []);
    }
    router.refresh();
  };

  const submitOffer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const d = new FormData(e.currentTarget);
    const termsDescription = String(d.get("termsDescription") ?? "").trim();
    const rawAmount = String(d.get("refundAmount") ?? "").trim();
    const rawDays = String(d.get("expiresInDays") ?? "").trim();

    if (needsAmount) {
      const amt = Number(rawAmount);
      if (!Number.isFinite(amt) || amt <= 0 || amt > disputedAmount) {
        setError(`Enter a refund amount between 1 and ${disputedAmount.toLocaleString("en")} ETB.`);
        return;
      }
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await apiPost(`/api/business/cases/${encodeURIComponent(reference)}/offer`, {
      offerType,
      ...(needsAmount ? { refundAmount: Number(rawAmount) } : {}),
      termsDescription,
      ...(rawDays ? { expiresInDays: Number(rawDays) } : {}),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice("Settlement offer sent to the consumer.");
    e.currentTarget.reset();
    await refresh();
  };

  const submitInvestigationResponse = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const statement = String(new FormData(e.currentTarget).get("statement") ?? "").trim();
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await apiPost(`/api/business/cases/${encodeURIComponent(reference)}/investigation-response`, { statement });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice("Investigation response submitted to the trade office.");
    e.currentTarget.reset();
    await refresh();
  };

  return (
    <div className="card stack">
      <h2>Settlement &amp; official responses</h2>
      {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}

      {offers.length > 0 && (
        <ul className="picked">
          {offers.map(o => (
            <li key={o.id} className="picked__row" style={{ flexDirection: "column", alignItems: "stretch", gap: "var(--s1)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <b>{o.offerType}{o.refundAmount != null && Number(o.refundAmount) > 0 ? ` · ${Number(o.refundAmount).toLocaleString("en")} ETB` : ""}</b>
                <StatusPill tone={o.status === "ACCEPTED" ? "ok" : o.status === "REJECTED" ? "bad" : o.status === "PENDING" ? "warn" : "grey"}>{o.status}</StatusPill>
              </div>
              <p className="mb-0">{o.termsDescription}</p>
              <small className="muted">Sent {niceDate(o.createdAt, true)}</small>
            </li>
          ))}
        </ul>
      )}

      {CAN_OFFER.has(status) && (
        <form onSubmit={submitOffer} className="stack">
          <h3>Propose a settlement offer</h3>
          <SelectField
            id="biz-offer-type"
            label="Offer type"
            name="offerType"
            value={offerType}
            onChange={e => setOfferType(e.target.value)}
            options={OFFER_TYPES}
          />
          {needsAmount && (
            <TextField
              id="biz-refund-amount"
              label={`Refund amount (ETB, max ${disputedAmount.toLocaleString("en")})`}
              name="refundAmount"
              type="number"
              min={1}
              max={disputedAmount}
              step="0.01"
              required
            />
          )}
          <TextAreaField id="biz-offer-terms" label="Terms and details" name="termsDescription" required maxLength={2000} placeholder="Explain how and when the remedy will be provided" />
          <TextField id="biz-offer-days" label="Valid for (days, optional)" name="expiresInDays" type="number" min={1} max={30} />
          <button type="submit" className="btn btn--accent" disabled={busy}>
            {busy ? "Sending…" : "Send settlement offer"}
          </button>
        </form>
      )}

      {GOV_ACTIVE.has(status) && (
        <form onSubmit={submitInvestigationResponse} className="stack">
          <h3>Submit response to trade office investigation</h3>
          <TextAreaField id="biz-inv-statement" label="Official statement" name="statement" required minLength={5} maxLength={3000} placeholder="Provide your business response for the inspecting officer" />
          <button type="submit" className="btn btn--accent" disabled={busy}>
            {busy ? "Submitting…" : "Submit investigation response"}
          </button>
        </form>
      )}

      {!CAN_OFFER.has(status) && !GOV_ACTIVE.has(status) && offers.length === 0 && (
        <p className="muted mb-0">No settlement or investigation actions are open in the current status.</p>
      )}
    </div>
  );
}
