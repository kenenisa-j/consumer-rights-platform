"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { SurveillanceChecklistModal } from "./SurveillanceChecklistModal";

export interface SurveillanceSummary {
  totalActivities: number;
  activeActivities: number;
  totalInspections: number;
  completedInspections: number;
  pendingInspections: number;
  compliantFindings: number;
  violationsIdentified: number;
  correctiveActionsIssued: number;
  overdueCorrectiveActions: number;
  enforcementsRecommended: number;
  enforcementsApproved: number;
}

export interface SurveillanceData {
  report: { summary: SurveillanceSummary; byOffice: { office: string; activities: number; inspections: number }[] };
  activities: any[];
  inspections: any[];
  correctiveActions: any[];
  enforcements: any[];
}

type Tab = "activities" | "inspections" | "corrective" | "enforcement" | "reports";
type ModalState =
  | { kind: "new_activity" }
  | { kind: "new_inspection"; activityId?: string }
  | { kind: "review_inspection"; id: string; approved: boolean }
  | { kind: "new_ca"; inspectionId: string; activityId?: string }
  | { kind: "follow_up"; caId: string }
  | { kind: "verify_ca"; caId: string }
  | { kind: "new_enforcement"; inspectionId?: string; caId?: string }
  | { kind: "decide_enforcement"; id: string; status: "APPROVED" | "REJECTED" }
  | null;

export function SurveillanceWorkspace({ initial }: { initial: SurveillanceData }) {
  const router = useRouter();
  const [data, setData] = useState<SurveillanceData>(initial);
  const [tab, setTab] = useState<Tab>("activities");
  const [search, setSearch] = useState("");
  const [checklistTarget, setChecklistTarget] = useState<{ id: string; label: string } | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const [rep, act, insp, ca, enf] = await Promise.all([
      apiGet<SurveillanceData["report"]>("/api/government/surveillance/reports"),
      apiGet<any[]>("/api/government/surveillance/activities"),
      apiGet<any[]>("/api/government/surveillance/inspections"),
      apiGet<any[]>("/api/government/surveillance/corrective-actions"),
      apiGet<any[]>("/api/government/surveillance/enforcements"),
    ]);
    if (rep.ok && act.ok && insp.ok && ca.ok && enf.ok) {
      setData({ report: rep.data, activities: act.data, inspections: insp.data, correctiveActions: ca.data, enforcements: enf.data });
    }
    router.refresh();
  };

  const submitModal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modal || busy) return;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setError(null);
    let res: { ok: boolean; error?: string } = { ok: false, error: "Unsupported action." };

    if (modal.kind === "new_activity") {
      res = await apiPost("/api/government/surveillance/activities", {
        title: s("title"), sector: s("sector"), location: s("location"), scheduledDate: s("scheduledDate"), notes: s("notes") || undefined,
      });
    } else if (modal.kind === "new_inspection") {
      res = await apiPost("/api/government/surveillance/inspections", {
        surveillanceActivityId: modal.activityId || undefined,
        inspectionDate: s("inspectionDate"),
        locationName: s("locationName"),
        inspectionType: s("inspectionType"),
        unregisteredBusinessName: s("unregisteredBusinessName") || undefined,
        businessOwnerName: s("businessOwnerName") || undefined,
        tinNumber: s("tinNumber") || undefined,
        businessSector: s("businessSector") || undefined,
        summary: s("summary"),
      });
    } else if (modal.kind === "review_inspection") {
      res = await apiPost(`/api/government/surveillance/inspections/${encodeURIComponent(modal.id)}/review`, {
        approved: modal.approved, remarks: s("remarks") || undefined,
      });
    } else if (modal.kind === "new_ca") {
      res = await apiPost("/api/government/surveillance/corrective-actions", {
        inspectionId: modal.inspectionId, surveillanceActivityId: modal.activityId || undefined, requiredAction: s("requiredAction"), deadline: s("deadline"),
      });
    } else if (modal.kind === "follow_up") {
      res = await apiPost(`/api/government/surveillance/corrective-actions/${encodeURIComponent(modal.caId)}/follow-up`, {
        outcome: s("outcome"), notes: s("notes"),
      });
    } else if (modal.kind === "verify_ca") {
      res = await apiPatch(`/api/government/surveillance/corrective-actions/${encodeURIComponent(modal.caId)}`, {
        status: s("status"), verificationNotes: s("verificationNotes") || undefined, businessResponse: s("businessResponse") || undefined,
      });
    } else if (modal.kind === "new_enforcement") {
      res = await apiPost("/api/government/surveillance/enforcements", {
        inspectionId: modal.inspectionId || undefined, correctiveActionId: modal.caId || undefined,
        actionType: s("actionType"), statutoryBasis: s("statutoryBasis") || undefined, details: s("details"),
      });
    } else if (modal.kind === "decide_enforcement") {
      res = await apiPost(`/api/government/surveillance/enforcements/${encodeURIComponent(modal.id)}/decide`, {
        status: modal.status, decisionNotes: s("decisionNotes") || undefined,
      });
    }

    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Action failed.");
      return;
    }
    setModal(null);
    setNotice("Market surveillance record updated.");
    await reload();
  };

  const sum = data.report.summary;
  const q = search.toLowerCase();

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Market surveillance</h1><p>Proactive inspections, Form-01 checklists, corrective actions and enforcement</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--accent" onClick={() => { setError(null); setModal({ kind: "new_activity" }); }}>New activity</button>
          <button type="button" className="btn btn--secondary" onClick={() => { setError(null); setModal({ kind: "new_inspection" }); }}>Record inspection</button>
        </div>
      </div>

      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}

      <div className="tiles">
        <div className="tile"><b>{sum.totalActivities}</b><span>Activities</span></div>
        <div className="tile"><b>{sum.pendingInspections}</b><span>Pending inspections</span></div>
        <div className="tile"><b>{sum.violationsIdentified}</b><span>Violations</span></div>
        <div className={`tile${sum.overdueCorrectiveActions ? " tile--alert" : ""}`}><b>{sum.overdueCorrectiveActions}</b><span>Overdue actions</span></div>
      </div>

      <div className="btn-row" role="tablist" aria-label="Surveillance sections">
        {(["activities", "inspections", "corrective", "enforcement", "reports"] as const).map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`btn btn--sm ${tab === t ? "btn--accent" : "btn--secondary"}`} onClick={() => setTab(t)}>
            {t === "activities" ? `Activities (${data.activities.length})` : t === "inspections" ? `Inspections (${data.inspections.length})` : t === "corrective" ? `Corrective (${data.correctiveActions.length})` : t === "enforcement" ? `Enforcement (${data.enforcements.length})` : "Reports"}
          </button>
        ))}
        <input className="input" style={{ maxWidth: 260 }} placeholder="Filter by business, location…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {tab === "activities" && (
        <div className="table-wrap"><table className="table table--stack">
          <thead><tr><th>Ref &amp; Title</th><th>Sector &amp; Location</th><th>Scheduled</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{data.activities.filter(a => !q || `${a.title} ${a.location} ${a.sector}`.toLowerCase().includes(q)).map(a => (
            <tr key={a.id}>
              <td><b>{a.referenceNumber}</b><small>{a.title}</small></td>
              <td>{a.sector}<small>{a.location}</small></td>
              <td>{niceDate(a.scheduledDate)}<small>{a.office?.nameEn}</small></td>
              <td><StatusPill tone={a.status === "COMPLETED" ? "ok" : "info"}>{a.status}</StatusPill></td>
              <td><button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "new_inspection", activityId: a.id })}>Add inspection</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      {tab === "inspections" && (
        <div className="table-wrap"><table className="table table--stack">
          <thead><tr><th>Business / Location</th><th>Type &amp; Source</th><th>Findings</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{data.inspections.filter(i => !q || `${i.locationName} ${i.unregisteredBusinessName ?? ""} ${i.merchant?.tradeName ?? ""}`.toLowerCase().includes(q)).map(i => {
            const biz = i.merchant?.tradeName || i.unregisteredBusinessName || i.locationName;
            return (
              <tr key={i.id}>
                <td><b>{biz}</b><small>{i.locationName}{i.tinNumber ? ` · TIN ${i.tinNumber}` : ""}</small></td>
                <td>{i.inspectionType}<small>{i.anonymousReport ? `From Tip ${i.anonymousReport.referenceNumber}` : i.surveillanceActivity ? i.surveillanceActivity.referenceNumber : "Standalone"}</small></td>
                <td>{i.findings?.length ?? 0} criteria{i.overallResult ? <small>{i.overallResult}</small> : null}</td>
                <td><StatusPill tone={i.status === "APPROVED" ? "ok" : i.status === "RETURNED" ? "bad" : "warn"}>{i.status}</StatusPill></td>
                <td><div className="btn-row">
                  <button type="button" className="btn btn--sm btn--secondary" onClick={() => setChecklistTarget({ id: i.id, label: biz })}>Form-01</button>
                  {i.status === "SUBMITTED" && (
                    <>
                      <button type="button" className="btn btn--sm btn--accent" onClick={() => setModal({ kind: "review_inspection", id: i.id, approved: true })}>Approve</button>
                      <button type="button" className="btn btn--sm btn--ghost" onClick={() => setModal({ kind: "review_inspection", id: i.id, approved: false })}>Return</button>
                    </>
                  )}
                  <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "new_ca", inspectionId: i.id, activityId: i.surveillanceActivityId })}>Corrective action</button>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setModal({ kind: "new_enforcement", inspectionId: i.id })}>Enforcement</button>
                </div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}

      {tab === "corrective" && (
        <div className="table-wrap"><table className="table table--stack">
          <thead><tr><th>Required action</th><th>Deadline</th><th>Follow-ups</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{data.correctiveActions.map(ca => (
            <tr key={ca.id}>
              <td><b>{ca.requiredAction}</b><small>{ca.merchant?.tradeName || ca.inspection?.unregisteredBusinessName || ca.inspection?.locationName || "—"}</small></td>
              <td>{niceDate(ca.deadline)}</td>
              <td>{ca.followUps?.length ?? 0}</td>
              <td><StatusPill tone={ca.status === "COMPLIED" || ca.status === "CLOSED" ? "ok" : "warn"}>{ca.status}</StatusPill></td>
              <td><div className="btn-row">
                <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "follow_up", caId: ca.id })}>Follow-up</button>
                <button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "verify_ca", caId: ca.id })}>Verify / Close</button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setModal({ kind: "new_enforcement", caId: ca.id })}>Escalate</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      {tab === "enforcement" && (
        <div className="table-wrap"><table className="table table--stack">
          <thead><tr><th>Action type</th><th>Details</th><th>Recommended by</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{data.enforcements.map(ef => (
            <tr key={ef.id}>
              <td><b>{ef.actionType}</b><small>{ef.statutoryBasis || "—"}</small></td>
              <td>{ef.details}</td>
              <td>{ef.recommendedBy?.fullName || "—"}</td>
              <td><StatusPill tone={ef.status === "APPROVED" || ef.status === "EXECUTED" ? "ok" : ef.status === "REJECTED" ? "bad" : "warn"}>{ef.status}</StatusPill></td>
              <td>{ef.status === "RECOMMENDED" && (
                <div className="btn-row">
                  <button type="button" className="btn btn--sm btn--accent" onClick={() => setModal({ kind: "decide_enforcement", id: ef.id, status: "APPROVED" })}>Approve</button>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setModal({ kind: "decide_enforcement", id: ef.id, status: "REJECTED" })}>Reject</button>
                </div>
              )}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      {tab === "reports" && (
        <div className="card stack">
          <h2>Surveillance report (live database totals)</h2>
          <p className="mb-0">Activities: <b>{sum.totalActivities}</b> ({sum.activeActivities} active) · Inspections: <b>{sum.totalInspections}</b> ({sum.completedInspections} approved/closed) · Compliant items: <b>{sum.compliantFindings}</b> · Violations: <b>{sum.violationsIdentified}</b> · Corrective actions: <b>{sum.correctiveActionsIssued}</b> ({sum.overdueCorrectiveActions} overdue) · Enforcements: <b>{sum.enforcementsRecommended}</b> ({sum.enforcementsApproved} approved)</p>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Office</th><th>Activities</th><th>Inspections</th></tr></thead>
            <tbody>{data.report.byOffice.map(r => <tr key={r.office}><td>{r.office}</td><td>{r.activities}</td><td>{r.inspections}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}

      <SurveillanceChecklistModal
        inspectionId={checklistTarget?.id ?? null}
        businessLabel={checklistTarget?.label ?? ""}
        onClose={() => setChecklistTarget(null)}
        onSaved={reload}
      />

      <Dialog open={modal !== null} onClose={() => setModal(null)} title="Market surveillance action">
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        {modal && (
          <form onSubmit={submitModal} className="stack">
            {modal.kind === "new_activity" && (
              <>
                <TextField id="ms-act-title" label="Activity title" name="title" required maxLength={200} />
                <TextField id="ms-act-sector" label="Target sector" name="sector" required maxLength={120} placeholder="e.g. Food & Grain, Electronics" />
                <TextField id="ms-act-loc" label="Location / market" name="location" required maxLength={200} />
                <TextField id="ms-act-date" label="Scheduled date" name="scheduledDate" type="date" required />
                <TextAreaField id="ms-act-notes" label="Notes (optional)" name="notes" maxLength={1000} />
              </>
            )}
            {modal.kind === "new_inspection" && (
              <>
                <TextField id="ms-in-date" label="Inspection date" name="inspectionDate" type="date" required />
                <TextField id="ms-in-type" label="Inspection type" name="inspectionType" required defaultValue="Routine Market Surveillance" />
                <TextField id="ms-in-loc" label="Location / market" name="locationName" required />
                <TextField id="ms-in-biz" label="Business name" name="unregisteredBusinessName" required />
                <TextField id="ms-in-own" label="Owner / responsible person" name="businessOwnerName" />
                <TextField id="ms-in-tin" label="TIN (optional)" name="tinNumber" />
                <TextField id="ms-in-sec" label="Business sector" name="businessSector" />
                <TextAreaField id="ms-in-sum" label="Summary" name="summary" required maxLength={1000} />
              </>
            )}
            {modal.kind === "review_inspection" && <TextAreaField id="ms-rev-rem" label="Supervisor remarks" name="remarks" maxLength={1000} />}
            {modal.kind === "new_ca" && (
              <>
                <TextAreaField id="ms-ca-act" label="Required corrective action" name="requiredAction" required maxLength={1000} />
                <TextField id="ms-ca-dl" label="Deadline" name="deadline" type="date" required />
              </>
            )}
            {modal.kind === "follow_up" && (
              <>
                <TextField id="ms-fu-out" label="Follow-up outcome" name="outcome" required placeholder="e.g. Complied, Partially complied, Non-compliant" />
                <TextAreaField id="ms-fu-notes" label="Verification notes" name="notes" required maxLength={1000} />
              </>
            )}
            {modal.kind === "verify_ca" && (
              <>
                <SelectField id="ms-v-st" label="Status" name="status" required options={[{ value: "COMPLIED", label: "Complied" }, { value: "IN_PROGRESS", label: "In progress" }, { value: "ESCALATED", label: "Escalated" }, { value: "CLOSED", label: "Closed" }]} />
                <TextAreaField id="ms-v-resp" label="Business response (optional)" name="businessResponse" maxLength={1000} />
                <TextAreaField id="ms-v-notes" label="Verification notes" name="verificationNotes" maxLength={1000} />
              </>
            )}
            {modal.kind === "new_enforcement" && (
              <>
                <TextField id="ms-enf-type" label="Enforcement action type" name="actionType" required placeholder="e.g. Administrative warning, Temporary seal, Prosecutor referral" />
                <TextField id="ms-enf-basis" label="Statutory basis (optional)" name="statutoryBasis" />
                <TextAreaField id="ms-enf-det" label="Details" name="details" required maxLength={2000} />
              </>
            )}
            {modal.kind === "decide_enforcement" && <TextAreaField id="ms-enf-dec" label="Decision notes" name="decisionNotes" maxLength={1000} />}
            <div className="btn-row">
              <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? "Saving…" : "Confirm"}</button>
              <button type="button" className="btn btn--secondary" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
