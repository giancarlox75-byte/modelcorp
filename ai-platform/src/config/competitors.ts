export const changeKinds = { price: "Price", service: "Service", offer: "Offer", website: "Website", hiring: "Hiring", location: "Location", reviews: "Reviews", other: "Other" } as const;
export type ChangeKind = keyof typeof changeKinds;
export const MAX_COMPETITORS = 20;

export const FIND_COMPETITORS = "Find my closest competitors on the web, save the ones that matter, and tell me what each one offers and charges, with links.";
export const LOOK_NOW = "Look at my saved competitors' public pages now. Save anything that changed with its link, and tell me only what matters to my business.";
export const WATCH = "Every week, look at my saved competitors' public pages. Save changes to prices, services and offers with their links, and tell me only what matters to my business.";
