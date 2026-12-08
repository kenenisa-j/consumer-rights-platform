"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { GovLevel } from "@/types/gov";
import { apiGet, apiPatch } from "@/lib/api";
import { Alert, KeyValue } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/Field";

interface OfficeItem {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  level: "CITY_BUREAU" | "SUBCITY" | "WOREDA";
  subcityCode: string | null;
  woredaCode: string | null;
  address: string;
  phone: string;
  email: string | null;
  isActive: boolean;
}

interface MeData {
  office?: { id: string; name: string; level: string } | null;
}

/** Real administrative offices from /api/offices and the signed-in officer's office from /api/me. */
export function OfficesView({ level }: { level: GovLevel }) {
  const [offices, setOffices] = useState<OfficeItem[]>([]);
  const [myOfficeId, setMyOfficeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<OfficeItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [offRes, meRes] = await Promise.all([
      apiGet<{ offices: OfficeItem[] }>("/api/offices"),
      apiGet<MeData>("/api/me"),
    ]);
    setLoading(false);
    if (!offRes.ok) {
      setLoadError(offRes.error);
      return;
    }
    setOffices(offRes.data.offices ?? []);
    if (meRes.ok && meRes.data.office?.id) {
      setMyOfficeId(meRes.data.office.id);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const myOffice = offices.find(o => o.id === myOfficeId) ?? null;

  const visibleOffices = offices.filter(o => {
    if (level === "bureau") return o.level === "SUBCITY" || o.level === "CITY_BUREAU";
    if (level === "subcity") return o.level === "WOREDA" && myOffice?.subcityCode ? o.subcityCode === myOffice.subcityCode : o.level === "SUBCITY";
    return o.id === myOfficeId;
  });

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing || busy) return;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setSaveError(null);
    const res = await apiPatch<{ office: OfficeItem }>(`/api/offices/${encodeURIComponent(editing.id)}`, {
      address: s("address"),
      phone: s("phone"),
      email: s("email") || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setEditing(null);
    setSaved(true);
    await load();
  };

  return (
    <>
      <div className="ws-title">
        <div>
          <h1>Offices</h1>
          <p>{level === "bureau" ? "City Bureau and the 11 Sub-City trade offices" : "Your office and the jurisdictions in your scope"}</p>
        </div>
        {myOffice && (
          <button className="btn btn--accent" type="button" onClick={() => { setSaveError(null); setEditing(myOffice); }}>
            Edit office details
          </button>
        )}
      </div>

      <div className="stack">
        {saved && <Alert tone="ok" icon="check" role="status" title="Office details saved." />}
        {loadError && <Alert tone="warn" icon="flag" title="We could not load offices">{loadError}</Alert>}
        {loading ? (
          <div className="card"><p className="muted mb-0">Loading offices…</p></div>
        ) : !loadError && (
          <>
            {myOffice && (
              <div className="card">
                <h2>Your office</h2>
                <KeyValue rows={[
                  ["Name", `${myOffice.nameEn} (${myOffice.nameAm})`],
                  ["Code", myOffice.code],
                  ["Address", myOffice.address],
                  ["Phone", myOffice.phone],
                  ["Email", myOffice.email ?? "—"],
                ]} />
              </div>
            )}
            <div className="card">
              <h2>{level === "bureau" ? "Sub-City & Bureau offices" : "Offices in scope"} ({visibleOffices.length})</h2>
              {visibleOffices.length === 0 ? (
                <p className="muted mb-0">No offices found.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table table--stack">
                    <caption className="visually-hidden">Offices</caption>
                    <thead>
                      <tr><th scope="col">Office</th><th scope="col">Code</th><th scope="col">Address</th><th scope="col">Phone</th></tr>
                    </thead>
                    <tbody>
                      {visibleOffices.map(o => (
                        <tr key={o.id}>
                          <td><b>{o.nameEn}</b><small>{o.nameAm}</small></td>
                          <td data-label="Code">{o.code}</td>
                          <td data-label="Address">{o.address}</td>
                          <td data-label="Phone">{o.phone}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Edit office details">
        {saveError && <div className="field-error-summary"><Alert tone="bad" icon="flag" role="alert" title={saveError} /></div>}
        {editing && (
          <form onSubmit={save} className="stack">
            <TextField id="of-address" name="address" label="Address" required maxLength={255} defaultValue={editing.address} />
            <TextField id="of-phone" name="phone" label="Phone" type="tel" required maxLength={30} defaultValue={editing.phone} />
            <TextField id="of-email" name="email" label="Email (optional)" type="email" maxLength={120} defaultValue={editing.email ?? ""} />
            <div className="btn-row">
              <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
              <button className="btn btn--secondary" type="button" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
