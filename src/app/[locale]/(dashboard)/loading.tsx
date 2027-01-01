export default function Loading() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-4">
      <div className="h-8 w-64 rounded-md bg-line" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-lg bg-line" />)}</div>
      <div className="h-80 rounded-lg bg-line" />
    </div>
  );
}
