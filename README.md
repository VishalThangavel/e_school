# E-School 360 – Unified Digital Education and Classroom Automation Platform

## Overview

E-School 360 is a full-stack MERN (MongoDB, Express.js, React 18, Node.js) web platform that unifies digital learning, student & faculty administration, attendance tracking, academic performance analytics, and smart classroom IoT automation into one responsive application with Light & Dark themes.

## Team Members & Roles

| S.No | Name | Roll Number | Role & Responsibilities |
| :--- | :--- | :--- | :--- |
| 1 | **VISHAL T** | `7376251CS470` | **Lead Backend & Security Architect** – Express.js REST APIs, JWT/bcrypt authentication, RBAC authorization, and integration testing |
| 2 | **SRI RANGANAATH S K** | `7376252AL226` | **Smart Classroom IoT & Real-Time Engineer** – MQTT broker integration, simulated gateway logic, and authenticated Socket.io events |
| 3 | **Kaviyadharshini R** | `7376252AL152` | **Frontend Lead & UI/UX Designer** – React 18 architecture, Light/Dark theme system, responsive DashboardLayout, and reusable UI primitives |
| 4 | **Mithun N B** | `7376251CS288` | **Database & Analytics Engineer** – MongoDB/Mongoose schema design, aggregation pipelines, attendance reporting, and Recharts visualizations |
| 5 | **Lathika S** | `7376252IT225` | **Academic & Portal Workflow Developer** – Teacher & Student portals, assignment submission workflows, file upload handling, and Vitest suite |
| 6 | **HARIS S** | `7376251EI116` | **Hardware Integration & DevOps Engineer** – Smart device telemetry (`DeviceEvent`), environment validation, Vite build optimization, and deployment |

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
