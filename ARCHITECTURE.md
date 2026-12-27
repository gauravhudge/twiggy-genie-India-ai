# Twiggy Genie — Architecture

## System flow

```mermaid
flowchart TD
  U[User] --> FE[React 19 + Vite frontend]
  FE -->|HTTPS /api and /mcp rewrites| BE[Next.js 16 backend on Vercel]
  BE --> AUTH[JWT authentication and profile guardrails]
  BE --> AI[Gemini agent / deterministic fallback]
  AI --> MCP[Eight MCP commerce tools]
  MCP --> SVC[Commerce and order services]
  AUTH --> DB[(PostgreSQL)]
  SVC --> DB
  MCPClient[External MCP client] -->|Bearer token, Streamable HTTP| MCP
```

## Deployments

- `frontend/` is a React + Vite application deployed as its own Vercel project.
- `backend/` is a Next.js API and MCP server deployed as a separate Vercel project.
- `frontend/vercel.json` rewrites `/api/*` and `/mcp` requests to the backend deployment.
- During local development, Vite proxies `/api` and `/mcp` to `http://localhost:3000`. Run both applications.

## Data model

PostgreSQL stores users, profiles, restaurants, dishes, cart items, orders, order items, confirmations and order events.

## MCP tools

`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.

## Safety and design decisions

- Diet and allergen checks run in backend services, not only in the AI prompt. Allergen aliases are normalized to the dataset's canonical labels before comparison.
- Order placement requires a valid, unused, unexpired confirmation created by `preview_order`; large orders require an additional confirmation.
- Restaurant/menu descriptions are treated as untrusted data and sanitized before agent use.
- A deterministic planner is available when the Gemini provider is unavailable.
- Order status is refreshed through the authenticated order API; the frontend polls this route rather than relying on a nonexistent streaming endpoint.
