import type { Carer, Visibility } from "@/db/schema";
import { mediaUrl } from "@/lib/storage";
import { leaderHeading, leaderName } from "@/lib/leadership";

function show(v: Visibility, signedIn: boolean, admin: boolean) {
  return v === "public" || (v === "members" && signedIn) || (v === "admins" && admin);
}

function Person({ c, signedIn, admin }: { c: Carer; signedIn: boolean; admin: boolean }) {
  return (
    <li className="flex gap-3">
      {c.photo ? <img src={mediaUrl(c.photo)!} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-powder font-serif text-xl text-ink" aria-hidden="true">{c.name.charAt(0)}</span>}
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-brand">{leaderHeading(c)}</p>
        <p className="font-semibold">{leaderName(c)}</p>
        {c.note && show(c.visibility.note, signedIn, admin) && <p className="text-sm muted">{c.note}</p>}
        <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
          {c.phone && show(c.visibility.phone, signedIn, admin) && <a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>}
          {c.email && show(c.visibility.email, signedIn, admin) && <a href={`mailto:${c.email}`}>{c.email}</a>}
          {(c.phone || c.email) && !signedIn && <span className="muted">Sign in to see contact details</span>}
        </div>
      </div>
    </li>
  );
}

/** Unit leadership: chaplain, patron and matron, then the elected executives. */
export function CarersCard({ carers, signedIn, admin }: { carers: Carer[]; signedIn: boolean; admin: boolean }) {
  if (!carers.length) return null;
  const carersOnly = carers.filter((c) => c.role !== "executive");
  const execs = carers.filter((c) => c.role === "executive");
  return (
    <section aria-labelledby="carers-h" className="card p-5" data-testid="leadership">
      <h2 id="carers-h" className="font-serif text-xl font-semibold">Leadership</h2>
      {carersOnly.length > 0 && <>
        <p className="text-sm muted">Our chaplain, patron and matron look out for us. Speak to them about anything.</p>
        <ul className="mt-4 space-y-4">{carersOnly.map((c) => <Person key={c.id} c={c} signedIn={signedIn} admin={admin} />)}</ul>
      </>}
      {execs.length > 0 && <>
        <h3 className="mt-5 text-sm font-bold uppercase tracking-wider text-gold-dark">Elected executives</h3>
        <ul className="mt-3 space-y-4">{execs.map((c) => <Person key={c.id} c={c} signedIn={signedIn} admin={admin} />)}</ul>
      </>}
    </section>
  );
}
