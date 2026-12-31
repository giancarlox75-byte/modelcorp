import { trades } from "@/config/trades";

export const TradeOptions = () =>
  ([["Home services", true], ["Other businesses", false]] as const).map(([label, home]) => (
    <optgroup key={label} label={label}>
      {trades.filter((t) => Boolean(t.home) === home).map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </optgroup>
  ));
