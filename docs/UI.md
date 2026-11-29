# UI guide

How the app's interface is built, and the rules for changing it.

## Library

- **shadcn/ui** (Radix primitives, `radix-nova` style) on **Tailwind 4**. The components are copied
  into `src/components/ui/` and restyled by hand. They are our code, not a dependency.
- Icons: `lucide-react`. Use them sparingly, mostly in empty states, dead ends and key actions.
- Toasts: `sonner`, mounted once in `src/app/layout.tsx` (dark, top-centre).
- Fonts (`next/font`): **Geist** for body text (`font-sans`), **Geist Mono** (`font-mono`),
  **Barlow Condensed** 600/700 for headings and numbers (`font-display`).

## Tokens

All colours are defined in `src/app/globals.css`. The comment block at the top is the source of
truth. Use semantic tokens in new UI; the brand colours exist for accents and older markup.

| Token                             | Value                 | Use                                |
| --------------------------------- | --------------------- | ---------------------------------- |
| `background` / `foreground`       | felt / cream          | page                               |
| `card`, `popover`                 | felt-dark             | surfaces, dialogs, menus           |
| `primary` / `primary-foreground`  | brass / felt-dark     | main action, badges                |
| `secondary`, `accent`             | felt-light            | secondary buttons, hovers          |
| `muted` / `muted-foreground`      | deep felt / cream 70% | quiet surfaces and text            |
| `border` / `input`                | brass 30% / 40%       | outlines, fields                   |
| `ring`                            | brass                 | focus rings (always visible)       |
| `destructive`                     | warm red `#ffb0a3`    | errors, dispute/void/withdraw      |
| `felt`, `felt-dark`, `felt-light` | greens                | brand                              |
| `cream`, `brass`, `brass-dark`    | text / accent         | brand                              |
| `silver`, `bronze`                | rank 2 / rank 3       | podium chips (`src/lib/ui/podium`) |
| `paper`                           | `#fffdf5`             | QR code background                 |

No raw hex values or Tailwind palette colours (`red-*`, `amber-*`, ...) in `src/app` or
`src/components`. The one exception is `QR_COLORS` in `qr-svg.ts`, which the QR library needs as hex.

## Component inventory

- `src/components/ui/*`: the shadcn primitives (button, card, badge, alert, alert-dialog, dialog,
  sheet, dropdown-menu, table, tabs, empty, skeleton, spinner, progress, avatar, accordion,
  radio-group, field, input, label, separator, native-select, tooltip, sonner).
- `src/components/felt.tsx`: the app's page and form kit: `PageContainer`, `PageHeader`,
  `FeltPage`, `Field`, `SelectField`, `RadioGroup` (Radix underneath), `SubmitButton`,
  `FormError`, `FormStatus`. **`Field` here is not `ui/field.tsx`** (the shadcn Field kit). Keep both.
- `src/components/nav/*`: header links, the mobile Sheet menu and tab bar, the account menu and the staff sub-nav.
- `src/components/board/*`: the board, plus two shared pieces: `ConfirmDialog` (an AlertDialog whose
  Confirm is a real submit button inside the form) and `FlashNotice` (a `?notice=` banner plus one toast).
- `src/components/qr-code.tsx` (`fluid` fills its container) and `countdown.tsx` (`totalMs` adds a draining bar).

## Conventions

- **Pages:** wrap pages in `FeltPage` or `PageContainer` with a width preset (`sm` forms, `md`
  lists, `lg` reading/tables). Headings use `font-display`. Pages render a `<div>`: the root layout
  owns `<main id="main">`.
- **Forms:** use felt's `Field` / `SelectField` / `RadioGroup` / `SubmitButton`. Server actions go
  through `useActionState`. Errors go in `FormError`, success in a toast and/or `FormStatus`. Keep
  field `name`s stable.
- **Confirm steps:** use `ConfirmDialog`. Never `AlertDialogAction` for a server action, because
  it closes the dialog before the action runs.
- **States:** every data route has a `loading.tsx` skeleton, every list has an `Empty` state, and
  load failures show `FormError` (the route-level `error.tsx` catches the rest).
- **Mobile:** design for 360px first. Tap targets are at least 48px (56px in the play flow).
  Check 360, 390, 768 and 1024 widths for horizontal scroll.
- **Bar TV (`/bar`):** sizes in `vh` only, no scrolling, no interactive components.

## Adding a shadcn component

1. Grok runs `npx shadcn@latest add <name>` (no other installs without Dan's approval).
2. Restyle it by hand to the tokens above.
3. Never let the CLI overwrite `button.tsx`, `label.tsx` or `separator.tsx`. They carry our customisations.

## Rules

- Dark only (`<html class="dark">`). No theme switcher, no `next-themes`.
- Mobile-first.
- UI tasks don't change behaviour: same server actions, form names, URLs and copy.
- Respect `prefers-reduced-motion`. `globals.css` turns animations off globally.
