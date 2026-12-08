# SlotForge: SDE-1 Interview Questions & Answers

This guide prepares you for technical questions an interviewer will ask about **SlotForge** in an SDE-1 interview.

---

## 1. Project Overview

### Q1: Give me a 30-second overview of SlotForge.
**Answer:**
SlotForge is a full-stack machine reservation platform built for fablabs and makerspaces (such as the KSUM Super Fab Lab). Users can browse machines, request time slots, and cancel their reservations. Admins can add machines and approve or reject booking requests. The core technical highlight is that double-booking prevention is enforced atomically at the PostgreSQL database level using a GiST `EXCLUDE` constraint rather than relying on racy application-level checks.

---

## 2. Concurrency & Database Design

### Q2: How do you prevent two users from booking the same machine at the exact same time?
**Answer:**
In `backend/migrations/1700000000000_init.js`, the `bookings` table uses PostgreSQL's `btree_gist` extension and an `EXCLUDE` constraint named `prevent_double_booking`:
```sql
ALTER TABLE bookings
ADD CONSTRAINT prevent_double_booking
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(start_time, end_time) WITH &&
)
WHERE (status IN ('pending', 'confirmed'));
```
When two concurrent `INSERT` requests arrive at the same millisecond, PostgreSQL acquires index-level locks on the GiST index. The first transaction succeeds, and the second fails immediately with SQLSTATE `23P01` (exclusion violation). Our Express error middleware (`backend/src/middleware/error.ts`) catches `23P01` and returns `409 Conflict` (`"Time slot overlaps with an existing booking"`).

### Q3: Why didn't you just run a `SELECT` query to check for overlaps before inserting?
**Answer:**
A `SELECT` followed by an `INSERT` has a **TOCTOU (Time-of-Check to Time-of-Use) race condition**. Under concurrent traffic, two requests can both run the `SELECT`, both see zero overlapping rows, and both execute `INSERT`, resulting in a double booking. Fixing that in application code would require `SERIALIZABLE` isolation (which causes retry overhead) or explicit table/advisory locks. Pushing the invariant into PostgreSQL's `EXCLUDE` constraint makes it atomic, fast, and impossible to bypass from any client.

### Q4: Why is there a `WHERE (status IN ('pending', 'confirmed'))` clause on the constraint?
**Answer:**
It is a **partial exclusion constraint**. When a booking is `rejected` by an admin or `cancelled` by a user, we keep the row in the `bookings` table for audit history instead of deleting it. Because of the `WHERE` clause, cancelled and rejected rows are excluded from the GiST index, so another user can immediately book that freed time slot.

### Q5: How do you prevent invalid time ranges like `end_time <= start_time`?
**Answer:**
The database enforces `CHECK (start_time < end_time)` (`check_time_order`) on `bookings`. That guarantees every `tstzrange(start_time, end_time)` is valid and non-empty before the exclusion constraint evaluates it.

### Q6: Why use UUIDs (`uuid_generate_v4()`) instead of auto-incrementing integers for primary keys?
**Answer:**
- **Security / enumeration prevention:** Sequential IDs (`1, 2, 3`) let users guess how many bookings or resources exist and probe `/bookings/42`. UUIDs are non-guessable.
- **Distributed friendliness:** UUIDs can be generated without a central sequence bottleneck if the system scales.
- **Trade-off:** UUIDs are 16 bytes vs. 4–8 bytes for integers and can cause slightly more B-tree index fragmentation, which is negligible at fablab scale.

---

## 3. Authentication, Security & API Design

### Q7: How does authentication and authorization work in SlotForge?
**Answer:**
- **Password storage:** `POST /auth/signup` hashes passwords with `bcrypt` (10 salt rounds) before storing `password_hash` in `users`. Plain-text passwords are never stored or returned (`delete user.password_hash` on login).
- **Stateless sessions:** Login and signup issue a JWT signed with `JWT_SECRET` (`expiresIn: '24h'`) containing `{ id, role }`.
- **Middleware:** `authenticate` (`backend/src/middleware/auth.ts`) verifies the `Authorization: Bearer <token>` header and attaches `req.user`. `requireAdmin` checks `req.user?.role === 'admin'` and returns `403 Forbidden` otherwise.
- **Least privilege:** Public signup (`POST /auth/signup`) ignores any client-supplied role and always inserts `'user'`. Admins are provisioned via seed/DB administration.

### Q8: How do you prevent SQL injection?
**Answer:**
Every SQL query in `backend/src/routes/` uses `pg` parameterized queries with positional placeholders (`$1`, `$2`, ...). Even dynamic filters like `GET /bookings?resource_id=...&date=...` push values into a `params` array and append `$${params.length}` instead of interpolating user input into the SQL string.

### Q9: How do you handle input validation and errors cleanly?
**Answer:**
- **Validation:** Each route parses `req.body` with **Zod** schemas (`bookingSchema`, `resourceSchema`, `signupSchema`, `loginSchema`). Invalid inputs throw a `ZodError`.
- **Centralized error handler:** Routes forward errors via `next(error)` to `errorHandler` in `backend/src/middleware/error.ts`, which maps:
  - `ZodError` → `400 Bad Request` (with `err.issues`)
  - PostgreSQL `23505` (unique email violation) → `409 Conflict`
  - PostgreSQL `23P01` (double-booking exclusion violation) → `409 Conflict`
  - Fallback → `500 Internal Server Error`

### Q10: Why can a user only cancel their own booking, and why `UPDATE` status instead of `DELETE`?
**Answer:**
In `DELETE /bookings/:id` (`backend/src/routes/bookings.ts`), we verify `booking.user_id === req.user.id` (returning `403` if not) and check that the booking is currently `'pending'` or `'confirmed'` (returning `400` otherwise). We then update `status` to `'cancelled'` (soft-cancel) rather than hard-deleting the row so the lab retains booking history.

---

## 4. Frontend, Timezones & Deployment

### Q11: How do you handle timezones between the browser and the backend?
**Answer:**
In `frontend/src/pages/Bookings.tsx`, the user picks a local date and start/end time, which is converted to an ISO-8601 UTC string via `new Date(...).toISOString()` before being sent to the API. PostgreSQL stores `start_time` and `end_time` as `timestamptz` (timezone-aware UTC). On the frontend, `Dashboard.tsx` parses the ISO timestamp with `date-fns`'s `parseISO` and formats it in the user's local timezone.

### Q12: How does the frontend connect to the backend across local dev, Docker, and cloud hosting?
**Answer:**
`frontend/src/config.ts` reads `import.meta.env.VITE_API_URL || 'http://localhost:5000'`.
- **Local dev:** Defaults to `http://localhost:5000`.
- **Docker:** `frontend/Dockerfile` builds with `VITE_API_URL=/api`, and `frontend/nginx.conf` proxies `/api/` to `http://backend:5000/`.
- **Cloud (Vercel + Render):** Set `VITE_API_URL` to the deployed backend URL and configure `CORS_ORIGIN` on the backend to allow the frontend origin.

---

## 5. Trade-offs & How You Would Scale It

### Q13: What are the current gaps in SlotForge, and what would you improve next?
**Answer:**
1. **Enforce resource status & training on booking:** Currently, `resources` has `status` (`active` / `maintenance`) and `requires_training`, but `POST /bookings` does not yet reject bookings on machines in `maintenance` or check a user's training certification table. Adding a `user_certifications` join table and checking `resource.status === 'active'` inside a transaction would close that gap.
2. **Pagination & date-range queries:** `GET /bookings` and `GET /bookings/me` return all rows. Adding `limit`/`offset` or cursor pagination and index-backed date-range filters (`start_time >= $1 AND end_time <= $2`) would keep queries fast as history grows.
3. **Real notifications:** Booking creation and approval currently log to `console.log`. In production, I would push notification jobs to a queue (e.g., BullMQ/Redis or an email API) so slow SMTP calls do not block HTTP responses.
4. **Token lifecycle & rate limiting:** Adding refresh tokens (or shorter-lived JWTs) and `express-rate-limit` on `/auth/login` and `/auth/signup` would harden authentication against brute-force attacks.
