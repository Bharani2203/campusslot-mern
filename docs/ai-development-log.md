# AI-assisted development log

## Attribution and working approach

The project owner supplied the requirements and independently reviewed implementation results. CodeZero (`frigga.code0`) assisted with Day 1 backend indexing, architecture, and domain design. OpenRouter's free daily quota blocked further use on Day 2 (`52/50`) during frontend work. That blocker and the handoff were recorded, and OpenAI Codex implemented the React client. The work below separates each tool's contribution from the checks performed against the repository, local API, and browser.

## Four CodeZero activities

### 1. Repository indexing and Mongoose schema/partial unique index design

- **How CodeZero helped:** CodeZero indexed the repository and helped trace the booking model and request flow. It assisted with the Mongoose schema/index design for preventing duplicate active bookings by one user.
- **What I independently verified:** I inspected `server/src/models/Booking.js`: the partial unique index is `{ resourceId, date, slot, userId }` and applies to `pending` and `approved` statuses. The original project verification record also says the index was checked in the local MongoDB database. In the current checkout, I separately inspected `server/src/models/SlotCapacity.js` and `server/src/utils/slotCapacity.js` for the capacity counter and conditional atomic reservation.
- **Final outcome:** The unique index prevents same-user active duplicates while the `SlotCapacity` counter allows different students to share a slot up to the resource capacity. A full slot returns `409 Conflict`.

### 2. Maintenance blocking and centralized error handling

- **How CodeZero helped:** It helped follow maintenance status and date/slot blocking through the resource and booking flows, and helped shape shared Express error handling.
- **What I independently verified:** I inspected `server/src/utils/maintenance.js`, the lab and equipment maintenance routes, and the booking route's maintenance check. I also read `server/src/middleware/errorHandler.js`, which maps duplicate-key errors to 409, Mongoose validation/cast errors to 400, and hides internal details on unexpected 500 responses.
- **Final outcome:** Maintenance blocks are checked before a booking is reserved. Errors have a consistent JSON response path, while expected conflict and validation conditions remain distinguishable.

### 3. Idempotent seeding and analytics aggregations

- **How CodeZero helped:** CodeZero helped design stable seed keys and repeatable upserts, and helped plan aggregation-based admin booking analytics.
- **What I independently verified:** I inspected `server/src/seed.js`: users are upserted by email, labs by name, and equipment by serial number with `$setOnInsert`, so rerunning the seed does not replace existing records. I reviewed `server/src/routes/analyticsRoutes.js` for status/resource/date aggregations and the 7/14 day response. The existing local browser verification record includes checking the analytics dashboard.
- **Final outcome:** The demo seed is repeatable, and the dashboard receives totals and chart series from MongoDB counts/aggregations.

### 4. OpenRouter quota blocker and honest handoff to Codex

- **How CodeZero helped:** CodeZero supported the Day 1 backend work. During Day 2 frontend work, OpenRouter reported its free daily usage as `52/50`. CodeZero could not continue through that route, so the frontend work was explicitly handed to Codex.
- **What I independently verified:** I reviewed the Git history and files. Commit [`f2c928d`](https://github.com/Bharani2203/campusslot-mern/commit/f2c928d) contains the React client and student/admin pages. Commit [`301c540`](https://github.com/Bharani2203/campusslot-mern/commit/301c540) adds the JSX/Vite React plugin correction and notification navigation fix. Commit [`c6b7b57`](https://github.com/Bharani2203/campusslot-mern/commit/c6b7b57) adds the original README, screenshots, and AI log. The prior verification record reports local HTTP/browser checks for sign-in, resources, bookings, notifications, admin decisions, maintenance blocking, and analytics, and says temporary test records were removed.
- **Final outcome:** The quota issue, tool handoff, code contribution, verification, fixes, and documentation are attributed separately instead of claiming CodeZero built the React client.

## Development and verification record

### Backend and data model

- Added MongoDB models and REST APIs for users, labs, equipment, bookings, notifications, waitlists, and activity logs.
- Added JWT authentication and RBAC for students, lab staff, and admins, plus request validation and shared error handling.
- Added fixed-slot availability, resource maintenance windows, booking approval/rejection/cancellation, booking verification, attendance/no-show tracking, activity reporting, and CSV export.
- The Booking partial unique index protects against duplicate active bookings from the same student. The current checkout also has a `SlotCapacity` model with a unique resource/date/slot index and atomic conditional reservations.

### React client

- Added a Vite React client with student resource/booking views and admin inventory, approval, history, analytics, activity-log, and lab-inspector views.
- Added responsive styling, resource availability/capacity display, notifications, verification-code UI, and API integration using Bearer JWTs.

### Recorded checks

- The original development record reports seeding a local MongoDB database and confirming its partial unique booking index.
- `npm run build` in `client/` completed successfully during the recorded client verification.
- The original local HTTP/browser check covered sign-in, resource browsing, booking and cancellation, notifications, admin approval/rejection, equipment maintenance blocking, and the analytics dashboard. It reported no browser page errors and removal of temporary booking/notification records.
- The four screenshots under [`screenshots/`](screenshots/) were captured from the running local application.

These records describe checks that were reported during development. They do not imply a formal automated test suite; the server package currently has no configured test suite.

## Reproducible local commands

From the repository root, start MongoDB using the setup in the [README](../README.md), then:

```powershell
cd server
npm install
npm run seed
npm run dev
```

In another terminal:

```powershell
cd client
npm install
npm run dev
```

The development environment uses ignored `server/.env` and `client/.env` files. They are not included in this log or the repository documentation.
