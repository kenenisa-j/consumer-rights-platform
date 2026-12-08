"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiPost } from "@/lib/api";
import { Alert } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

type ModalKind = "triage" | "decision" | "close" | "reopen" | null;

export function GovCaseActions({ reference, status }: { reference: string; status: string }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalKind>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isClosed = status.startsWith("CLOSED") || status.startsWith("RESOLVED") || status === "COURT_REFERRAL_ISSUED";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modal || busy) return;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setError(null);
    let res: { ok: boolean; error?: string } = { ok: false, error: "Action failed." };

    if (modal === "triage") {
      res = await apiPost(`/api/government/cases/${encodeURIComponent(reference)}/triage`, {
        decision: s("decision"),
        notes: s("notes") || undefined,
      });
    } else if (modal === "decision") {
      res = await apiPost(`/api/government/cases/${encodeURIComponent(reference)}/decision`, {
        outcome: s("outcome"),
        statusTarget: s("statusTarget"),
        reasoning: s("reasoning"),
        remedyInstruction: s("remedyInstruction") || undefined,
        correctiveAction: s("correctiveAction") || undefined,
      });
    } else if (modal === "close") {
      res = await apiPost(`/api/government/cases/${encodeURIComponent(reference)}/close`, {
        closureReason: s("closureReason"),
        closureNotes: s("closureNotes"),
      });
    } else if (modal === "reopen") {
      res = await apiPost(`/api/government/cases/${encodeURIComponent(reference)}/reopen`, {
        reopenReason: s("reopenReason"),
      });
    }

    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Action failed.");
      return;
    }
    setModal(null);
    setNotice("Case workflow updated.");
    router.refresh();
  };

  return (
    <div className="card card--flat stack">
      <h2 style={{ fontSize: "1.05rem" }}>Officer actions</h2>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      <div className="btn-row">
        {!isClosed && (
          <>
            <button type="button" className="btn btn--sm btn--secondary" onClick={() => { setError(null); setModal("triage"); }}>Triage</button>
            <button type="button" className="btn btn--sm btn--accent" onClick={() => { setError(null); setModal("decision"); }}>Issue decision</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => { setError(null); setModal("close"); }}>Close case</button>
          </>
        )}
        {isClosed && (
          <button type="button" className="btn btn--sm btn--secondary" onClick={() => { setError(null); setModal("reopen"); }}>Reopen case</button>
        )}
      </div>

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={`Case ${reference} · ${modal ?? ""}`}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal === "triage" && (
            <>
              <SelectField id="gc-tr-dec" label="Triage decision" name="decision" required options={[{ value: "ACCEPT", label: "Accept for handling" }, { value: "REQUEST_INFO", label: "Request more information" }, { value: "OUTSIDE_JURISDICTION", label: "Outside jurisdiction" }]} />
              <TextAreaField id="gc-tr-notes" label="Notes" name="notes" maxLength={1000} />
            </>
          )}
          {modal === "decision" && (
            <>
              <SelectField id="gc-dec-out" label="Outcome" name="outcome" required options={[{ value: "SUBSTANTIATED", label: "Substantiated" }, { value: "PARTIALLY_SUBSTANTIATED", label: "Partially substantiated" }, { value: "NOT_SUBSTANTIATED", label: "Not substantiated" }, { value: "REFERRAL_REQUIRED", label: "Referral required" }]} />
              <SelectField id="gc-dec-st" label="Target status" name="statusTarget" required options={[{ value: "RESOLVED_ADMINISTRATIVE_ORDER", label: "Resolved by administrative order" }, { value: "RESOLVED_MUTUALLY", label: "Resolved mutually" }, { value: "CONCILIATION_SCHEDULED", label: "Schedule conciliation" }, { value: "COURT_REFERRAL_ISSUED", label: "Refer to court / authority" }]} />
              <TextAreaField id="gc-dec-rsn" label="Reasoning" name="reasoning" required maxLength={2000} />
              <TextField id="gc-dec-rem" label="Remedy instruction (optional)" name="remedyInstruction" maxLength={1000} />
              <TextField id="gc-dec-ca" label="Corrective action (optional)" name="correctiveAction" maxLength={1000} />
            </>
          )}
          {modal === "close" && (
            <>
              <SelectField id="gc-cl-rsn" label="Closure reason" name="closureReason" required options={[{ value: "RESOLVED_COMPLIANCE_CONFIRMED", label: "Resolved — compliance confirmed" }, { value: "RESOLVED_MUTUAL_AGREEMENT", label: "Resolved — mutual agreement" }, { value: "REFERRED_TO_COURT", label: "Referred to court" }, { value: "OUTSIDE_JURISDICTION", label: "Outside jurisdiction" }, { value: "WITHDRAWN_BY_CONSUMER", label: "Withdrawn by consumer" }]} />
              <TextAreaField id="gc-cl-notes" label="Closure notes" name="closureNotes" required maxLength={1000} />
            </>
          )}
          {modal === "reopen" && (
            <TextAreaField id="gc-re-rsn" label="Reason for reopening" name="reopenReason" required maxLength={1000} />
          )}
          <div className="btn-row">
            <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? "Saving…" : "Confirm"}</button>
            <button type="button" className="btn btn--secondary" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
