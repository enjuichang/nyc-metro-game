import type { GuessMatch } from "@/lib/types";

/** What a wrong guess got right. Uses marks and words as well as color (doc 10 §6). Sits on the dark band. */
export function GuessMatches({ match }: { match: GuessMatch }) {
  const { line, borough, neighborhood } = match;
  const items = [
    { key: "line", right: line, text: line ? "Shares a line" : "No shared line" },
    ...(borough.name ? [{ key: "borough", right: borough.right, text: `${borough.right ? "Right" : "Wrong"} borough: ${borough.name}` }] : []),
    ...(neighborhood.name ? [{ key: "neighborhood", right: neighborhood.right, text: `${neighborhood.right ? "Right" : "Wrong"} neighborhood: ${neighborhood.name}` }] : []),
  ];
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5 font-sans text-xs" aria-label="How this guess compares with the answer">
      {items.map((i) => (
        <li key={i.key} className={`rounded-xl border px-2 py-0.5 ${i.right ? "border-[#5ee08f]/60 bg-[#5ee08f]/15 font-bold text-[#5ee08f]" : "border-white/20 text-white/70"}`}>
          <span aria-hidden="true">{i.right ? "✓" : "✗"} </span>
          {i.text}
        </li>
      ))}
    </ul>
  );
}
