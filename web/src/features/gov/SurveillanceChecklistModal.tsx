"use client";

import { useState, type FormEvent } from "react";
import { apiPost } from "@/lib/api";
import { Alert } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

const FORM_01_CRITERIA = [
  { code: "MEASURING_INSTRUMENTS", label: "Accuracy of measuring instruments & verification stickers" },
  { code: "EXPIRED_ADULTERATED", label: "No expired or adulterated products offered for sale" },
  { code: "STANDARDS_MARKS", label: "Required Ethiopian standards marks present" },
  { code: "MISLEADING_ADS", label: "No misleading advertisements or deceptive claims" },
  { code: "PRICE_LIST_DISPLAY", label: "Current market-price list displayed" },
] as const;

const STATUS_OPTIONS = [
  { value: "COMPLIANT", label: "Compliant" },
  { value: "NON_COMPLIANT", label: "Non-compliant" },
  { value: "NOT_APPLICABLE", label: "Not applicable" },
  { value: "NOT_VERIFIED", label: "Not verified" },
];

export function SurveillanceChecklistModal({
  inspectionId,
  businessLabel,
  onClose,
  onSaved,
}: {
  inspectionId: string | null;
  businessLabel: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inspectionId || busy) return;
    const d = new FormData(e.currentTarget);
    const items = FORM_01_CRITERIA.map(c => ({
      criterionCode: c.code,
      criterionLabel: c.label,
      checklistStatus: String(d.get(`status_${c.code}`) ?? "NOT_VERIFIED"),
      violationCategory: String(d.get(`cat_${c.code}`) ?? "").trim() || undefined,
      evidenceRef: String(d.get(`ev_${c.code}`) ?? "").trim() || undefined,
      inspectorRemarks: String(d.get(`rem_${c.code}`) ?? "").trim() || undefined,
    }));

    setBusy(true);
    setError(null);
    const res = await apiPost(`/api/government/surveillance/inspections/${encodeURIComponent(inspectionId)}/checklist`, {
      items,
      overallResult: String(d.get("overallResult") ?? "COMPLIANT"),
      actionTaken: String(d.get("actionTaken") ?? "").trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    await onSaved();
    onClose();
  };

  return (
    <Dialog open={inspectionId !== null} onClose={onClose} title={`Form-01 Inspection Checklist · ${businessLabel}`}>
      {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
      <form onSubmit={submit} className="stack">
        {FORM_01_CRITERIA.map(c => (
          <div key={c.code} className="card card--flat stack">
            <b>{c.label}</b>
            <div className="form-grid">
              <SelectField id={`chk-st-${c.code}`} label="Status" name={`status_${c.code}`} options={STATUS_OPTIONS} defaultValue="COMPLIANT" />
              <TextField id={`chk-cat-${c.code}`} label="Violation type (if any)" name={`cat_${c.code}`} placeholder="e.g. Expired food, Unverified scale" />
              <TextField id={`chk-ev-${c.code}`} label="Evidence / photo ref" name={`ev_${c.code}`} placeholder="Photo ID or document ref" />
              <TextField id={`chk-rem-${c.code}`} label="Inspector remarks" name={`rem_${c.code}`} placeholder="Observation details" />
            </div>
          </div>
        ))}
        <SelectField
          id="chk-overall"
          label="Overall inspection result"
          name="overallResult"
          required
          options={[
            { value: "COMPLIANT", label: "Compliant" },
            { value: "PARTIAL", label: "Partially compliant" },
            { value: "NON_COMPLIANT", label: "Non-compliant" },
          ]}
        />
        <TextAreaField id="chk-action" label="Immediate action taken (optional)" name="actionTaken" maxLength={1000} />
        <div className="btn-row">
          <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? "Submitting…" : "Submit checklist"}</button>
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}
