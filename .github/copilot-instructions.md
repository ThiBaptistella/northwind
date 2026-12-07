<!-- brandrail:start -->
# Design system rules

All UI in this repo must follow the Brand Kit (v0.0.0-local). These rules are checked on every pull request by Brandrail.

## Setup
- The kit comes from npm: `npm i @brandrail/kit` (once per app, if it isn't in package.json yet).
- `src/brandrail.tokens.css` defines every CSS variable below (light and dark). Import it once at the app entry, before other styles. Don't edit it: it's generated from the Brand Kit.
- Import `@brandrail/kit/styles.css` once at the app entry. Pass `theme="brandrail"` to kit components, and `colorMode={ColorMode.DARK}` (from `@brandrail/kit`) for dark mode. The Brand Kit styles them through the CSS variables; don't override their colours, spacing or fonts with your own CSS.

## Components
Always use these components. Never re-create them with raw HTML elements:
- `Button` from `@brandrail/kit` (instead of <button>, <input[type=submit]>, <input[type=button]>)
- `InputText` from `@brandrail/kit` (instead of <input>)
- `Dropdown` from `@brandrail/kit` (instead of <select>)
- `InputTextArea` from `@brandrail/kit` (instead of <textarea>)

## Colours
Use CSS variables only. Never write hex, rgb() or hsl() values, and never use Tailwind palette classes like `bg-blue-500`.
- `var(--color-action-primary)` — color.action.primary (#1f883d)
- `var(--color-accent-default)` — color.accent.default (#0969da)
- `var(--color-fg-default)` — color.fg.default (#1f2328)
- `var(--color-fg-muted)` — color.fg.muted (#59636e)
- `var(--color-canvas-default)` — color.canvas.default (#ffffff)
- `var(--color-canvas-subtle)` — color.canvas.subtle (#f6f8fa)
- `var(--color-border-default)` — color.border.default (#d1d9e0)
- `var(--color-danger-default)` — color.danger.default (#cf222e)
- `var(--color-success-default)` — color.success.default (#1a7f37)
- `var(--color-attention-default)` — color.attention.default (#9a6700)

## Spacing, radius and type
- Spacing (padding, margin, gap) must be one of: 4px, 8px, 12px, 16px, 20px, 24px, 32px, 40px, 48px, 56px, 64px, 80px, 96px, 112px, 128px, 160px, 192px. Prefer the variables: `var(--space-unit)` 8px.
- Corner radius must be one of: 3px, 6px, 12px (or fully rounded). Variables: `var(--radius-md)` 6px.
- Font sizes come from the type scale: `var(--font-size-base)` 14px. Matching line heights are `--font-line-height-*`.
- Fonts: use `var(--font-family-sans)`; never set another font-family.

## New pages
- Building a new page or screen? Start from a page template: MCP `get_template` (list, detail, form, settings, dashboard, sign-in) or `npx brandrail template <name>`. It's built from these components and the spacing scale, and lists the page's rules (states, layout, accessibility). Rename its sample data; keep its structure.

## Migrating existing UI
- Code that still uses Material, MUI, Bootstrap, Ant Design, Chakra, PrimeNG or raw HTML controls is migration work (`legacy-library` findings). `npx brandrail migrate` lists what's left per file. In Claude Code, use the `brandrail-migrate` skill (or the `brandrail-migrator` agent) and work in small batches; keep behaviour identical.

## Before you finish
- If the Brandrail MCP server is connected, call `validate_snippet` on the UI you wrote and fix every violation.
- Otherwise run `npx brandrail check` and fix errors before committing.

<details><summary>Checked rules</summary>

- **Hard-coded colour** (`no-hardcoded-color`): Colours must come from Brand Kit tokens, not hex / rgb / hsl literals.
- **Raw Tailwind palette class** (`no-raw-palette-class`): Use semantic token classes (bg-primary, text-muted) instead of Tailwind's default palette.
- **Re-invented component** (`prefer-official-component`): Use the design system component instead of a raw HTML element.
- **Other UI library** (`forbidden-import`): Only the design system's component library may be imported.
- **Off-scale spacing** (`spacing-scale`): Padding, margin and gap must use the spacing scale.
- **Unapproved font** (`font-family`): Only the Brand Kit's font families may be used.
- **Off-scale corner radius** (`radius-scale`): Border radius must use the radius tokens.
- **Image without alt text** (`img-alt`): Every <img> needs an alt attribute (empty for decorative images).
- **Unknown or missing prop** (`component-props`): Design system components only accept their documented props, and required props must be passed.
- **Other UI library in use** (`legacy-library`): Pieces of Material, MUI, Bootstrap, Ant Design, Chakra or PrimeNG that a design system component replaces. The count is the migration still to do.
- **Deprecated token** (`deprecated-token`): Tokens the design system is retiring. They still work until their removal date; switch to the replacement.
- **Deprecated component** (`deprecated-component`): Components the design system is retiring. They still work until their removal date; switch to the replacement.

</details>
<!-- brandrail:end -->
