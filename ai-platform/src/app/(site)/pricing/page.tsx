import type { Metadata } from "next";
import { Fragment } from "react";
import { Closing, Faq, PageHead } from "@/components/Page";
import { Pricing } from "@/components/Pricing";
import { comparison, plans, pricingFaq, usd } from "@/config/plans";

const paid = plans.filter((p) => p.price.monthly);
export const metadata: Metadata = {
  title: "Pricing",
  description: `Start free with no card. ${paid.map((p) => `${p.name} is ${usd(p.price.monthly)} a month`).join(", ")}. Every limit listed, no automatic overage charges.`,
  alternates: { canonical: "/pricing" },
};

const cell = (v: boolean | string) => (v === true ? "Included" : v === false ? "Not included" : v);

export default function PricingPage() {
  return (
    <>
      <PageHead title="Start free. Pay when it's useful." intro="Every limit is on this page. No card to begin, no charges you didn't choose." />
      <section className="page-body white">
        <div className="wrap">
          <h2 className="sr">Plans</h2>
          <Pricing />
          <div className="split-gap">
            <h2>What&rsquo;s in each plan</h2>
            <div className="compare" role="region" aria-label="Plan comparison" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr">Feature</span>
                    </th>
                    {plans.map((p) => (
                      <th key={p.id} scope="col">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((g) => (
                    <Fragment key={g.group}>
                      <tr className="group">
                        <th colSpan={4} scope="colgroup">
                          {g.group}
                        </th>
                      </tr>
                      {g.rows.map(([label, ...v]) => (
                        <tr key={label}>
                          <th scope="row">{label}</th>
                          {v.map((x, i) => (
                            <td key={i} style={x ? { color: "var(--fg)" } : undefined}>
                              {cell(x)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="split split-gap">
            <h2>Questions about paying</h2>
            <Faq items={pricingFaq} />
          </div>
        </div>
      </section>
      <Closing location="pricing" title="Look around first. It's free." />
    </>
  );
}
