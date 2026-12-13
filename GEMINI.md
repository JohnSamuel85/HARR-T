# GEMINI.md — Instructions for Google Gemini

**PRIMARY RULE:** Before answering any coding, architecture, database, or deployment question in this repository, **always read and follow `AGENTS.md` as the main rulebook**.

## Mandatory Context Files to Check
1. `AGENTS.md` — Core coding rules, security constraints, and UI guardrails (highest priority).
2. `PROJECTSTATUS.md` — What is currently built, what is pending, and known pitfalls to avoid.
3. `ARCHITECTURE.md` — Database schema, API routes, caching, and component responsibilities.
4. `WORKFLOW.md` — Git branch rules (`Prepit-co`) for the 3-person team.

## Gemini-Specific Rules
* **Language & Style:** Respond in clear, natural, conversational Indian English. Keep explanations simple, direct, and practical without unnecessary corporate fluff.
* **Complete File Outputs:** Because 3 teammates copy-paste updates across laptops, always output the complete file contents when modifying `.tsx` or `.ts` files.
* **Branch Safety:** Always reference the `Prepit-co` branch on `Mavraiken/Prepit`—never instruct running pushes to `main`.