---
name: "Epoxiron Demo English"
description: "A workshop interface for tracking delivery notes, daily totals, and reviews."
colors:
  petrol: "#123b4a"
  petrol-active: "#24566a"
  rail-ink: "#edf7fa"
  rail-muted: "#b9d1da"
  amber: "#eeb344"
  amber-hover: "#f4c368"
  amber-ink: "#272012"
  pending-ink: "#83510d"
  pending-fill: "#fbf0d7"
  review-ink: "#22623f"
  review-fill: "#e6f4eb"
  invoiced-ink: "#205a72"
  invoiced-fill: "#e8f4fa"
  error-ink: "#96392d"
  error-fill: "#fbeae7"
  focus-blue: "#23657f"
  focus-amber: "#ffe099"
  work-slate: "#edf3f6"
  panel-white: "#ffffff"
  quiet-slate: "#f5f8fa"
  slate-line: "#cad7df"
  work-ink: "#173441"
  muted-ink: "#4a626f"
typography:
  headline:
    fontFamily: "Barlow, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 4vw, 2.4rem)"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  section-title:
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: "1.75rem"
  body:
    fontFamily: 'Segoe UI Variable Text, Segoe UI, system-ui, sans-serif'
    fontSize: "0.875rem"
    lineHeight: "1.25rem"
  control:
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.2
  status-label:
    fontSize: "0.75rem"
    fontWeight: 650
    lineHeight: 1.15
  figure:
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
    letterSpacing: "-0.025em"
rounded:
  control: "8px"
  panel: "12px"
  pill: "999px"
spacing:
  compact-gap: "8px"
  panel-padding: "16px"
  wide-panel-padding: "20px"
  section-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.amber-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  button-primary-hover:
    backgroundColor: "{colors.amber-hover}"
  button-secondary:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.work-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.8rem"
  text-field:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.work-ink}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  work-panel:
    backgroundColor: "{colors.panel-white}"
    rounded: "{rounded.panel}"
  navigation-rail:
    backgroundColor: "{colors.petrol}"
    textColor: "{colors.rail-ink}"
    width: "220px"
    padding: "24px 14px 18px"
  navigation-current:
    backgroundColor: "{colors.petrol-active}"
    textColor: "{colors.panel-white}"
    rounded: "{rounded.control}"
  status-draft:
    backgroundColor: "{colors.quiet-slate}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.status-label}"
    rounded: "{rounded.pill}"
    padding: "0.28rem 0.62rem"
  status-pending:
    backgroundColor: "{colors.pending-fill}"
    textColor: "{colors.pending-ink}"
    typography: "{typography.status-label}"
    rounded: "{rounded.pill}"
    padding: "0.28rem 0.62rem"
  status-reviewed:
    backgroundColor: "{colors.review-fill}"
    textColor: "{colors.review-ink}"
    typography: "{typography.status-label}"
    rounded: "{rounded.pill}"
    padding: "0.28rem 0.62rem"
  status-invoiced:
    backgroundColor: "{colors.invoiced-fill}"
    textColor: "{colors.invoiced-ink}"
    typography: "{typography.status-label}"
    rounded: "{rounded.pill}"
    padding: "0.28rem 0.62rem"
  review-progress:
    backgroundColor: "{colors.slate-line}"
    rounded: "{rounded.pill}"
    height: "10px"
---

# Design System for Epoxiron Demo English

## Overview

**Creative North Star: "Workshop desk"**

A petrol frame anchors the workshop interface. A pale slate background and white, finely bordered panels keep the day's figures, queue and review progress easy to scan.

The interface supports short visits at a workstation or on a phone. Keep navigation familiar, amounts aligned, and the next action visible alongside the work it affects.

**Key Characteristics**

- Petrol navigation and a pale slate work surface
- White panels with fine borders and moderately rounded corners
- Amber primary actions and labelled status colours
- Compact rows and tabular figures

## Colors

### Primary

- **Workshop amber** marks primary actions, including sign-in and new delivery-note entry. The current navigation icon also uses amber.

### Secondary

- **Petrol blue** frames the main navigation and sign-in header. A lighter petrol tile identifies the hovered or current destination.
- **Pending amber, review green and invoiced blue** use light fills with darker text. Review green also fills the review progress bar.
- **Brick red** pairs with a pale red background for errors and invalid fields.

### Neutral

- **Pale work slate** is the canvas. **Panel white** groups the work, **quiet slate** supports neutral states and row hover, and **slate line** separates related content.
- **Work ink** carries headings, copy and figures. **Muted ink** carries secondary labels and metadata. The petrol background uses its own light text and muted label colours.

**The Status Label Rule.** Pair each status colour with a visible, localised label.

## Typography

Page headings use self-hosted Barlow Bold (700), with Latin and Latin Extended subsets. The [SIL Open Font License](web/public/Barlow-OFL.txt) ships with the web app. The Today heading is fluid (1.75rem to 2.4rem). Section titles and everyday text use the Segoe UI stack. Section titles use 1.125rem, most queue and control text uses 0.875rem, and status labels use 0.75rem. Summary figures shift from 1.25rem to 1.5rem at 640px. Sign-in field text uses 1rem.

**The Tabular Figures Rule.** Use tabular numerals for counts, percentages and amounts. Right-align amounts in queue rows and keep localised formatting.

## Layout

The work area has a sticky white header (64px minimum) and a centred content area (1440px maximum). Below 1024px, the five destinations appear in a fixed bottom bar that accounts for device safe areas. At 1024px, the destinations move into a sticky left rail (220px). The header gives access to language, calculator and sign-out at both sizes.

**The Mobile Header Rule.** Keep the Epoxiron name and localised fictional-data label visible in the mobile header. Display the swatch mark from 360px.

On Today, the date and new delivery-note action sit above one divided summary. It uses two columns on narrow screens and four from 640px. The queue and review panels stack until 1280px, when they sit side by side. Wider queue rows give the amount its own right-aligned column. Panel padding commonly moves from 16px to 20px at 640px.

## Elevation & Depth

White panels and the sticky header use fine slate borders for separation. A soft petrol-tinted shadow and translucent backdrop distinguish layered surfaces such as composers, previews, the colour picker and the calculator from the work area.

## Shapes

Controls and navigation links use compact corners (8px). Work panels use moderate corners (12px). Status chips and the review progress track use pill shapes. Panels, controls and status chips typically use a fine border (1px).

## Components

### Buttons and fields

The primary button uses amber with dark text. The secondary button uses white with a slate border. Shared buttons typically have a minimum height of 44px and a short hover transition (140ms). Sign-in fields use white, visible labels and rounded borders. Form fields use at least 16px text through 767px.

**The Keyboard Focus Rule.** Show a visible outline (2px with a 3px offset) on keyboard focus. Use blue on light surfaces and pale amber in petrol navigation and the sign-in header.

### Navigation

Today, Delivery notes, Customers, Invoices and Library retain the same order in the rail and bottom bar. Links pair an outline icon with a visible label. On the active destination, a lighter petrol tile and amber icon accompany the current-page state.

### Queue and review

Each queue row opens its delivery note and shows the identifier, customer, line count, labelled status and amount. Draft is neutral, Pending is amber, Reviewed is green and Invoiced is blue. The detail view uses the same labelled status. The review panel pairs a text percentage and reviewed count with the green progress indicator.

## Do's and Don'ts

- Do use the same five labelled destinations and order in both navigation layouts.
- Do keep the status text and tabular amount visible when a queue row wraps.
- Do group related figures in one panel and separate them with fine dividers.
- Do preserve visible keyboard focus on light and petrol surfaces.
