/** A plain page: one white panel standing on the street. */
export function Page({ title, wide, children }: { title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="street-scene flex flex-1 flex-col items-center px-4 pb-72 pt-10">
      <div className={`panel w-full overflow-hidden ${wide ? "max-w-2xl" : "max-w-md"}`} style={{ "--a": "var(--accent)" } as React.CSSProperties}>
        <div aria-hidden className="awning" />
        <div className="px-6 pb-6 pt-4">
          <h1 className="mb-1 text-3xl">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
