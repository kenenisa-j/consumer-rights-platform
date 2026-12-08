"use client";

import { useState, type FormEvent } from "react";
import { apiPost } from "@/lib/api";
import { Alert } from "@/components/ui/Display";
import { SelectField, TextAreaField } from "@/components/ui/Field";

const RATINGS = [
  { value: "5", label: "5 — Very satisfied" },
  { value: "4", label: "4 — Satisfied" },
  { value: "3", label: "3 — Neutral" },
  { value: "2", label: "2 — Dissatisfied" },
  { value: "1", label: "1 — Very dissatisfied" },
];

export function SatisfactionSurveyPanel({ caseId, officeId }: { caseId?: string; officeId?: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return <Alert tone="ok" icon="check" role="status" title="Thank you for your feedback.">Your service rating has been recorded.</Alert>;
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const d = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const res = await apiPost("/api/surveys", {
      caseId,
      officeId,
      receivedResponse: d.get("receivedResponse") === "true",
      problemResolved: d.get("problemResolved") === "true",
      timelyRating: Number(d.get("timelyRating")),
      respectfulRating: Number(d.get("respectfulRating")),
      overallRating: Number(d.get("overallRating")),
      comments: String(d.get("comments") ?? "").trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDone(true);
  };

  return (
    <form onSubmit={submit} className="card stack">
      <h2>Service satisfaction survey</h2>
      {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
      <div className="form-grid">
        <SelectField id="sv-resp" label="Did you receive a response?" name="receivedResponse" options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]} />
        <SelectField id="sv-res" label="Was your problem resolved?" name="problemResolved" options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]} />
        <SelectField id="sv-time" label="Timeliness" name="timelyRating" options={RATINGS} />
        <SelectField id="sv-resp2" label="Respectful treatment" name="respectfulRating" options={RATINGS} />
        <SelectField id="sv-all" label="Overall satisfaction" name="overallRating" options={RATINGS} />
      </div>
      <TextAreaField id="sv-comm" label="Comments (optional)" name="comments" maxLength={1000} />
      <div>
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? "Submitting…" : "Submit feedback"}</button>
      </div>
    </form>
  );
}
