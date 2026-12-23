# Start here: moving to a new chat or account

Owner: Aakaash (GitHub: Dynamitenite), Track I (Inventory & Allocation) plus the app foundation, Team-08.

## In a new chat assistant
1. Attach these files (or put them in a Project): README.md, AGENT_RULES.md, ARCHITECTURE.md, docs/STORY_MAP.md, docs/PROJECT_CONTEXT.md, docs/TECH_STACK.md, docs/PROGRESS.md, docs/PROMPTS.md.
2. Paste this message:

> I'm Aakaash (GitHub: Dynamitenite), building StoreFlow (Team-08) with the assistant. I attached the project docs. Read README.md, AGENT_RULES.md, ARCHITECTURE.md, STORY_MAP.md and PROGRESS.md first, then tell me in 5 lines where we are and what the next step is. Rules: the 75 user stories are fixed, no payments or purchase orders in v1, never use "omnichannel", the assistant must never appear as commit or PR co-author, UI tests use Selenium IDE, and I want learning mode (explain first, I write the core stock logic).

## In the assistant (on your machine)
Unzip into the repo root, then start your coding assistant and paste Prompt 1 from docs/PROMPTS.md.

## Before you switch
Ask the old chat (or run Prompt 8) to update docs/PROGRESS.md, and commit it, so the new chat sees the latest status.

## State at the time of this bundle (2026-12-17)
- Docs complete. Docker Desktop installed on Windows.
- Decisions: fashion retail; GitHub Template Repos (not Backstage); Selenium IDE for UI tests; learning mode.
- F-01 (monorepo scaffold) not yet committed. A draft built in the cloud workspace is not in this bundle; the assistant should redo F-01 with you.
- Next: install Git, Node, pnpm, gh, the assistant; clone repo; commit docs to main; install the local commit hook; create issues F-01 to F-12; start F-01 then F-02 (schema review).
