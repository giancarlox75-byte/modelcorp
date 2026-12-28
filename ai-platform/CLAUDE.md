# ModelCorp AI platform

Standalone Next.js marketing site. The repository root is a different product (home remodeling). Don't mix them, and don't share its Supabase project.

## Direction

ModelCorp is an AI business intelligence and execution platform: it understands a business, finds what is missing, helps the owner act, and checks whether it worked. It is not a chatbot and not a new foundation model.

- Line: "Your business is missing something. ModelCorp finds it."
- Core loop: finding, evidence, approval, action, result.
- First customers: contractors and remodelers, starting with estimates that never got a follow-up. This is a research recommendation, still to be proven with real contractors before the product is built.

## Rules for this site

- Black (#0a0a0a) and white only. Space Grotesk. No accent colour, gradients or glow.
- State is shown by pattern: solid = available or done, hatched = in progress or first release, outline = later or queued, dashed = vision.
- Never invent customers, numbers, certifications, integrations or competitor claims. Samples are labelled as samples.
- Each platform part carries a status in `src/config/platform.ts`. Change it only when the product changes.
- Findings separate what is verified, likely and not known. Failures are shown too.
- Plain words, short sentences.
- Motion respects `prefers-reduced-motion`.
