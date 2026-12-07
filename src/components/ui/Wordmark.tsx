import Link from "next/link";

export function Wordmark({ className = "", href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={`font-medium tracking-[-0.055em] lowercase leading-none ${className}`} aria-label="modelcorp home">
      modelcorp
    </Link>
  );
}
