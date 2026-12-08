# SlotForge Design Choices

SlotForge is a machine reservation platform built for fablabs and makerspaces such as the **Kerala Startup Mission (KSUM) Super Fab Lab**. It balances strict scheduling correctness with a simple workflow for lab users and administrators.

---

## 1. Database-Level Double-Booking Prevention

**Choice:** Enforce non-overlapping time slots inside PostgreSQL using an `EXCLUDE USING gist` constraint (`prevent_double_booking` in `backend/migrations/1700000000000_init.js`), instead of checking availability in Node.js application code.

**Why:**
- **Eliminates race conditions:** If two users request the same machine at the exact same millisecond, application-level `SELECT` checks can both pass before either `INSERT` commits. PostgreSQL's `EXCLUDE` constraint serializes index checks atomically at the database level.
- **Partial constraint for lifecycle states:** The constraint uses `WHERE (status IN ('pending', 'confirmed'))`. Rejected or cancelled bookings remain in the `bookings` table for audit history without blocking future reservations.
- **Time-range correctness:** Combining `CHECK (start_time < end_time)` with `tstzrange(start_time, end_time) WITH &&` guarantees valid intervals and catches all partial or full overlaps in UTC (`timestamptz`).
- **Clean API error mapping:** PostgreSQL returns SQLSTATE `23P01` on constraint violation, which `backend/src/middleware/error.ts` maps directly to HTTP `409 Conflict`.

---

## 2. Approval Workflow & Resource Metadata for Super Fab Lab

**Choice:** Bookings start in `pending` status and move to `confirmed` or `rejected` by an admin, while resources track `type`, `location`, `requires_training`, and `status` (`active` or `maintenance`).

**Why:**
- **High-value industrial equipment:** Facilities like the KSUM Super Fab Lab house specialized machines—such as large-format CNC routers (e.g., ShopBot), waterjet cutters, wire EDM systems, SLA/SLS/PolyJet 3D printers, laser cutters, and PCB/SMD stations—that require operator safety verification and lab staff oversight.
- **Training & safety awareness:** Storing `requires_training` on each resource lets the lab flag equipment that requires prior certification before use.
- **Maintenance visibility:** Marking a machine as `maintenance` keeps its historical bookings intact while signaling availability status to users.

---

## 3. Role-Based Access Control (RBAC) & Secure Signup

**Choice:** Two roles (`user` and `admin`) enforced by JWT middleware (`authenticate` and `requireAdmin` in `backend/src/middleware/auth.ts`), with public signup locked to the `user` role.

**Why:**
- **Least privilege:** Any visitor can create a standard `user` account via `POST /auth/signup`, view resources, request bookings, and cancel their own bookings.
- **Protected admin operations:** Only `admin` accounts (provisioned via database seed or direct DB administration) can create/update resources (`POST /resources`, `PATCH /resources/:id`), view all lab bookings (`GET /bookings`), or approve/reject requests (`PATCH /bookings/:id/status`).
- **Stateless authentication:** Signed 24-hour JWTs keep the Express API stateless so it can scale horizontally on platforms like Render or Railway without a shared session store.

---

## 4. Decoupled API + SPA Architecture

**Choice:** Separate `backend/` (REST JSON API) and `frontend/` (React Single-Page Application), connected via `VITE_API_URL` in development/cloud hosting or an Nginx `/api/` reverse proxy in Docker.

**Why:**
- **Flexible deployment:** You can deploy the frontend to a static CDN (Vercel/Netlify) and the backend to a Node host (Render/Railway), or run both together behind Nginx using `docker-compose.yml`.
- **Environment-driven configuration:** Using `import.meta.env.VITE_API_URL` in `frontend/src/config.ts` avoids code changes between local development (`http://localhost:5000`), Docker (`/api`), and production URLs.

---

## 5. Schema-First Validation & Centralized Error Handling

**Choice:** Validate all incoming request payloads with Zod schemas at the route boundary and forward errors to a single Express error middleware (`backend/src/middleware/error.ts`).

**Why:**
- **Consistent API responses:** Validation failures (`ZodError`), duplicate emails (`23505`), and double-booking conflicts (`23P01`) return predictable HTTP status codes (`400`, `409`) and JSON payloads.
- **Cleaner route handlers:** Routes stay focused on SQL queries and business rules rather than repetitive `try/catch` formatting.
