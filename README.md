# Aurelia Hotel Management System (v2)

A full-stack hotel operations platform for Aurelia Hotel, Ha Long Bay. The system provides a staff portal, a customer-facing website, a Spring Boot REST API, MySQL storage, MinIO object storage, and Nginx reverse proxy.

## Features

### Staff portal

- **Overview dashboard** – live arrivals, occupancy, available rooms, open housekeeping tasks, daily/monthly revenue, 7-day occupancy trend and recent audit activity.
- **Reservations** – create, edit, confirm, cancel, check in, check out, room assignment, payment status, invoice printing, list and timeline views.
- **Guests** – guest profiles, contact details, identity information, reservation count, search and pagination.
- **Payments** – record payments, mark paid, refund, filter by status/method, totals, pagination.
- **Rooms & room types** – room inventory, photos, status, bulk room creation, room type pricing, occupancy, amenities and image previews when adding rooms.
- **Housekeeping & maintenance** – kanban board, task assignment, priorities, arrival watch for rooms that must be ready soon, automatic post-checkout cleaning tasks.
- **Amenities** – amenity groups, services, icons, room-type assignment, seed defaults.
- **Staff accounts & permissions** – accounts, roles, permission matrix, avatar upload, audit log.
- **Notifications** – per-user notification centre with unread badge, mark-as-read and deep links.
- **Audit log** – automatic logging of mutations and sign-in events, searchable and paginated access log.

### Customer website

The customer frontend is a static Aurelia template and is ready to be connected to the API for online booking.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Java 22, Spring Boot 3.3, Spring Security, JWT, Spring Data JPA, MapStruct, Lombok |
| Database | MySQL 8.4 |
| Object storage | MinIO |
| Staff UI | React + Vite |
| Customer UI | Aurelia template |
| Infrastructure | Docker Compose, Nginx |

## Quick start

```bash
cp .env.example .env
# adjust credentials and secrets in .env

docker compose up -d --build
```

Services:

| Service | URL / port |
|---|---|
| Customer website | http://localhost/ |
| Staff portal | http://localhost/staff/ |
| Backend API | http://localhost:8080 |
| Mobile app (Expo tunnel) | QR code / `exps://...on.expo.app` in `docker compose logs mobile` (tự động lưu vào `mobile-url.txt` + artifact `mobile-expo-logs` khi deploy) |
| MySQL | localhost:3307 |
| MinIO API | http://localhost:9000 |
| MinIO console | http://localhost:9001 |

Default admin account (from `application.properties` defaults):

```text
Email:    admin@aurelia.com
Password: admin123
```

Change these through the `ADMIN_*` environment variables for any non-local deployment.

## Environment variables

See `.env.example`. The most important values:

- `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`
- `JWT_SECRET`, `JWT_EXPIRATION_MS`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`
- `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MINIO_BUCKET`

## Development

### Backend

```bash
cd backend
./mvnw spring-boot:run
# or
mvn spring-boot:run
```

Run tests:

```bash
cd backend
mvn test
```

### Staff frontend

```bash
cd frontend-staff
npm install
npm run dev
```

The Vite dev server proxies `/api` to the backend target configured by `VITE_DEV_API_TARGET`.

### Customer frontend

```bash
cd frontend-customer
npm install
npm run dev
```

## API overview

Base URL: `/api` through Nginx, or `http://localhost:8080` directly.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me` |
| Dashboard | `GET /dashboard/summary` |
| Reservations | `GET/POST /reservations`, `GET/PUT /reservations/{id}`, `POST /reservations/{id}/confirm`, `/check-in`, `/check-out`, `/cancel`, `GET /reservations/availability` |
| Guests | `GET/POST /guests`, `GET/PUT/DELETE /guests/{id}` |
| Payments | `GET/POST /payments`, `GET /payments/summary`, `POST /payments/{id}/refund`, `/mark-paid` |
| Rooms | `GET/POST /rooms`, `PUT /rooms/{id}`, `PUT /rooms/{id}/status`, `POST /rooms/bulk`, room images |
| Room types | `GET/POST /room-types`, `PUT/DELETE /room-types/{id}` |
| Housekeeping | `GET/POST /housekeeping/tasks`, `PUT /housekeeping/tasks/{id}`, `PUT /housekeeping/tasks/{id}/status`, `DELETE /housekeeping/tasks/{id}`, `GET /housekeeping/options` |
| Amenities | `GET/POST /amenities`, amenity groups, room-type assignment |
| Staff accounts | `GET/POST /auth/staff`, `PUT/DELETE /auth/staff/{id}`, avatar endpoints |
| Access control | `GET /roles`, `GET /permissions`, role create/update/delete, permission replacement |
| Notifications | `GET /notifications`, `PUT /notifications/{id}/read`, `PUT /notifications/read-all` |
| Chat | Public: `POST /public/chat/conversations`, `GET /public/chat/conversations/{token}`, `POST /public/chat/conversations/{token}/messages`; Staff: `GET /chat/conversations`, `GET /chat/conversations/{id}`, `POST /chat/conversations/{id}/messages` |
| Audit log | `GET /audit-logs` (search, action filter, pagination) |
| Settings | `GET/PUT /settings/email`, `POST /settings/email/test`, `GET /settings/mobile-link` |

Most list endpoints support `page` and `size` query parameters.

## Project structure

```text
backend/                 Spring Boot API
frontend-staff/          Staff portal (React + Vite)
frontend-customer/       Customer website template
mobile-app/              Expo mobile app (Expo Go)
infra/nginx/             Nginx reverse proxy config
packages/shared/         Shared frontend HTTP/auth helpers
```

## Notes

- Database schema is managed automatically with `spring.jpa.hibernate.ddl-auto=update`.
- JWT secrets must remain stable between restarts.
- Delete operations are blocked when records are still referenced by reservations or room types.
- Audit logging and notifications are recorded automatically for successful mutations.
- Course: Web and Mobile Applications Programming (ET4711). Not for commercial use.
