# CampusSlot — MERN-stack Laboratory & Equipment Management System

CampusSlot is a campus resource booking application for managing laboratory rooms and equipment. Students can find resources, check fixed-slot availability, request bookings, and track their reservations. Administrators manage the inventory, review bookings, inspect attendance, and view activity and usage reports.

## 1. Project name and description

**CampusSlot — MERN-stack Laboratory & Equipment Management System.** The application combines a React single-page client with an Express REST API and MongoDB persistence.

## 2. Features and functionality

- JWT authentication and role-based access control for `student`, `lab_staff`, and `admin` users.
- Laboratory and equipment CRUD, categories, equipment quantity tracking, and maintenance status/date-slot blocking windows.
- Fixed time slots, availability checks, booking requests, approvals and rejections, cancellations, student booking history, and admin booking history.
- A MongoDB partial unique index on `{ resourceId, date, slot, userId }` for active (`pending` or `approved`) bookings prevents one student from booking the same resource slot twice. Duplicate requests return `409 Conflict`. In this checkout, the `SlotCapacity` model also uses an atomic conditional counter update (`bookedCount < capacity`) to enforce lab capacity or equipment `totalQuantity` under concurrent requests.
- Signed booking verification with six-character codes and signed-token fallback, check-in, check-out completion, and no-show tracking.
- In-app notifications, booking reminders, an admin KPI dashboard, Recharts analytics, activity logs, and streaming RFC-4180 CSV export with spreadsheet formula-injection protection.
- Responsive Tailwind CSS interface, including resource browsing, slot capacity display, lab inspection, and expandable student rosters.

## 3. Technologies used

- **Client:** React, Vite, Tailwind CSS, Axios, React Router, Recharts, and Lucide React.
- **Server:** Node.js, Express.js, Mongoose, Zod, JWT, and bcryptjs.
- **Database and local environment:** MongoDB, run with Docker for local development.
- **Additional server packages:** Helmet and Morgan are listed in `server/package.json`; the current Express app does not mount either middleware.
- **Development tools:** Git, VS Code, CodeZero (`frigga.code0`), and OpenAI Codex.

## 4. Application architecture

- `client/src/` contains the React application, API clients, auth context, reusable components, and student/admin pages.
- `server/src/` contains the Express app, REST route modules, middleware, Mongoose models, seed script, and domain utilities.
- `docs/` contains screenshots, this project overview, and the AI-assisted development log.
- The client sends JSON requests to the REST API and uses a Bearer JWT for authenticated routes. Server middleware verifies the token and enforces role access.
- Mongoose schemas define persistence constraints and indexes. Zod validates authentication and profile request bodies. `server/src/middleware/errorHandler.js` centralizes duplicate-key, validation, cast, and unexpected error responses.

### Main API routes

All API paths below are prefixed with `/api`.

| Area | Implemented routes |
| --- | --- |
| Health and authentication | `GET /health`, `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| User profile | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/password` |
| Labs | `GET /labs`, `GET /labs/:id`, `GET /labs/:id/schedule`, `POST /labs`, `PUT /labs/:id`, `DELETE /labs/:id`, `PATCH /labs/:id/maintenance` |
| Equipment | `GET /equipment`, `POST /equipment`, `PUT /equipment/:id`, `DELETE /equipment/:id`, `PATCH /equipment/:id/maintenance` |
| Bookings | `GET /bookings/availability`, `POST /bookings`, `GET /bookings/my`, `GET /bookings`, `PATCH /bookings/:id/approve`, `PATCH /bookings/:id/reject`, `PATCH /bookings/:id/decision`, `PATCH /bookings/:id/cancel` |
| Verification and reminders | `GET /bookings/:id/qr`, `POST /bookings/check-in`, `POST /bookings/check-out`, `POST /bookings/:id/no-show`, `GET /bookings/upcoming-reminders` |
| Notifications and waitlist | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /waitlist` |
| Admin reports | `GET /analytics/summary`, `GET /admin/activity-logs`, `GET /admin/reports/bookings.csv` |

## 5. Setup and installation

Requirements: Git, Node.js (20 or newer recommended), npm, and Docker Desktop or another reachable MongoDB instance.

Clone the repository and start the Docker MongoDB container named `campusslot-mongo`:

```powershell
git clone https://github.com/Bharani2203/campusslot-mern.git
cd campusslot-mern
docker run -d --name campusslot-mongo -p 27017:27017 mongo:7
```

If the container already exists, start it with `docker start campusslot-mongo`.

Configure and seed the backend:

```powershell
cd server
Copy-Item .env.example .env
npm install
npm run seed
```

Set `MONGODB_URI` and a private `JWT_SECRET` in `server/.env`. The seed command uses upserts to prepare the demo accounts and sample resources.

In a second terminal, configure and install the client:

```powershell
cd client
Copy-Item .env.example .env
npm install
```

Set `VITE_API_URL` in `client/.env` if the API is not at the local default, `http://localhost:5000/api`.

## 6. Run the application

Start the backend from `server/`:

```powershell
npm run dev
```

The API listens at `http://localhost:5000` (`http://localhost:5000/api/health` is its health endpoint). Start the frontend from `client/` in another terminal:

```powershell
npm run dev
```

Open `http://localhost:5173`.

The seed script creates these local demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@campusslot.edu` | `Admin@123` |
| Student | `student@campusslot.edu` | `Student@123` |

Public registration creates student accounts; the admin account is provisioned by the seed script.

## 7. Screenshots and demonstration

The [screenshots and documentation index](docs/README.md) links the project documentation and all four screenshots:

- [Login](docs/screenshots/campusslot-login.png)
- [Registration](docs/screenshots/campusslot-register.png)
- [Student resource browser](docs/screenshots/campusslot-resources.png)
- [Admin dashboard](docs/screenshots/campusslot-admin-dashboard.png)

## 8. AI development experience

CodeZero (`frigga.code0`) was used on Day 1 to help with backend repository indexing, architecture, Mongoose schema and index design, maintenance behavior, seeding, and analytics. During Day 2 frontend work, OpenRouter reported its free daily quota at `52/50`, so that route could not continue. The work was handed off transparently to Codex, which implemented the React client in commit [`f2c928d`](https://github.com/Bharani2203/campusslot-mern/commit/f2c928d). HTTP/browser checks and a client rendering/navigation fix followed in [`301c540`](https://github.com/Bharani2203/campusslot-mern/commit/301c540); [`c6b7b57`](https://github.com/Bharani2203/campusslot-mern/commit/c6b7b57) added the original project README, screenshots, and AI development log. The detailed four-activity account, including independent verification and outcomes, is in [the AI development log](docs/ai-development-log.md).

## 9. CodeZero activities and independent verification

### (a) Repository indexing and Mongoose schema/partial unique index design

- **How CodeZero helped:** It indexed the repository and helped map the models, booking flow, and the partial unique index used to prevent a student from making duplicate active bookings.
- **What I independently verified:** I inspected `server/src/models/Booking.js` and confirmed the index key and its `pending`/`approved` partial filter. The earlier verification record also reports checking the index in the local MongoDB database.
- **Final outcome:** The booking constraint is documented as a MongoDB partial unique index. In the current checkout, capacity sharing is additionally guarded by the `SlotCapacity` atomic counter.

### (b) Maintenance blocking and centralized error handling

- **How CodeZero helped:** It helped trace maintenance status and date/slot windows through availability and booking code, and outlined centralized Express error handling.
- **What I independently verified:** I reviewed the maintenance helper and lab/equipment routes, checked the booking path's maintenance conflict response, and inspected `server/src/middleware/errorHandler.js` for duplicate-key, Mongoose validation/cast, and unexpected errors.
- **Final outcome:** Maintenance windows block affected slots, and API errors use a shared handler with conflict or validation responses where applicable.

### (c) Idempotent seeding and analytics aggregations

- **How CodeZero helped:** It helped design repeatable demo data seeding and MongoDB aggregation-based booking summaries.
- **What I independently verified:** I inspected `server/src/seed.js` and confirmed user, lab, and equipment writes use stable keys with `$setOnInsert` upserts. I reviewed the summary and aggregation pipelines in `server/src/routes/analyticsRoutes.js`; the earlier browser verification record includes the analytics dashboard.
- **Final outcome:** `npm run seed` can be rerun without overwriting existing seeded records, and the admin summary provides counts by status, resource, and date.

### (d) OpenRouter quota blocker and cross-tool handoff to Codex

- **How CodeZero helped:** CodeZero supported the Day 1 backend work. On Day 2, OpenRouter's free daily quota showed `52/50`; the frontend task was handed to Codex with that limitation recorded rather than presented as CodeZero work.
- **What I independently verified:** I reviewed the repository history: Codex's React client is recorded in `f2c928d`; `301c540` records the JSX/plugin and notification-navigation fix; `c6b7b57` records the README, screenshots, and AI log. The existing verification record reports HTTP/browser checks against the local client and API.
- **Final outcome:** The tools and handoff are attributed separately, and the client verification/fix and documentation commits are linked above.
