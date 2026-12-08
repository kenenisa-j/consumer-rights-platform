"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiGet, apiPost } from "@/lib/api";
import { niceDate } from "@/lib/case-status";
import { Alert, StatusPill } from "@/components/ui/Display";
import { Dialog } from "@/components/ui/Dialog";
import { SelectField, TextField } from "@/components/ui/Field";

export interface PricesData {
  products: { id: string; code: string; nameEn: string; nameAm: string; category: string; unit: string }[];
  observations: {
    id: string;
    productName: string;
    unit: string;
    category: string;
    locationLabel: string;
    recordedPrice: number;
    currency: string;
    isAvailable: boolean;
    sourceNote: string;
    officeName: string;
    collectorName: string;
    collectedAt: string;
  }[];
}

export function PricesWorkspace({ initial }: { initial: PricesData }) {
  const router = useRouter();
  const [data, setData] = useState<PricesData>(initial);
  const [modal, setModal] = useState<"product" | "price" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const res = await apiGet<PricesData>("/api/government/prices");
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
      modal === "product"
        ? await apiPost("/api/government/prices/products", {
            code: s("code"),
            nameEn: s("nameEn"),
            nameAm: s("nameAm"),
            category: s("category"),
            unit: s("unit"),
          })
        : await apiPost("/api/government/prices/observations", {
            productId: s("productId"),
            locationLabel: s("locationLabel"),
            recordedPrice: Number(s("recordedPrice")),
            isAvailable: s("isAvailable") !== "false",
            sourceNote: s("sourceNote"),
          });

    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModal(null);
    setNotice(modal === "product" ? "Product added." : "Market price recorded.");
    await reload();
  };

  return (
    <div className="stack">
      <div className="ws-title">
        <div><h1>Market prices &amp; availability</h1><p>Officer-collected market prices with date, location and source</p></div>
        <div className="btn-row">
          <button type="button" className="btn btn--secondary" onClick={() => { setError(null); setModal("product"); }}>Add product</button>
          <button type="button" className="btn btn--accent" disabled={data.products.length === 0} onClick={() => { setError(null); setModal("price"); }}>Record price</button>
        </div>
      </div>

      {notice && <Alert tone="ok" icon="check" role="status" title={notice} />}

      <div className="tiles">
        <div className="tile"><b>{data.products.length}</b><span>Tracked products</span></div>
        <div className="tile"><b>{data.observations.length}</b><span>Observations</span></div>
        <div className="tile"><b>{data.observations.filter(o => !o.isAvailable).length}</b><span>Unavailable reports</span></div>
      </div>

      {data.observations.length === 0 ? (
        <div className="card center"><p className="mb-0">No market price observations recorded yet.</p></div>
      ) : (
        <div className="table-wrap">
          <table className="table table--stack">
            <thead><tr><th>Product</th><th>Location</th><th>Price</th><th>Availability</th><th>Collected</th></tr></thead>
            <tbody>
              {data.observations.map(o => (
                <tr key={o.id}>
                  <td><b>{o.productName}</b><small>{o.category} · per {o.unit}</small></td>
                  <td>{o.locationLabel}<small>{o.sourceNote}</small></td>
                  <td><b>{o.recordedPrice.toLocaleString("en")} {o.currency}</b></td>
                  <td><StatusPill tone={o.isAvailable ? "ok" : "bad"}>{o.isAvailable ? "Available" : "Out of stock"}</StatusPill></td>
                  <td>{niceDate(o.collectedAt, true)}<small>{o.collectorName} · {o.officeName}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={modal !== null} onClose={() => setModal(null)} title={modal === "product" ? "Add tracked product" : "Record market price"}>
        {error && <Alert tone="bad" icon="flag" role="alert" title={error} />}
        <form onSubmit={submit} className="stack">
          {modal === "product" ? (
            <>
              <TextField id="pr-code" label="Code" name="code" required placeholder="e.g. OIL-1L" />
              <TextField id="pr-en" label="English name" name="nameEn" required />
              <TextField id="pr-am" label="Amharic name" name="nameAm" required />
              <TextField id="pr-cat" label="Category" name="category" required placeholder="e.g. Cooking oil, Grain" />
              <TextField id="pr-unit" label="Unit" name="unit" required placeholder="e.g. 1 litre, 1 kg" />
            </>
          ) : (
            <>
              <SelectField id="pr-prod" label="Product" name="productId" required options={data.products.map(p => ({ value: p.id, label: `${p.nameEn} (${p.unit})` }))} />
              <TextField id="pr-loc" label="Market / shop location" name="locationLabel" required />
              <TextField id="pr-val" label="Recorded price (ETB)" name="recordedPrice" type="number" min={0.01} step="0.01" required />
              <SelectField id="pr-av" label="Availability" name="isAvailable" options={[{ value: "true", label: "Available" }, { value: "false", label: "Out of stock" }]} />
              <TextField id="pr-src" label="Source / evidence note" name="sourceNote" required placeholder="e.g. Field visit receipt #12" />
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
