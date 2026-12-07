---
name: brandrail-migrate
description: Migrate existing UI in this repo to the design system. Replaces Material, MUI, Bootstrap, Ant Design, Chakra, PrimeNG and raw HTML controls with design system components, and hard-coded colours, spacing and fonts with Brand Kit tokens. Use when asked to migrate, reskin, adopt the design system, or clear Brandrail findings across files.
---

# Migrate UI to the design system

This is a React project. The design system rules are in CLAUDE.md / AGENTS.md (section "Design system rules"); follow them.
If the Brandrail MCP server is connected, use `get_component_docs` for each component's props and events, and `validate_snippet` on every file you change.

## Steps

1. **See what's left**: `npx brandrail migrate` lists findings per file, worst first (`--json` for a machine-readable list).
2. **Pick a small batch**: the files the user named, or the top 1-5 files from the list. Never the whole repo at once.
3. **Migrate each file**, finding by finding:
   - `legacy-library` and `forbidden-import`: replace the other library's piece with the component in the table below. Map its props and events
     to the component's (check `get_component_docs`), keep every binding, handler, validation and accessibility attribute, then remove the old import.
   - `prefer-official-component`: raw `<button>`, `<select>`, `<input>` → the design system component.
   - `no-hardcoded-color`, `spacing-scale`, `radius-scale`, `font-family`: use the Brand Kit CSS variables, never new literal values.
   - `component-props`: only the props / inputs / events the component lists.
4. **Prove it**: `npx brandrail check <the files>` shows none of these findings for them, and the project's own build, lint and tests still pass.
   Look at the screen if you can: the layout should look the same apart from the brand.
5. **Commit the batch** ("Migrate <area> to the design system"), then go back to step 1.
6. **Remove a library** from package.json only when `npx brandrail migrate` shows 0 usages of it in the whole repo, and say so in the commit.

## Rules

- Change the look, not the behaviour: no logic, routing, data or API changes in a migration commit.
- If a piece has no design system component (the table says so), build it with semantic HTML and the Brand Kit tokens, and list it in your summary
  so the design system team can add a component.
- Ask before deleting files or changing shared code (layouts, base components) that many screens use.

## What replaces what (React)

Libraries in this project: Bootstrap.

| From | Library | Use instead |
| --- | --- | --- |
| `.btn` | Bootstrap | `<Button>` (`import { Button } from "@brandrail/kit";`) |
| `.form-control` | Bootstrap | `<InputText>` (`import { InputText } from "@brandrail/kit";`) |
| `.form-select` | Bootstrap | `<Dropdown>` (`import { Dropdown } from "@brandrail/kit";`) |
| `.form-switch` | Bootstrap | _no toggle component yet: tokens + semantic HTML_ |
| `.form-check-input` | Bootstrap | _no checkbox component yet: tokens + semantic HTML_ |
| `.modal` | Bootstrap | _no dialog component yet: tokens + semantic HTML_ |
| `.alert` | Bootstrap | `<InputTextArea>` (`import { InputTextArea } from "@brandrail/kit";`) |
| `.toast` | Bootstrap | `<InputTextArea>` (`import { InputTextArea } from "@brandrail/kit";`) |
| `.badge` | Bootstrap | _no label component yet: tokens + semantic HTML_ |
| `.spinner` | Bootstrap | _no loader component yet: tokens + semantic HTML_ |
| `.progress` | Bootstrap | _no progressbar component yet: tokens + semantic HTML_ |
| `.breadcrumb` | Bootstrap | _no breadcrumb component yet: tokens + semantic HTML_ |
| `.nav-tabs` | Bootstrap | _no tabs component yet: tokens + semantic HTML_ |
| `.card` | Bootstrap | _no card component yet: tokens + semantic HTML_ |
