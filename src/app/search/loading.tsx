export default function Loading() {
  return (
    <main id="main" className="shell py-24" aria-busy>
      <p role="status" className="mb-4 text-2xl font-semibold">Finding homes</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>{[1, 2, 3, 4].map((n) => <div key={n} className="aspect-[4/3] animate-pulse rounded-3xl bg-mist" />)}</div>
    </main>
  );
}
