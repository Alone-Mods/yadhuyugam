<div align="center">

# EventHub (`yadhuyugam`)

**A simple, full-stack Event Management & Registration Platform built for hackathons.**

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Supabase-Postgres-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)

</div>

---

## Overview

EventHub separates **Organizers** and **Participants** into clean, role-guarded workflows while keeping the architecture intentionally simple and easy to explain:

- **No direct client-to-database access** — the React frontend talks exclusively to the Express API over `/api`.
- **Transaction-safe registrations** — PostgreSQL `FOR UPDATE` row locking prevents over-capacity race conditions.
- **Responsive + Dark Mode** — mobile-friendly Tailwind UI with a persistent light/dark theme toggle.

---

## Features

| Role | Capabilities |
| :--- | :--- |
| **Organizer** | Create draft or published events, edit event details, publish drafts in one click, and view registered participants (`name`, `email`, `created_at`). |
| **Participant** | Browse published events, search by title/description/venue, check live spot availability (`registeredCount / capacity`), register, and cancel registrations. |
| **Both** | JWT-based sign-up/login with role selection, form validation, clear error banners, and light/dark mode toggle. |

---

## Architecture

```mermaid
flowchart LR
    C["React + Vite + Tailwind (/client)"] -->|"/api/* (Vite Proxy)"| S["Express API (/server :4000)"]
    S -->|"JWT + bcrypt"| A["Auth Middleware"]
    S -->|"pg (DATABASE_URL)"| DB[("Supabase Postgres")]
```

---

## Database Schema

```mermaid
erDiagram
    USERS ||--o{ EVENTS : organizes
    USERS ||--o{ REGISTRATIONS : makes
    EVENTS ||--o{ REGISTRATIONS : has

    USERS {
        serial id PK
        text name
        text email UK
        text password_hash
        text role "organizer | participant"
    }
    EVENTS {
        serial id PK
        int organizer_id FK
        text title
        text description
        text venue
        timestamptz date
        int capacity
        text status "draft | published"
    }
    REGISTRATIONS {
        serial id PK
        int event_id FK
        int user_id FK
        timestamptz created_at
    }
```

> Row Level Security (RLS) is enabled on all tables in [`server/schema.sql`](server/schema.sql) with no public policies, blocking direct PostgREST/anon access while Express connects via `DATABASE_URL`.

---

## Tech Stack

- **Frontend (`/client`)**: React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Lucide Icons
- **Backend (`/server`)**: Node.js, Express 5, `pg` (node-postgres), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Database**: Supabase Postgres

---

## Project Structure

```text
yadhuyugam/
├── client/                 # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── api.js          # Fetch wrapper with Bearer token & error handling
│   │   ├── AuthContext.jsx # JWT & user session state
│   │   ├── components/     # Navbar (with dark mode toggle), EventCard
│   │   └── pages/          # Events, EventDetail, Login, Register, MyRegistrations, OrganizerDashboard
│   └── vite.config.js      # Proxies /api -> http://localhost:4000
├── server/                 # Node + Express + pg backend
│   ├── schema.sql          # Tables, indexes, and RLS setup
│   └── src/
│       ├── index.js        # Express app & route mounting
│       ├── db.js           # pg connection pool
│       ├── middleware/     # JWT auth & centralized error handler
│       └── routes/         # /api/auth, /api/events, /api/my
└── README.md
```

---

## Quick Start

### 1. Supabase Setup
1. Create a project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor**, paste [`server/schema.sql`](server/schema.sql), and run it.
3. Copy your Postgres connection URI from **Project Settings -> Database -> Connection string (URI)**.

### 2. Backend (`/server`)
```bash
cd server
npm install
cp .env.example .env
```
Update `server/.env` with your credentials:
```env
PORT=4000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres
JWT_SECRET=change-this-to-a-long-random-secret
```
Run the server:
```bash
npm run seed   # optional: seed sample data
npm run dev    # http://localhost:4000
```

### 3. Frontend (`/client`)
```bash
cd client
npm install
npm run dev    # http://localhost:5173
```

---

## API Reference

All protected routes require `Authorization: Bearer <token>`. Errors return `{ "error": "message" }`.

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register `{ name, email, password, role }` -> `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Login `{ email, password }` -> `{ token, user }` |
| `GET` | `/api/events?search=` | Public | List published events with `registeredCount` |
| `GET` | `/api/events/:id` | Public / Owner | Get event details with `registeredCount` |
| `GET` | `/api/my/events` | Organizer | List organizer's events (including drafts) |
| `POST` | `/api/events` | Organizer | Create a new event |
| `PUT` | `/api/events/:id` | Owner | Update or publish an event |
| `POST` | `/api/events/:id/register` | Participant | Register for a published event |
| `DELETE` | `/api/events/:id/register` | Participant | Cancel registration |
| `GET` | `/api/my/registrations` | Participant | List events the user registered for |
| `GET` | `/api/events/:id/participants` | Owner | List registered participants `[{ name, email, created_at }]` |

---

## AI Tools Used

- **Antigravity (Google DeepMind)** — Used for scaffolding the `/client` React + Vite + Tailwind frontend, implementing dark mode, verifying `/client` and `/server` API contract alignment, and writing documentation.
