/**
 * The logo of an app that can be connected, on a white tile so that every one shows on black.
 * From the CC0 sets gilbarbara/logos and simple-icons. The marks belong to their owners: use them
 * only to name the app, unchanged, never as if they endorse ModelCorp.
 */
export function Logo({ id, small }: { id: string; small?: boolean }) {
  return (
    <span className={small ? "logo logo-sm" : "logo"} aria-hidden>
      <img src={`/logos/${id === "google" ? "gmail" : id}.svg`} alt="" width={28} height={28} loading="lazy" />
      {id === "google" && <img className="logo-too" src="/logos/calendar.svg" alt="" width={16} height={16} loading="lazy" />}
    </span>
  );
}
