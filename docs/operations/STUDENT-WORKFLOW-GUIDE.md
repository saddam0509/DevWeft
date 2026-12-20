# Student Workflow and Installation Guide

## Overview
The DevWeft M6 Student Workflow provides a zero-cost, guided onboarding and execution experience. It uses the `free-student` recipe by default, enforcing a strict free-only spend policy and offline-capable student guard rules.

## Quick Start
1. Install Node.js v26+ or download the standalone single executable artifact (`devweft`).
2. Configure the student preset:
   ```bash
   devweft config set preset student
   ```
3. Run the local control center or terminal interface:
   ```bash
   devweft serve
   ```

## Privacy & Network Guarantees
- **No Upload Guarantee:** Local artifacts, learning reflections, and portfolios are written exclusively to caller-chosen local paths.
- **Spend Policy:** Enforces `free-only` routing, blocking any paid endpoints or unapproved remote calls.
