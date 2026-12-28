export const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const moment = (d: string) => `${new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC`;
export const dollars = (micros: number) => (micros / 1e6).toLocaleString("en-US", { style: "currency", currency: "USD" });
