# CampusSlot

CampusSlot is a campus laboratory and equipment reservation system. Students can browse resources, check live slot availability, request bookings, and manage their reservations. Administrators can manage inventory, block maintenance periods, review booking requests, and view usage analytics.

## Features

- Student and administrator accounts with JWT authentication and role-based routes.
- Lab and equipment inventory with search and availability filters.
- Fixed one-hour booking slots with an atomic MongoDB partial unique index to prevent active duplicate reservations.
- Maintenance status and date/slot blocks reflected in availability.
- Booking review, cancellation, and in-app notifications.
- Administrator summary cards and booking trend/resource charts.

## Tech stack

- **Client:** React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React.
- **Server:** Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs.

## Local setup

Requirements: Node.js 20 or newer and Docker Desktop, or a reachable MongoDB instance.

### 1. Start MongoDB

For a local Docker database:

```powershell
docker run -d --name campusslot-mongo -p 27017:27017 mongo:7
```

If the `campusslot-mongo` container already exists, start it with `docker start campusslot-mongo`.

### 2. Configure and start the server

```powershell
cd server
Copy-Item .env.example .env
npm install
npm run seed
npm run dev
```

The server listens on `http://localhost:5000`. Update `server/.env` if MongoDB uses a different URI. Set a private `JWT_SECRET` outside local development.

### 3. Configure and start the client

In a second terminal:

```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Set `VITE_API_URL` in `client/.env` if the API is hosted at another address. The local default is `http://localhost:5000/api`.

### Demo accounts

`npm run seed` creates these accounts and sample labs/equipment:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@campusslot.edu` | `Admin@123` |
| Student | `student@campusslot.edu` | `Student@123` |

Public registration creates student accounts. The seed script provisions the administrator account.

## Main API routes

All routes are prefixed with `/api`.

| Area | Routes |
| --- | --- |
| Health | `GET /health` |
| Authentication | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Labs | `GET /labs`, `POST /labs`, `PUT /labs/:id`, `DELETE /labs/:id`, `PATCH /labs/:id/maintenance` |
| Equipment | `GET /equipment`, `POST /equipment`, `PUT /equipment/:id`, `DELETE /equipment/:id`, `PATCH /equipment/:id/maintenance` |
| Bookings | `GET /bookings/availability`, `POST /bookings`, `GET /bookings/my`, `GET /bookings`, booking approve/reject/cancel actions |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` |
| Analytics | `GET /analytics/summary?days=7` (also accepts `days=14`) |

The booking index only considers `pending` and `approved` records, so cancelled or rejected requests release their slots. Clients should treat a `409 Conflict` response as a slot that was concurrently booked or blocked.

## Verification

From `client/`, run `npm run build`. The API can be started with `npm run dev` from `server/`; seed data is available with `npm run seed`.

## Screenshots

![CampusSlot sign-in](docs/screenshots/campusslot-login.png)

![Student resource browser](docs/screenshots/campusslot-resources.png)

![Administrator dashboard](docs/screenshots/campusslot-admin-dashboard.png)

More project documentation and the AI-assisted development disclosure are in [docs/README.md](docs/README.md).
