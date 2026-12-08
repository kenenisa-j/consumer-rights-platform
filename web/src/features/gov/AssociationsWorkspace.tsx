"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { TextAreaField, TextField } from "@/components/ui/Field";

export function AssociationsWorkspace({ initial }: { initial: any[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [modal, setModal] = useState<{ kind: "new" } | { kind: "activity"; assocId: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<any[]>("/api/government/associations");
    if (res.ok) setItems(res.data);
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
      modal.kind === "new"
        ? await apiPost("/api/government/associations", {
            name: s("name"),
            registrationNo: s("registrationNo") || undefined,
            contactPerson: s("contactPerson"),
            contactPhone: s("contactPhone"),
            address: s("address"),
            memberCount: Number(s("memberCount") || 0),
          })
        : await apiPost(`/api/government/associations/${encodeURIComponent(modal.assocId)}/activities`, {
            kind: s("kind"),
            title: s("title"),
            details: s("details"),
            supportRequest: s("supportRequest") || undefined,
            officerFeedback: s("officerFeedback") || undefined,
            activityDate: s("activityDate"),
          });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice("Consumer association record saved.");
    await reload();
  };

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Consumer associations</h1><p>Register associations, track activities, support requests and officer feedback</p></div>
        <button type="button" className="btn btn--accent" onClick={() => { setError(null); setModal({ kind: "new" }); }}>Register association</button>
      </div>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      {items.length === 0 ? (
        <div className="card center"><p className="mb-0">No consumer associations registered in your office yet.</p></div>
      ) : (
        <div className="table-wrap"><table className="table table--stack">
          <thead><tr><th>Association</th><th>Contact</th><th>Members</th><th>Activities</th><th>Actions</th></tr></thead>
          <tbody>{items.map(a => (
            <tr key={a.id}>
              <td><b>{a.name}</b><small>{a.registrationNo || "Unnumbered"} · {a.address}</small></td>
              <td>{a.contactPerson}<small>{a.contactPhone}</small></td>
              <td>{a.memberCount}</td>
              <td>{a.activities?.length ?? 0}{a.activities?.[0] ? <small>Latest: {a.activities[0].title} ({niceDate(a.activities[0].activityDate)})</small> : null}</td>
              <td><button type="button" className="btn btn--sm btn--secondary" onClick={() => setModal({ kind: "activity", assocId: a.id, name: a.name })}>Log activity</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal?.kind === "new" ? "Register consumer association" : `Log activity · ${modal?.name ?? ""}`}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal?.kind === "new" ? (
            <>
              <TextField id="as-name" label="Association name" name="name" required />
              <TextField id="as-reg" label="Registration number (optional)" name="registrationNo" />
              <TextField id="as-cp" label="Contact person" name="contactPerson" required />
              <TextField id="as-ph" label="Contact phone" name="contactPhone" required />
              <TextField id="as-ad" label="Address" name="address" required />
              <TextField id="as-mc" label="Member count" name="memberCount" type="number" min={0} defaultValue="0" />
            </>
          ) : (
            <>
              <TextField id="aa-kind" label="Activity type" name="kind" required placeholder="e.g. Forum, Monitoring, Support" />
              <TextField id="aa-title" label="Title" name="title" required />
              <TextField id="aa-date" label="Date" name="activityDate" type="date" required />
              <TextAreaField id="aa-det" label="Details" name="details" required />
              <TextAreaField id="aa-sup" label="Support request (optional)" name="supportRequest" />
              <TextAreaField id="aa-fb" label="Officer feedback (optional)" name="officerFeedback" />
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
