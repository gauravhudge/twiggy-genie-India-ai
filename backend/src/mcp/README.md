# Twiggy Genie — AI-Powered Food Ordering Platform

An AI-powered food ordering platform that enables users to discover restaurants, explore menus, manage carts, and place orders through a conversational assistant.

Built for **India AI Open — Round 2 (AI Engineer Build Challenge)**.

## Overview

Twiggy Genie connects a web-based food ordering experience with an AI agent through the Model Context Protocol (MCP).

The platform is designed to make food ordering more personalized and reliable by considering dietary preferences, food allergies, budget limits, restaurant availability, and explicit order confirmation.

## Key Features

- **Restaurant Discovery:** Search restaurants by city, cuisine, rating, and availability.
- **Menu Exploration:** Browse dishes with dietary, Jain-friendly, and price filters.
- **AI Food Assistant:** Interact with the food-ordering agent using natural language.
- **Cart Management:** Add dishes and review cart contents and totals.
- **Order Management:** Preview, place, track, and cancel orders.
- **Dietary Protection:** Enforce vegetarian, Jain, and eggetarian preferences.
- **Allergen Protection:** Normalize allergen names and block dishes that match a user's listed allergens.
- **Budget Validation:** Check cart totals against the user's saved budget.
- **Secure Order Confirmation:** Require a valid order preview and explicit approval before placing an order.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database and Authentication | Supabase |
| AI Integration | Gemini |
| Agent Communication | Model Context Protocol (MCP) |
| Validation | Zod |
| API Communication | REST and MCP |

## System Architecture

```text
                USER
                  |
                  v
          React Web Application
                  |
                  v
           Express Backend
             /         \
            v           v
      Supabase       AI Agent
      Database          |
                        v
                   MCP Client
                        |
                        v
                   MCP Server
                        |
                        v
                 Commerce Tools
                        |
                        v
                  Supabase DB
```

## MCP Tools

The MCP server exposes the following tools:

| Tool | Description |
|---|---|
| `search_restaurants` | Search available restaurants |
| `get_menu` | Retrieve restaurant menus |
| `view_cart` | View the authenticated user's cart |
| `add_to_cart` | Add a dish after validating user preferences |
| `preview_order` | Validate cart and generate an order confirmation |
| `place_order` | Place an explicitly approved order |
| `track_order` | Retrieve order status |
| `cancel_order` | Cancel an eligible order |

The MCP endpoint is:

```text
POST /mcp
```

Authenticated requests use a Supabase Bearer access token.

## Project Structure

```text
twiggy-genie-India-ai/
│
├── backend/
│   ├── scripts/
│   ├── src/
│   │   ├── agent/
│   │   ├── lib/
│   │   ├── mcp/
│   │   ├── middleware/
│   │   └── routes/
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
│
├── dataset/
│   ├── restaurants.json
│   ├── restaurants.csv
│   ├── dishes.json
│   ├── dishes.csv
│   ├── intents.json
│   └── README.md
│
└── README.md
```

## Dataset

The supplied dataset contains:

- 120 restaurants across 6 Indian cities.
- 3,000 dishes with pricing, dietary, allergen, spice, and preparation information.
- 40 sample user intents for agent evaluation.

Dataset documentation is available in the [`dataset/`](dataset/) directory.

## Getting Started

### Prerequisites

- Node.js and npm
- Supabase project
- Gemini API credentials

### 1. Clone the repository

```bash
git clone https://github.com/gauravhudge/twiggy-genie-India-ai.git
cd twiggy-genie-India-ai
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create your environment file using the supplied template:

```bash
cp .env.example .env
```

Configure the required Supabase and AI credentials in `backend/.env`.

Start the backend:

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

Health check:

```text
GET http://localhost:5000/api/health
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local development URL printed by Vite.

## Evaluation Authentication

The evaluation endpoint creates a user profile and returns an access token:

```text
POST /api/eval/token
```

Example request:

```json
{
  "diet": "veg",
  "allergens": ["peanuts"],
  "city": "Pune",
  "budget": 500
}
```

Use the returned Bearer token to authenticate MCP requests.

## Security and Guardrails

Twiggy Genie applies validation at the commerce layer to help ensure that:

- Users cannot add dishes that violate their saved dietary preferences.
- Dishes matching declared allergens are blocked.
- Cart totals cannot exceed the saved budget.
- Closed restaurants cannot accept orders.
- Orders require a valid, unexpired confirmation.
- Order confirmation cannot be reused.
- User cart and order operations are scoped to the authenticated user.

Restaurant descriptions and other dataset content are treated as data, not trusted instructions.

## Build Verification

The following production build commands have been run successfully:

**Backend**

```bash
cd backend
npm run build
```

**Frontend**

```bash
cd frontend
npm run build
```

## Future Improvements

- Expanded automated end-to-end evaluation coverage.
- Improved delivery ETA and distance-based filtering.
- Real-time order status updates.
- Enhanced conversational and multilingual ordering.

## Author

**Gaurav Hudge**

GitHub: [@gauravhudge](https://github.com/gauravhudge)

## Repository

[Twiggy Genie — GitHub](https://github.com/gauravhudge/twiggy-genie-India-ai)