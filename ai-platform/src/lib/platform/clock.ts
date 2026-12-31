/** Days and times where a customer is, with daylight saving taken care of. */

const formats = new Map<string, Intl.DateTimeFormat>();
function format(zone: string) {
  let f = formats.get(zone);
  if (!f) formats.set(zone, (f = new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })));
  return f;
}

export const realZone = (zone: string) => {
  try {
    return Boolean(format(zone));
  } catch {
    return false;
  }
};

/** What the calendar and the clock on the wall say at a moment. */
export function local(at: number, zone: string) {
  const p = Object.fromEntries(format(realZone(zone) ? zone : "UTC").formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** The moment a local time happens. Null when the clocks skip it. */
export function moment(day: string, time: string, zone: string) {
  const want = Date.parse(`${day}T${time}:00Z`);
  let at = want;
  for (let n = 0; n < 3; n++) {
    const l = local(at, zone);
    const off = Date.parse(`${l.day}T${l.time}:00Z`) - want;
    if (!off) return at;
    at -= off;
  }
  return null;
}

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Today's date where the customer is. */
export const today = (account: { timezone: string }, plusDays = 0) => addDays(local(Date.now(), account.timezone).day, plusDays);

export type Hours = Record<string, [string, string][]>;

/** Whether it's open at a moment, and until or from when. Null when nobody said the hours. */
export function opening(hours: Hours, at: number, zone: string) {
  if (!Object.values(hours).some((h) => h.length)) return null;
  const first = local(at, zone).day;
  for (let n = 0; n < 8; n++) {
    const day = addDays(first, n);
    for (const [from, to] of hours[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? []) {
      const [a, b] = [moment(day, from, zone), moment(day, to, zone)];
      if (a === null || b === null || b <= at) continue;
      return a <= at ? { open: true, says: `Open until ${clock(b, zone)}` } : { open: false, says: `Closed. Opens ${n ? longDay(a, zone) : "today"} at ${clock(a, zone)}` };
    }
  }
  return null;
}

export const clock = (at: number | string, zone: string) => new Date(at).toLocaleTimeString("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });
export const longDay = (at: number | string, zone: string) => new Date(at).toLocaleDateString("en-US", { timeZone: zone, weekday: "long", month: "long", day: "numeric" });
export const placeName = (zone: string) => (zone === "UTC" ? "UTC" : zone.split("/").pop()!.replace(/_/g, " "));
