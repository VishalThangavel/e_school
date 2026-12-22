# E-School 360 – Unified Digital Education and Classroom Automation Platform

## Overview

E-School 360 is a full-stack MERN (MongoDB, Express.js, React 18, Node.js) web platform that unifies digital learning, student & faculty administration, attendance tracking, academic performance analytics, and smart classroom IoT automation into one responsive application with Light & Dark themes.

## Key Features

- **Role-Based Portals & Security (JWT + bcrypt):**
  - Separate tailored dashboards for **Admin**, **Teacher**, and **Student** roles.
  - Public registration restricted strictly to `student` and `teacher` accounts (administrator accounts are provisioned internally).
  - Rate-limited authentication endpoints, strict CORS origin checking, environment-validated JWT secrets (no hardcoded production fallback), authenticated Socket.io handshakes, and protected file downloads (`/api/files/:filename`).
- **Admin Dashboard & Directory Management:**
  - Live campus KPIs (students, teachers, classrooms, utilization %, attendance %, pending reviews), monthly performance charts, enrollment stats, and activity feed.
  - Student & Faculty management with search, multi-filter, server-side pagination, detail view modals, create, edit, and delete.
- **Teacher Workflow:**
  - Scoped to authorized assigned classes and classrooms.
  - Upload/edit/delete digital learning materials, create/edit/delete assignments, evaluate student submissions with marks & feedback, mark daily attendance, and control authorized smart classrooms.
- **Student Workflow:**
  - Personalized dashboard with enrolled class timetable, assigned homeroom/smart labs, recent attendance badges, assignment submission with file attachment, graded feedback view, and lesson completion tracking.
- **Smart Classroom Automation (IoT + Socket.io + MQTT):**
  - Live control of lights/dimmer, ceiling fan speeds, 4K projectors, smart boards, HVAC temperature, and energy presets (`Eco Auto`, `Lecture`, `Standby`).
  - Explicit UI & API distinction between **Simulated Smart Gateway Mode** (when `MQTT_BROKER_URL` is unset) and **Live Hardware MQTT Broker Mode**.
  - Per-room **Device Event History** (`DeviceEvent` collection), gateway offline/error handling (blocks commands cleanly when offline), and teacher classroom authorization checks.
- **Attendance & Analytics:**
  - Daily roll-call marking, attendance history, and real MongoDB-calculated student-wise, classroom-wise, and monthly attendance reports (`/api/attendance/summary`).
  - Recharts analytics with date-range & grade filtering, assignment completion stats, classroom utilization, teacher activity, at-risk student alerts, and formula-safe CSV export.

## Project Structure

```text
E-school/
├── backend/
│   ├── config/          # env.js (strict secret/CORS validation) & db.js (MongoDB + optional memory fallback)
│   ├── controllers/     # REST API controllers for all modules
│   ├── middleware/      # JWT protect, RBAC authorize, multer upload validation, express-validator, errorHandler
│   ├── models/          # Mongoose schemas + indexes (User, Student, Teacher, Classroom, DeviceEvent, etc.)
│   ├── routes/          # Express routes (/api/auth, /api/students, /api/teachers, /api/classrooms, /api/files, etc.)
│   ├── scripts/         # seed.js
│   ├── services/        # socketService.js (JWT-authenticated), mqttService.js, seedService.js
│   ├── tests/           # api.test.js integration & security test suite
│   ├── utils/           # AppError, asyncHandler, generateToken, scopeHelper
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── assets/      # campus-hero.png
│   │   ├── components/  # Reusable UI primitives (Avatar, Badge, EmptyState, LoadingSpinner, Modal)
│   │   ├── context/     # AuthContext, SocketContext, ThemeContext (Light/Dark), ToastContext
│   │   ├── layouts/     # Responsive 260px sidebar + header DashboardLayout
│   │   ├── pages/       # Route-split lazy-loaded pages
│   │   ├── services/    # Axios client & protected file downloader
│   │   └── tests/       # Vitest + React Testing Library interaction tests
│   ├── .env.example
│   └── vite.config.js   # Manual chunk splitting + Vite dev proxy
└── README.md
```

## Setup & Installation

### 1. Prerequisites
- Node.js v18+
- MongoDB Community Server or MongoDB Atlas (`MONGODB_URI`), or set `USE_IN_MEMORY_DB=true` in `backend/.env` for local evaluation without a MongoDB service.

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Update `backend/.env`:
- Set `JWT_SECRET` to a strong random string (required, min 32 chars in production).
- Set `MONGODB_URI` (or `USE_IN_MEMORY_DB=true` for local testing).
- Optionally set `MQTT_BROKER_URL` (e.g., `mqtt://broker.hivemq.com:1883`) to enable live hardware MQTT messaging; leave empty to run in simulated gateway mode.

Start the backend:
```bash
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Credentials (Auto-Seeded in Dev/Test)

Password for all seeded demo users: **`Password@123`**
- **Admin:** `principal.verma@eschool360.edu`
- **Teacher (Physics):** `priya.nair@eschool360.edu`
- **Student (Grade 10-A):** `aarav.sharma@eschool360.edu`

## Running Tests & Production Build

- **Backend Integration & Security Tests:**
  ```bash
  cd backend
  npm test
  ```
- **Frontend Interaction Tests (Vitest + Testing Library):**
  ```bash
  cd frontend
  npm test
  ```
- **Frontend Production Build (Code-Split):**
  ```bash
  cd frontend
  npm run build
  ```

## Production Deployment Checklist

1. Set `NODE_ENV=production` in `backend/.env`.
2. Set `USE_IN_MEMORY_DB=false` and point `MONGODB_URI` to your production MongoDB cluster.
3. Generate a strong `JWT_SECRET` (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
4. Set `CLIENT_URL` to your deployed frontend origin(s) (comma-separated if multiple).
5. Build the frontend (`cd frontend && npm run build`) and serve `frontend/dist` behind Nginx/CDN or reverse proxy `/api` and `/socket.io` to the Node.js backend (`npm start`).
