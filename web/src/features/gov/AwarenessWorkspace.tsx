"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { TextAreaField, TextField } from "@/components/ui/Field";

export function AwarenessWorkspace({ initial }: { initial: { campaigns: any[]; sessions: any[] } }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [modal, setModal] = useState<"campaign" | "training" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<{ campaigns: any[]; sessions: any[] }>("/api/government/awareness");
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
      modal === "campaign"
        ? await apiPost("/api/government/awareness/campaigns", {
            title: s("title"),
            channel: s("channel"),
            targetAudience: s("targetAudience"),
            summary: s("summary"),
            materialUrl: s("materialUrl") || undefined,
            reachedCount: Number(s("reachedCount") || 0),
            startDate: s("startDate"),
          })
        : await apiPost("/api/government/awareness/trainings", {
            title: s("title"),
            location: s("location"),
            topic: s("topic"),
            sessionDate: s("sessionDate"),
            attendanceCount: Number(s("attendanceCount") || 0),
            feedbackSummary: s("feedbackSummary") || undefined,
          });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice(modal === "campaign" ? "Awareness campaign created." : "Training session recorded.");
    await reload();
  };

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Awareness &amp; training</h1><p>Public education campaigns, training sessions and reach tracking</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--accent" onClick={() => { setError(null); setModal("campaign"); }}>New campaign</button>
          <button type="button" className="btn btn--secondary" onClick={() => { setError(null); setModal("training"); }}>Record training</button>
        </div>
      </div>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      <div className="tiles">
        <div className="tile"><b>{data.campaigns.length}</b><span>Campaigns</span></div>
        <div className="tile"><b>{data.campaigns.reduce((s, c) => s + (c.reachedCount || 0), 0)}</b><span>Consumers reached</span></div>
        <div className="tile"><b>{data.sessions.length}</b><span>Training sessions</span></div>
        <div className="tile"><b>{data.sessions.reduce((s, c) => s + (c.attendanceCount || 0), 0)}</b><span>Trainees attended</span></div>
      </div>
      <div className="card stack">
        <h2>Awareness campaigns</h2>
        {data.campaigns.length === 0 ? <p className="muted mb-0">No campaigns recorded yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Campaign</th><th>Channel &amp; Audience</th><th>Reached</th><th>Start</th><th>Status</th></tr></thead>
            <tbody>{data.campaigns.map(c => (
              <tr key={c.id}><td><b>{c.title}</b><small>{c.summary}</small></td><td>{c.channel} · {c.targetAudience}</td><td>{c.reachedCount}</td><td>{niceDate(c.startDate)}</td><td><StatusPill tone="ok">{c.status}</StatusPill></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card stack">
        <h2>Training sessions</h2>
        {data.sessions.length === 0 ? <p className="muted mb-0">No training sessions recorded yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Session</th><th>Location</th><th>Attendance</th><th>Date</th></tr></thead>
            <tbody>{data.sessions.map(s => (
              <tr key={s.id}><td><b>{s.title}</b><small>{s.topic}</small></td><td>{s.location}</td><td>{s.attendanceCount}</td><td>{niceDate(s.sessionDate)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal === "campaign" ? "Create awareness campaign" : "Record training session"}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal === "campaign" ? (
            <>
              <TextField id="aw-title" label="Campaign title" name="title" required />
              <TextField id="aw-chan" label="Channel" name="channel" required placeholder="e.g. Radio, Market forum, Leaflet" />
              <TextField id="aw-aud" label="Target audience" name="targetAudience" required />
              <TextField id="aw-date" label="Start date" name="startDate" type="date" required />
              <TextField id="aw-reach" label="Consumers reached" name="reachedCount" type="number" min={0} defaultValue="0" />
              <TextField id="aw-url" label="Material link (optional)" name="materialUrl" />
              <TextAreaField id="aw-sum" label="Summary" name="summary" required />
            </>
          ) : (
            <>
              <TextField id="tr-title" label="Session title" name="title" required />
              <TextField id="tr-top" label="Topic" name="topic" required />
              <TextField id="tr-loc" label="Location" name="location" required />
              <TextField id="tr-date" label="Session date" name="sessionDate" type="date" required />
              <TextField id="tr-att" label="Attendance count" name="attendanceCount" type="number" min={0} defaultValue="0" />
              <TextAreaField id="tr-fb" label="Feedback summary (optional)" name="feedbackSummary" />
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
