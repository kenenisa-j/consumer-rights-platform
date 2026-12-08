import { bi } from "@/content/types";
import { serverGet } from "@/lib/server-api";
import { niceDate } from "@/lib/case-status";
import { PageHead } from "@/components/ui/PageHead";
import { Alert, EmptyState, StatusPill } from "@/components/ui/Display";

export const metadata = { title: "Market prices" };

interface PublicProduct {
  id: string;
  nameEn: string;
  nameAm: string;
  category: string;
  unit: string;
  averagePrice: number | null;
  observations: {
    id: string;
    locationLabel: string;
    recordedPrice: number;
    currency: string;
    isAvailable: boolean;
    sourceNote: string;
    officeName: string;
    collectedAt: string;
  }[];
}

export default async function PublicPricesPage() {
  const products = await serverGet<PublicProduct[]>("/prices/public", { auth: false });
  return (
    <>
      <PageHead
        crumbs={[{ label: "Market prices" }]}
        title={bi("Observed market prices", "የገበያ ዋጋ መረጃ")}
        lead="Official price observations collected by Trade Bureau officers, showing the collection date and source."
      />
      <section className="section">
        <div className="container stack">
          {products === null ? (
            <Alert tone="warn" icon="flag" title="We could not load market prices.">Try again in a moment.</Alert>
          ) : products.length === 0 ? (
            <EmptyState title="No price observations published yet">
              <p className="muted mb-0">Verified market price observations recorded by trade officers will appear here.</p>
            </EmptyState>
          ) : (
            products.map(p => (
              <div key={p.id} className="card stack">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--s2)" }}>
                  <div>
                    <h2 className="mb-0">{p.nameEn} ({p.nameAm})</h2>
                    <small className="muted">{p.category} · Unit: {p.unit}</small>
                  </div>
                  {p.averagePrice !== null && <b>Average: {p.averagePrice.toLocaleString("en")} ETB</b>}
                </div>
                {p.observations.length === 0 ? (
                  <p className="muted mb-0">No observations recorded yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Location</th><th>Price</th><th>Availability</th><th>Source &amp; Office</th><th>Date</th></tr></thead>
                      <tbody>
                        {p.observations.map(o => (
                          <tr key={o.id}>
                            <td>{o.locationLabel}</td>
                            <td><b>{o.recordedPrice.toLocaleString("en")} {o.currency}</b></td>
                            <td><StatusPill tone={o.isAvailable ? "ok" : "bad"}>{o.isAvailable ? "Available" : "Out of stock"}</StatusPill></td>
                            <td>{o.sourceNote} · {o.officeName}</td>
                            <td>{niceDate(o.collectedAt, true)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}
