"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

export function ResearchWorkspace({ initial }: { initial: { projects: any[]; documents: any[] } }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [modal, setModal] = useState<"research" | "doc" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<{ projects: any[]; documents: any[] }>("/api/government/research");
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
      modal === "research"
        ? await apiPost("/api/government/research/projects", {
            title: s("title"), topic: s("topic"), findings: s("findings") || undefined, recommendations: s("recommendations") || undefined,
          })
        : await apiPost("/api/government/research/documents", {
            title: s("title"), category: s("category"), summary: s("summary"), contentBody: s("contentBody"), isPublic: s("isPublic") === "true",
          });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice("Saved successfully.");
    await reload();
  };

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Research &amp; knowledge</h1><p>Market violation studies, policy recommendations, directives and manuals</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--accent" onClick={() => { setError(null); setModal("research"); }}>New research</button>
          <button type="button" className="btn btn--secondary" onClick={() => { setError(null); setModal("doc"); }}>Add document</button>
        </div>
      </div>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      <div className="card stack">
        <h2>Research projects ({data.projects.length})</h2>
        {data.projects.length === 0 ? <p className="muted mb-0">No research projects recorded yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Title &amp; Topic</th><th>Lead</th><th>Status</th><th>Updated</th></tr></thead>
            <tbody>{data.projects.map(p => (
              <tr key={p.id}><td><b>{p.title}</b><small>{p.topic}</small></td><td>{p.leadUser?.fullName}</td><td><StatusPill tone="info">{p.status}</StatusPill></td><td>{niceDate(p.updatedAt)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <div className="card stack">
        <h2>Knowledge documents ({data.documents.length})</h2>
        {data.documents.length === 0 ? <p className="muted mb-0">No institutional documents added yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Document</th><th>Category</th><th>Visibility</th><th>Updated</th></tr></thead>
            <tbody>{data.documents.map(doc => (
              <tr key={doc.id}><td><b>{doc.title}</b><small>{doc.summary}</small></td><td>{doc.category}</td><td>{doc.isPublic ? "Public" : "Internal"}</td><td>{niceDate(doc.updatedAt)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal === "research" ? "New research project" : "Add knowledge document"}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal === "research" ? (
            <>
              <TextField id="rs-title" label="Project title" name="title" required />
              <TextField id="rs-topic" label="Research topic" name="topic" required />
              <TextAreaField id="rs-find" label="Findings (optional)" name="findings" />
              <TextAreaField id="rs-rec" label="Recommendations (optional)" name="recommendations" />
            </>
          ) : (
            <>
              <TextField id="kd-title" label="Document title" name="title" required />
              <TextField id="kd-cat" label="Category" name="category" required placeholder="e.g. Directive, Manual, Template, Report" />
              <TextField id="kd-sum" label="Summary" name="summary" required />
              <SelectField id="kd-pub" label="Visibility" name="isPublic" options={[{ value: "false", label: "Internal only" }, { value: "true", label: "Public knowledge base" }]} />
              <TextAreaField id="kd-body" label="Content" name="contentBody" required />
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
