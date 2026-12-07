export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="mb-2 h-7 w-48 rounded-lg bg-surface-2" />
      <div className="mb-6 h-4 w-72 rounded bg-surface-2" />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-border bg-surface" />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-border bg-surface" />
    </div>
  );
}
