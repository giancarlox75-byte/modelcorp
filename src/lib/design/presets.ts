import type { DesignScene } from "./types";

/**
 * Starter layout for a new bathroom design. This is a template the user edits,
 * not customer data. Dimensions are a typical 3.0 × 2.6 m primary bath and are
 * replaced by the project's measured dimensions when available.
 */
export function starterBathroom(width = 3.2, depth = 2.6, height = 2.5): DesignScene {
  const hw = width / 2;
  const hd = depth / 2;
  return {
    version: 1,
    room: {
      type: "bathroom",
      width,
      depth,
      height,
      floor: { material: "porcelain_tile", color: "#d9d6d0", tileSize: 0.6 },
      walls: { material: "paint", color: "#ecebe7" },
      accentWall: { material: "marble", color: "#f2f1ee" },
      heatedFloor: false,
    },
    objects: [
      {
        id: "vanity",
        kind: "vanity_floating",
        label: "Floating double vanity",
        position: [-0.35, 0.32, -hd + 0.26],
        rotationY: 0,
        size: [1.5, 0.5, 0.5],
        color: "#2a2a2a",
        finish: "brushed_gold",
      },
      {
        id: "mirror",
        kind: "mirror",
        label: "Backlit mirror",
        position: [-0.35, 1.08, -hd + 0.02],
        rotationY: 0,
        size: [1.3, 0.8, 0.03],
        color: "#cfd3d6",
        finish: "brushed_gold",
      },
      {
        id: "shower",
        kind: "shower_walkin",
        label: "Walk-in shower",
        position: [hw - 0.6, 0, -hd + 0.6],
        rotationY: 0,
        size: [1.2, 2.1, 1.2],
        color: "#ffffff",
        finish: "brushed_gold",
      },
      {
        id: "tub",
        kind: "tub_freestanding",
        label: "Freestanding soaking tub",
        position: [-hw + 0.95, 0, hd - 0.6],
        rotationY: 0,
        size: [1.65, 0.6, 0.8],
        color: "#f7f7f5",
        finish: "brushed_gold",
      },
      {
        id: "toilet",
        kind: "toilet",
        label: "Wall-hung toilet",
        position: [hw - 0.35, 0, hd - 0.7],
        rotationY: -Math.PI / 2,
        size: [0.38, 0.76, 0.66],
        color: "#f7f7f5",
        finish: "brushed_gold",
      },
      {
        id: "pendant",
        kind: "pendant",
        label: "Globe pendant",
        position: [-hw + 0.95, 1.75, hd - 0.6],
        rotationY: 0,
        size: [0.3, 0.3, 0.3],
        color: "#f5f1e8",
        finish: "brushed_gold",
      },
      {
        id: "plant",
        kind: "plant",
        label: "Potted plant",
        position: [0.55, 0, hd - 0.35],
        rotationY: 0,
        size: [0.35, 0.9, 0.35],
        color: "#3d4a3a",
        finish: "matte_black",
      },
    ],
  };
}

/* ─────────────────────────── Other rooms ─────────────────────────── */

type Obj = DesignScene["objects"][number];
const o = (id: string, kind: Obj["kind"], label: string, position: Obj["position"], size: Obj["size"], color: string, extra: Partial<Obj> = {}): Obj => ({
  id,
  kind,
  label,
  position,
  rotationY: 0,
  size,
  color,
  finish: "brushed_nickel",
  ...extra,
});

/**
 * Kitchen: a run on the back wall (fridge, cabinets, range under a hood, sink,
 * dishwasher), wall cabinets above, and an island with seating. Backsplash is
 * the accent surface.
 */
export function starterKitchen(width = 4.6, depth = 3.9, height = 2.6): DesignScene {
  const L = -width / 2;
  const bz = -depth / 2 + 0.305;
  const wz = -depth / 2 + 0.165;
  const cab = "#f1efea";
  const counter = { counter: "quartz", style: "shaker" };
  const islandZ = Math.min(depth / 2 - 1.2, -depth / 2 + 2.2);
  const objects: Obj[] = [
    o("fridge", "fridge", "Refrigerator, 36″", [L + 0.455, 0, -depth / 2 + 0.38], [0.91, 1.78, 0.76], "#c9cbcd"),
    o("base1", "cabinet_base", "Base cabinet, 24″", [L + 1.215, 0, bz], [0.61, 0.91, 0.61], cab, { props: { ...counter } }),
    o("range", "range", "Range, 30″", [L + 1.9, 0, -depth / 2 + 0.33], [0.76, 0.91, 0.66], "#c9cbcd"),
    o("base2", "cabinet_base", "Base cabinet, 24″", [L + 2.585, 0, bz], [0.61, 0.91, 0.61], cab, { props: { ...counter } }),
    o("sink", "cabinet_sink", "Sink base, 36″", [L + 3.345, 0, bz], [0.91, 0.91, 0.61], cab, { props: { ...counter } }),
    o("dw", "dishwasher", "Dishwasher, 24″", [L + 4.105, 0, bz], [0.61, 0.88, 0.61], "#c9cbcd"),
    o("wall1", "cabinet_wall", "Wall cabinet, 24″", [L + 1.215, 1.37, wz], [0.61, 0.76, 0.33], cab),
    o("hood", "range_hood", "Range hood, 30″", [L + 1.9, 1.55, -depth / 2 + 0.25], [0.76, 0.5, 0.5], "#c9cbcd"),
    o("wall2", "cabinet_wall", "Wall cabinets, 84″", [L + 2.28 + 1.065, 1.37, wz], [2.13, 0.76, 0.33], cab),
    o("island", "island", "Island with seating", [0.25, 0, islandZ], [2.13, 0.91, 0.99], "#3b4a42", { props: { counter: "quartz", style: "shaker", seating: true } }),
    o("pend1", "pendant", "Island pendant", [-0.3, 1.6, islandZ], [0.3, 0.3, 0.3], "#f5f1e8", { props: { cct: 2700 } }),
    o("pend2", "pendant", "Island pendant", [0.8, 1.6, islandZ], [0.3, 0.3, 0.3], "#f5f1e8", { props: { cct: 2700 } }),
  ];
  return {
    version: 1,
    room: {
      type: "kitchen",
      width,
      depth,
      height,
      floor: { material: "hardwood", color: "#b48c62" },
      walls: { material: "paint", color: "#f3efe6" },
      accentWall: { material: "subway_tile", color: "#f4f4f2" },
    },
    objects,
  };
}

export function starterLivingRoom(width = 5.0, depth = 4.2, height = 2.6): DesignScene {
  return {
    version: 1,
    room: {
      type: "living_room",
      width,
      depth,
      height,
      floor: { material: "hardwood", color: "#b48c62" },
      walls: { material: "paint", color: "#ecebe7" },
      accentWall: { material: "paint", color: "#cfc8bd" },
    },
    objects: [
      o("media", "media_wall", "Built-in media wall", [0, 0, -depth / 2 + 0.2], [3.0, 2.3, 0.4], "#f1efea", { props: { tvSize: 65 } }),
      o("rug", "rug", "Area rug", [0, 0, 0.2], [2.4, 0.01, 3.0], "#d8d1c4"),
      o("sofa", "sofa", "Sofa", [0, 0, depth / 2 - 0.55], [2.3, 0.82, 0.95], "#a9a39a", { rotationY: Math.PI }),
      o("coffee", "coffee_table", "Coffee table", [0, 0, 0.35], [1.2, 0.4, 0.6], "#6b5a45"),
      o("chair", "armchair", "Armchair", [width / 2 - 0.6, 0, 0.1], [0.85, 0.85, 0.85], "#444442", { rotationY: -Math.PI / 2 }),
      o("can1", "recessed_light", "Recessed light", [-1.2, height - 0.03, -0.6], [0.15, 0.03, 0.15], "#ffffff", { props: { cct: 2700 } }),
      o("can2", "recessed_light", "Recessed light", [1.2, height - 0.03, -0.6], [0.15, 0.03, 0.15], "#ffffff", { props: { cct: 2700 } }),
      o("can3", "recessed_light", "Recessed light", [-1.2, height - 0.03, 1.0], [0.15, 0.03, 0.15], "#ffffff", { props: { cct: 2700 } }),
      o("can4", "recessed_light", "Recessed light", [1.2, height - 0.03, 1.0], [0.15, 0.03, 0.15], "#ffffff", { props: { cct: 2700 } }),
      o("plant", "plant", "Potted plant", [-width / 2 + 0.35, 0, depth / 2 - 0.4], [0.4, 1.2, 0.4], "#3d4a3a", { finish: "matte_black" }),
    ],
  };
}

export function starterBedroom(width = 4.2, depth = 3.9, height = 2.5): DesignScene {
  const bedZ = -depth / 2 + 1.05;
  // Closet in the back-left corner, bed centered in the remaining wall.
  const bx = Math.min(width / 2 - 1.45, (-width / 2 + 1.25 + width / 2) / 2);
  return {
    version: 1,
    room: {
      type: "bedroom",
      width,
      depth,
      height,
      floor: { material: "hardwood", color: "#b48c62" },
      walls: { material: "paint", color: "#ecebe7" },
      accentWall: { material: "paint", color: "#c3ccd2" },
    },
    objects: [
      o("rug", "rug", "Area rug", [bx, 0, bedZ + 0.3], [2.4, 0.01, 2.6], "#d8d1c4"),
      o("bed", "bed", "Queen bed", [bx, 0, bedZ], [1.6, 1.1, 2.1], "#e9e4da"),
      o("ns1", "nightstand", "Nightstand", [bx - 1.15, 0, -depth / 2 + 0.24], [0.5, 0.6, 0.42], "#6b5a45"),
      o("ns2", "nightstand", "Nightstand", [bx + 1.15, 0, -depth / 2 + 0.24], [0.5, 0.6, 0.42], "#6b5a45"),
      o("closet", "closet_system", "Built-in closet system", [-width / 2 + 0.62, 0, -depth / 2 + 0.3], [1.22, 2.3, 0.6], "#f1efea"),
      o("dresser", "dresser", "Dresser", [width / 2 - 0.25, 0, depth / 2 - 0.9], [1.2, 0.8, 0.5], "#6b5a45", { rotationY: -Math.PI / 2 }),
      o("pend", "pendant", "Ceiling light", [bx, height - 0.55, 0.2], [0.4, 0.4, 0.4], "#f5f1e8", { props: { cct: 2700 } }),
    ],
  };
}

export function starterBasement(width = 6.0, depth = 5.0, height = 2.4): DesignScene {
  const cans: Obj[] = [];
  for (const x of [-width / 4, width / 4]) for (const z of [-depth / 4, depth / 4]) cans.push(o(`can${cans.length + 1}`, "recessed_light", "Recessed light", [x, height - 0.03, z], [0.15, 0.03, 0.15], "#ffffff", { props: { cct: 3000 } }));
  return {
    version: 1,
    room: {
      type: "basement",
      width,
      depth,
      height,
      floor: { material: "luxury_vinyl", color: "#9a7b5c" },
      walls: { material: "paint", color: "#ecebe7" },
      accentWall: { material: "paint", color: "#4a4a48" },
    },
    objects: [
      o("media", "media_wall", "Media wall", [0.4, 0, -depth / 2 + 0.2], [3.2, 2.1, 0.4], "#2a2a2a", { props: { tvSize: 75 } }),
      o("bar", "wet_bar", "Wet bar", [-width / 2 + 0.32, 0, 0.4], [2.4, 2.1, 0.61], "#2c3646", { rotationY: Math.PI / 2, props: { counter: "quartz", style: "slab" } }),
      o("rug", "rug", "Area rug", [0.6, 0, 0.6], [3.0, 0.01, 3.4], "#bdb5a7"),
      o("sofa", "sofa", "Sectional sofa", [0.6, 0, depth / 2 - 0.9], [3.0, 0.82, 1.0], "#7b756d", { rotationY: Math.PI }),
      o("coffee", "coffee_table", "Coffee table", [0.6, 0, 0.6], [1.3, 0.4, 0.7], "#6b5a45"),
      ...cans,
    ],
  };
}

export function starterScene(type: DesignScene["room"]["type"], w?: number, d?: number, h?: number): DesignScene {
  switch (type) {
    case "kitchen":
      return starterKitchen(w, d, h);
    case "living_room":
      return starterLivingRoom(w, d, h);
    case "bedroom":
      return starterBedroom(w, d, h);
    case "basement":
      return starterBasement(w, d, h);
    default:
      return starterBathroom(w, d, h);
  }
}
