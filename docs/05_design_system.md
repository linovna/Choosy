# Design System — Music Rankings

## Purpose

This document defines the **visual identity and design system** of the Music Rankings application.

It is the **source of truth for UI styling**.
All UI implementations must reference the rules and design tokens defined here.

This file defines **visual styling only**.
Page structure and interactions are defined in **`06_ui_specs.md`**. 

---

# Design Philosophy

The interface must follow these principles:

* **Dark-first**
* **Minimal**
* **Inspired by Deezer**

Design goals:

* high readability
* minimal visual noise
* strong contrast
* fast interaction

The UI must feel **lightweight and responsive**.

---

# Design Tokens Rule

All visual styling must use **design tokens**.

Hardcoding values for the following is forbidden:

* colors
* spacing
* typography
* border radius
* shadows

All styling must reference tokens defined in the **Design Tokens Reference** section.

# Interaction Philosophy

Interactive elements must provide **clear visual feedback**.

### Hover Behavior

When hovered:

* background color may change, for icons a background disk may appear
* text or icons may change color
* element may slightly scale (`scale(1.02)` recommended)

Hover effects must remain **subtle and fast**.

### Press / Click Behavior

Pressed elements must:

* background/disk color may change again
* change shade or accent color
* confirm interaction visually

### Example — Track Row Interaction

When hovering a track row in the playlist table:

* the **entire row is highlighted**
* highlight uses a lighter surface color
* the highlight must rely on surface tokens

## Text Hierarchy

### Primary Text

Used for important content.

Examples:

* track title
* artist
* album

Token:

```
--colors-text-accent-default
```

Displayed as **white on dark background**.

---

### Secondary Text

Used for less important information.

Examples:

* metadata
* playlist length
* number of tracks
* column labels
* placeholders

Token:

```
--colors-text-main
```

Displayed as **grey text**.

# Icons

## Primary Icons

Primary icons represent **interactive controls** used for lightweight actions where a full button would be visually excessive.\
They are typically used for **secondary actions within UI elements**, such as inside playlist rows, headers, or toolbars.

Examples:

- play
- edit
- search
- more options (three dots)

Token:

```
--colors-icon-primary
```

Icons are displayed **without background by default**.

### Active Behavior

Some icons represent a **binary state** (active / inactive).

Examples:

- favorite / like
- shuffle
- toggle-style controls

In the **inactive state**, the icon uses the default token: `--colors-icon-primary`\
In the **active state**, the icon color must switch to: `--colors-icon-active`

### Hover Behavior

When the user hovers the icon:

- a **circular background disk appears behind the icon**
- the disk uses the token: `--colors-icon-disk-hovered`

This disk provides clear hover feedback without increasing visual noise in the default state.

### Press / Click Behavior

When the icon is pressed:

- the circular disk remains visible
- its color becomes lighter using: `--colors-icon-disk-pressed`

## Secondary Icons

Secondary icons are **non-interactive visual indicators** used alongside secondary text or metadata.\
They provide contextual information but **do not trigger actions**.

Examples:

- icons displayed next to playlist metadata
- icons accompanying duration or track counts
- informational UI symbols

Token:

```
--colors-icon-secondary
```

Secondary icons:

- must not have hover states
- must not have background disks

# Accent Color Behavior

Certain UI elements may change color when active.

Examples:

* favorite button
* shuffle icon
* toggles

Active color token:

```
--colors-primary
```

Hover/pressed states must use the corresponding primary tokens.

# Layout Surface Hierarchy

Major interface sections must use **surface tokens**.

Examples:

* navigation areas
* panels
* playlist header
* content blocks

Recommended token usage:

| Surface                     | Token                     |
| --------------------------- | ------------------------- |
| Main application background | `--colors-background`     |
| Primary panel surfaces      | `--colors-surface-main`   |
| Secondary surfaces          | `--colors-surface-accent` |

## Divider Lines

Sections should be separated using divider lines.

Token:

```
--colors-divider-main
```

Dividers should be thin and subtle.

# Long Text Behavior

Track titles and album names may exceed available width.

## Default State

```
overflow: hidden
text-overflow: ellipsis
white-space: nowrap
```

Text must be truncated.

## Hover State

On hover:

* text scrolls horizontally
* full text becomes readable

Recommended behavior:

* CSS marquee-style animation
* smooth continuous scrolling

# Design Tokens Reference

All styling must reference the following tokens.

```css
:root {
  /* Primary Accent */
  --colors-primary: #a238ff;
  --colors-primary-hovered: #b560ff;
  --colors-primary-pressed: #ca97ff;
  --colors-primary-disabled: #2e2c30;

  /* Background Colors */
  --colors-background: #000000;
  --colors-surface-main: #0f0d13;
  --colors-surface-accent: #232426;
  --colors-surface-contrast: #ffffff;

  /* Background Accent */
  --colors-background-accent-hovered: var(--colors-primary);
  --colors-background-accent-hovered: var(--colors-primary-hovered);
  --colors-background-accent-pressed: var(--colors-accent-primary-hovered);
  --colors-background-accent-disabled: #e1dde4;

  /* Text */
  --colors-text-primary-default: #fdfbff;
  --colors-text-primary-disabled: var(--colors-text-main);
  --colors-text-secondary: #6f6d71;

  /* Icons */
  --colors-icon-primary: #ffffff;
  --colors-icon-secondary: #a19fa4;
  --colors-icon-active: var(--colors-primary);

  /* Icons Background Disk */
  --colors-icon-disk-hovered: #2d2d2f;
  --colors-icon-disk-pressed: #2e2c30;

  /* Divider */
  --colors-divider-main: #c2c0c4;

  /* Fonts */
  --fonts-heading: 'Helvetica', 'Arial', sans-serif;
  --fonts-body: 'Inter', 'Arial', sans-serif;

  /* Font sizes */
  --fontSizes-2xs: 0.625rem;
  --fontSizes-xs: 0.75rem;
  --fontSizes-s: 0.875rem;
  --fontSizes-m: 1rem;
  --fontSizes-l: 1.125rem;
  --fontSizes-xl: 1.25rem;
  --fontSizes-2xl: 1.5rem;
  --fontSizes-3xl: 1.875rem;
  --fontSizes-4xl: 2.25rem;
  --fontSizes-5xl: 3rem;
  --fontSizes-6xl: 3.75rem;

  /* Spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;

  /* Radius */
  --radius-xs: 2px;
  --radius-s: 4px;
  --radius-m: 8px;
  --radius-l: 12px;
  --radius-xl: 16px;
  --radius-pill: 999px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.3);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.35);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.4);
}
```

---

# Component State Matrix

The following table defines token usage across UI states.

## Buttons

| State    | Background                  | Text                            | Shadow        |
| -------- | --------------------------- | ------------------------------- | ------------- |
| default  | `--colors-primary`          | `--colors-text-accent-default`  | `--shadow-sm` |
| hover    | `--colors-primary-hovered`  | `--colors-text-accent-default`  | `--shadow-md` |
| pressed  | `--colors-primary-pressed`  | `--colors-text-accent-default`  | `--shadow-sm` |
| disabled | `--colors-primary-disabled` | `--colors-text-accent-disabled` | none          |

## Playlist Rows

| State   | Background                | Text                           |
| ------- | ------------------------- | ------------------------------ |
| default | `--colors-surface-main`   | `--colors-text-accent-default` |
| hover   | `--colors-surface-accent` | `--colors-text-accent-default` |
| active  | `--colors-primary`        | `--colors-text-accent-default` |

## Icons

| State    | Color                     |
| -------- | ------------------------- |
| default  | `--colors-icon-primary`   |
| active   | `--colors-icon-active`    |
| disabled | `--colors-icon-secondary` |

## Icons Background Disk
   
| Usage    | Token                        |
| -------- | ---------------------------- |
| hovered  | `--colors-icon-disk-hovered` |
| presssed | `--colors-icon-disk-pressed` |

## Inputs

| State    | Background                  | Border                  | Text                            |
| -------- | --------------------------- | ----------------------- | ------------------------------- |
| default  | `--colors-surface-main`     | `--colors-divider-main` | `--colors-text-accent-default`  |
| focus    | `--colors-surface-main`     | `--colors-primary`      | `--colors-text-accent-default`  |
| disabled | `--colors-primary-disabled` | `--colors-divider-main` | `--colors-text-accent-disabled` |

---

# Implementation Rules

All UI implementations must follow these rules:

1. Use **design tokens only**.
2. Maintain **dark-first interface styling**.
3. Provide **hover and press feedback** on all interactive elements.
4. Preserve **consistent token usage across components**.
5. Avoid introducing new visual styles without updating this document.

This file is the **authoritative styling reference for the entire application**.
