---
title: Contribute
description: How to report problems, suggest ideas and send changes to DevWeft.
---

DevWeft is built in the open and welcomes help, especially from people trying it for the first time. Your fresh eyes find the confusing parts.

## Ways to help

- **Try the [first 10 minutes](../first-10-minutes/)** and report anything that didn't match the page.
- **Test on your system.** Reports from macOS, Windows and WSL2 are especially useful.
- **Improve these docs.** Every page has an "Edit page" link at the bottom.
- **Fix an issue.** Look for [open issues](https://github.com/saddam0509/DevWeft/issues) and say which one you're taking.

## Reporting a problem

Open an [issue](https://github.com/saddam0509/DevWeft/issues) with what you ran, what you expected and what happened. Attach the output of `devweft doctor --bundle` if you can, and check it first for anything private.

Security problems go privately, through the [security policy](https://github.com/saddam0509/DevWeft/security/policy).

## Sending code

Read [CONTRIBUTING.md](https://github.com/saddam0509/DevWeft/blob/main/CONTRIBUTING.md) first. In short:

- Discuss larger changes in an issue before you start.
- Changes go through an OpenSpec proposal before they're built.
- Use a branch per change, keep it focused, and explain who it helps.
- Run the checks before you open a pull request:

```bash
npm run check
npx tsc --noEmit -p .
npm run lint
npm run web:test
openspec validate --all --strict
```

## This website

The site lives in the `site/` folder and is built with [Astro Starlight](https://starlight.astro.build). To work on it:

```bash
cd site
npm install
npm run dev
```
