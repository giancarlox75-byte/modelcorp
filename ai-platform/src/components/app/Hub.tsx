import { Mark, Word } from "@/components/Wordmark";

/** The picture at the top of Connections: ModelCorp in the middle, with a lit line to each connected app. A phone shows only the middle, so the first four sit close to it. */
export function Hub({ apps }: { apps: { id: string; on: boolean }[] }) {
  const spots = [[350, 45], [610, 45], [350, 205], [610, 205], [230, 125], [730, 125], [100, 58], [860, 58], [100, 192], [860, 192]];
  return (
    <svg className="hub" viewBox="0 0 960 250" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {apps.slice(0, spots.length).map((a, i) => {
        const [x, y] = spots[i];
        const edge = x < 480 ? 400 : 560;
        return <path key={a.id} className={a.on ? "hub-on" : undefined} d={`M${x} ${y}C${(x + edge) / 2} ${y} ${(x + edge) / 2} 125 ${edge} 125`} />;
      })}
      {apps.slice(0, spots.length).map((a, i) => {
        const [x, y] = spots[i];
        return (
          <g key={a.id} className="hub-app">
            <rect x={x - 27} y={y - 27} width="54" height="54" rx="15" />
            <image href={`/logos/${a.id === "google" ? "gmail" : a.id}.svg`} x={x - 15} y={y - 15} width="30" height="30" />
            {a.on && <circle cx={x + 25} cy={y - 25} r="7" />}
          </g>
        );
      })}
      <rect className="hub-us" x="382" y="95" width="196" height="60" rx="18" />
      <Mark dot="#fff" x={398} y={111} width={38} height={28} />
      <Word x={445} y={112} width={118} height={38} />
    </svg>
  );
}
