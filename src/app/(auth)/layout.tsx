import { Wordmark } from "@/components/ui/Wordmark";
import { FloorPlan } from "@/components/plans/FloorPlan";
import { starterBathroom } from "@/lib/design/presets";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 md:px-12">
        <Wordmark className="text-[26px]" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-16">{children}</div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/30">© {new Date().getFullYear()} modelcorp</p>
      </div>
      <div className="relative hidden overflow-hidden border-l border-line bg-ink-2 lg:block">
        <div className="gridlines absolute inset-0" />
        <div className="absolute inset-0 grid place-items-center p-16">
          <FloorPlan scene={starterBathroom()} className="w-full max-w-xl text-white/80" />
        </div>
        <p className="absolute bottom-10 left-12 right-12 text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.1] tracking-[-0.03em]">
          See the room <span className="text-mute">before the first tile comes off.</span>
        </p>
      </div>
    </div>
  );
}
