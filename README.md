# Front Row: Event Ticket Booking System

A full-stack event ticketing app built test-first for the Incubyte TDD kata. Users sign up, browse and search
upcoming concerts, conferences, sports and theatre, book tickets and cancel bookings. Admins create, edit and
delete events and add seats.

Live Links

Frontend (Live Demo): https://event-booking-sigma-wheat.vercel.app/

Backend : https://event-booking-u0kw.onrender.com


| | |
|---|---|
| **Backend** | Node.js 20+, TypeScript, Express 5, PostgreSQL (`pg`), JWT, bcrypt, zod |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| **Tests** | Jest + Supertest against a real PostgreSQL test database (backend) and Vitest + React Testing Library (frontend) |

![Upcoming events](docs/screenshots/02-events.jpg)

---

## Contents

1. [Features](#features)
2. [Running locally](#running-locally)
3. [API reference](#api-reference)
4. [Design decisions](#design-decisions)
5. [Testing and test report](#testing-and-test-report)
6. [Screenshots](#screenshots)
7. [My AI Usage](#my-ai-usage)

---

## Features

**Users**
- Register and log in. The JWT is kept in `localStorage`, and the app logs you out if the token expires.
- Browse every upcoming event, soonest first.
- Search by name, venue, category, date range and price range. The filters can be combined.
- Book tickets with a ticket picker that shows a live total. The picker is limited to the seats available.
  - The **Book** button is disabled when an event is sold out or has already started.
- **My bookings** lists every booking with its status (confirmed, cancelled or attended).
  - Bookings that can still be cancelled have a **Cancel** button with a confirm step.

**Admins**
- Create events.
- Edit any field. Partial updates are allowed.
- Delete events, with a confirmation step.
- Add seats.

**Business rules, all enforced on the server**
- **Unique event codes.** Codes are compared case-insensitively and stored in upper case. Duplicates on create or update return `409` with a clear message.
- **Ticket count.** Must be a whole JSON number of at least 1 and no more than the seats available. Otherwise the request is rejected and the seat count doesn't change.
- **No past events.** An event that has started can't be booked.
- **Booking record.** Each booking stores the user, event, tickets, total price, booking time and status.
  - The total price is the ticket price at the time of booking × tickets, so it doesn't change if the event price changes later.
- **Cancellation.** Only the owner can cancel, and only before the event starts.
  - Cancelling returns the tickets to the event.
  - A booking can't be cancelled twice, even by two simultaneous requests.
- **Concurrency.** Two people booking the last seat at the same time can never oversell it. See [design decisions](#design-decisions).

---

## Running locally

### Prerequisites
- Node.js 20 or later and npm
- PostgreSQL 14 or later, either installed locally or via Docker

### 1. Database

**With Docker:**
```bash
docker compose up -d   # starts Postgres on :5432 and creates event_booking + event_booking_test
```

**With a local Postgres:**
```bash
createdb event_booking
createdb event_booking_test
```

### 2. Backend (http://localhost:4000)
```bash
cd backend
cp .env.example .env    # adjust DATABASE_URL / JWT_SECRET if needed
npm install
npm run seed            # creates tables + demo users and events
npm run dev
```

The schema is applied automatically when the server starts (`src/db/schema.sql`, safe to re-run).

The seed script creates two demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `admin12345` |
| User | `user@example.com` | `user12345` |

> **Admin accounts:** users can never choose their own role. Any email listed in `ADMIN_EMAILS` (comma-separated)
> gets the `ADMIN` role when it registers. Everyone else is a `USER`.

### 3. Frontend (http://localhost:5173)
```bash
cd frontend
npm install
npm run dev
```

In development, Vite forwards `/api` to `http://localhost:4000`. For a production build pointing at a separate
API host, set `VITE_API_URL` and run `npm run build`. On the backend, set `CORS_ORIGIN` to the frontend's origin.

### Environment variables (backend)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/event_booking` | Main database |
| `DATABASE_URL_TEST` | `…/event_booking_test` | Database used by the test suite (wiped before each test) |
| `JWT_SECRET` | `dev-secret` | **Change in production** |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `ADMIN_EMAILS` | (none) | Emails that get the admin role on sign-up |
| `CORS_ORIGIN` | `*` | Allowed frontend origin |

---

## API reference

All routes except auth and health need `Authorization: Bearer <token>`.

Errors always have the shape `{ "error": { "code", "message", "details?" } }`.

| Method | Path | Who | Success | Notes |
|---|---|---|---|---|
| POST | `/api/auth/register` | anyone | 201 `{ user, token }` | 409 duplicate email, 400 invalid input |
| POST | `/api/auth/login` | anyone | 200 `{ user, token }` | 401 with the same message for unknown email or wrong password |
| GET | `/api/events` | user | 200 `Event[]` | Upcoming only, soonest first |
| GET | `/api/events/search` | user | 200 `Event[]` | Query: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` |
| GET | `/api/events/:id` | user | 200 `Event` | 404 if missing |
| POST | `/api/events` | admin | 201 `Event` | 409 duplicate code, 400 invalid / past date |
| PUT | `/api/events/:id` | admin | 200 `Event` | Partial update; 404, 409, 400 |
| DELETE | `/api/events/:id` | admin | 204 | Also deletes the event's bookings |
| POST | `/api/events/:id/book` | user | 201 `Booking` | Body `{ "tickets": 2 }`; 400 invalid count, 409 not enough seats / sold out / started, 404 |
| POST | `/api/events/:id/add-seats` | admin | 200 `Event` | Body `{ "seats": 50 }`; positive whole number |
| GET | `/api/bookings/me` | user | 200 `Booking[]` | Newest first, includes event summary |
| POST | `/api/bookings/:id/cancel` | owner | 200 `Booking` | 403 not owner, 409 already cancelled / event started, 404 |

**Status codes:**
- `400`: the request itself is malformed.
- `409`: the request is valid but conflicts with the current state, such as no seats left, a code already taken, or a booking already cancelled.

---

## Design decisions

**Layered backend (SOLID)**

```
routes (HTTP + validation)  →  services (business logic)  →  repositories (SQL)
```

- Every module (`auth`, `events`, `bookings`) has its own routes, service and repository.
- Services depend on repository *interfaces* and receive them through their constructors.
- `src/app.ts` is the single composition root that wires these together.
- Pure booking rules such as price calculation and "can this be booked or cancelled?" live in `bookingRules.ts`. They take `now` as an argument, so they are unit-tested with a fixed clock.

**No overselling under concurrency**

Booking runs in one transaction:
1. `SELECT … FROM events WHERE id = $1 FOR UPDATE` locks the event row.
2. The rules are checked.
3. The seats are decremented and the booking is inserted.

A second request for the same event waits for the lock, so it sees the updated seat count.

Cancelling locks the *booking* row the same way. That makes "cancel twice at the same time" return `200` once and `409` for the rest, and seats are returned only once.

Two database `CHECK` constraints are a final safety net: `seats_available >= 0` and `tickets >= 1`.

Both races are covered by tests:
- 12 parallel bookings for 5 seats produce exactly 5 successes.
- 3 parallel cancellations of one booking produce one success.

I also checked that the overselling test **fails** when the row lock is removed.

**Validation**
- [zod](https://zod.dev) schemas validate every request body, query string and path id.
- `tickets` must be an actual JSON number, so `"2"` is rejected.
- Unknown fields such as `role` on registration are stripped.
- Database unique-constraint errors (`23505`) become `409`s. This covers races between two requests that would otherwise get past an application-level check.

**Other choices**
- Money is `NUMERIC(10,2)` in Postgres. Totals are computed in whole cents to avoid floating-point errors like `0.1 * 3`.
- Search uses parameterised SQL. `%` and `_` in user input are escaped, so they match literally.
- Deleting an event cascades to its bookings. This is documented in the schema and the admin UI warns about it. The alternative would have been to block deletion while confirmed bookings exist. Cascading keeps the admin workflow simple for this kata.
- Admins can only see and manage *upcoming* events in the UI, because that's what `GET /api/events` returns.

**Frontend**
- A typed API client (`src/api/client.ts`) and an `AuthContext` that stores the token.
- `RequireAuth` and `RequireAdmin` route guards.
- The UI mirrors the server rules (`lib/eventStatus.ts`) so actions that would be rejected are disabled. The server stays the source of truth, and its error messages are shown inline.
- The design uses a box-office "ticket stub" theme:
  - Big Shoulders Display for headings, Instrument Sans for body text and JetBrains Mono for codes.
  - Fonts are self-hosted via Fontsource.
  - Layouts are responsive down to phone width.

### Project structure
```
backend/
  src/
    app.ts                 composition root
    auth/                  register, login, JWT, user repository
    events/                event CRUD, search, schemas
    bookings/              booking rules, service (transactions), repository, routes
    middleware/            authenticate / requireAdmin, validation, error handler
    db/                    pool + transaction helper, schema.sql, migrate, seed
  tests/                   Supertest integration tests + unit/ tests
frontend/
  src/
    api/                   typed API client and types
    auth/                  AuthContext
    components/            EventCard, BookingCard, EventForm, SearchFilters, Layout
    pages/                 Auth, Events, MyBookings, Admin
    lib/                   formatting and booking-availability helpers
docs/                      screenshots and test reports
prompts/                   AI chat history
```

---

## Testing and test report

```bash
cd backend && npm test               # 107 tests (needs the event_booking_test database)
cd backend && npm run test:coverage
cd frontend && npm test              # 32 tests
cd frontend && npm run test:coverage
```

| Suite | Tests | Coverage (lines) |
|---|---|---|
| Backend: Jest + Supertest + real PostgreSQL | **107 passed** | **98.1%** (statements 97.4%, branches 82.3%) |
| Frontend: Vitest + React Testing Library | **32 passed** | **79.7%** |

Full reports with every test name: [`docs/backend-test-report.txt`](docs/backend-test-report.txt) and
[`docs/frontend-test-report.txt`](docs/frontend-test-report.txt).

The backend tests hit a real database. Before each test, `beforeEach` truncates the tables, and fixed future and past dates (2030 and 2020) keep results deterministic.

The commit history follows red → green → refactor. Each feature starts with a `test: … (red)` commit that fails, followed by a `feat: … (green)` commit and, where useful, a `refactor:` commit.

---

## Screenshots

| | |
|---|---|
| **Login**<br>![Login](docs/screenshots/01-login.jpg) | **Booking confirmation**<br>![Booked](docs/screenshots/04-booked.jpg) |
| **Search and filters**<br>![Search](docs/screenshots/05-search.jpg) | **My bookings**<br>![My bookings](docs/screenshots/06-my-bookings.jpg) |
| **Admin: create and manage events**<br>![Admin](docs/screenshots/07-admin.jpg) | **Ticket picker**<br>![Ticket picker](docs/screenshots/03-ticket-picker.jpg) |
| **Mobile**<br>![Mobile](docs/screenshots/08-mobile.jpg) | |

---

## My AI Usage

### Tools used
- **Claude (Anthropic, via claude.ai)**, the only AI tool used. The full conversation is in [`prompts/`](prompts/).

### How I used it
- **Planning.** I gave Claude the kata brief. I asked for:
  - an architecture
  - a data model
  - a list of the business rules an interviewer would probe, such as concurrent overbooking, admin role escalation and route ordering for `/search` vs `/:id`
  - a TDD order for the endpoints
- **Writing the code test-first.** I then asked Claude to build the project. It wrote the code in this repository:
  - failing tests first for each feature, then the implementation, then refactors
  - backend modules, the SQL schema and the seed data
  - the React components and pages
- **Debugging.** Claude ran the tests and the app in a real browser, which surfaced several issues it then fixed:
  - TypeScript 7 was incompatible with ts-jest, so it pinned TypeScript 5.
  - Tailwind v4 needed custom classes rewritten as `@utility`.
  - Fontsource import paths were wrong.
  - The ticket "notch" pseudo-elements caused horizontal scrolling on phones.
- **Verifying.** Claude removed the row lock temporarily to confirm the concurrency test really fails without it.
- **Documentation.** This README and the test reports were drafted with Claude.

Every commit where AI was involved (all of them) has a `Co-Authored-By: Claude …` trailer.

### Reflection
>
AI was really helpful during this project, especially when I faced errors or got stuck while implementing something. It helped me understand new concepts, find bugs, improve my code, and write test cases.

At the same time, I realized that I cannot just copy and paste whatever AI suggests. I had to understand the code, check whether it actually worked, and make changes based on my project requirements. This helped me improve my problem-solving and debugging skills.

One thing I learned is that AI can make development easier, but I should always understand what I am building and why I am using a particular solution.

**Where I'd do things differently:** Next time, I would plan the project more carefully before starting development. I would write test cases earlier, break bigger tasks into smaller steps, and spend more time trying to solve problems myself before asking AI for help.

AI made it fast to go from the brief to a working, well-tested system. It was especially useful for listing
edge cases I might have missed, like simultaneous cancellations and email-case duplicates, and for boilerplate such as config, schemas and test setup.

The risk is that code I didn't write myself is code I have to understand fully before I can defend it. So I:
- read every file
- reran the test suites
- checked the critical paths (transactions, locking, authorisation) myself

Where I'd do things differently: …
