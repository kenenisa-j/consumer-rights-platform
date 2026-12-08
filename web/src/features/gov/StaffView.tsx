"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { GovLevel } from "@/types/gov";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextField } from "@/components/ui/Field";

interface StaffMember {
  id: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
  status: string;
  roles: { role: { code: string; name: string } }[];
  offices: { id: string; roleInOffice: string; office: { id: string; code: string; nameEn: string; level: string } }[];
}

interface OfficeOption {
  id: string;
  nameEn: string;
  level: string;
}

const ROLES_BY_LEVEL: Record<GovLevel, { value: string; label: string }[]> = {
  woreda: [
    { value: "WOREDA_OFFICER", label: "Woreda officer" },
    { value: "WOREDA_ADMIN", label: "Woreda administrator" },
  ],
  subcity: [
    { value: "SUBCITY_COORDINATOR", label: "Sub-City coordinator" },
    { value: "WOREDA_OFFICER", label: "Woreda officer" },
    { value: "WOREDA_ADMIN", label: "Woreda administrator" },
  ],
  bureau: [
    { value: "BUREAU_OFFICER", label: "City Bureau officer" },
    { value: "BUREAU_ADMIN", label: "City Bureau administrator" },
    { value: "SUBCITY_COORDINATOR", label: "Sub-City coordinator" },
    { value: "WOREDA_OFFICER", label: "Woreda officer" },
    { value: "WOREDA_ADMIN", label: "Woreda administrator" },
  ],
};

const INTRO: Record<GovLevel, string> = {
  woreda: "Officers and administrators in your Woreda office.",
  subcity: "Coordinators in your Sub-City and officers in its Woredas.",
  bureau: "Government staff across the City Bureau, Sub-Cities and Woredas.",
};

/** Staff and roles for one level, backed by /api/staff and /api/offices. */
export function StaffView({ level }: { level: GovLevel }) {
  const [people, setPeople] = useState<StaffMember[]>([]);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<StaffMember | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [staffRes, officeRes] = await Promise.all([
      apiGet<{ staff: StaffMember[] }>("/api/staff"),
      apiGet<{ offices: OfficeOption[] }>("/api/offices"),
    ]);
    setLoading(false);
    if (!staffRes.ok) {
      setLoadError(staffRes.error);
      return;
    }
    setPeople(staffRes.data.staff ?? []);
    if (officeRes.ok) setOffices(officeRes.data.offices ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const close = () => {
    setEditing(null);
    setError(null);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const d = new FormData(e.currentTarget);
    const s = (k: string) => String(d.get(k) ?? "").trim();

    setBusy(true);
    setError(null);

    if (editing === "new") {
      const res = await apiPost<{ staff: StaffMember }>("/api/staff", {
        fullName: s("fullName"),
        email: s("email"),
        phoneNumber: s("phoneNumber"),
        password: s("password"),
        roleCode: s("roleCode"),
        officeId: s("officeId") || undefined,
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(`Added ${s("fullName")}.`);
    } else if (editing) {
      const res = await apiPatch<{ staff: StaffMember }>(`/api/staff/${encodeURIComponent(editing.id)}`, {
        fullName: s("fullName"),
        status: s("status"),
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(`Updated ${s("fullName")}.`);
    }

    close();
    await load();
  };

  const current = editing && editing !== "new" ? editing : undefined;
  const activeCount = people.filter(x => x.status === "ACTIVE").length;

  return (
    <>
      <div className="ws-title">
        <div><h1>Staff and roles</h1><p>{INTRO[level]}</p></div>
        <button className="btn btn--accent" type="button" onClick={() => { setError(null); setEditing("new"); }}>Add a person</button>
      </div>

      <div className="stack">
        {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}
        {loadError && <Alert tone="warn" icon="flag" title="We could not load staff">{loadError}</Alert>}
        {loading ? (
          <div className="card"><p className="muted mb-0">Loading staff…</p></div>
        ) : !loadError && (
          <>
            <div className="tiles">
              <div className="tile"><b>{people.length}</b><span>People</span></div>
              <div className="tile"><b>{activeCount}</b><span>Active</span></div>
              <div className="tile"><b>{people.length - activeCount}</b><span>Inactive</span></div>
            </div>
            {people.length === 0 ? (
              <div className="card center"><p className="mb-0">No staff members found in your scope.</p></div>
            ) : (
              <div className="table-wrap">
                <table className="table table--stack">
                  <caption className="visually-hidden">Staff</caption>
                  <thead>
                    <tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Office</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Action</span></th></tr>
                  </thead>
                  <tbody>
                    {people.map(x => {
                      const roleName = x.roles[0]?.role?.name ?? x.offices[0]?.roleInOffice ?? "—";
                      const officeName = x.offices[0]?.office?.nameEn ?? "—";
                      return (
                        <tr key={x.id}>
                          <td><b>{x.fullName}</b><small>{x.email ?? x.phoneNumber}</small></td>
                          <td data-label="Role">{roleName}</td>
                          <td data-label="Office">{officeName}</td>
                          <td data-label="Status"><StatusPill tone={x.status === "ACTIVE" ? "ok" : "grey"}>{x.status}</StatusPill></td>
                          <td className="num">
                            <button className="btn btn--secondary btn--sm" type="button" onClick={() => { setError(null); setEditing(x); }}>
                              Edit<span className="visually-hidden"> {x.fullName}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <Dialog open={!!editing} onClose={close} title={current ? "Edit a person" : "Add a person"}>
        {error && <div className="field-error-summary"><Alert tone="bad" icon="flag" role="alert" title={error} /></div>}
        <form onSubmit={submit} className="stack">
          <TextField id="st-name" name="fullName" label="Full name" required minLength={3} maxLength={100} defaultValue={current?.fullName} />
          {!current ? (
            <>
              <TextField id="st-email" name="email" label="Work email" type="email" required />
              <TextField id="st-phone" name="phoneNumber" label="Phone" type="tel" required placeholder="0911223344" />
              <TextField id="st-pass" name="password" label="Initial password" type="password" required minLength={8} />
              <SelectField id="st-role" name="roleCode" label="Role" required options={ROLES_BY_LEVEL[level]} />
              <SelectField
                id="st-office"
                name="officeId"
                label="Office"
                required
                options={offices.map(o => ({ value: o.id, label: o.nameEn }))}
              />
            </>
          ) : (
            <SelectField
              id="st-status"
              name="status"
              label="Status"
              required
              defaultValue={current.status}
              options={[
                { value: "ACTIVE", label: "ACTIVE" },
                { value: "SUSPENDED", label: "SUSPENDED" },
              ]}
            />
          )}
          <div className="btn-row">
            <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            <button className="btn btn--secondary" type="button" onClick={close} disabled={busy}>Cancel</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
