/**
 * Content for the public remodeling service pages. It describes what the
 * company designs and builds and the choices a homeowner makes. It makes no
 * price, timeline or volume claims: those come from the written proposal.
 */
export interface Service {
  slug: string;
  name: string;
  /** leads.room_type value used to preselect the booking form. */
  room: string;
  eyebrow: string;
  title: [string, string];
  intro: string;
  metaDescription: string;
  scope: { t: string; d: string }[];
  options: { group: string; items: string[] }[];
  planning: { t: string; d: string }[];
  faqs: { q: string; a: string }[];
}

export const SERVICES: Service[] = [
  {
    slug: "kitchens",
    name: "Kitchens",
    room: "kitchen",
    eyebrow: "Kitchen remodeling",
    title: ["A kitchen that works", "the way you cook."],
    intro:
      "From new cabinet fronts and countertops to a full gut and new layout. We measure the room, design it with you in 3D, and give you a written price before anything is torn out.",
    metaDescription:
      "Kitchen remodeling designed in 3D. Cabinets, countertops, islands, lighting and layout changes, with a written proposal before work begins. Book a free in-home consultation.",
    scope: [
      { t: "Full kitchen remodel", d: "New layout, cabinets, counters, flooring, lighting and appliances, coordinated as one project." },
      { t: "Cabinet & countertop replacement", d: "Keep the footprint, replace what you see and touch every day." },
      { t: "Islands & peninsulas", d: "Add seating, storage and prep space, sized to keep clearances comfortable." },
      { t: "Open-concept changes", d: "Opening a wall to the living space, reviewed by licensed professionals before it's planned." },
      { t: "Lighting & electrical", d: "Recessed, pendant and under-cabinet lighting, plus outlets where you actually need them." },
      { t: "Flooring & backsplash", d: "Tile, wood and luxury vinyl floors, and a backsplash that ties the room together." },
    ],
    options: [
      { group: "Cabinets", items: ["Shaker", "Flat-panel / slab", "Raised panel", "Inset", "Painted or stained", "Two-tone", "Open shelving", "Glass fronts"] },
      { group: "Cabinet storage", items: ["Pull-out pantry", "Drawer base cabinets", "Corner pull-outs", "Trash & recycling pull-out", "Spice & utensil inserts", "Appliance garage"] },
      { group: "Countertops", items: ["Quartz", "Granite", "Marble", "Quartzite", "Butcher block", "Solid surface", "Laminate"] },
      { group: "Backsplash", items: ["Subway tile", "Zellige", "Large-format porcelain", "Slab backsplash", "Mosaic", "Natural stone"] },
      { group: "Sinks & faucets", items: ["Undermount", "Farmhouse / apron", "Single or double bowl", "Pull-down faucet", "Pot filler", "Filtered water tap"] },
      { group: "Appliances", items: ["Range or cooktop + wall oven", "Range hood or downdraft", "Built-in or freestanding fridge", "Dishwasher", "Microwave drawer", "Wine or beverage fridge"] },
      { group: "Lighting", items: ["Recessed", "Pendants over the island", "Under-cabinet LED", "In-cabinet lighting", "Dimmers"] },
      { group: "Hardware & finishes", items: ["Matte black", "Brushed nickel", "Brushed or polished brass", "Chrome", "Knobs, pulls or edge pulls"] },
      { group: "Flooring", items: ["Hardwood", "Engineered wood", "Luxury vinyl plank", "Porcelain tile", "Natural stone"] },
    ],
    planning: [
      { t: "Layout first", d: "We plan the work zones (prep, cooking, cleanup and storage) and check walkway clearances before choosing finishes." },
      { t: "Appliances drive the design", d: "Appliance sizes set cabinet openings, so we settle them early in the 3D design." },
      { t: "Permits where required", d: "Plumbing, electrical and wall changes may need permits and inspections. Your proposal says which apply." },
    ],
    faqs: [
      { q: "Can I keep my current layout?", a: "Yes. Keeping plumbing and appliances where they are is often the simplest path. The 3D design shows both options so you can compare." },
      { q: "Can you remove a wall?", a: "Often, but not always. Whether a wall can come out, and what it takes, is decided by licensed professionals after an on-site review, before it goes into your proposal." },
      { q: "Do I have to buy appliances through you?", a: "No. We can include them or design around models you choose. We just need the exact models to size the cabinets." },
      { q: "How long will I be without a kitchen?", a: "It depends on scope and on product lead times, especially cabinets. Your proposal includes a schedule, and we can plan a temporary kitchen setup." },
    ],
  },
  {
    slug: "bathrooms",
    name: "Bathrooms",
    room: "bathroom",
    eyebrow: "Bathroom remodeling",
    title: ["The bathroom you've", "been picturing."],
    intro:
      "Primary suites, hall baths and powder rooms. Walk through your new bathroom in 3D, try every tile and fixture, and get a written proposal before demolition starts.",
    metaDescription:
      "Bathroom remodeling designed in 3D. Walk-in showers, tub-to-shower conversions, vanities, tile and heated floors, with a written proposal before work begins. Book a free consultation.",
    scope: [
      { t: "Full bathroom remodel", d: "Down to the studs: new layout, waterproofing, tile, fixtures, lighting and ventilation." },
      { t: "Tub-to-shower conversion", d: "Replace a tub with a walk-in shower, with or without a curb." },
      { t: "Walk-in & curbless showers", d: "Glass enclosures, niches, benches and linear drains, waterproofed properly." },
      { t: "Primary suite upgrades", d: "Double vanities, freestanding tubs, separate showers and water closets." },
      { t: "Powder rooms & hall baths", d: "Small rooms, big impact: vanity, tile, lighting and a fresh look." },
      { t: "Accessibility", d: "Grab bars, comfort-height toilets, wider entries and low-threshold showers." },
    ],
    options: [
      { group: "Showers", items: ["Walk-in", "Curbless", "Tub/shower combo", "Steam-ready", "Built-in bench", "Recessed niches", "Linear or center drain"] },
      { group: "Glass & enclosures", items: ["Frameless", "Semi-frameless", "Fixed panel", "Sliding", "Hinged door"] },
      { group: "Tubs", items: ["Freestanding", "Alcove", "Drop-in", "Soaking", "Walk-in tub"] },
      { group: "Vanities", items: ["Single or double", "Floating / wall-hung", "Furniture-style", "Integrated top", "Vessel or undermount sink"] },
      { group: "Tile", items: ["Large-format porcelain", "Marble", "Subway", "Zellige", "Mosaic", "Hexagon", "Wood-look porcelain", "Full-height walls"] },
      { group: "Toilets", items: ["Comfort height", "Wall-hung", "One-piece", "Dual-flush", "Bidet seat"] },
      { group: "Fixtures & finishes", items: ["Rain head", "Handheld shower", "Thermostatic valve", "Matte black", "Brushed nickel", "Brass", "Chrome"] },
      { group: "Comfort", items: ["Heated floors", "Heated towel rail", "Quiet exhaust fan", "Lighted or anti-fog mirror", "Dimmable lighting"] },
    ],
    planning: [
      { t: "Waterproofing is everything", d: "Showers get a complete waterproofing system under the tile. It's the part you'll never see and the part that matters most." },
      { t: "Moving plumbing costs more", d: "Keeping the toilet, shower and sinks near their current spots keeps cost down. The 3D design shows what changes." },
      { t: "Ventilation", d: "A properly sized, ducted exhaust fan protects your new finishes from moisture." },
    ],
    faqs: [
      { q: "Can I see my bathroom before you start?", a: "Yes. That's the point. You walk through it in 3D with your designer, change tile, fixtures and layout live, and approve the design before anything is ordered." },
      { q: "Can you convert my tub to a walk-in shower?", a: "Usually, yes. We confirm the drain location and floor structure on site, and your proposal reflects what's needed." },
      { q: "Will I need a permit?", a: "Many bathroom remodels that touch plumbing or electrical need permits. Your proposal states which apply, and the licensed contractor pulls them." },
      { q: "Do you remodel small bathrooms and powder rooms?", a: "Yes, from powder rooms to primary suites." },
    ],
  },
  {
    slug: "basements",
    name: "Basements",
    room: "basement",
    eyebrow: "Basement finishing",
    title: ["Turn the basement into", "the best room in the house."],
    intro:
      "Family rooms, home theaters, guest suites, gyms, offices and basement bathrooms. We plan the whole floor in 3D around your mechanicals, and give you a written price before work starts.",
    metaDescription:
      "Basement finishing and remodeling designed in 3D. Family rooms, bedrooms, bathrooms, wet bars, theaters and gyms, with a written proposal before work begins. Book a free consultation.",
    scope: [
      { t: "Full basement finishing", d: "Framing, insulation, drywall, flooring, lighting and trim, turning bare space into living space." },
      { t: "Basement bathrooms", d: "Full or half baths, including the drain and pumping solutions basements often need." },
      { t: "Guest suites & bedrooms", d: "Bedrooms planned with the egress windows and closets that make them real bedrooms." },
      { t: "Wet bars & kitchenettes", d: "Cabinets, counters, a sink and beverage fridge for entertaining downstairs." },
      { t: "Theaters, gyms & offices", d: "Dedicated rooms with the lighting, outlets and flooring each use needs." },
      { t: "Storage & mechanical rooms", d: "Keep access to the furnace, water heater and panel, and add organized storage." },
    ],
    options: [
      { group: "Rooms", items: ["Family room", "Home theater", "Guest bedroom", "Home office", "Home gym", "Playroom", "Wet bar", "Bathroom", "Laundry"] },
      { group: "Flooring", items: ["Luxury vinyl plank", "Engineered wood", "Carpet", "Porcelain tile", "Rubber gym flooring", "Polished concrete"] },
      { group: "Walls & ceilings", items: ["Drywall ceilings", "Drop ceilings for access", "Accent walls", "Built-in shelving", "Soundproofing"] },
      { group: "Lighting", items: ["Recessed", "Dimmable zones", "Theater lighting", "Wall sconces"] },
      { group: "Features", items: ["Fireplace", "Built-in media wall", "Kitchenette", "Under-stair storage", "Glass-walled gym or office"] },
    ],
    planning: [
      { t: "Moisture comes first", d: "Any water or dampness issues need to be addressed before finishing. We look for signs during the consultation." },
      { t: "Ceiling height & mechanicals", d: "Ducts, beams and pipes shape the ceiling. We model them in 3D so there are no surprises." },
      { t: "Bedrooms need egress", d: "A basement bedroom generally needs an egress window. Requirements vary, and your proposal states them." },
    ],
    faqs: [
      { q: "Can you add a bathroom to my basement?", a: "In many homes, yes. If the drain is below the sewer line, it may need an ejector pump or an up-flush system. We assess this on site." },
      { q: "Can a basement room count as a bedroom?", a: "Only if it meets local requirements, typically including an egress window and minimum ceiling height. We plan for this from the start." },
      { q: "What about my furnace and water heater?", a: "We design around them, keeping service access, and can enclose them in a finished mechanical room." },
      { q: "Do I need a permit to finish a basement?", a: "Usually. The licensed contractor handles permits and inspections, and your proposal lists them." },
    ],
  },
  {
    slug: "living-spaces",
    name: "Living spaces & bedrooms",
    room: "living_room",
    eyebrow: "Living rooms, bedrooms & more",
    title: ["Rooms you'll actually", "want to spend time in."],
    intro:
      "Living rooms, family rooms, primary bedrooms, home offices and laundry rooms. New layouts, built-ins, flooring, lighting and finishes, designed in 3D first.",
    metaDescription:
      "Living room, bedroom, home office and laundry room remodeling designed in 3D. Built-ins, flooring, lighting, fireplaces and closets, with a written proposal first. Book a free consultation.",
    scope: [
      { t: "Living & family rooms", d: "Flooring, lighting, built-ins, fireplace surrounds and layout changes." },
      { t: "Primary bedrooms", d: "Walk-in closets, accent walls, lighting and a connected primary bath." },
      { t: "Home offices", d: "Built-in desks and storage, good lighting, and power and data where you work." },
      { t: "Laundry & mudrooms", d: "Cabinets, counters, a utility sink, lockers and benches." },
      { t: "Built-ins & millwork", d: "Bookcases, media walls, window seats, wainscoting and trim." },
      { t: "Flooring throughout", d: "One continuous floor across rooms, or the right material for each." },
    ],
    options: [
      { group: "Built-ins", items: ["Media wall", "Bookcases", "Window seat", "Built-in desk", "Mudroom lockers", "Closet systems"] },
      { group: "Flooring", items: ["Hardwood", "Engineered wood", "Luxury vinyl plank", "Carpet", "Porcelain tile"] },
      { group: "Walls & trim", items: ["Wainscoting", "Board and batten", "Shiplap", "Crown molding", "Paneling", "Accent paint"] },
      { group: "Fireplaces", items: ["Electric insert", "Gas insert", "Stone or tile surround", "Floating mantel"] },
      { group: "Lighting", items: ["Recessed", "Statement fixtures", "Wall sconces", "Cove lighting", "Smart dimmers"] },
      { group: "Closets", items: ["Walk-in", "Reach-in systems", "Islands and drawers", "Lighting"] },
    ],
    planning: [
      { t: "Light and flow", d: "We start with how you move through the room and where the light comes from." },
      { t: "Walls and structure", d: "Moving or opening walls is reviewed by licensed professionals before it's included in a proposal." },
      { t: "Finish once", d: "Matching flooring and trim across connected rooms is easier to plan together than piece by piece." },
    ],
    faqs: [
      { q: "Do you do smaller projects like built-ins or flooring?", a: "Tell us what you have in mind in the booking form. We'll let you know if it's a fit." },
      { q: "Can you do more than one room at once?", a: "Yes. Planning connected rooms together usually gives a better result, and the 3D design shows how they flow." },
      { q: "Can you open up my floor plan?", a: "Sometimes. Load-bearing walls, ducts and plumbing determine what's possible. Licensed professionals review it before it's in your proposal." },
    ],
  },
];

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);

/** Steps shown on the home page and How it works. */
export const PROCESS = [
  {
    t: "Free in-home consultation",
    d: "A designer comes to your home, measures and photographs the room, and talks through what you want, how you live, and your budget.",
  },
  {
    t: "Design it together in 3D",
    d: "See your new room in true 3D. Move the island, swap the tile, try a different vanity, and see the changes live, right at your table.",
  },
  {
    t: "Written proposal",
    d: "You get a written proposal with scope, selections and price. Nothing is ordered and no work begins until you sign.",
  },
  {
    t: "We coordinate the work",
    d: "Qualified, appropriately licensed and insured contractors do the work, coordinated by your project team from demolition to final walkthrough.",
  },
];

export const GENERAL_FAQS = [
  { q: "Is the consultation really free?", a: "Yes. There's no cost and no obligation for the in-home design consultation." },
  {
    q: "What happens at the consultation?",
    a: "A designer measures and photographs the room, learns what you want, and starts the design with you in 3D. Most visits take about an hour or two, depending on the project.",
  },
  {
    q: "Can you give me a price at the consultation?",
    a: "Our 3D tool shows a planning estimate that updates as you make choices. Your final price comes in a written proposal after we confirm measurements, scope and products.",
  },
  {
    q: "Who does the construction?",
    a: "Construction is performed by licensed and insured contractors. Structural, electrical, plumbing and permit decisions are made by licensed professionals.",
  },
  {
    q: "Do you offer financing?",
    a: "Many homeowners finance their remodel. Ask your designer about financing options, or see our financing page.",
  },
  {
    q: "Are the 3D designs exactly what I'll get?",
    a: "The 3D design is built from your room's measurements and the selections you make. It's a planning tool. Your signed proposal and selections are what get built.",
  },
  { q: "Which rooms do you remodel?", a: "Kitchens, bathrooms, basements, living rooms, bedrooms, home offices and laundry rooms." },
];
