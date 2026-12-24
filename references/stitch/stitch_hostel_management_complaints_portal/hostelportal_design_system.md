---
name: "HostelPortal — Design System"
description: "Minimal, clean SaaS dashboard design system for a college Hostel Management & Complaint Portal, anchored by a dark charcoal sidebar (#222222), light grey canvas (#F7F8FA), crisp white cards, and pastel lime, lavender, and sky-blue accents."
---

## Overview

HostelPortal is a role-based college Hostel Management & Complaint Portal designed for clarity, operational speed, and calm visual hierarchy. It serves five distinct user roles—Admin, Student, Warden, Caretaker, and Maintenance Staff—under one unified interface language.

The aesthetic is **Minimalist Corporate SaaS**: a crisp light-grey workspace (`#F7F8FA`) paired with a high-contrast dark charcoal navigation rail (`#222222`), generous white cards with hairline borders, and purposeful pastel accents (Lime Green `#D9F36A`, Soft Lavender `#C9B1F0`, and Light Blue `#A9DCEF`) reserved for KPI highlights and data visualizations. Excessive gradients, neon glows, and decorative clutter are strictly avoided.

## Colors

The palette preserves the exact reference dashboard colors while ensuring WCAG AA 4.5:1 text contrast across all interactive and status surfaces:

- **Sidebar & Primary Action:** Dark charcoal (`#222222`) anchors the persistent left navigation and primary action buttons, paired with crisp white (`#FFFFFF`) for active pills and text.
- **Surfaces:** Very light grey (`#F7F8FA`) forms the main application canvas so pure white (`#FFFFFF`) cards lift off the page without heavy drop shadows.
- **Pastel Accents:** Lime green (`#D9F36A`), soft lavender (`#C9B1F0`), and light blue (`#A9DCEF`) highlight top-level KPI cards and chart series, paired with deep ink foregrounds (`#181E00`, `#240F44`, `#001F28`) for legibility.
- **Semantic Status:** Green (`resolved`), orange (`pending`), red (`urgent`), and blue (`in-progress`) communicate complaint states exclusively, always paired with a text label or icon.

```yaml
colors:
  sidebar: "#222222"
  on-sidebar: "#FFFFFF"
  on-sidebar-muted: "#A0A3A8"
  canvas-bg: "#F7F8FA"
  surface: "#FFFFFF"
  surface-container: "#F1F3F5"
  on-surface: "#1B1C1C"
  on-surface-muted: "#5F5E5E"
  outline: "#747878"
  outline-variant: "#E5E7EB"
  primary: "#222222"
  on-primary: "#FFFFFF"
  lime-accent: "#D9F36A"
  on-lime-accent: "#181E00"
  lavender-accent: "#C9B1F0"
  on-lavender-accent: "#240F44"
  sky-accent: "#A9DCEF"
  on-sky-accent: "#001F28"
  resolved: "#006E2D"
  resolved-bg: "#C5FFC8"
  resolved-dot: "#16A34A"
  pending: "#A73A00"
  pending-bg: "#FFEDE7"
  pending-dot: "#EA580C"
  urgent: "#BF0715"
  urgent-bg: "#FFEDEA"
  urgent-dot: "#DC2626"
  in-progress: "#0053DB"
  in-progress-bg: "#EEF0FF"
  in-progress-dot: "#2563EB"
```

## Typography

A clean geometric/neo-grotesque pairing keeps dense tables, KPI metrics, and complaint timelines scannable. **Alata** gives page titles and hero KPIs a crisp, modern presence; **Instrument Sans** handles all UI controls, navigation, and table cells; **Red Hat Mono** formats complaint IDs, room numbers, and timestamps with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Alata"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Alata"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Alata"
    fontSize: 26px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Alata"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a persistent **240px dark charcoal sidebar** on desktop (`lg:` and above, collapsing into a slide-over drawer on mobile/tablet) beside a fluid main workspace (`#F7F8FA`) with `24px` outer padding (`page-margin`) and `16px`–`24px` grid gutters. A strict 4px/8px spacing scale keeps KPI cards, charts, and data tables aligned.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface contrast** (white cards on `#F7F8FA` canvas) and **1px hairline borders** (`outline-variant` `#E5E7EB`) paired with ultra-subtle ambient shadows (`0 2px 10px rgba(0, 0, 0, 0.03)`). Heavy drop shadows, glassmorphism (`backdrop-blur`), and decorative gradients are avoided.

## Shapes

Generous, friendly corner radii unify the SaaS aesthetic: `24px` (`xl`) for the outer sidebar frame and primary dashboard cards, `16px` (`lg`) for KPI cards and chart containers, `12px` (`md`) for buttons, inputs, and active sidebar pills, and `9999px` (`full`) for search bars, avatars, and status badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, understated, and functional—never decorative. Interactive controls respond in `120ms`, while modals and drawers enter smoothly over `220ms` with a decelerating curve. All motion respects `prefers-reduced-motion` and animates only `transform`, `opacity`, and `color`.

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

- **Tone of voice:** Clear, operational, and calm. Statuses and actions are direct ("Assign Staff", "Mark In Progress", "Raise Complaint") without marketing fluff.
- **Capitalisation:** Title Case for navigation items, page headers, and primary buttons; Sentence case for descriptions, remarks, and helper text.
- **Terminology:** Consistently use *Complaint* (never *Ticket* or *Issue*), *Hostel* (never *Dorm*), *Warden*, *Caretaker*, and *Maintenance Staff*.
- **Numbers & Dates:** Tabular numerals for all counts, IDs (`CMP-2026-0412`), room numbers (`B-204`), and dates (`24 Dec 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
