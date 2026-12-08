"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { Alert } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

export interface PlanningData {
  liveKpis: {
    complaintsReceived: number;
    complaintsResolved: number;
    complaintsReferred: number;
    tipsReceived: number;
    businessesInspected: number;
    violationsIdentified: number;
    correctiveActionsIssued: number;
    refundTotalEtb: number;
    consumersReached: number;
    trainingSessions: number;
    associationsSupported: number;
    marketPricesCollected: number;
    surveyCount: number;
    averageSatisfactionRating: number | null;
  };
  goals: any[];
}

export function PlanningWorkspace({ initial }: { initial: PlanningData }) {
  const router = useRouter();
  const [data, setData] = useState<PlanningData>(initial);
  const [modal, setModal] = useState<"goal" | "indicator" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<PlanningData>("/api/government/planning");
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
      modal === "goal"
        ? await apiPost("/api/government/planning/goals", { title: s("title"), fiscalYear: s("fiscalYear"), description: s("description") })
        : await apiPost("/api/government/planning/indicators", {
            goalId: s("goalId"),
            name: s("name"),
            unit: s("unit"),
            baseline: Number(s("baseline")),
            annualTarget: Number(s("annualTarget")),
            monthlyTarget: Number(s("monthlyTarget")),
            actualValue: Number(s("actualValue") || 0),
            reportingPeriod: s("reportingPeriod"),
            challenges: s("challenges") || undefined,
            correctiveAction: s("correctiveAction") || undefined,
          });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice("Planning record saved.");
    await reload();
  };

  const k = data.liveKpis;
  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Planning, KPIs &amp; service quality</h1><p>Live Directorate KPIs calculated from approved database records</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--accent" onClick={() => { setError(null); setModal("goal"); }}>New strategic goal</button>
          <button type="button" className="btn btn--secondary" disabled={data.goals.length === 0} onClick={() => { setError(null); setModal("indicator"); }}>Add KPI target</button>
        </div>
      </div>
      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
      <div className="tiles">
        <div className="tile"><b>{k.complaintsReceived}</b><span>Complaints ({k.complaintsResolved} resolved)</span></div>
        <div className="tile"><b>{k.businessesInspected}</b><span>Inspections ({k.violationsIdentified} violations)</span></div>
        <div className="tile"><b>{k.refundTotalEtb.toLocaleString("en")} ETB</b><span>Accepted refunds</span></div>
        <div className="tile"><b>{k.averageSatisfactionRating ?? "—"} / 5</b><span>Satisfaction ({k.surveyCount} surveys)</span></div>
      </div>
      <div className="card">
        <h2>Operational KPIs (live)</h2>
        <p className="mb-0">Tips: <b>{k.tipsReceived}</b> · Corrective actions: <b>{k.correctiveActionsIssued}</b> · Court referrals: <b>{k.complaintsReferred}</b> · Awareness reach: <b>{k.consumersReached}</b> · Trainings: <b>{k.trainingSessions}</b> · Associations: <b>{k.associationsSupported}</b> · Prices collected: <b>{k.marketPricesCollected}</b></p>
      </div>
      {data.goals.map(g => (
        <div key={g.id} className="card stack">
          <div><b>{g.title}</b> <small className="muted">({g.fiscalYear})</small><p className="mb-0 small">{g.description}</p></div>
          {g.indicators?.length > 0 && (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Indicator</th><th>Baseline</th><th>Monthly target</th><th>Actual</th><th>Performance</th></tr></thead>
              <tbody>{g.indicators.map((ind: any) => (
                <tr key={ind.id}><td>{ind.name} ({ind.unit})</td><td>{ind.baseline}</td><td>{ind.monthlyTarget}</td><td>{ind.actualValue}</td><td><b>{ind.performancePercent}%</b></td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      ))}

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal === "goal" ? "Create strategic goal" : "Add performance indicator"}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal === "goal" ? (
            <>
              <TextField id="pl-title" label="Strategic goal title" name="title" required />
              <TextField id="pl-fy" label="Fiscal year" name="fiscalYear" required placeholder="e.g. 2019 E.C." />
              <TextAreaField id="pl-desc" label="Description" name="description" required />
            </>
          ) : (
            <>
              <SelectField id="ind-g" label="Strategic goal" name="goalId" required options={data.goals.map(g => ({ value: g.id, label: g.title }))} />
              <TextField id="ind-n" label="Indicator name" name="name" required />
              <TextField id="ind-u" label="Unit" name="unit" required placeholder="e.g. Businesses, %, ETB" />
              <TextField id="ind-b" label="Baseline" name="baseline" type="number" step="0.01" required />
              <TextField id="ind-at" label="Annual target" name="annualTarget" type="number" step="0.01" required />
              <TextField id="ind-mt" label="Monthly target" name="monthlyTarget" type="number" step="0.01" required />
              <TextField id="ind-act" label="Actual result" name="actualValue" type="number" step="0.01" defaultValue="0" />
              <TextField id="ind-per" label="Reporting period" name="reportingPeriod" required placeholder="e.g. Tikimt 2019" />
              <TextAreaField id="ind-ch" label="Challenges (optional)" name="challenges" />
              <TextAreaField id="ind-ca" label="Corrective action (optional)" name="correctiveAction" />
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
