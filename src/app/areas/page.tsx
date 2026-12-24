import { Header } from "@/components/header";
import Link from "@/components/link";
import { getActor } from "@/server/auth/session";
import { listAreas } from "@/server/services/community";

export const metadata = { title: "Neighbourhoods" };

export default async function AreasPage() {
  const [actor, provinces] = await Promise.all([getActor(), listAreas()]);
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="shell py-4">
        <h1 className="text-3xl">Neighbourhoods</h1>
        <p className="mt-2 max-w-xl leading-7 text-mute">See the homes in an area, and ask the people who know it.</p>
        {provinces.map((p) => (
          <section key={p.name} className="mt-8">
            <h2 className="text-xl">{p.name}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.cities.flatMap((c) => c.suburbs.map((s) => (
                <li key={s.slug}>
                  <Link href={`/areas/${s.slug}`} className="panel block !p-4 hover:bg-mist">
                    <span className="block font-medium">{s.name}, {c.name}</span>
                    <span className="text-sm text-mute">{s.homes} {s.homes === 1 ? "home" : "homes"}, {s.discussions} {s.discussions === 1 ? "discussion" : "discussions"}</span>
                  </Link>
                </li>
              )))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
