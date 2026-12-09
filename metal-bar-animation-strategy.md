# Sri Bilva Jewels — Gold and Silver Bar Animation Strategy

## 1. Objective

Build a reusable, responsive product-selection animation using the two original WebP images. Selecting a weight should enlarge only the corresponding gold or silver bar; the velvet, stone platforms, other bars and overall image layout must remain stationary. The effect should feel like a subtle premium product emphasis, not a full-image camera zoom.

Gold options: 0.5g, 1g, 2g, 5g. Silver options: 5g, 10g, 50g, 100g. Each scene has its own selection state. Clicking an already selected weight resets that scene. Selecting another weight returns the previous bar to its original size while enlarging the new one.

## 2. Technical approach

Use a static base image and four absolutely positioned overlays per scene. Each overlay uses the same source image as its background, sized and positioned so it displays precisely the corresponding rectangular region of the original. Apply an individual rounded clipping boundary to remove the corners of that rectangle. Animate the overlay only, using CSS `transform` and `opacity`. No canvas, image processing at runtime, GSAP or Framer Motion is required.

```text
MetalSelector
  Scene (fixed aspect ratio, relative positioning)
    Original image (never transformed)
    Overlay 1 (clipped region)
    Overlay 2 (clipped region)
    Overlay 3 (clipped region)
    Overlay 4 (clipped region)
  Weight controls (independent selection state)
```

The overlay begins exactly aligned with the base image at scale 1. On selection, it scales to 1.13 from its bottom centre. The bottom remains anchored to the stone platform while the top and sides expand. This avoids the floating appearance of centre-origin scaling. No layout dimensions are animated.

## 3. Source images and coordinate system

The source dimensions were verified from the original WebP files. The bounding boxes and four-corner radii below are those used in the supplied HTML demos. They are visually fitted estimates, not pixel-perfect object segmentation. Use the exact original images without cropping, stretching or adding internal padding.

| Metal | Original file | Dimensions | Suggested public URL |
|---|---|---|---|
| Gold | Luxury Gold Bars on Travertine Steps(1).webp | 1535 × 1024 | /images/gold-bars.webp |
| Silver | Silver Bars on Green Velvet Steps.webp | 1536 × 1024 | /images/silver-bars.webp |

Coordinates use the top-left image origin. X increases to the right, Y increases downward. Width and height are in original-image pixels. Right and bottom are exclusive bounds (x + width, y + height).

### Gold bounding boxes

| Weight | X | Y | Width | Height | Right | Bottom |
|---|---:|---:|---:|---:|---:|---:|
| 0.5g | 351 | 524 | 188 | 304 | 539 | 828 |
| 1g | 580 | 382 | 220 | 382 | 800 | 764 |
| 2g | 842 | 269 | 257 | 427 | 1099 | 696 |
| 5g | 1132 | 122 | 308 | 508 | 1440 | 630 |

### Silver bounding boxes

| Weight | X | Y | Width | Height | Right | Bottom |
|---|---:|---:|---:|---:|---:|---:|
| 5g | 436 | 516 | 172 | 329 | 608 | 845 |
| 10g | 626 | 396 | 209 | 392 | 835 | 788 |
| 50g | 853 | 283 | 253 | 450 | 1106 | 733 |
| 100g | 1131 | 140 | 320 | 529 | 1451 | 669 |

## 4. Individual curve fitting

Each corner has two radii: horizontal (`rx`) and vertical (`ry`). The array order is **top-left, top-right, bottom-right, bottom-left**, matching CSS border-radius syntax. Do not use one universal radius for both images or all bars. These values supersede the earlier single-radius examples and reproduce the latest HTML demos.

| Metal / weight | Horizontal radii (px) | Vertical radii (px) |
|---|---|---|
| Gold 0.5g | 46, 45, 43, 44 | 48, 45, 46, 45 |
| Gold 1g | 57, 53, 53, 54 | 53, 55, 55, 53 |
| Gold 2g | 66, 60, 62, 60 | 62, 62, 61, 60 |
| Gold 5g | 74, 70, 71, 70 | 73, 70, 70, 68 |
| Silver 5g | 37, 35, 32, 35 | 38, 37, 35, 36 |
| Silver 10g | 49, 48, 45, 47 | 48, 49, 46, 47 |
| Silver 50g | 55, 52, 51, 52 | 53, 52, 53, 54 |
| Silver 100g | 70, 67, 67, 65 | 68, 68, 68, 67 |

Convert horizontal radii relative to overlay width, and vertical radii relative to overlay height. Use `clip-path: inset(0 round rx1 rx2 rx3 rx4 / ry1 ry2 ry3 ry4)`. This preserves the same corner geometry at any responsive size. If a corner includes velvet or stone, increase its radius or adjust the bounding box; if it cuts off metal, reduce its radius. Inspect each corner individually before changing the others.

## 5. Reusable configuration (TypeScript)

Save the following as `metal-config.ts` or adapt it to your existing component structure. Keep the asset dimensions and clipping configuration together. If an image is replaced, recalibrate its geometry rather than reusing these coordinates blindly.

```ts
export type Metal = 'gold' | 'silver';
type Corners = [number, number, number, number];
export interface Bar {
  weight: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: Corners;
  ry: Corners;
}
export interface MetalConfig {
  image: string;
  width: number;
  height: number;
  bars: Bar[];
}

export const metalConfig: Record<Metal, MetalConfig> = {
  gold: {
    image: '/images/gold-bars.webp', width: 1535, height: 1024,
    bars: [
      { weight: '0.5g', x: 351, y: 524, w: 188, h: 304, rx: [46,45,43,44], ry: [48,45,46,45] },
      { weight: '1g', x: 580, y: 382, w: 220, h: 382, rx: [57,53,53,54], ry: [53,55,55,53] },
      { weight: '2g', x: 842, y: 269, w: 257, h: 427, rx: [66,60,62,60], ry: [62,62,61,60] },
      { weight: '5g', x: 1132, y: 122, w: 308, h: 508, rx: [74,70,71,70], ry: [73,70,70,68] },
    ],
  },
  silver: {
    image: '/images/silver-bars.webp', width: 1536, height: 1024,
    bars: [
      { weight: '5g', x: 436, y: 516, w: 172, h: 329, rx: [37,35,32,35], ry: [38,37,35,36] },
      { weight: '10g', x: 626, y: 396, w: 209, h: 392, rx: [49,48,45,47], ry: [48,49,46,47] },
      { weight: '50g', x: 853, y: 283, w: 253, h: 450, rx: [55,52,51,52], ry: [53,52,53,54] },
      { weight: '100g', x: 1131, y: 140, w: 320, h: 529, rx: [70,67,67,65], ry: [68,68,68,67] },
    ],
  },
};
```

## 6. Responsive geometry and crop calculation

For source width W, height H and a bar (x, y, w, h):

| CSS property | Calculation |
|---|---|
| left | x / W × 100% |
| top | y / H × 100% |
| width | w / W × 100% |
| height | h / H × 100% |
| background-size | W / w × 100%, H / h × 100% |
| background-position | x / (W − w) × 100%, y / (H − h) × 100% |
| horizontal clipping radius | rx / w × 100% |
| vertical clipping radius | ry / h × 100% |

Background-position percentages are calculated from the difference between background size and container size, not from the source image width and height directly. This is why using x/W for background-position would incorrectly align the crop.

Example: gold 0.5g uses left ≈22.87%, top ≈51.17%, width ≈12.25%, height ≈29.69%. Its background must be approximately 816.49% × 336.84% of the overlay, positioned at 26.06% × 72.78%. Keep full precision in code.

```ts
// metal-overlay.ts
import type { CSSProperties } from 'react';
import type { Bar, MetalConfig } from './metal-config';

const pct = (n: number, d: number) => `${n / d * 100}%`;

export function getOverlayStyle(config: MetalConfig, bar: Bar): CSSProperties {
  const { width: W, height: H, image } = config;
  const { x, y, w, h, rx, ry } = bar;
  const clip = `inset(0 round ${rx.map(r => pct(r, w)).join(' ')} / ${ry.map(r => pct(r, h)).join(' ')})`;

  return {
    left: pct(x, W), top: pct(y, H),
    width: pct(w, W), height: pct(h, H),
    backgroundImage: `url("${image}")`,
    backgroundSize: `${pct(W, w)} ${pct(H, h)}`,
    backgroundPosition: `${pct(x, W - w)} ${pct(y, H - h)}`,
    clipPath: clip,
    WebkitClipPath: clip,
  };
}
```

Maintain the exact source aspect ratio on the scene. At rendered width D, all source coordinates scale by D/W. If the layout needs a different aspect ratio, use an inner scene that retains the original ratio; do not apply `object-fit: cover` to the base while positioning overlays relative to the uncropped container.

## 7. Complete reusable React / Next.js component

The following implementation retains the demo behaviour with independent instances and accessible selection buttons. For Next.js, put the original files under `public/images/`. A standard `img` is used so the base and background layers share the same asset URL and geometry.

```tsx
'use client';
import { useState } from 'react';
import { metalConfig, type Metal } from './metal-config';
import { getOverlayStyle } from './metal-overlay';
import './metal-selector.css';

export default function MetalSelector({ metal }: { metal: Metal }) {
  const config = metalConfig[metal];
  const [selected, setSelected] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <section className="metal-selector" aria-label={`${metal} bar selection`}>
      <div className="metal-scene" style={{ aspectRatio: `${config.width} / ${config.height}` }}>
        <img className="metal-base" src={config.image}
          width={config.width} height={config.height}
          alt={`Sri Bilva Jewels 999 fine ${metal} bars`}
          onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
          ref={img => { if (img?.complete && img.naturalWidth > 0) setLoaded(true); }} />
        {loaded && !failed && config.bars.map(bar => (
          <div key={bar.weight} aria-hidden="true"
            className={`metal-overlay${selected === bar.weight ? ' active' : ''}`}
            style={getOverlayStyle(config, bar)} />
        ))}
      </div>
      <div className="metal-controls" role="group" aria-label={`${metal} weights`}>
        {config.bars.map(bar => (
          <button key={bar.weight} type="button" disabled={!loaded || failed}
            aria-pressed={selected === bar.weight}
            onClick={() => setSelected(prev => prev === bar.weight ? null : bar.weight)}>
            {bar.weight}
          </button>
        ))}
      </div>
      <p className="metal-status" aria-live="polite">
        {failed ? 'Product image unavailable.' : selected ? `${selected} ${metal} selected.` : 'Select a weight.'}
      </p>
    </section>
  );
}
```

Mount both independently:

```tsx
<MetalSelector key="gold" metal="gold" />
<MetalSelector key="silver" metal="silver" />
```

If switching metal in a single component, use `key={metal}` to reset selection and image-loading state. In an e-commerce product page, treat the visual selection and purchase SKU as separate concerns if deselecting should not clear the actual purchase variant.

## 8. Shared CSS

```css
.metal-selector {
  --zoom-scale: 1.13;
  --zoom-duration: 650ms;
  --zoom-easing: cubic-bezier(.22, 1, .36, 1);
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
}
.metal-scene {
  position: relative;
  width: 100%;
  overflow: hidden;
  isolation: isolate;
  border-radius: 10px;
}
.metal-base {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.metal-overlay {
  position: absolute;
  background-repeat: no-repeat;
  pointer-events: none;
  transform: scale(1);
  transform-origin: center bottom;
  opacity: 0;
  z-index: 1;
  transition: transform var(--zoom-duration) var(--zoom-easing), opacity 350ms ease;
}
.metal-overlay.active {
  opacity: 1;
  transform: scale(var(--zoom-scale));
  z-index: 2;
}
.metal-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 24px;
}
.metal-controls button {
  font: inherit;
  min-width: 76px;
  min-height: 44px;
  padding: 12px 24px;
  border: 1px solid #b49256;
  border-radius: 6px;
  background: transparent;
  color: #16392b;
  cursor: pointer;
  transition: background 250ms ease, color 250ms ease;
}
.metal-controls button[aria-pressed="true"] {
  background: #16392b;
  color: #f8d98e;
}
.metal-controls button:focus-visible {
  outline: 3px solid #b49256;
  outline-offset: 3px;
}
.metal-controls button:disabled { opacity: .5; cursor: default; }
.metal-status { text-align: center; min-height: 1.5em; }
@media (prefers-reduced-motion: reduce) {
  .metal-overlay, .metal-controls button { transition: none; }
  .metal-overlay.active { transform: none; }
}
```

The reduced-motion rule is intentionally stricter than the demos: it disables the magnification as well as motion, while keeping the selected button and status visible. For a static enlarged state instead, remove the last rule.

## 9. Enlarged regions and placement

For scale s = 1.13, enlarged width = w × s, height = h × s. With bottom-centre anchoring, new X = x − (s − 1) × w / 2, new Y = y − (s − 1) × h. Bottom stays at y + h. All figures below are source-image-equivalent pixels rounded to two decimals; actual screen dimensions scale by rendered width / source width.

| Metal / weight | Original W × H | Enlarged W × H | New X | New Y |
|---|---|---|---:|---:|
| Gold 0.5g | 188 × 304 | 212.44 × 343.52 | 338.78 | 484.48 |
| Gold 1g | 220 × 382 | 248.60 × 431.66 | 565.70 | 332.34 |
| Gold 2g | 257 × 427 | 290.41 × 482.51 | 825.29 | 213.49 |
| Gold 5g | 308 × 508 | 348.04 × 574.04 | 1111.98 | 55.96 |
| Silver 5g | 172 × 329 | 194.36 × 371.77 | 424.82 | 473.23 |
| Silver 10g | 209 × 392 | 236.17 × 442.96 | 612.41 | 345.04 |
| Silver 50g | 253 × 450 | 285.89 × 508.50 | 836.55 | 224.50 |
| Silver 100g | 320 × 529 | 361.60 × 597.77 | 1110.20 | 71.23 |

A 13% increase in each dimension corresponds to a 27.69% increase in bounding-box area. It does not mean 13% of the complete image is zoomed. The visible rounded region is smaller than its rectangular bounding box.

### Animation tuning

Use 1.10–1.13 for normal production, 650ms transform, 350ms opacity, and the supplied ease-out curve. The demos allow 1.00–1.20 via a slider, but 20% is useful for diagnostics rather than the default. Large values can overlap adjacent bars. Avoid bouncing, constant pulsing or strong artificial shadows. Keep the selected region enlarged until another selection or reset.

## 10. Edge accuracy, limitations and refinement

The source image is a single photograph-like flat raster. It contains no independent objects. The overlay is a copy of the original region, not a real extracted 3D object. The base bar remains underneath; small visible halos, double edges or background fragments may appear because the actual silhouette is slightly irregular. Rounded clipping is a practical approximation, not guaranteed perfect segmentation. Avoid translating the overlay upward independently of its scale, as that may expose the original bar below it.

For calibration, temporarily apply the following debug CSS and disable the transform. The first rule shows bounding rectangles; the second shows the clipped result. Use them separately. Inspect each at native image resolution (or browser zoom) and adjust the matching config entries, not the base image.

```css
/* Debug A: bounding rectangle */
.metal-scene.debug-box .metal-overlay {
  opacity: .65; transform: none; clip-path: none !important;
  -webkit-clip-path: none !important; outline: 1px solid cyan;
}
/* Debug B: clipped edge, with underlying base dimmed */
.metal-scene.debug-curve .metal-base { opacity: .35; }
.metal-scene.debug-curve .metal-overlay { opacity: 1; transform: none; }
```

Remove debug classes before shipping. If the source bar is asymmetric beyond what elliptical corners support, trace its actual silhouette at native resolution. A responsive custom SVG clip path can use `clipPathUnits="objectBoundingBox"` and normalized coordinates (local x/w, y/h), with unique IDs per component instance. Alternatively use an alpha mask or transparent WebP for each bar. Those masks must be derived and validated against the original photos; no pixel-perfect masks are included here. If you need actual lifting or lateral movement, a reconstructed clean background plus isolated product assets is required to prevent ghosting. That is a separate approach from the current fixed-original-image requirement.

## 11. Performance and integration considerations

The base and overlays use the same image URL, allowing normal browser resource reuse. Do not independently fetch eight cropped images for this strategy. Keep state changes limited to class names and button attributes; no per-frame JavaScript is needed. CSS transforms and opacity are commonly compositor-friendly, but clipping and large image layers can still incur rendering costs; profile on real mobile hardware. Avoid permanent `will-change` on every overlay unless profiling demonstrates a benefit. Supply source dimensions, preserve scene aspect ratio and do not animate width/height/top/left. Use the original WebP rather than a separately cropped or optimised URL for only one layer. If introducing responsive image variants, ensure the background and base represent the same full uncropped image.

## 12. Verification and acceptance checklist

- Confirm native asset dimensions and no crop or distortion at 320, 375, 768, 1024 and 1440px viewport widths.
- Select all four gold weights and all four silver weights individually; ensure the correct region responds and the two scenes do not affect one another.
- Check the base image has no transform, and the scene rectangle remains unchanged across selections.
- Inspect all 32 corners at scale 1 and 1.13; check for background leaks, clipped metal and ghosting. Pay attention to the contact with the stone platform.
- Rapidly switch selections and deselect the active weight; verify no stale overlay remains visible after transitions settle.
- Ensure zoomed overlays do not cover neighbouring bars excessively; reduce the configured scale for a specific bar if needed.
- Verify keyboard Tab, Enter and Space, visible focus, `aria-pressed`, and reduced-motion behaviour.
- Test Chrome, Safari and Firefox, plus a physical mobile device. Check slow image loading, cached image loading, and missing-image behaviour.
- For automated regression, capture screenshots after transitions settle at each weight and viewport; compare the area outside the union of old/new overlay bounds with the idle screenshot. Ignore normal antialiasing differences at clip edges.

## 13. Delivery notes

The configuration reproduces the geometry in the previously supplied `gold-bars-demo.html` and `silver-bars-demo.html`, including the four independent horizontal and vertical corner radii. Source dimensions were verified; the radii and boxes are inherited visual estimates. This document adds a reusable React/TypeScript implementation, responsive mathematics, loading guards, reduced-motion handling and calibration guidance. The new React implementation has not been executed in the target application or browser-tested as part of this document. Complete the acceptance checks before production deployment.

Recommended baseline: fixed base image, per-bar rounded overlay, scale 1.13, bottom-centre origin, 650ms ease-out transform, independent selection state, and exact original aspect ratio. Upgrade to traced masks only if the visual QA shows the rounded approximation is insufficient.
