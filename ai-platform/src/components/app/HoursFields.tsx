import type { Hours } from "@/lib/platform/clock";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const short = (t: string) => t.replace(/^0/, "");

/** One box for each day, read back by hoursFrom. */
export function HoursFields({ hours, legend }: { hours: Hours; legend: string }) {
  return (
    <fieldset className="hours">
      <legend>{legend} Write 9:00-17:00, or 9:00-12:00, 13:00-17:00 with a break. Leave a closed day empty.</legend>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <div className="field" key={d}>
          <label htmlFor={`day${d}`}>{days[d]}</label>
          <input id={`day${d}`} name={`day${d}`} maxLength={100} defaultValue={(hours[d] ?? []).map(([a, b]) => `${short(a)}-${short(b)}`).join(", ")} />
        </div>
      ))}
    </fieldset>
  );
}
