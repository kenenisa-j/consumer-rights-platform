"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

export function StakeholdersWorkspace({ initial }: { initial: { organizations: any[]; referrals: any[] } }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [modal, setModal] = useState<{ kind: "org" } | { kind: "ref" } | { kind: "update"; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<{ organizations: any[]; referrals: any[] }>("/api/government/stakeholders");
    if (res.ok) setData(res.data);
    router.refresh();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modal || busy) return;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setError(null);
    const res =
      modal.kind === "org"
        ? await apiPost("/api/government/stakeholders/organizations", {
            name: s("name"), sector: s("sector"), contactName: s("contactName"), phone: s("phone"), email: s("email") || undefined,
          })
        : modal.kind === "ref"
          ? await apiPost("/api/government/stakeholders/referrals", {
              organizationId: s("organizationId"), reason: s("reason"), documentsSent: s("documentsSent") || undefined, followUpDate: s("followUpDate") || undefined,
            })
          : await apiPatch(`/api/government/stakeholders/referrals/${encodeURIComponent(modal.id)}`, {
              status: s("status"), responseReceived: s("responseReceived") || undefined, finalOutcome: s("finalOutcome") || undefined,
            });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice("Stakeholder record saved.");
    await reload();
  };

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Stakeholders &amp; referrals</h1><p>External regulatory partners and inter-agency referral tracking</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--secondary" onClick={() => { setError(null); setModal({ kind: "org" }); }}>Add stakeholder</button>
          <button type="button" className="btn btn--accent" disabled={data.organizations.length === 0} onClick={() => { setError(null); setModal({ kind: "ref" }); }}>Record referral</button>
        </div>
      </div>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      <div className="card stack">
        <h2>Referrals ({data.referrals.length})</h2>
        {data.referrals.length === 0 ? <p className="muted mb-0">No external referrals recorded yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Receiving organization</th><th>Reason</th><th>Sent</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{data.referrals.map(r => (
              <tr key={r.id}>
                <td><b>{r.organization?.name}</b><small>{r.organization?.sector}</small></td>
                <td>{r.reason}{r.finalOutcome ? <small>Outcome: {r.finalOutcome}</small> : null}</td>
                <td>{niceDate(r.sentAt)}</td>
                <td><StatusPill tone={r.status === "CLOSED" ? "ok" : "warn"}>{r.status}</StatusPill></td>
                <td><button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "update", id: r.id })}>Update response</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card stack">
        <h2>Stakeholder directory ({data.organizations.length})</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Organization</th><th>Sector</th><th>Contact</th><th>Phone</th></tr></thead>
          <tbody>{data.organizations.map(o => (
            <tr key={o.id}><td><b>{o.name}</b></td><td>{o.sector}</td><td>{o.contactName}</td><td>{o.phone}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal?.kind === "org" ? "Add stakeholder organization" : modal?.kind === "ref" ? "Record external referral" : "Update referral response"}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal?.kind === "org" ? (
            <>
              <TextField id="st-org-n" label="Organization name" name="name" required />
              <TextField id="st-org-s" label="Sector" name="sector" required placeholder="e.g. Food & Drug, Standards, Prosecutor" />
              <TextField id="st-org-c" label="Contact person" name="contactName" required />
              <TextField id="st-org-p" label="Phone" name="phone" required />
              <TextField id="st-org-e" label="Email (optional)" name="email" type="email" />
            </>
          ) : modal?.kind === "ref" ? (
            <>
              <SelectField id="st-ref-o" label="Receiving organization" name="organizationId" required options={data.organizations.map(o => ({ value: o.id, label: o.name }))} />
              <TextAreaField id="st-ref-r" label="Referral reason" name="reason" required />
              <TextField id="st-ref-d" label="Documents sent (optional)" name="documentsSent" />
              <TextField id="st-ref-f" label="Follow-up date (optional)" name="followUpDate" type="date" />
            </>
          ) : (
            <>
              <SelectField id="st-up-s" label="Status" name="status" required options={[{ value: "SENT", label: "Sent" }, { value: "RESPONDED", label: "Responded" }, { value: "CLOSED", label: "Closed" }]} />
              <TextAreaField id="st-up-r" label="Response received" name="responseReceived" />
              <TextAreaField id="st-up-o" label="Final outcome" name="finalOutcome" />
            </>
          )}
          <div className="btn-row">
            <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            <button type="button" className="btn btn--secondary" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
