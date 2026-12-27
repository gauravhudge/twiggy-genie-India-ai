# Twiggy Genie
Order food from Genie (web chat) or any MCP client. Next.js, TypeScript, Postgres.

## Structure
`backend/` Next.js API and MCP server. `frontend/` React + Vite web app.

## Setup
1. `cd backend`, `npm install`, copy `.env.example` to `.env` and fill it in, `npm run seed`, `npm run dev` (port 3000)
2. In a second terminal: `cd frontend`, `npm install`, `npm run dev` (port 5173)

## Test login
Use **Sign up** on the home page with any email and password, so each tester gets a fresh account.

## MCP test token
`curl -X POST <URL>/api/eval/token -H "Content-Type: application/json" -d '{"diet":"veg","allergens":["peanut"],"city":"Pune","budget":500}'`
Connect MCP Inspector to `<URL>/mcp` (Streamable HTTP) with `Authorization: Bearer <token>`.

## Features
Sign-up/login, profile, restaurant search and menus, cart, preview then confirm, order tracking and cancel, MCP server, streaming chat, guardrails.

## Evals
In `backend/`: `npm run eval` (deterministic planner) and `npm run eval:llm` (Gemini, 25 intents).
Deterministic run of 22 Dec: 38/40 success, 0 constraint violations, 4.18 tool calls, 8235 ms average. This does not measure the LLM.

## AI usage log
AI assistants (including Claude and ChatGPT) helped write, review and debug the code.

See ARCHITECTURE.md.

## Feature status
Done: auth and profile, search, menus, cart, preview and confirm, tracking, cancel, MCP server, streaming chat with tool trace, dark theme, mobile layout.
Limitations: ETA is an estimate; the rule-based fallback understands less than the LLM; LLM eval numbers are not yet reported.
