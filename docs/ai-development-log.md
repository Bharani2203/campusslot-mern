# AI-assisted development log

## Attribution

CampusSlot's implementation and this documentation were developed with assistance from **OpenAI Codex**. The project requirements and implementation prompts were supplied by the project owner. Codex assisted with code generation, integration, debugging, and the verification described below.

## Development record

### Data and server foundations

- Added the Mongoose models for users, labs, equipment, bookings, and notifications, plus shared time-slot, role, and booking-status constants.
- Added JWT authentication, role middleware, auth routes, Express startup, and MongoDB error handling.
- Defined the partial unique booking index for `{ resourceId, date, slot }` while a booking is pending or approved.

### Domain APIs and seed data

- Added idempotent demo-account, lab, and equipment seeding.
- Added protected lab/equipment management, maintenance blocks, availability lookup, atomic booking creation, review/cancel actions, notifications, and admin analytics.
- Added `npm run dev` and `npm run seed` commands for the server.

### React client

- Added the Vite React client, configurable API client, JWT session context, protected routes, student reservation pages, and admin inventory/approval/dashboard pages.
- Added Tailwind styling, Recharts analytics, responsive navigation, and notification actions.
- A headless browser check caught a development-only JSX transform issue; the Vite React plugin was added. The same check found and helped fix an outside-click overlay that intercepted navigation while the notification menu was open.

## Verification record

- Seeded the local MongoDB database and confirmed the database contains the partial unique booking index.
- Ran `npm run build` in `client/` successfully.
- Ran browser checks against the local client and API for sign-in, resource browsing, booking/cancellation, notifications, admin approval/rejection, equipment maintenance blocking, and the analytics dashboard. The check completed without browser page errors; its temporary booking and notification records were removed.
- Captured the screenshots in `screenshots/` from the running local application.

The local development environment uses `server/.env` and `client/.env`; these files are git-ignored and are not included in this log.
