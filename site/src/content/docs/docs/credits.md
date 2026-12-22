---
title: Credits and licences
description: The open-source projects and tools DevWeft builds on, works with and was built with, and the licence of each.
---

DevWeft is open source under the Apache License 2.0. It stands on a lot of other people's work, and this page names that work and its licence. We checked the licences of the tools and add-ons below on 22 December 2026, on each project's own page. The library counts come from DevWeft's notices file.

Product names on this page are trademarks of their owners. DevWeft is an independent project and is not affiliated with or endorsed by any of them.

## Agents and model servers DevWeft works with

You install these yourself. DevWeft finds them on your computer and runs them, unchanged, under your own accounts. None of them is shipped inside DevWeft.

| Project | What DevWeft uses it for | Licence |
|---|---|---|
| [OpenCode](https://github.com/anomalyco/opencode) | Worker agent and free model routes | MIT |
| [Codex CLI](https://github.com/openai/codex) | Worker and architect agent | Apache-2.0 |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli) | Worker agent | Apache-2.0 |
| [Claude Code](https://code.claude.com/) | Worker and architect agent | Proprietary, under Anthropic's terms |
| [Cursor Agent](https://cursor.com/) | Worker agent | Proprietary, under Cursor's terms |
| [Ollama](https://ollama.com/) | Runs models on your own computer | MIT |
| [LM Studio](https://lmstudio.ai/) | Runs models on your own computer | Proprietary app, under LM Studio's terms |
| [OmniRoute](https://github.com/cheaper-inference/OmniRoute) | Gateway on your computer, used by the OmniRoute starter setup | MIT |
| [Magpie](https://github.com/yetone/magpie) | Gateway on your computer, used by the Magpie starter setup | MIT |
| [models.dev](https://models.dev/) | Model and price catalogue, fetched only if you turn catalogue refresh on | MIT |

Each agent's own terms decide how you may use your account with it. For example, Anthropic allows you to sign in to the unchanged Claude Code app with your own plan, and sets plan limits for ordinary use by one person. DevWeft never handles your sign-in to these tools. An API key you add with `devweft key add` goes to your system's key store.

## Optional add-ons

| Project | What it adds | Licence |
|---|---|---|
| [Agent Manager](https://github.com/wainmann/agent-manager) | Visible, revivable agent sessions in tmux | Apache-2.0 |
| [Graphify](https://github.com/safishamsi/graphify) | A local code graph, so tasks get the right context | MIT or Apache-2.0 |
| [SkillSpector](https://github.com/NVIDIA/SkillSpector) | Scans skills before you turn them on | Apache-2.0 |
| [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) | Agent plugin that reports and trims token use | MIT |
| [Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model) | A design review step for the reviewer role | Apache-2.0 |

DevWeft offers these and shows what installing one changes before you agree.

## Libraries inside DevWeft

DevWeft ships 117 open-source packages. The main ones are [Ink](https://github.com/vadimdemedes/ink) and [React](https://react.dev/) for the terminal and web interfaces, [Mermaid](https://mermaid.js.org/), [D3](https://d3js.org/), [Cytoscape](https://js.cytoscape.org/) and [ELK](https://github.com/kieler/elkjs) for diagrams, [Motion](https://motion.dev/) and [Lucide](https://lucide.dev/) for the web UI, [Playwright](https://playwright.dev/) for browser tests, and [markdown-it](https://github.com/markdown-it/markdown-it), [marked](https://marked.js.org/), [DOMPurify](https://github.com/cure53/DOMPurify) and [KaTeX](https://katex.org/) for documents.

| Licence | Packages |
|---|---|
| MIT | 67 |
| ISC | 33 |
| Apache-2.0 | 7 |
| BSD-3-Clause and BSD-2-Clause | 6 |
| A choice of licences (MIT, Apache-2.0 or EPL-2.0 used) | 3 |
| MIT licence file, no licence named in the package | 1 |

Two of them needed a closer look, and the project owner reviewed both. ELK is offered under EPL-2.0 or GPL-3.0, and DevWeft uses it unchanged under EPL-2.0. khroma ships an MIT licence file but its package doesn't name a licence. The full list, with versions and the notices that Apache-2.0 asks for, is in [THIRD-PARTY-NOTICES.md](https://github.com/saddam0509/DevWeft/blob/main/THIRD-PARTY-NOTICES.md). A release check blocks any new package whose licence is not on the allowed list.

## Tools used to build DevWeft

| Project | Used for | Licence |
|---|---|---|
| [Node.js](https://nodejs.org/) | Runtime | MIT |
| [TypeScript](https://www.typescriptlang.org/) | Language and type checks | Apache-2.0 |
| [Vite](https://vite.dev/) | Web UI build | MIT |
| [Oxlint](https://oxc.rs/) | Linting | MIT |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Living specifications for every feature | MIT |
| [Agent Manager](https://github.com/wainmann/agent-manager) | Running the agents that helped build it | Apache-2.0 |

## This website

| Project | Used for | Licence |
|---|---|---|
| [Astro](https://astro.build/) | Site builder | MIT |
| [Starlight](https://starlight.astro.build/) | Documentation theme | MIT |
| [Pagefind](https://pagefind.app/) | Search | MIT |
| [Expressive Code](https://expressive-code.com/) and [Shiki](https://shiki.style/) | Code blocks | MIT |
| [sharp](https://sharp.pixelplumbing.com/) | Image resizing while the site is built, not shipped | Apache-2.0 |
| [Geist and Geist Mono](https://vercel.com/font) | Fonts | SIL Open Font License 1.1 ([licence](../../licenses/OFL-Geist.txt)) |

The terminal recording and screenshots on the home page come from DevWeft itself, running on demo data.

Something missing or wrong here? [Open an issue](https://github.com/saddam0509/DevWeft/issues) and we'll fix it.
