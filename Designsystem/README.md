# Design system

Exported from the Youtoo project so it can be reused in other projects. It's built for **React 19 + Tailwind CSS v4**.
It works with Next.js or Vite.

Open **`preview.html`** in a browser to see the colours, type, buttons, badges and cards (no setup needed).

```
Designsystem/
├── styles/tokens.css      ← all design tokens (colours, type, radii, shadows, light + dark) + Tailwind theme
├── components/            ← 19 React components (Button, Card, Badge, Input, Dialog, Tabs, Toast, …)
├── lib/                   ← helpers the components use (cn, useMediaQuery, theme script)
├── preview.html           ← visual reference, open in a browser
└── README.md
```

---

## 1. Install

Copy the `styles`, `components` and `lib` folders into your project, for example into `src/design-system/`.
The components import each other with relative paths (`../lib/cn`), so keep the three folders side by side.

Install Tailwind v4 (skip if your project already has it):

```bash
npm install tailwindcss @tailwindcss/postcss    # Next.js
npm install tailwindcss @tailwindcss/vite       # Vite
```

Install the packages the components use (these are the versions the design system was built with):

```bash
npm install radix-ui@1.8.1 lucide-react@1.68.0 class-variance-authority@0.7.1 clsx@2.1.1 tailwind-merge@3.7.0 next-themes@0.4.6 sonner@2.0.8 vaul@1.1.2 cmdk@1.1.1
```

| Package | Used by |
|---|---|
| `radix-ui` | Dialog, Dropdown, Select, Tabs, Tooltip, Switch, Checkbox, Radio, Slider, Accordion, Button `asChild` |
| `lucide-react` | icons inside components |
| `class-variance-authority`, `clsx`, `tailwind-merge` | variants + `cn()` class merging |
| `next-themes` | ThemeProvider / ThemeToggle (works outside Next.js too) |
| `sonner` | Toaster / `toast()` |
| `vaul` | the phone drawer in `ResponsiveDialog` |
| `cmdk` | CommandPalette (⌘K) |

Only need some components? Install only the packages those files import.

## 2. Add the tokens

In your main CSS file (e.g. `app/globals.css` or `src/index.css`):

```css
@import "tailwindcss";
@import "./design-system/styles/tokens.css";

/* let Tailwind see the classes used inside the components */
@source "./design-system/components";
```

## 3. Fonts

The tokens use **Inter Tight** (headings), **Inter** (body) and **JetBrains Mono** (code).

**Next.js** (`app/layout.tsx`):

```tsx
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";
const interTight = Inter_Tight({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-inter-tight" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-jetbrains" });

<html className={`${interTight.variable} ${inter.variable} ${mono.variable}`}>
```

**Vite / anything else**: add this to `index.html` `<head>`. The tokens fall back to the font names automatically:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
```

## 4. Light / dark mode

Dark mode follows `data-theme="dark"` on `<html>` (or any element, e.g. one dark section).
Wrap your app in the provider so `ThemeToggle` works:

```tsx
import { ThemeProvider } from "./design-system/components/theme-provider";
import { Toaster } from "./design-system/components/toast";

<ThemeProvider defaultTheme="system">
  {children}
  <Toaster />
</ThemeProvider>
```

To avoid a light flash before React loads, put the script from `lib/theme-script.ts` in `<head>`:

```tsx
import { themeInitScript } from "./design-system/lib/theme-script";
<script dangerouslySetInnerHTML={{ __html: themeInitScript("system") }} />
// and add suppressHydrationWarning to <html>
```

## 5. Rebrand it

Change two values in `styles/tokens.css` and the whole primary scale (50–900, hover, tints) updates:

```css
:root {
  --primary-500: #864ffe;  /* main brand colour */
  --primary-700: #6d1fe2;  /* darker shade: hovers, gradients */
}
```

Radii (`--ds-radius-*`), shadows (`--ds-shadow-*`), accents (`--accent-lime/cyan/yellow`) and status colours
(`--success`, `--warning`, `--danger`) are plain variables too.

---

## Tokens → Tailwind classes

| Purpose | Classes |
|---|---|
| Brand | `bg-primary`, `text-primary`, `bg-primary-50` … `bg-primary-900`, `hover:bg-primary-hover`, `text-on-primary` |
| Page & surfaces | `bg-background`, `bg-soft`, `bg-paper`, `bg-card`, `bg-input` |
| Text | `text-foreground`, `text-muted` |
| Borders | `border-line`, `border-line-strong` |
| "Dark" button | `bg-btn-dark`, `text-on-btn-dark` (near-black in light mode, violet in dark mode) |
| Accents | `bg-lime`, `bg-cyan`, `bg-yellow`, `text-on-accent` |
| Status | `text-success`, `text-warning`, `text-danger` (+ `bg-success/12` etc.) |
| Radius | `rounded-sm` 8 · `rounded-md` 12 · `rounded-lg` 16 · `rounded-xl` 24 |
| Shadow | `shadow-card`, `shadow-pop` |
| Fonts | `font-heading`, `font-sans`, `font-mono` |
| Fluid type | `text-display`, `text-h1`, `text-h2`, `text-h3`, `text-body` |
| Layout | `container-page` (max 1240px, 16/24px gutters) |
| Utilities | `card-surface`, `bg-hero-glow`, `bg-cta`, `bg-brand-panel`, `skeleton`, `prose-yt` (long-form text) |
| Breakpoints | `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 · `2xl` 1440 |

## Components

| File | Exports | Notes |
|---|---|---|
| `button.tsx` | `Button`, `buttonVariants` | `variant`: primary · dark · outline · ghost · soft · link · danger. `size`: sm · md · lg · icon. Props: `loading`, `arrow`, `fullWidth`, `asChild` (render as `<a>`) |
| `card.tsx` | `Card`, `CardTitle`, `CardDescription`, `FramedScreenshot` | `variant`: default · bordered · soft · glass · highlight. `padding`: none · sm · md · lg |
| `badge.tsx` | `Badge`, `Eyebrow`, `StatusBadge`, `ProChip`, `LockChip` | `variant`: neutral · primary · live · soon · maintenance · danger · lime · cyan · yellow · dark. `size`: sm · md · lg |
| `input.tsx` | `Input`, `Textarea`, `Label`, `FieldError`, `FieldHint` | `Input` takes `icon`, `trailing`, `inputSize` (md · lg) |
| `select.tsx` | `Select` | Radix select with the field styling |
| `controls.tsx` | `Switch`, `Checkbox`, `RadioGroup`, `RadioItem`, `Slider` | |
| `tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `SegmentedControl` | `SegmentedControl` = pill toggle (e.g. Monthly / Yearly) |
| `dialog.tsx` | `Dialog`, `DialogContent`, `DialogTitle`, `Drawer`, `ResponsiveDialog` | `ResponsiveDialog` = centred modal on desktop, bottom drawer on phones |
| `dropdown.tsx` | `DropdownMenu`, `…Trigger`, `…Content`, `…Item`, `…Label`, `…Separator` | |
| `tooltip.tsx` | `Tooltip`, `TooltipProvider` | |
| `toast.tsx` | `Toaster`, `toast` | `toast.success("Saved")`, `toast.error("…")`. Loads sonner on first use |
| `feedback.tsx` | `Progress`, `ProgressRing`, `Skeleton`, `EmptyState`, `Avatar`, `Stepper` | |
| `accordion.tsx` | `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent` | FAQ style |
| `data-table.tsx` | `DataTable`, `Pagination` | `columns`, `rows`, `rowKey`; scrolls sideways on phones |
| `command-palette.tsx` | `CommandPalette` | ⌘K search dialog with groups |
| `overlays.tsx` | re-exports Toaster, Tooltip, Dropdown | convenience barrel |
| `theme-provider.tsx` / `theme-toggle.tsx` | `ThemeProvider`, `ThemeToggle` | light / dark / system |
| `back-to-top.tsx` | `BackToTop` | floating button after scrolling |

### Examples

```tsx
import { Button } from "@/design-system/components/button";
import { Card, CardTitle, CardDescription } from "@/design-system/components/card";
import { Badge } from "@/design-system/components/badge";
import { Input, Label } from "@/design-system/components/input";
import { toast } from "@/design-system/components/toast";

<Card variant="highlight" className="grid gap-3">
  <Badge variant="lime" size="sm">New</Badge>
  <CardTitle>Go Pro</CardTitle>
  <CardDescription>4K video, no ads, priority queue.</CardDescription>
  <Label htmlFor="email">Email</Label>
  <Input id="email" type="email" placeholder="you@example.com" />
  <Button arrow onClick={() => toast.success("You're in!")}>Upgrade</Button>
  <Button variant="outline" asChild><a href="/pricing">See plans</a></Button>
</Card>
```

## Notes

- Components marked `"use client"` work in Next.js App Router. In Vite the directive is ignored, which is harmless.
- In Next.js, `@/…` paths need a `paths` alias in `tsconfig.json`; otherwise use relative imports.
- The prose utility is called `prose-yt`. Rename it in `tokens.css` if you like (search and replace).
