export function PageIntro({ eyebrow, title, sub }: { eyebrow: string; title: [string, string?]; sub?: string }) {
  return (
    <section className="mx-auto max-w-[1320px] px-6 pt-32 md:px-10 md:pt-40">
      <div className="grid grid-cols-12 gap-x-6">
        <p className="col-span-12 mb-10 border-t border-line-strong pt-4 font-mono text-[12px] uppercase tracking-[0.16em] text-white md:col-span-3 md:mb-0">{eyebrow}</p>
        <div className="col-span-12 md:col-span-9">
          <h1 className="display text-[clamp(2.6rem,5.6vw,5.2rem)]">
            {title[0]}
            {title[1] && (
              <>
                <br />
                <span>{title[1]}</span>
              </>
            )}
          </h1>
          {sub && <p className="mt-10 max-w-xl text-lg leading-relaxed text-white/80">{sub}</p>}
        </div>
      </div>
    </section>
  );
}

/** Long-form text (legal pages). */
export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-32 pt-20 md:px-10">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-12 max-w-2xl space-y-5 text-[16px] leading-relaxed text-white/80 md:col-span-9 md:col-start-4 [&_h2]:pt-8 [&_h2]:text-[22px] [&_h2]:tracking-[-0.02em] [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
          {children}
        </div>
      </div>
    </div>
  );
}
