<div align="center">

# EventHub (`yadhuyugam`)

**A full-stack Campus Event Management, Registration, QR Attendance & Certificate Platform.**

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Supabase-Postgres-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)

</div>

---

## Features

- **Role-Based JWT Authentication**: Register and log in as an `organizer` or `participant`, with `ktu_id`, `phone`, and `department` profile fields.
- **Event Discovery & Posters**: Navy & Slate responsive UI with light/dark mode, keyword search, category filters, upcoming/past sections, and PostgreSQL-backed event poster uploads (`posters` table).
- **Solo & Team Registrations**: Supports solo events and team events (`min_team_size`–`max_team_size`) with team member roster validation, registration deadlines, and PostgreSQL `FOR UPDATE` row locking to prevent over-capacity races.
- **Organizer Dashboard**: Create/edit/publish/end events, upload posters, inspect registered participants and team rosters, and manage attendance.
- **Login-Based QR Attendance**: Organizers open a token-secured QR attendance session (locked until the event start time), track live Present/Absent counts grouped by team, toggle open/close, and export CSVs. Participants scan the QR (`/attend/:token`), sign in if needed, and mark attendance.
- **Post-Event Certificates**: Organizers issue unique certificate codes to present attendees once an event ends; participants view and download PNG/PDF certificates from their Profile or My Registrations.

---

## Tech Stack

- **Frontend (`/client`)**: React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Lucide Icons, `qrcode.react`
- **Backend (`/server`)**: Node.js, Express 5, `pg` (node-postgres), `bcrypt`, `jsonwebtoken`, `multer`, `cors`, `dotenv`
- **Database**: Supabase Postgres (accessed exclusively from Express via `DATABASE_URL` — no `supabase-js`, no Supabase Auth)

---

## Database Schema

Defined in [`server/schema.sql`](server/schema.sql):

| Table | Key Columns | Purpose |
| :--- | :--- | :--- |
| `users` | `id`, `name`, `email` (unique), `password_hash`, `role`, `ktu_id`, `phone`, `department` | Organizers & participants |
| `events` | `id`, `organizer_id`, `title`, `description`, `venue`, `date`, `end_date`, `registration_deadline`, `capacity`, `status` (`draft\|published\|ended`), `event_type` (`solo\|team`), `min_team_size`, `max_team_size`, `banner_url`, `category`, `rules`, `prizes`, `contact_info` | Event details & configuration |
| `registrations` | `id`, `event_id`, `user_id`, `student_id`, `participant_name`, `team_name`, `created_at`, `UNIQUE(event_id, user_id)` | Event registrations |
| `team_members` | `id`, `registration_id`, `event_id`, `name`, `student_id`, `is_leader`, `UNIQUE(event_id, student_id)` | Team event rosters |
| `posters` | `id`, `mime_type`, `data` (`BYTEA`), `created_at` | Uploaded event poster binaries |
| `attendance_sessions` | `id`, `event_id` (unique), `token` (unique), `is_open`, `created_at` | QR attendance sessions |
| `attendance` | `id`, `event_id`, `user_id`, `marked_at`, `UNIQUE(event_id, user_id)` | Verified check-ins |
| `certificates` | `id`, `event_id`, `user_id`, `certificate_code` (unique), `issued_at`, `UNIQUE(event_id, user_id)` | Issued participation certificates |

> Row Level Security (RLS) is enabled on all tables with no public policies, blocking direct PostgREST/anon access while Express connects via `DATABASE_URL`.

---

## Setup Steps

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
Edit `server/.env`:
```env
PORT=4000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres
JWT_SECRET=change-this-to-a-long-random-secret
```
Start the server:
```bash
npm run seed   # optional: seed sample organizer, participants & events
npm run dev    # runs on http://localhost:4000
```

### 3. Frontend (`/client`)
```bash
cd client
npm install
npm run dev    # runs on http://localhost:5173 (proxies /api and /uploads to :4000)
```
*(Optional)* For mobile QR testing via Cloudflare Tunnel, set `VITE_PUBLIC_URL=https://<your-tunnel>.trycloudflare.com` in `client/.env.local`.

---

## API Specification

Base URL: `http://localhost:4000` (proxied at `/api` in Vite). Protected routes require `Authorization: Bearer <token>`. Errors return `{ "error": "message" }` with the appropriate HTTP status code.

### Health & Auth
| Method | Endpoint | Access | Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | `-> { ok: true }` |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, role, ktu_id?, phone?, department? } -> { token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password } -> { token, user }` |

### Events, Posters & Registrations
| Method | Endpoint | Access | Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events?search=` | Public | Published/ended events with `registeredCount` |
| `GET` | `/api/events/:id` | Public / Owner | Event details with `registeredCount` (drafts hidden unless owner) |
| `POST` | `/api/events/banner` | Organizer | Multipart `banner` file `-> { banner_url }` |
| `GET` | `/api/events/posters/:id` | Public | Serves stored poster image from `posters` table |
| `POST` | `/api/events` | Organizer | Create solo/team event `-> 201 event` |
| `PUT` | `/api/events/:id` | Owner | Update event fields, publish (`status: "published"`), or end (`status: "ended"`) |
| `POST` | `/api/events/:id/register` | Participant | Solo `{ name, student_id }` or Team `{ team_name, leader_name, leader_student_id, members }` |
| `DELETE` | `/api/events/:id/register` | Participant | Cancel own registration |
| `GET` | `/api/events/:id/participants` | Owner | List registered participants and team members |

### QR Attendance & Certificates
| Method | Endpoint | Access | Request / Response |
| :--- | :--- | :--- | :--- |
| `PUT` | `/api/events/:id/attendance` | Owner | Create/get QR session (only after event start) `-> { token, is_open }` |
| `PATCH` | `/api/events/:id/attendance` | Owner | `{ is_open: boolean } -> { token, is_open }` |
| `GET` | `/api/events/:id/attendance` | Owner | Registered participants with `team_name`, `present`, `marked_at` |
| `GET` | `/api/events/:id/attendance.csv` | Owner | Download attendance CSV |
| `GET` | `/api/attend/:token` | Public | `-> { eventTitle, is_open }` |
| `POST` | `/api/attend/:token` | Participant | Mark present (`400` closed, `403` not registered, `409` duplicate) |
| `POST` | `/api/events/:id/certificates` | Owner | Issue certificates to present attendees after event ends |

### User-Scoped
| Method | Endpoint | Access | Request / Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/my/events` | Organizer | All events created by the organizer (including drafts) |
| `GET` | `/api/my/registrations` | Participant | Events registered by the user (with `attended` flag) |
| `GET` | `/api/my/certificates` | Participant | Certificates issued to the user |

---

## AI Tools Used

- **Antigravity (Google DeepMind)** — Used for scaffolding `/client` and `/server`, implementing QR attendance, applying the Navy & Slate UI design, running end-to-end verification, and writing documentation.
