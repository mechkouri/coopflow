---
name: "CoopFlow Design System"
description: "Warm, editorial-grade B2B SaaS design system for Moroccan artisan and agricultural cooperatives, pairing deep Atlas green with natural alabaster surfaces, sage accents, and terracotta highlights."
---

## Overview

CoopFlow is a multilingual B2B operating platform for Moroccan artisan and agricultural cooperatives (such as Tazart Cooperative in Marrakech). The visual language blends **Modern Corporate SaaS clarity** with **warm, tactile editorial craft**—generous whitespace, crisp 1px borders, soft alabaster grounds (`#F8F9F6`), pure white elevated cards (`#FFFFFF`), and a grounded Atlas green (`#236B50`) anchored by natural sage (`#A9BDA7`) and terracotta (`#C87955`).

Interfaces prioritize scannability, calm operational density, and international B2B trust. Data tables, batch trackers, and wholesale catalogues avoid visual noise, using restrained status pills, `tabular-nums` alignment, and clear typographic hierarchy across English, French, and Arabic (RTL).

## Colors

The palette preserves CoopFlow's core brand identity:
- **Primary (`#236B50`)**: Deep Atlas green for primary actions, active navigation states, and key brand moments.
- **Sage (`#A9BDA7`)**: Soft botanical neutral for secondary accents, progress tracks, and subtle highlights.
- **Terracotta (`#C87955`)**: Warm Moroccan clay accent for alerts, artisanal highlights, and secondary badges.
- **Surfaces**: `#F8F9F6` warm alabaster canvas background paired with `#FFFFFF` crisp card surfaces and `#E7EAE4` hairline borders.
- **Dark Text (`#17251F`)**: Deep forest-charcoal ink for high-contrast, comfortable reading.

```yaml
colors:
  primary: "#236B50"
  on-primary: "#FFFFFF"
  primary-container: "#E6F0EC"
  on-primary-container: "#17251F"
  sage: "#A9BDA7"
  sage-soft: "#EEF3ED"
  terracotta: "#C87955"
  on-terracotta: "#262626"
  terracotta-soft: "#F9EFEA"
  on-terracotta-soft: "#78391B"
  background: "#F8F9F6"
  on-background: "#17251F"
  surface: "#FFFFFF"
  on-surface: "#17251F"
  surface-container-low: "#F8F9F6"
  surface-container: "#F1F4EE"
  surface-container-high: "#E7EAE4"
  on-surface-variant: "#53625A"
  outline: "#6F7973"
  outline-variant: "#E7EAE4"
  success: "#236B50"
  success-soft: "#E6F0EC"
  on-success-soft: "#174B37"
  warning: "#B45309"
  warning-soft: "#FEF3C7"
  on-warning-soft: "#78350F"
  error: "#BA1A1A"
  error-soft: "#FFDAD6"
  on-error-soft: "#93000A"
  info: "#1D5F7A"
  info-soft: "#E6F2F6"
  on-info-soft: "#113B4D"
```

## Typography

**Inter** is used for English and French interfaces, delivering crisp legibility across dense tables, metrics, and form controls. **Noto Sans Arabic** supports full RTL Arabic layouts with balanced stroke weight. **JetBrains Mono** is reserved for SKUs, batch codes, order IDs, and QR traceability identifiers. All numeric metrics, prices, and table columns use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.25px
  arabic-body:
    fontFamily: "Noto Sans Arabic"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop-first 1440px application shell featuring a collapsible 256px left sidebar, a clean 64px top navigation bar (with global search, workspace selector, language/currency switcher, notifications, and profile menu), and a fluid 12-column content grid with 24px gutters. On tablet and mobile, the sidebar collapses into a slide-over drawer and multi-column grids stack cleanly into single-column cards.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

CoopFlow relies on **crisp hairline borders (`#E7EAE4`)** and **tonal surface contrast** (`#FFFFFF` cards resting on `#F8F9F6` canvas) rather than heavy drop shadows. Interactive overlays, dropdowns, and modals use a subtle ambient shadow (`0 8px 24px -4px rgba(23, 37, 31, 0.08)`).

## Shapes

Clean, approachable geometry: 8px (`DEFAULT`) for buttons, inputs, and table rows; 12px (`md`) for cards and panels; 16px (`lg`) for modals and feature containers; `full` for status pills and avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and understated. Button hovers, sidebar toggles, and dropdowns transition in 120ms; drawers and modal sheets enter in 220ms with an ease-out curve. Nothing loops or distracts from operational workflows.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone**: Calm, trustworthy, and practical—written for cooperative directors and international B2B buyers.
- **Capitalisation**: Sentence case for headings, buttons, and table headers (`Create product`, `Pending wholesale orders`).
- **Terminology**: Use consistent domain terms: *Cooperative*, *Wholesale buyer*, *Batch*, *MOQ*, *Lead time*, *Stock movement*.
- **Numbers & Currency**: Format prices with explicit currency (`14,500 MAD`, `€1,350`, `$1,480`) and ISO-style clear dates (`12 Jan 2027`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
