"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { GovLevel } from "@/types/gov";
import { apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

export interface OfficeTip {
  reference: string;
  kind: string;
  place: string;
  business: string | null;
  product: string | null;
  text: string;
  status: string;
  receivedAt: string;
  subcity: string | null;
  woreda: string | null;
  office: string;
  contact: { name: string; phone: string | null } | null;
}

const STATUS: Record<string, string> = {
  received: "Received",
  under_review: "Under review",
  follow_up_planned: "Follow-up planned",
  converted_to_case: "Became a case",
  closed_action_taken: "Closed, action taken",
  closed_no_action: "Closed, no action",
};

type ActionKind = "visit" | "inspect" | "forward" | "convert" | "close";
const CLOSED = new Set(["closed_action_taken", "closed_no_action", "converted_to_case"]);

export function TipsBoard({ level, initialTips }: { level: GovLevel; initialTips: OfficeTip[] }) {
  const router = useRouter();
  const [tips, setTips] = useState<OfficeTip[]>(initialTips);
  const [modal, setModal] = useState<{ tip: OfficeTip; action: ActionKind } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; caseRef?: string } | null>(null);

  const fresh = tips.filter(t => t.status === "received").length;
  const close = () => {
    setModal(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modal || busy) return;
    const { tip, action } = modal;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setError(null);

    let path = "";
    let body: Record<string, unknown> = {};
    if (action === "visit") {
      path = `/api/government/tips/${encodeURIComponent(tip.reference)}/visit`;
      body = { scheduledDate: s("scheduledDate"), assignedOfficer: s("assignedOfficer"), notes: s("notes") };
    } else if (action === "inspect") {
      path = `/api/government/surveillance/inspections`;
      body = {
        tipReference: tip.reference,
        inspectionDate: s("inspectionDate"),
        locationName: tip.place,
        inspectionType: "Tip-Triggered Inspection",
        unregisteredBusinessName: tip.business || undefined,
        summary: s("notes"),
      };
    } else if (action === "forward") {
      path = `/api/government/tips/${encodeURIComponent(tip.reference)}/forward`;
      body = { woredaCode: s("woredaCode") || undefined, notes: s("notes") || undefined };
    } else if (action === "convert") {
      path = `/api/government/tips/${encodeURIComponent(tip.reference)}/convert-to-case`;
      body = { notes: s("notes") || undefined };
    } else {
      path = `/api/government/tips/${encodeURIComponent(tip.reference)}/close`;
      body = { result: s("result"), notes: s("notes") || undefined };
    }

    const res = await apiPost<{ status?: string; caseReference?: string; message?: string }>(path, body);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    const nextStatus =
      action === "visit" || action === "inspect"
        ? "follow_up_planned"
        : action === "forward"
          ? "under_review"
          : action === "convert"
            ? "converted_to_case"
            : s("result");

    setTips(prev => prev.map(t => (t.reference === tip.reference ? { ...t, status: nextStatus } : t)));
    setNotice({
      text: res.data.message || `Updated ${tip.reference}.`,
      caseRef: res.data.caseReference,
    });
    close();
    router.refresh();
  };

  return (
    <div className="stack">
      {notice && (
        <Alert tone="ok" icon="check" role="status" title={notice.text}>
          {notice.caseRef ? (
            <>
              {" "}
              Created case <Link href={`/${level}/cases/${notice.caseRef}`}>{notice.caseRef}</Link>.
            </>
          ) : null}
        </Alert>
      )}
      <div className="tiles">
        <div className={`tile${fresh ? " tile--alert" : ""}`}><b>{fresh}</b><span>New</span></div>
        <div className="tile"><b>{tips.length}</b><span>In all</span></div>
        <div className="tile"><b>{tips.filter(t => t.contact === null).length}</b><span>Anonymous</span></div>
      </div>
      {tips.length === 0 ? (
        <div className="card center"><p className="mb-0">No tips have been sent to your office yet.</p></div>
      ) : (
        <div className="table-wrap">
          <table className="table table--stack">
            <caption className="visually-hidden">Tips</caption>
            <thead>
              <tr>
                <th scope="col">Tip</th>
                <th scope="col">Where</th>
                <th scope="col">Received</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tips.map(t => (
                <tr key={t.reference}>
                  <td>
                    <b>{t.reference}</b>
                    <small>{t.kind}{t.business ? ` · ${t.business}` : ""}{t.product ? ` · ${t.product}` : ""}</small>
                    <small>{t.text}</small>
                  </td>
                  <td data-label="Where">
                    {t.place}
                    {t.subcity ? <small>{t.subcity.replace(/-/g, " ").toLowerCase()}{t.woreda ? `, Woreda ${Number(t.woreda)}` : ""}</small> : null}
                  </td>
                  <td data-label="Received">
                    {niceDate(t.receivedAt)}
                    {t.contact ? <small>Contact: {t.contact.name}{t.contact.phone ? `, ${t.contact.phone}` : ""}</small> : <small>Anonymous</small>}
                  </td>
                  <td data-label="Status">
                    <span className={`status${t.status === "received" ? " status--warn" : ""}`}>{STATUS[t.status] ?? t.status}</span>
                  </td>
                  <td data-label="Actions">
                    {CLOSED.has(t.status) ? (
                      <span className="small muted">Completed</span>
                    ) : (
                      <div className="btn-row">
                        <button type="button" className="btn btn--sm btn--accent" onClick={() => setModal({ tip: t, action: "inspect" })}>Create inspection</button>
                        <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ tip: t, action: "visit" })}>Plan visit</button>
                        {level !== "woreda" && (
                          <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ tip: t, action: "forward" })}>Forward</button>
                        )}
                        <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ tip: t, action: "convert" })}>Convert to case</button>
                        <button type="button" className="btn btn--sm btn--ghost" onClick={() => setModal({ tip: t, action: "close" })}>Close</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={modal !== null}
        onClose={close}
        title={
          modal?.action === "visit"
            ? `Plan inspection visit · ${modal.tip.reference}`
            : modal?.action === "inspect"
              ? `Create standalone inspection · ${modal.tip.reference}`
              : modal?.action === "forward"
              ? `Forward tip to Woreda · ${modal.tip.reference}`
              : modal?.action === "convert"
                ? `Convert tip to formal case · ${modal.tip.reference}`
                : `Close tip · ${modal?.tip.reference ?? ""}`
        }
      >
        {modal && (
          <form onSubmit={handleSubmit} className="stack">
            {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
            {modal.action === "visit" && (
              <>
                <TextField id="tip-visit-date" label="Scheduled date" name="scheduledDate" type="date" required />
                <TextField id="tip-visit-officer" label="Assigned officer" name="assignedOfficer" required maxLength={100} placeholder="Officer name" />
                <TextAreaField id="tip-visit-notes" label="Visit notes" name="notes" required minLength={5} maxLength={400} placeholder="Inspection scope and location details" />
              </>
            )}
            {modal.action === "inspect" && (
              <>
                <TextField id="tip-insp-date" label="Inspection date" name="inspectionDate" type="date" required />
                <TextAreaField id="tip-insp-notes" label="Inspection summary" name="notes" required minLength={5} maxLength={1000} placeholder="Scope of inspection based on this tip" />
              </>
            )}
            {modal.action === "forward" && (
              <>
                <TextField id="tip-forward-woreda" label="Target Woreda code" name="woredaCode" required maxLength={20} placeholder="e.g. 07" />
                <TextAreaField id="tip-forward-notes" label="Forwarding notes" name="notes" maxLength={400} placeholder="Optional instructions for the Woreda office" />
              </>
            )}
            {modal.action === "convert" && (
              <TextAreaField id="tip-convert-notes" label="Conversion notes" name="notes" maxLength={1000} placeholder="Why this tip is being converted into an official case" />
            )}
            {modal.action === "close" && (
              <>
                <SelectField
                  id="tip-close-result"
                  label="Outcome"
                  name="result"
                  required
                  options={[
                    { value: "closed_action_taken", label: "Closed — action taken" },
                    { value: "closed_no_action", label: "Closed — no action needed" },
                  ]}
                />
                <TextAreaField id="tip-close-notes" label="Closure notes" name="notes" maxLength={400} placeholder="Summary of findings or reason for closing" />
              </>
            )}
            <div className="btn-row">
              <button type="submit" className="btn btn--accent" disabled={busy}>
                {busy ? "Saving…" : "Confirm"}
              </button>
              <button type="button" className="btn btn--secondary" onClick={close} disabled={busy}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
