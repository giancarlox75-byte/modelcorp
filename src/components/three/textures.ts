"use client";

import * as THREE from "three";
import type { SurfaceMaterialKey } from "@/lib/design/types";

/**
 * Procedural material textures generated on a canvas. These are real
 * tiling textures mapped in world units (not flat images placed in a scene),
 * so tile sizes stay correct as surfaces resize. When a catalog product has
 * scanned PBR textures, they replace these via the material loader.
 */

const cache = new Map<string, THREE.CanvasTexture>();
const SIZE = 512;

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

function drawTiles(ctx: CanvasRenderingContext2D, base: string, cols: number, rows: number, grout: string, jitter = 0.03, offsetRows = false) {
  const r = rand(7);
  const w = SIZE / cols;
  const h = SIZE / rows;
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const g = Math.max(2, SIZE / 256);
  for (let y = 0; y < rows; y++) {
    const off = offsetRows && y % 2 ? w / 2 : 0;
    for (let x = -1; x < cols + 1; x++) {
      ctx.fillStyle = shade(base, (r() - 0.5) * jitter);
      ctx.fillRect(x * w + off + g / 2, y * h + g / 2, w - g, h - g);
    }
  }
}

function drawMarble(ctx: CanvasRenderingContext2D, base: string, seed = 3) {
  const r = rand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  // soft clouds
  for (let i = 0; i < 40; i++) {
    const grd = ctx.createRadialGradient(r() * SIZE, r() * SIZE, 0, r() * SIZE, r() * SIZE, 60 + r() * 160);
    grd.addColorStop(0, "rgba(120,120,120,0.05)");
    grd.addColorStop(1, "rgba(120,120,120,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  // veins: wandering polylines, drawn wrapped so the texture tiles
  for (let v = 0; v < 9; v++) {
    // Smooth diagonal veins: a drifting curve with soft blur, drawn at
    // three offsets so the texture tiles seamlessly.
    const x0 = r() * SIZE;
    const drift = (r() - 0.5) * SIZE * 0.9;
    const wobble = 18 + r() * 40;
    const freq = 1 + r() * 2.5;
    const strength = 0.06 + r() * 0.18;
    ctx.lineWidth = 0.8 + r() * 2.2;
    ctx.strokeStyle = `rgba(90,90,90,${strength})`;
    ctx.filter = `blur(${0.4 + r() * 1.2}px)`;
    for (const off of [-SIZE, 0, SIZE]) {
      ctx.beginPath();
      for (let y = 0; y <= SIZE; y += 4) {
        const t = y / SIZE;
        const x = x0 + off + drift * t + Math.sin(t * Math.PI * 2 * freq + v) * wobble;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.filter = "none";
  }
}

function drawWood(ctx: CanvasRenderingContext2D, base: string) {
  const r = rand(11);
  const planks = 6;
  const h = SIZE / planks;
  for (let p = 0; p < planks; p++) {
    ctx.fillStyle = shade(base, (r() - 0.5) * 0.08);
    ctx.fillRect(0, p * h, SIZE, h);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${0.03 + r() * 0.06})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const yy = p * h + r() * h;
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(SIZE * 0.3, yy + (r() - 0.5) * 6, SIZE * 0.6, yy + (r() - 0.5) * 6, SIZE, yy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, p * h, SIZE, 1.5);
    const seam = r() * SIZE;
    ctx.fillRect(seam, p * h, 1.5, h);
  }
}

function drawNoise(ctx: CanvasRenderingContext2D, base: string, amt: number, seed = 5) {
  const r = rand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * amt})`;
    ctx.fillRect(r() * SIZE, r() * SIZE, 1.5, 1.5);
  }
}

function drawWallpaper(ctx: CanvasRenderingContext2D, base: string) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = shade(base, -0.12);
  ctx.lineWidth = 2;
  const step = SIZE / 8;
  for (let y = 0; y <= 8; y++) {
    for (let x = 0; x <= 8; x++) {
      const cx = x * step + (y % 2 ? step / 2 : 0);
      ctx.beginPath();
      ctx.arc(cx, y * step, step * 0.42, 0, Math.PI);
      ctx.stroke();
    }
  }
}

export interface SurfaceTexture {
  map: THREE.CanvasTexture;
  /** Physical size (meters) one texture repeat represents. */
  repeatMeters: number;
  roughness: number;
}

export function surfaceTexture(material: SurfaceMaterialKey, color: string, tileSize = 0.6): SurfaceTexture {
  const key = `${material}|${color}|${tileSize}`;
  let tex = cache.get(key);
  let repeatMeters = tileSize * 4;
  let roughness = 0.55;

  switch (material) {
    case "ceramic_tile":
    case "porcelain_tile":
      repeatMeters = tileSize * 4;
      roughness = material === "porcelain_tile" ? 0.35 : 0.45;
      break;
    case "subway_tile":
      repeatMeters = 0.6;
      roughness = 0.25;
      break;
    case "marble":
      repeatMeters = 1.6;
      roughness = 0.18;
      break;
    case "natural_stone":
      repeatMeters = tileSize * 2;
      roughness = 0.7;
      break;
    case "hardwood":
    case "luxury_vinyl":
      repeatMeters = 1.2;
      roughness = material === "hardwood" ? 0.6 : 0.5;
      break;
    case "wallpaper":
      repeatMeters = 0.7;
      roughness = 0.85;
      break;
    case "concrete":
      repeatMeters = 1.5;
      roughness = 0.8;
      break;
    case "paint":
      repeatMeters = 2;
      roughness = 0.9;
      break;
  }

  if (!tex) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d")!;
    const grout = shade(color, -0.18);
    switch (material) {
      case "ceramic_tile":
      case "porcelain_tile":
        drawTiles(ctx, color, 4, 4, grout, 0.04);
        break;
      case "subway_tile":
        drawTiles(ctx, color, 4, 8, grout, 0.05, true);
        break;
      case "marble":
        drawMarble(ctx, color);
        break;
      case "natural_stone":
        drawTiles(ctx, color, 2, 2, grout, 0.12);
        break;
      case "hardwood":
      case "luxury_vinyl":
        drawWood(ctx, color);
        break;
      case "wallpaper":
        drawWallpaper(ctx, color);
        break;
      case "concrete":
        drawNoise(ctx, color, 0.08);
        break;
      case "paint":
        drawNoise(ctx, color, 0.015);
        break;
    }
    tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    cache.set(key, tex);
  }
  return { map: tex, repeatMeters, roughness };
}
