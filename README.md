# LearnSphere — Learning Management Platform

**Learn. Track. Achieve.**

LearnSphere is a full-stack MERN (MongoDB Atlas, Express 5, React 19, Node.js) Learning Management System supporting **Admin**, **Instructor**, and **Student** workflows with backend-enforced role-based access control, `HttpOnly` cookie JWT authentication, double-submit CSRF protection, Zod request validation, live lesson progress tracking, assignment submissions and grading, and role-specific dashboards.

This handover package ships **without any pre-created demo accounts, sample courses, or database credentials**. Every new developer configures their own MongoDB Atlas cluster and provisions accounts cleanly from an empty database.

---

## Project Purpose & Objectives

Modern online learning environments require clear separation between course authoring, learner progression, assessment evaluation, and platform administration. LearnSphere enables:

- **Students** to register, browse published courses, enroll, study text and embedded video lessons, mark lessons completed, track real-time completion progress, submit assignments, and review marks and instructor feedback.
- **Instructors** to register, create and publish courses, author text/video/mixed lessons, reorder curriculum sequences, manage assignments, monitor enrolled student progress, and evaluate submissions with marks and written feedback.
- **Admins** (provisioned securely via CLI) to oversee platform-wide statistics, manage users across all roles (create, role update, activate/deactivate, delete), and administer all courses, assignments, and submissions.

---

## Main Features

- **Authentication, RBAC & Session Security**
  - Registration (`student` or `instructor` roles only; public `admin` self-registration is blocked), login, logout, profile management (`name`, `bio`), and password updates backed by `bcryptjs` (`cost 12`) and `7d` JWTs stored strictly in `HttpOnly` cookies (`learnsphere_token`).
  - Double-submit cookie CSRF protection (`learnsphere_csrf` + `X-CSRF-Token`) and `Origin` header validation on state-changing requests.
  - Per-user `tokenVersion` revocation on logout, password change, role updates, and account deactivation.
  - Layered rate limiting (`authLimiter`, `passwordLimiter`, `apiLimiter`).
- **Role-Specific Dashboards**
  - **Student Dashboard**: Enrolled courses, completed courses, completed lesson ratios, pending assignments, average score percentage, average course progress bar, and recent grades (displays clean empty states on a fresh database).
  - **Instructor Dashboard**: Course inventory, published courses, total lessons, unique students, pending evaluation queue, and average student completion across courses.
  - **Admin Dashboard**: Platform user counts by role, course counts by status, total lessons, enrollment completion rate, assessment activity, recent users, and recent courses.
- **Course, Curriculum & Lesson Player**
  - Paginated, searchable, filterable, and sortable courses with atomic cascade deletion.
  - Ordered curriculum supporting `text`, `video` (YouTube, Vimeo, or direct MP4/WebM embeds), and `mixed` lessons with Up/Down reordering and enrollment gating.
  - Interactive Lesson Player with completion toggles that atomically recalculate MongoDB `Enrollment` completion percentages and status (`Active` / `Completed`).
- **Assignments, Submissions & Evaluation**
  - Assignment CRUD with strict calendar due-date checks and `maxMarks` boundaries.
  - Student assignment submission and resubmission (locked once graded) plus instructor grading modal (`marks <= maxMarks`, `Graded` / `Returned` status, and feedback).
- **Responsive UI & Accessibility**
  - Built with React 19, Tailwind CSS v4, and Lucide React featuring a desktop sidebar, mobile slide-over drawer, keyboard focus indicators, modal focus restoration, and clear loading/error/empty states.

---

## Technology Stack

**Frontend**
- React 19
- Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router v7
- Axios (`withCredentials: true` + CSRF interceptor)
- Lucide React
- Vitest & React Testing Library

**Backend**
- Node.js (v20.19.0+ / v22.13+ / v24+ recommended)
- Express 5
- MongoDB Atlas & Mongoose 9
- Zod (`zod` v4 request validation)
- JSON Web Tokens (`jsonwebtoken`) in `HttpOnly` cookies
- `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `dotenv`
- Node.js built-in test runner (`node --test`)

---

## System & Three-Tier Architecture

```mermaid
flowchart LR
    Browser["Browser"] --> Frontend["Frontend Tier: React 19 + Vite 8 + Tailwind CSS v4 (client/)"]
    Frontend -->|"REST JSON + HttpOnly Cookie + X-CSRF-Token"| Backend["Backend Tier: Node.js + Express 5 + Zod 4 API (server/)"]
    Backend -->|"Mongoose 9 ODM"| Database[("Database Tier: MongoDB Atlas")]
```

1. **Frontend Tier (`client/`)**: Role-aware SPA with route guards (`GuestRoute`, `ProtectedRoute`, `RoleRoute`), Axios CSRF interceptor & `401` session expiration handling ([`client/src/api/axios.js`](client/src/api/axios.js)), resource API services ([`client/src/api/resources.js`](client/src/api/resources.js)), role dashboards, lesson viewer, and shared modals/banners.
2. **Backend Tier (`server/`)**: Separates Express factory construction ([`server/src/app.js`](server/src/app.js)) from server startup ([`server/src/server.js`](server/src/server.js)). Enforces `trust proxy`, `helmet()`, strict multi-origin `cors`, `10kb` JSON limit, NoSQL operator key rejection ([`sanitizeMiddleware.js`](server/src/middleware/sanitizeMiddleware.js)), rate limiters, double-submit CSRF checks ([`csrfMiddleware.js`](server/src/middleware/csrfMiddleware.js)), JWT `protect` + `authorizeRoles` RBAC, Zod body validation ([`validateMiddleware.js`](server/src/middleware/validateMiddleware.js)), ownership & enrollment gating, atomic progress synchronization, and MongoDB aggregations.
3. **Database Tier (MongoDB Atlas)**: Seven collections (`users`, `courses`, `lessons`, `enrollments`, `lessonprogresses`, `assignments`, `submissions`) with schema constraints, unique pairs, and query-aligned compound indexes.

See [Architecture Documentation](docs/ARCHITECTURE.txt) for sequence diagrams and module details.

---

## Project Directory Structure

```text
LearnSphere/
├── .gitignore
├── package.json
├── README.md
├── docs/
│   ├── API_DOCUMENTATION.txt
│   ├── ARCHITECTURE.txt
│   ├── ASSESSMENT_SUBMISSION.txt
│   ├── CODE0_USAGE.txt
│   ├── DATABASE_DESIGN.txt
│   ├── FINAL_CODE0_ASSESSMENT.txt
│   ├── KNOWN_LIMITATIONS.txt
│   ├── SECURITY.txt
│   ├── TESTING.txt
│   └── screenshots/
│       ├── admin-dashboard.png
│       ├── admin-users.png
│       ├── assignments.png
│       ├── course-details.png
│       ├── courses.png
│       ├── instructor-dashboard.png
│       ├── lesson-viewer.png
│       ├── profile.png
│       ├── student-dashboard.png
│       └── submissions.png
├── client/
│   ├── .env.example
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── api/
│       │   ├── axios.js
│       │   └── resources.js
│       ├── components/
│       │   ├── AdminUserModal.jsx
│       │   ├── AlertBanner.jsx
│       │   ├── AssignmentFormModal.jsx
│       │   ├── Badge.jsx
│       │   ├── ConfirmModal.jsx
│       │   ├── CourseFormModal.jsx
│       │   ├── EvaluateSubmissionModal.jsx
│       │   ├── GuestRoute.jsx
│       │   ├── Layout.jsx
│       │   ├── LessonFormModal.jsx
│       │   ├── LoadingSpinner.jsx
│       │   ├── Modal.jsx
│       │   ├── Pagination.jsx
│       │   ├── ProtectedRoute.jsx
│       │   ├── RoleRoute.jsx
│       │   └── SubmissionModal.jsx
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── pages/
│       │   ├── AdminUsers.jsx
│       │   ├── Assignments.jsx
│       │   ├── CourseDetails.jsx
│       │   ├── Courses.jsx
│       │   ├── Dashboard.jsx
│       │   ├── LessonViewer.jsx
│       │   ├── Login.jsx
│       │   ├── Profile.jsx
│       │   ├── Register.jsx
│       │   ├── Submissions.jsx
│       │   └── dashboards/
│       │       ├── AdminDashboard.jsx
│       │       ├── InstructorDashboard.jsx
│       │       └── StudentDashboard.jsx
│       ├── test/
│       │   ├── AuthPages.test.jsx
│       │   ├── LearningFlows.test.jsx
│       │   ├── ProtectedAndDashboard.test.jsx
│       │   └── setup.js
│       ├── utils/
│       │   └── formatters.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── src/
    │   ├── config/
    │   │   └── db.js
    │   ├── controllers/
    │   │   ├── adminController.js
    │   │   ├── assignmentController.js
    │   │   ├── authController.js
    │   │   ├── courseController.js
    │   │   ├── dashboardController.js
    │   │   ├── enrollmentController.js
    │   │   ├── lessonController.js
    │   │   └── submissionController.js
    │   ├── middleware/
    │   │   ├── authMiddleware.js
    │   │   ├── csrfMiddleware.js
    │   │   ├── roleMiddleware.js
    │   │   ├── sanitizeMiddleware.js
    │   │   └── validateMiddleware.js
    │   ├── models/
    │   │   ├── Assignment.js
    │   │   ├── Course.js
    │   │   ├── Enrollment.js
    │   │   ├── Lesson.js
    │   │   ├── LessonProgress.js
    │   │   ├── Submission.js
    │   │   └── User.js
    │   ├── routes/
    │   │   ├── adminRoutes.js
    │   │   ├── assignmentRoutes.js
    │   │   ├── authRoutes.js
    │   │   ├── courseRoutes.js
    │   │   ├── dashboardRoutes.js
    │   │   ├── enrollmentRoutes.js
    │   │   ├── lessonRoutes.js
    │   │   └── submissionRoutes.js
    │   ├── utils/
    │   │   ├── cookies.js
    │   │   ├── courseAccess.js
    │   │   ├── createAdmin.js
    │   │   ├── generateToken.js
    │   │   ├── progress.js
    │   │   ├── validators.js
    │   │   └── zodSchemas.js
    │   ├── app.js
    │   └── server.js
    └── tests/
        └── api.test.js
```

---

## Setup for a New Developer

Follow these step-by-step instructions to configure and run LearnSphere on a clean machine. **Note:** No pre-created database, demo accounts, or credentials are included—you must create your own MongoDB Atlas database and configure your own environment variables.

### 1. Prerequisites
- A modern web browser (Chrome, Edge, Firefox, or Safari).
- A free [MongoDB Atlas](https://www.mongodb.com/atlas) account (or a local MongoDB 7+ server).
- A terminal (PowerShell, Command Prompt, macOS Terminal, or Linux shell).

### 2. Node.js and npm Requirements
- Install [Node.js](https://nodejs.org/) **v20.19.0 or higher** (`v22.13+` or `v24+` recommended; required by Vite 8, Vitest 5, ESLint 10, and Mongoose 9).
- `npm` is bundled with Node.js. Verify both in your terminal:
  ```bash
  node -v
  npm -v
  ```

### 3. MongoDB Atlas Account and Database Setup
1. Sign up or log in at [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a **Project** and deploy a free **M0 Shared Cluster**.
3. Under **Database Access**, click **Add New Database User**, choose **Password** authentication, enter a username and strong password, and grant the **Read and write to any database** (`readWriteAnyDatabase`) role.
4. Under **Network Access**, click **Add IP Address** and click **Add Current IP Address** (or `0.0.0.0/0` temporarily for dynamic developer IPs).

### 4. Obtain Your MongoDB Connection String
1. In Atlas, open **Database** → click **Connect** on your cluster → select **Drivers** (**Node.js**).
2. Copy the `mongodb+srv://...` connection string.
3. Replace `<db_password>` with your database user's password (**important:** if your password contains special characters like `@`, `:`, `/`, `?`, `#`, or `%`, URL-encode them first).
4. Add `/learnsphere` right before `?` so your application writes to the `learnsphere` database instead of `test`, for example:
   ```text
   mongodb+srv://myuser:MyEncodedPass@cluster0.xxxxx.mongodb.net/learnsphere?retryWrites=true&w=majority
   ```

### 5. Configure `server/.env`
Create `server/.env` by copying [`server/.env.example`](server/.env.example), then fill in your `MONGODB_URI` and a strong random `JWT_SECRET` (at least 32 characters; e.g. run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/learnsphere?retryWrites=true&w=majority
MONGODB_DB_NAME=learnsphere
JWT_SECRET=replace_with_a_long_random_jwt_secret_at_least_32_chars
COOKIE_SAME_SITE=lax
COOKIE_SECURE=false
TRUST_PROXY=0
# Optional dedicated database URI for automated tests (database name must end with _test)
# TEST_MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/learnsphere_automated_test?retryWrites=true&w=majority
# TEST_MONGODB_DB_NAME=learnsphere_automated_test
```

> Never commit `server/.env` or `client/.env`. Root [`.gitignore`](.gitignore) excludes `.env` and `.env.*` while preserving `.env.example`.

### 6. Configure `client/.env`
Copy [`client/.env.example`](client/.env.example) to `client/.env` (optional for default local development since `client/src/api/axios.js` defaults to `http://localhost:5000/api`):

```env
VITE_API_URL=http://localhost:5000/api
```

### 7. Backend Dependency Installation
From the `LearnSphere` root directory:
```bash
cd server
npm install
```

### 8. Frontend Dependency Installation
From the `LearnSphere` root directory (or a second terminal):
```bash
cd client
npm install
```
*(Alternatively, you can run `npm run install:all` from the root directory to install both `server/` and `client/` dependencies.)*

### 9. Start the Backend (and Provision Your Initial Admin Account)
Because LearnSphere blocks public self-registration of `admin` accounts for security, first provision your initial Administrator account securely using the interactive CLI (with your configured `server/.env`), or start the backend right away to register Student and Instructor accounts via `/register`:

```bash
cd server
# Optional: securely create your first Administrator account in MongoDB Atlas
npm run create-admin

# Start the backend API server in development mode (http://localhost:5000)
npm run dev
```

*(For production mode without `nodemon`, run `npm start` inside `server/`.)*

### 10. Start the Frontend
In a second terminal:
```bash
cd client
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser. On a fresh database, you can register Student and Instructor accounts at `/register` and sign in as your Admin account created via `npm run create-admin`.

### 11. Run Automated Tests, Lint & Build
```bash
# Backend integration tests (uses TEST_MONGODB_URI / MONGODB_URI *_test DB, or MongoMemoryServer fallback if unset)
cd server
npm test

# Frontend component tests (Vitest + React Testing Library)
cd client
npm test

# Frontend ESLint & production build
cd client
npm run lint
npm run build
```

*(From the root folder, you can also use `npm run test:server`, `npm run test:client`, `npm run lint`, and `npm run build`.)*

### 12. Common MongoDB Connection Errors & Troubleshooting
- **`Server startup failed: MONGODB_URI is not configured`**: Confirm you created `server/.env` (not just `.env.example`) inside `server/` and set `MONGODB_URI`.
- **`bad auth : authentication failed`**: Verify the database user's username/password in Atlas **Database Access** and URL-encode special characters (`@` → `%40`, `#` → `%23`, `:` → `%3A`, `/` → `%2F`).
- **`MongooseServerSelectionError` / `Could not connect to any servers`**: Your machine's public IP is not allowlisted in Atlas **Network Access → IP Access List**, or a firewall/VPN blocks port `27017` / SRV DNS lookup.
- **Data appearing in the `test` database instead of `learnsphere`**: Include `/learnsphere` before `?` in `MONGODB_URI` or set `MONGODB_DB_NAME=learnsphere` in `server/.env`.
- **`JWT_SECRET must be at least 32 characters in production`**: Generate a 64-character hex secret when running with `NODE_ENV=production`.
- **Browser rejects auth cookies on cross-origin deployment**: Set `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, and exact `CLIENT_URL` HTTPS origin in `server/.env`.

---

## API Overview

Private routes require a valid `HttpOnly` `learnsphere_token` cookie (or `Authorization: Bearer <token>`) and mutating cookie requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a `learnsphere_csrf` cookie matched by `X-CSRF-Token`. See [API Documentation](docs/API_DOCUMENTATION.txt) for full request/response contracts.

| Resource | Endpoints | Access |
| --- | --- | --- |
| **Root / Health** | `GET /`, `GET /api/health` | Public |
| **Auth / CSRF** | `GET /api/auth/csrf-token`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Public (`authLimiter` + CSRF on POST) |
| **Profile** | `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` | Authenticated (`passwordLimiter` on `/password`) |
| **Dashboard** | `GET /api/dashboard` | Authenticated (role-scoped stats) |
| **Courses** | `GET /api/courses`, `POST /api/courses`, `GET /api/courses/:id`, `PUT /api/courses/:id`, `DELETE /api/courses/:id` | Authenticated (Instructor/Admin manage; Student reads Published) |
| **Lessons & Progress** | `GET /api/lessons/course/:courseId`, `PUT /api/lessons/course/:courseId/reorder`, `POST /api/lessons`, `GET /api/lessons/:id`, `PUT /api/lessons/:id`, `DELETE /api/lessons/:id`, `POST /api/lessons/:id/progress` | Authenticated (Owner Instructor/Admin manage; Enrolled Student views & completes) |
| **Enrollments** | `GET /api/enrollments/my`, `POST /api/enrollments`, `DELETE /api/enrollments/:courseId`, `GET /api/enrollments/course/:courseId/students` | Student (self) / Instructor & Admin (course roster) |
| **Assignments** | `GET /api/assignments`, `POST /api/assignments`, `GET /api/assignments/:id`, `PUT /api/assignments/:id`, `DELETE /api/assignments/:id` | Enrolled Student (read) / Owner Instructor & Admin (CRUD) |
| **Submissions** | `GET /api/submissions`, `POST /api/submissions`, `GET /api/submissions/:id`, `PATCH /api/submissions/:id/evaluate` | Student (submit/view own) / Owner Instructor & Admin (evaluate) |
| **Admin** | `GET /api/admin/stats`, `GET /api/admin/users`, `POST /api/admin/users`, `PATCH /api/admin/users/:id`, `DELETE /api/admin/users/:id` | Admin only |

---

## Security & Database Overview

- **Security Architecture**: `HttpOnly` cookie JWTs, double-submit CSRF tokens + `Origin` verification, `tokenVersion` invalidation on logout/password/role/status changes, `bcryptjs` (`cost 12`), Zod 4 schema validation, `isSafeHttpUrl` protocol filtering, Express 5-safe NoSQL operator key rejection (`rejectMongoOperators`), `helmet`, multi-origin `cors`, `10kb` JSON limit, layered rate limiters, strict backend RBAC/ownership checks, and interactive/env-driven `createAdmin.js` initialization with zero hardcoded credentials. See [Security Documentation](docs/SECURITY.txt).
- **Database Design**: Seven MongoDB collections (`users`, `courses`, `lessons`, `enrollments`, `lessonprogresses`, `assignments`, `submissions`) with unique constraints, compound indexes, atomic progress synchronization, and transactional cascade deletion with standalone fallback. See [Database Design](docs/DATABASE_DESIGN.txt).

---

## Testing & Verification Commands

```bash
# Backend integration tests (uses guarded *_test DB or MongoMemoryServer fallback)
cd server
npm test

# Frontend component tests (Vitest + React Testing Library)
cd client
npm test

# Frontend lint and production build
cd client
npm run lint
npm run build

# Production dependency audits
cd server && npm audit --omit=dev
cd client && npm audit --omit=dev
```

Observed results: `12/12` backend integration tests passed, `11/11` frontend Vitest tests passed, `0` ESLint errors/warnings, clean Vite build (`2341` modules), and `0` production vulnerabilities in both packages. See [Testing Documentation](docs/TESTING.txt).

---

## Screenshots

*Note: These screenshots were captured from the live running application during pre-handover QA verification before removing demo seed data so the handover package ships with a clean database.*

### Student Dashboard
![LearnSphere Student Dashboard showing enrolled courses, completion rate, and grades](docs/screenshots/student-dashboard.png)
*Student Dashboard displaying enrolled courses, average course progress bar, completed lessons, and assignment grades.*

### Instructor Dashboard
![LearnSphere Instructor Dashboard showing courses, students, and pending evaluations](docs/screenshots/instructor-dashboard.png)
*Instructor Studio showing course metrics, unique students, average student completion, and pending submission evaluations.*

### Admin Dashboard
![LearnSphere Admin Dashboard showing platform statistics, users, and courses](docs/screenshots/admin-dashboard.png)
*Admin Dashboard showing platform-wide user counts, course statistics, enrollment completion rate, and assessment activity.*

### Courses Catalog
![LearnSphere Courses page with category, level, sort filters, and progress bars](docs/screenshots/courses.png)
*Courses view with search, category/level/sort filters, enrollment status, and per-course completion progress bars.*

### Course Details
![LearnSphere Course Details page showing curriculum lessons and progress](docs/screenshots/course-details.png)
*Course Details page showing curriculum lessons, completion indicators, assignments tab, and course enrollment actions.*

### Lesson Player
![LearnSphere Lesson Viewer with embedded video, text lesson, and syllabus sidebar](docs/screenshots/lesson-viewer.png)
*Lesson Player displaying embedded video playback, structured reading notes, lesson completion toggle, and syllabus sidebar.*

### Assignments
![LearnSphere Assignments list showing deadlines, max marks, and submission statuses](docs/screenshots/assignments.png)
*Assignments page showing course assignments, deadlines, maximum marks, and live submission/grade badges.*

### Evaluations & Submissions
![LearnSphere Evaluations page showing graded and pending student submissions](docs/screenshots/submissions.png)
*Submissions & Evaluations page displaying student work, assigned marks, evaluation status, and grading controls.*

### Admin User Management
![LearnSphere Admin Manage Users table with roles and active statuses](docs/screenshots/admin-users.png)
*Admin Manage Users page with role and status filters, account activity counts, and user creation/edit/delete controls.*

### Profile & Security
![LearnSphere Profile page showing user details, bio, and password change form](docs/screenshots/profile.png)
*Profile page allowing users to update their name and bio, rotate their password, or sign out.*

---

## Known Limitations & Future Improvements

- **Known Limitations**: Account-wide `tokenVersion` revocation signs out all devices simultaneously; rate limiters use the default single-process `MemoryStore`; `GET /api/courses/:id` loads course lessons and assignments without sub-pagination; media and submission attachments use validated HTTP/HTTPS URLs rather than binary object storage; email verification/password reset/MFA are out of scope; workspace automated tests used `MongoMemoryServer` while Atlas replica-set compatibility was verified at code level.
- **Future Improvements**: Shared Redis rate-limit store, per-device refresh tokens, S3/R2 pre-signed file uploads, transactional email notifications, and CI Playwright E2E checks against a dedicated Atlas cluster.

See [Known Limitations](docs/KNOWN_LIMITATIONS.txt) for details.

---

## Documentation Index

- [Architecture Documentation](docs/ARCHITECTURE.txt) — Three-tier design, middleware pipeline, RBAC, and dashboard aggregations
- [API Documentation](docs/API_DOCUMENTATION.txt) — Complete REST endpoint contracts, validation rules, and error codes
- [Database Design](docs/DATABASE_DESIGN.txt) — MongoDB schemas, ER diagram, compound indexes, and cascade behavior
- [Security Documentation](docs/SECURITY.txt) — Authentication, CSRF, RBAC, Zod validation, `createAdmin`, and sanitization controls
- [Testing Documentation](docs/TESTING.txt) — Backend & frontend test suites, DB safety guards, and observed results
- [Known Limitations](docs/KNOWN_LIMITATIONS.txt) — Current implementation boundaries and future roadmap
- [Assessment Submission Summary](docs/ASSESSMENT_SUBMISSION.txt) — Complete overview, setup steps, and screenshot references
- [Code0 Usage Documentation](docs/CODE0_USAGE.txt) — Honest record of AI-assisted development and independent verification
- [Final Code Quality & Security Assessment](docs/FINAL_CODE0_ASSESSMENT.txt) — Technical audit of the completed handover application
