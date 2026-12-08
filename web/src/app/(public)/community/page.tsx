import { bi } from "@/content/types";
import { serverGet } from "@/lib/server-api";
import { niceDate } from "@/lib/case-status";
import { PageHead } from "@/components/ui/PageHead";
import { Alert } from "@/components/ui/Display";

export const metadata = { title: "Associations & awareness" };

interface PublicCommunity {
  associations: { id: string; name: string; address: string; contactPerson: string; memberCount: number; office: { nameEn: string } }[];
  campaigns: { id: string; title: string; channel: string; targetAudience: string; summary: string; materialUrl: string | null; startDate: string }[];
  docs: { id: string; title: string; category: string; summary: string; version: string; updatedAt: string }[];
}

export default async function PublicCommunityPage() {
  const data = await serverGet<PublicCommunity>("/public/community", { auth: false });
  return (
    <>
      <PageHead
        crumbs={[{ label: "Associations & awareness" }]}
        title={bi("Consumer associations & awareness", "የሸማቾች ማኅበራትና ግንዛቤ")}
        lead="Recognized consumer associations, public education campaigns and consumer-rights resources."
      />
      <section className="section">
        <div className="container stack">
          {!data ? (
            <Alert tone="warn" icon="flag" title="We could not load community resources.">Try again in a moment.</Alert>
          ) : (
            <>
              <div className="card stack">
                <h2>Recognized consumer associations ({data.associations.length})</h2>
                {data.associations.length === 0 ? <p className="muted mb-0">No active associations published yet.</p> : (
                  <ul className="picked">{data.associations.map(a => (
                    <li key={a.id} className="picked__row">
                      <span className="picked__main"><b>{a.name}</b><small>{a.address} · Contact: {a.contactPerson} · {a.memberCount} members · {a.office.nameEn}</small></span>
                    </li>
                  ))}</ul>
                )}
              </div>
              <div className="card stack">
                <h2>Public awareness campaigns ({data.campaigns.length})</h2>
                {data.campaigns.length === 0 ? <p className="muted mb-0">No active awareness campaigns published yet.</p> : (
                  <ul className="picked">{data.campaigns.map(c => (
                    <li key={c.id} className="picked__row">
                      <span className="picked__main"><b>{c.title}</b><small>{c.channel} · {c.targetAudience} · Started {niceDate(c.startDate)}</small><small>{c.summary}</small></span>
                    </li>
                  ))}</ul>
                )}
              </div>
              <div className="card stack">
                <h2>Consumer knowledge documents ({data.docs.length})</h2>
                {data.docs.length === 0 ? <p className="muted mb-0">No public documents published yet.</p> : (
                  <ul className="picked">{data.docs.map(d => (
                    <li key={d.id} className="picked__row">
                      <span className="picked__main"><b>{d.title}</b><small>{d.category} · v{d.version} · {niceDate(d.updatedAt)}</small><small>{d.summary}</small></span>
                    </li>
                  ))}</ul>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
