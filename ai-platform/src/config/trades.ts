/** Ready-made setups. They fill in what's the same for everyone in a trade, and never a price: that's the owner's to decide. */
export type Trade = { id: string; name: string; services: [name: string, minutes: number, about: string][]; tasks: string[]; asks: string[] };

export const trades: Trade[] = [
  {
    id: "contractor",
    name: "Contractor or home services",
    services: [["Site visit and estimate", 60, "We look at the job and measure up."], ["Phone call about your project", 20, "Tell us what you have in mind."]],
    tasks: ["Add your license and insurance details to your invoices, under Settings", "Add the customers you're quoting now", "Send the oldest quote without an answer a friendly nudge"],
    asks: ["Write a quote for a job. Here's what the customer wants: ", "Build me a website that brings in estimate requests.", "Which of my quotes should I follow up on today?"],
  },
  {
    id: "salon",
    name: "Salon, barber or beauty",
    services: [["Haircut", 45, ""], ["Color consultation", 20, "We talk through what you'd like and what it takes."], ["Full appointment", 120, ""]],
    tasks: ["Set your opening hours under Bookings", "Put your booking link in your social media profiles", "Write down your cancellation rule and show it on the booking page"],
    asks: ["Write a message that brings back customers I haven't seen in a while.", "Build me a one-page website with a link to my booking page.", "Plan two weeks of social media posts for my salon."],
  },
  {
    id: "cleaning",
    name: "Cleaning service",
    services: [["First visit and estimate", 30, "We see the space and agree what's included."], ["Regular clean", 120, ""], ["Deep clean", 240, ""]],
    tasks: ["Set up a repeat invoice for each regular customer", "Write a checklist of what a regular clean includes", "Keep your team's days off free under Bookings"],
    asks: ["Write a quote for a weekly clean: ", "Make me a checklist app my cleaners can tick off on their phone.", "Write an email that turns one-off customers into regulars."],
  },
  {
    id: "shop",
    name: "Online shop",
    services: [],
    tasks: ["Connect Shopify under Connections", "Write down your returns policy", "List your five best sellers and what each one costs you"],
    asks: ["Look at my shop and tell me what to fix first.", "Write product descriptions for these items: ", "Make a profit calculator for my products: price, cost, shipping and fees."],
  },
  {
    id: "amazon",
    name: "Selling on Amazon (FBA)",
    services: [],
    tasks: ["Decide what you can spend on your first order, including ads and samples", "Open an Amazon seller account and check which kinds of product need approval", "Pick three product ideas and work out the profit on each, under Products", "Order samples from at least two suppliers"],
    asks: ["Help me start selling on Amazon with FBA. Ask me what you need to know, then make me a plan.", "Find me a product to sell on Amazon. My budget and interests are: ", "Update my products from the Amazon report I'm attaching, and tell me what to reorder."],
  },
  {
    id: "food",
    name: "Café, bakery or catering",
    services: [["Tasting", 45, "Try before you order for an event."], ["Event planning call", 20, "Date, number of guests, and what you'd like."]],
    tasks: ["Write down what each of your best sellers costs to make", "Make a price list for catering", "Check that your opening hours are right everywhere online"],
    asks: ["Write a quote for catering an event: ", "Build me a website with our menu and opening hours.", "Work out what this recipe costs me and what to charge: "],
  },
  {
    id: "consulting",
    name: "Consultant, freelancer or agency",
    services: [["Introduction call", 30, "See if we're a good fit."], ["Working session", 60, ""]],
    tasks: ["Set up a repeat invoice for each monthly client", "Write down your standard terms", "List three past clients to get back in touch with"],
    asks: ["Write a proposal for this client: ", "Make a presentation that explains what I do.", "Turn these meeting notes into decisions and next steps: "],
  },
  {
    id: "fitness",
    name: "Trainer, coach or tutor",
    services: [["First session", 60, "We talk about your goal and make a plan."], ["Regular session", 60, ""]],
    tasks: ["Set your available hours under Bookings", "Set up a repeat invoice for people who pay monthly", "Write down your rule for missed sessions"],
    asks: ["Write a four-week plan for a client who wants to: ", "Make a progress tracker app for my clients.", "Write an email to people who stopped coming."],
  },
];
export const getTrade = (id?: string | null) => trades.find((t) => t.id === id);
