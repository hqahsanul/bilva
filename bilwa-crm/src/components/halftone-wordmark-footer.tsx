"use client";

import * as React from "react";

export interface HalftonePalette {
  background: string;
  ink: string;
  warm: string;
}

export type HalftonePreset = "night" | "paper" | "ember" | "cobalt";

export type FooterLink = { label: string; href?: string };
export type FooterColumn = { title: string; links: FooterLink[] };

export interface HalftoneWordmarkFooterProps {
  wordmark?: string;
  label?: string;
  meta?: string;
  columns?: FooterColumn[];
  backToTop?: boolean;
  preset?: HalftonePreset;
  palette?: Partial<HalftonePalette>;
  dotGap?: number;
  radius?: number;
  crop?: number;
  grain?: number;
  interactive?: boolean;
  fontFamily?: string;
  fontWeight?: number;
  monoFamily?: string;
  height?: string;
  className?: string;
}

const PRESETS: Record<HalftonePreset, HalftonePalette> = {
  night: { background: "#0c0c0b", ink: "#e9e4da", warm: "#e9762b" },
  paper: { background: "#ffffff", ink: "#111111", warm: "#f97316" },
  ember: { background: "#160a06", ink: "#f2c48c", warm: "#ff5a1f" },
  cobalt: { background: "#0d1b4d", ink: "#dfe7ff", warm: "#ffcd3c" },
};

const DEFAULT_COLUMNS: FooterColumn[] = [
  { title: "Product", links: [{ label: "Velocity Radar", href: "#demo" }, { label: "Features", href: "#features" }, { label: "How It Works", href: "#how-it-works" }, { label: "Pricing", href: "#pricing" }] },
  { title: "Intelligence", links: [{ label: "Velocity Signals", href: "#signals" }, { label: "Reply Headroom", href: "#features" }, { label: "Angle Engine", href: "#demo" }, { label: "ROI Tracking", href: "#pricing" }] },
  { title: "Resources", links: [{ label: "Public Beta", href: "/public-beta" }, { label: "System Status", href: "/status" }, { label: "Community", href: "/community" }, { label: "Changelog", href: "/changelog" }] },
];

const SANS_STACK = '"Inter Tight", "Inter Variable", "Inter", "Helvetica Neue", Arial, system-ui, sans-serif';
const MONO_STACK = '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace';

export function hwfHex(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!match) return null;
  const value = match[1].length === 3 ? match[1].split("").map((char) => char + char).join("") : match[1];
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

export function hwfRadius(coverage: number, gap: number) {
  return Math.sqrt(Math.max(0, Math.min(1, coverage))) * gap * 0.56;
}

export function hwfStep(x: number, y: number, vx: number, vy: number, hx: number, hy: number, px: number, py: number, radius: number) {
  const dx = x - px;
  const dy = y - py;
  const distanceSquared = dx * dx + dy * dy;
  if (radius > 0 && distanceSquared < radius * radius) {
    const distance = Math.sqrt(distanceSquared) + 0.001;
    const force = (1 - distance / radius) * 2.6;
    vx += (dx / distance) * force;
    vy += (dy / distance) * force;
  }
  vx = (vx + (hx - x) * 0.05) * 0.84;
  vy = (vy + (hy - y) * 0.05) * 0.84;
  return [x + vx, y + vy, vx, vy] as const;
}

export function hwfWarmth(x: number, y: number, hx: number, hy: number, span: number) {
  return span > 0 ? Math.min(1, Math.hypot(x - hx, y - hy) / span) : 0;
}

const HWF_CSS = `
.hwf-root{position:relative;width:100%;overflow:hidden;isolation:isolate;background:var(--hwf-bg);color:var(--hwf-ink);-webkit-font-smoothing:antialiased}
.hwf-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none}
.hwf-top{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr));gap:24px;padding:clamp(22px,3.4vw,40px) clamp(20px,3.4vw,44px) 0;font-family:var(--hwf-sans);font-size:14px;letter-spacing:0;text-transform:none;line-height:1.75}
.hwf-brand strong{display:block;font-weight:700}.hwf-brand span{display:block;max-width:280px;margin-top:12px;opacity:.65;line-height:1.6}.hwf-col h3{margin:0;font:inherit;font-weight:600}.hwf-col ul{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}
.hwf-col a,.hwf-up{color:inherit;text-decoration:none;opacity:.65;background:none;border:0;padding:0;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer;background-image:linear-gradient(currentColor,currentColor);background-size:0% 1px;background-repeat:no-repeat;background-position:0 100%;transition:opacity .25s ease,background-size .35s cubic-bezier(.2,.7,.1,1)}
.hwf-col a:hover,.hwf-up:hover{opacity:1;background-size:100% 1px}.hwf-col a:focus-visible,.hwf-up:focus-visible{outline:1px solid currentColor;outline-offset:3px;opacity:1}
.hwf-rule{position:relative;z-index:1;display:flex;justify-content:flex-end;align-items:center;gap:16px;margin:clamp(18px,2.6vw,30px) clamp(20px,3.4vw,44px) 0;padding-top:12px;border-top:.5px solid color-mix(in srgb,var(--hwf-ink) 16%,transparent);font-family:var(--hwf-sans);font-size:12px;letter-spacing:0;text-transform:none}
.hwf-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media(max-width:720px){.hwf-top{grid-template-columns:minmax(0,1fr) minmax(0,1fr);row-gap:18px}.hwf-brand{grid-column:1/-1}}
@media(prefers-reduced-motion:reduce){.hwf-col a,.hwf-up{transition:none}}
`;

function hexColor(value: string, fallback: [number, number, number]) {
  return hwfHex(value) ?? fallback;
}

export default function HalftoneWordmarkFooter({
  wordmark = "Bilva",
  label = "Bilva",
  meta = "©2026 · Signal intelligence for X",
  columns = DEFAULT_COLUMNS,
  backToTop = true,
  preset = "night",
  palette,
  dotGap = 6,
  radius = 80,
  crop = 0.2,
  grain = 0.5,
  interactive = true,
  fontFamily = SANS_STACK,
  fontWeight = 800,
  monoFamily = MONO_STACK,
  height = "560px",
  className = "",
}: HalftoneWordmarkFooterProps) {
  const colors = { ...PRESETS[preset], ...palette };
  const rootRef = React.useRef<HTMLElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const options = React.useRef({ colors, dotGap, radius, crop, grain, interactive, fontFamily, fontWeight, wordmark });
  options.current = { colors, dotGap, radius, crop, grain, interactive, fontFamily, fontWeight, wordmark };
  const renderKey = [wordmark, dotGap, crop, grain, fontFamily, fontWeight, colors.background, colors.ink, colors.warm].join("|");

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!root || !canvas || !context) return;

    let width = 0;
    let heightInPixels = 0;
    let dpr = 1;
    let pointerX = -1e5;
    let pointerY = -1e5;
    let animationFrame = 0;
    let visible = true;
    let awake = true;
    const ring = { x: 0, y: 0, time: -1 };
    let introStartedAt = performance.now();
    let dots = new Float32Array(0);
    let count = 0;
    let grainTile: HTMLCanvasElement | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const layout = () => {
      const current = options.current;
      const rect = root.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      heightInPixels = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(heightInPixels * dpr);

      const mask = document.createElement("canvas");
      mask.width = width;
      mask.height = heightInPixels;
      const maskContext = mask.getContext("2d", { willReadFrequently: true });
      if (!maskContext) return;
      maskContext.font = `${current.fontWeight} 100px ${current.fontFamily}`;
      const word = current.wordmark || " ";
      const measured = maskContext.measureText(word).width;
      // Keep the wordmark visually secondary to the navigation above it.
      const fontSize = measured > 0 ? (width * 0.82 / measured) * 100 : 0;
      maskContext.font = `${current.fontWeight} ${fontSize}px ${current.fontFamily}`;
      const text = maskContext.measureText(word);
      const capHeight = text.actualBoundingBoxAscent || fontSize * 0.72;
      maskContext.fillStyle = "#000";
      maskContext.textBaseline = "alphabetic";
      maskContext.fillText(
        word,
        (width - text.width) / 2,
        heightInPixels - capHeight * (0.05 + Math.max(0, Math.min(0.6, current.crop)) * 0.2),
      );
      const image = maskContext.getImageData(0, 0, width, heightInPixels).data;
      const gap = Math.max(3, current.dotGap);
      const generated: number[] = [];
      for (let gy = 0; gy < Math.ceil(heightInPixels / gap); gy++) {
        for (let gx = 0; gx < Math.ceil(width / gap); gx++) {
          let sum = 0;
          for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
            const x = Math.min(width - 1, Math.floor(gx * gap + ((sx + 0.5) * gap) / 3));
            const y = Math.min(heightInPixels - 1, Math.floor(gy * gap + ((sy + 0.5) * gap) / 3));
            sum += image[(y * width + x) * 4 + 3];
          }
          const coverage = sum / (9 * 255);
          if (coverage < 0.06) continue;
          const homeX = gx * gap + gap / 2;
          const homeY = gy * gap + gap / 2;
          generated.push(homeX, homeY, 0, 0, homeX, homeY, hwfRadius(coverage, gap));
        }
      }
      dots = new Float32Array(generated);
      count = generated.length / 7;
      introStartedAt = performance.now();

      grainTile = document.createElement("canvas");
      grainTile.width = 256;
      grainTile.height = 256;
      const grainContext = grainTile.getContext("2d");
      if (grainContext) {
        const grainImage = grainContext.createImageData(256, 256);
        for (let i = 0; i < grainImage.data.length; i += 4) {
          const value = Math.random() * 255;
          grainImage.data[i] = grainImage.data[i + 1] = grainImage.data[i + 2] = value;
          grainImage.data[i + 3] = Math.random() < 0.5 ? 0 : 255;
        }
        grainContext.putImageData(grainImage, 0, 0);
      }
      awake = true;
    };

    const draw = (now: number) => {
      const current = options.current;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.fillStyle = current.colors.background;
      context.fillRect(0, 0, width, heightInPixels);
      const pushRadius = current.interactive && !reduced ? Math.max(0, current.radius) : 0;
      const ringAge = ring.time < 0 ? 1e9 : now - ring.time;
      const ringRadius = ringAge * 0.9;
      const introProgress = Math.min(1, Math.max(0, (now - introStartedAt) / 1100));
      const introEase = 1 - Math.pow(1 - introProgress, 3);
      const introScale = 1.16 - introEase * 0.16;
      const ink = hexColor(current.colors.ink, [233, 228, 218]);
      const warm = hexColor(current.colors.warm, [233, 118, 43]);
      let moving = false;
      for (let index = 0; index < count; index++) {
        const offset = index * 7;
        let x = dots[offset];
        let y = dots[offset + 1];
        let vx = dots[offset + 2];
        let vy = dots[offset + 3];
        const homeX = dots[offset + 4];
        const homeY = dots[offset + 5];
        if (!reduced) {
          if (ringAge < 900) {
            const dx = homeX - ring.x;
            const dy = homeY - ring.y;
            const distance = Math.sqrt(dx * dx + dy * dy) + 0.001;
            const band = 1 - Math.min(1, Math.abs(distance - ringRadius) / 26);
            if (band > 0) {
              const force = band * 3.2 * (1 - ringAge / 900);
              vx += (dx / distance) * force;
              vy += (dy / distance) * force;
            }
          }
          [x, y, vx, vy] = hwfStep(x, y, vx, vy, homeX, homeY, pointerX, pointerY, pushRadius);
          if (Math.abs(vx) + Math.abs(vy) > 0.02 || Math.abs(x - homeX) + Math.abs(y - homeY) > 0.05) moving = true;
          else { x = homeX; y = homeY; vx = 0; vy = 0; }
          dots[offset] = x; dots[offset + 1] = y; dots[offset + 2] = vx; dots[offset + 3] = vy;
        }
        const warmth = hwfWarmth(x, y, homeX, homeY, 28);
        context.fillStyle = warmth > 0.02
          ? `rgb(${Math.round(ink[0] + (warm[0] - ink[0]) * warmth)},${Math.round(ink[1] + (warm[1] - ink[1]) * warmth)},${Math.round(ink[2] + (warm[2] - ink[2]) * warmth)})`
          : current.colors.ink;
        const visualX = width / 2 + (x - width / 2) * introScale;
        const visualY = heightInPixels / 2 + (y - heightInPixels / 2) * introScale;
        context.beginPath();
        context.arc(visualX, visualY, dots[offset + 6] * introScale, 0, Math.PI * 2);
        context.fill();
      }
      if (grainTile && current.grain > 0) {
        context.globalAlpha = Math.min(1, current.grain) * 0.09;
        context.globalCompositeOperation = "overlay";
        const pattern = context.createPattern(grainTile, "repeat");
        if (pattern) { context.fillStyle = pattern; context.fillRect(0, 0, width, heightInPixels); }
        context.globalAlpha = 1;
        context.globalCompositeOperation = "source-over";
      }
      awake = moving || ringAge < 900 || pointerX > -1e4 || introProgress < 1;
    };

    const loop = (now: number) => {
      animationFrame = 0;
      if (!visible) return;
      draw(now);
      if (awake) animationFrame = requestAnimationFrame(loop);
    };
    const wake = () => {
      awake = true;
      if (!animationFrame && visible) animationFrame = requestAnimationFrame(loop);
    };
    const localPointer = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      return [event.clientX - bounds.left, event.clientY - bounds.top];
    };
    const onMove = (event: PointerEvent) => {
      if (!options.current.interactive) return;
      [pointerX, pointerY] = localPointer(event);
      wake();
    };
    const onLeave = () => { pointerX = -1e5; pointerY = -1e5; wake(); };
    const onDown = (event: PointerEvent) => {
      if (!options.current.interactive || reduced || (event.target as HTMLElement).closest("a,button")) return;
      [ring.x, ring.y] = localPointer(event);
      ring.time = performance.now();
      wake();
    };

    layout();
    draw(performance.now());
    wake();
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    const resizeObserver = new ResizeObserver(() => { layout(); wake(); });
    resizeObserver.observe(root);
    const intersectionObserver = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; if (visible) wake(); });
    intersectionObserver.observe(root);
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) { layout(); wake(); } });

    return () => {
      alive = false;
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
    };
  }, [renderKey]);

  return (
    <footer ref={rootRef} className={`hwf-root ${className}`} style={{ height, "--hwf-bg": colors.background, "--hwf-ink": colors.ink, "--hwf-mono": monoFamily, "--hwf-sans": fontFamily } as React.CSSProperties}>
      <style>{HWF_CSS}</style>
      <canvas ref={canvasRef} aria-hidden="true" />
      <span className="hwf-sr">{wordmark}</span>
      <div className="hwf-top">
        <div className="hwf-brand"><strong>{label}</strong><span>{meta}</span></div>
        {columns.map((column) => (
          <nav className="hwf-col" key={column.title} aria-label={column.title}>
            <h3>{column.title}</h3>
            <ul>{column.links.map((link) => <li key={link.label}><a href={link.href || "#"}>{link.label}</a></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="hwf-rule">
        <nav aria-label="Legal navigation" className="flex items-center gap-4">
          <a href="/privacy" className="hwf-up">Privacy Policy</a>
          <a href="/terms" className="hwf-up">Terms of Service</a>
          <a href="/refund" className="hwf-up">Refund Policy</a>
        </nav>
        {backToTop && <button type="button" className="hwf-up" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top ↑</button>}
      </div>
    </footer>
  );
}
