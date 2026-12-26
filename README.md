# Twiggy Genie
### AI-Powered Food Ordering Platform

**Twiggy Genie** is an AI-powered food ordering application designed to simplify restaurant discovery and online food ordering through a conversational AI assistant.

Developed for the **India AI Open – Round 2 AI Engineer Challenge**.

---

## 1. Project Overview

Twiggy Genie combines a web-based food ordering platform with an AI agent powered by the Model Context Protocol (MCP).

The platform supports restaurant discovery, menu exploration, cart management and order operations while enforcing user preferences such as dietary requirements, food allergies and spending limits.

## 2. Key Features

- Restaurant discovery by city, cuisine, rating and availability.
- Restaurant menu browsing with dietary and price filters.
- Conversational AI food-ordering assistant.
- User-specific cart management.
- Dietary preference validation.
- Allergen matching and protection.
- Saved-budget validation.
- Secure order preview and explicit confirmation.
- Order tracking and cancellation.
- Authenticated MCP tool access.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express.js |
| Programming Language | TypeScript |
| Database | Supabase |
| Authentication | Supabase Auth |
| AI Integration | Gemini |
| Agent Communication | Model Context Protocol |
| Input Validation | Zod |

## 4. System Architecture

```text
             USER
               |
               v
       React Frontend
               |
               v
       Express Backend
          /        \
         v          v
    Supabase     AI Agent
    Database        |
                    v
                MCP Client
                    |
                    v
                MCP Server
                    |
                    v
              MCP Tools
                    |
                    v
               Supabase
```

## 5. MCP Tools

The MCP server provides eight tools:

| Tool | Function |
|---|---|
| `search_restaurants` | Search restaurants |
| `get_menu` | Retrieve restaurant menus |
| `view_cart` | View the active cart |
| `add_to_cart` | Add dishes with validation |
| `preview_order` | Validate and preview an order |
| `place_order` | Place an approved order |
| `track_order` | Track an existing order |
| `cancel_order` | Cancel an eligible order |

**MCP Endpoint:** `POST /mcp`

MCP requests use authenticated Supabase Bearer tokens.

## 6. Dataset

The supplied project dataset includes:

- 120 restaurants across six Indian cities.
- 3,000 dishes with pricing, dietary, allergen and preparation information.
- 40 sample user intents for agent evaluation.

Dataset files are available in the `dataset/` directory.

## 7. Project Structure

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

## 8. Installation and Setup

### Prerequisites

- Node.js and npm
- Supabase project and credentials
- Gemini API credentials

### Clone the repository

```bash
git clone https://github.com/gauravhudge/twiggy-genie-India-ai.git
cd twiggy-genie-India-ai
```

### Backend setup

```bash
cd backend
npm install
```

Create your local environment file:

```bash
cp .env.example .env
```

Configure your Supabase and AI credentials in `.env`.

Start the backend:

```bash
npm run dev
```

Backend URL:

`http://localhost:5000`

Health endpoint:

`http://localhost:5000/api/health`

### Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local development URL provided by Vite.

## 9. Security and Validation

The commerce layer implements important ordering safeguards:

- Dietary preference validation.
- Allergen-name normalization and matching.
- Cart budget validation.
- Restaurant availability checks.
- User-specific cart and order access.
- Time-limited order confirmations.
- Explicit user approval before order placement.
- Protection against confirmation reuse.

Restaurant descriptions are treated as untrusted data rather than system instructions.

## 10. Build Verification

Production builds have been verified successfully.

Backend:

```bash
cd backend
npm run build
```

Frontend:

```bash
cd frontend
npm run build
```

## 11. Future Scope

- Automated evaluation of more user intents.
- Improved delivery-time estimation.
- Real-time order status updates.
- Enhanced multilingual and voice-based ordering.
- Improved conversational personalization.

## 12. Developer

**Gaurav Hudge**

GitHub: [gauravhudge](https://github.com/gauravhudge)

**Project Repository:**  
https://github.com/gauravhudge/twiggy-genie-India-ai

---

*Twiggy Genie — Making food ordering smarter through AI.*