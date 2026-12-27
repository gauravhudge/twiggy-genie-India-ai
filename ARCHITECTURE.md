# Architecture
```mermaid
flowchart LR
  UI[Genie web] -->|SSE chat| G[Agent]
  G --> S[Order and commerce services]
  X[MCP client] -->|Bearer token| M[/mcp/]
  M --> S
  S --> DB[(Postgres)]
```
## Data model
users, profiles, restaurants, dishes, cart_items, orders, order_items, confirmations, order_events.

## Trade-offs
- The confirmation id is checked in code with a 10 minute expiry, so a prompt cannot bypass it.
- Guardrails run in the services, not only in the prompt.
- A deterministic planner backs up the LLM. It is predictable but understands less.
- One Next.js app keeps deployment to a single URL.
