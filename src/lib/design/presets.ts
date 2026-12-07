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
