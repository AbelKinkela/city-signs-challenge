# City Signs Challenge — Design Brief

## Theme & Tone
Realistic automotive UI, racing sim instrumentation, clean technical minimalism. Premium driving-focused aesthetic with zero decorative elements.

## Color Palette
| Token | OKLCH | Purpose |
|-------|-------|---------|
| background | 0.12 0 0 | Deep charcoal asphalt base |
| foreground | 0.92 0 0 | Clean white text, high contrast |
| primary | 0.65 0.08 265 | Neutral blue car accent, UI elements |
| accent | 0.75 0.12 180 | Soft cyan speedometer highlight, active states |
| muted | 0.28 0 0 | Road gray, secondary dividers |
| destructive | 0.6 0.2 22 | Warning/engine health indicator |
| chart-1 (amber) | 0.75 0.15 60 | Fuel level, telemetry warning |

## Typography
| Role | Font | Usage |
|------|------|-------|
| Display & Body | Space Grotesk | UI overlays, HUD labels, clean sans |
| Monospace | JetBrains Mono | Speed readout, gear display, technical telemetry |

Font stack: display (Space Grotesk fallback sans) + mono (JetBrains Mono fallback mono).

## Structural Zones
| Zone | Treatment | Details |
|------|-----------|---------|
| Full viewport canvas | Black scene bg | Three.js canvas, lighting controls atmosphere |
| Speed/Gear overlay (top-right) | hud-card | Semi-transparent `bg-card/80`, border `border-border/40`, `rounded-sm`, mono text |
| Mini-map (bottom-left) | Low opacity radar | Tiny circular element, faint road network visualization |
| Control hints (bottom-center) | Faint text | W/A/S/D instruction labels, muted foreground opacity |

## Component Patterns
- **HUD cards**: semi-transparent dark card with border, backdrop blur, rounded-sm corners, high contrast white text
- **Telemetry text**: monospace font, letter-spacing-wide, small size (text-sm)
- **Icons/indicators**: minimal, geometric, no rounded shapes — match automotive UI grammar
- **Interactive states**: accent color (cyan) for active/hover, no shadow effects (lighting-only feedback)

## Motion & Interaction
- Speed meter needle animation: smooth easing (0.3s cubic-bezier)
- Overlay fade-in on scene load: 0.4s ease-out
- No bouncy animations, no decorative transitions — all driven by driving state feedback

## Spacing & Density
- Viewport padding (overlay elements): 16px/24px from edge
- Mini-map size: 80px diameter
- Speed/Gear card: 120px width, 60px height
- Horizontal rhythm: 4px, 8px, 16px, 24px base grid

## Elevation & Depth
- Overlays rendered on canvas via WebGL (no DOM layering)
- Alternative: DOM overlays use `hud-card` class for consistent depth treatment
- No stacking context complexity — canvas-first approach preferred

## Signature Detail
Minimal HUD restraint + realistic driving physics feedback create premium feel. The absence of decoration becomes the design statement — every pixel serves function.

## Shape Language
Border radius: `rounded-sm` (4px) for HUD elements, sharp 0px for minimalist edges. No decorative curves. Grid-aligned layout for all overlays.

## Responsive & Dark Mode
- Dark mode only (no light mode variant)
- Full-viewport canvas drives responsive behavior (fills container)
- Overlay positioning: fixed anchors (top-right, bottom-left, bottom-center) scale with viewport
- Mobile-first: overlays reflow but maintain automotive UI grammar
