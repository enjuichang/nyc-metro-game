import type { GuessMatch } from "@/lib/types";

/** What a wrong guess got right. Uses marks and words as well as color (doc 10 §6). */
export function GuessMatches({ match }: { match: GuessMatch }) {
  const { line, borough, neighborhood } = match;
  const items = [
    { key: "line", right: line, text: line ? "Shares a line" : "No shared line" },
    ...(borough.name ? [{ key: "borough", right: borough.right, text: `${borough.right ? "Right" : "Wrong"} borough: ${borough.name}` }] : []),
    ...(neighborhood.name ? [{ key: "neighborhood", right: neighborhood.right, text: `${neighborhood.right ? "Right" : "Wrong"} neighborhood: ${neighborhood.name}` }] : []),
  ];
  return (
    <ul className="mt-1 flex flex-wrap gap-1" aria-label="How this guess compares with the answer">
      {items.map((i) => (
        <li key={i.key} className={`border-2 px-1.5 ${i.right ? "border-ink bg-go text-white" : "border-line bg-white"}`}>
          <span aria-hidden="true">{i.right ? "✓" : "✗"} </span>
          {i.text}
        </li>
      ))}
    </ul>
  );
}
