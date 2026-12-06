# ServiceHub — Service Provider Onboarding & Administration Platform

ServiceHub is a full-stack MERN (MongoDB, Express, React + TypeScript, Node.js) platform for onboarding, verifying, and administering professional service providers. It provides a multi-step onboarding workflow with encrypted verification document handling for providers and a real-time analytics and compliance review console for administrators.

---

## Features

### Public & Authentication
- Commercial SaaS landing page with live service categories, onboarding lifecycle overview, provider benefits, and contact inquiry form
- Provider registration with Zod validation, password strength checks, bcrypt hashing, and automatic `provider` role assignment
- Secure HttpOnly cookie JWT sessions with HMAC-based CSRF protection and rate-limited auth endpoints
- Dedicated admin seeding script (never hardcoded in frontend or source code)

### Service Provider Portal
- **Personalized Dashboard**: Profile completion percentage, application status badge (`Draft`, `Pending`, `Under Review`, `Approved`, `Rejected`), 4-stage verification progress tracker, recent notifications, and rejection remarks banner
- **6-Step Onboarding Wizard**:
  1. Personal information & Cloudinary profile photo upload
  2. Professional details, experience history, skills, qualifications, and certifications
  3. Service categories (extendable), subcategories, offered services, pricing models, and availability
  4. Geographic coverage, postal code, service radius, and private verification address
  5. Authenticated verification document uploads (Identity Proof, Address Proof, Certificates, Qualifications) with MIME & magic-byte validation, progress indicators, secure preview, and removal
  6. Complete summary review, Save as Draft, Submit for Verification, and Resubmission flow for rejected applications
- **Profile Tools**: Public profile preview (confirming private fields remain hidden) and downloadable application summary
- **Notification Center**: Real-time unread counts, filter unread/all, mark single or all notifications as read
- **Context-Aware AI Onboarding Assistant**: Guided checklist, rejection remark explanations, profile tips, and multilingual support (uses `GEMINI_API_KEY` if set, with a deterministic rule-based fallback when no API key is configured; never approves/rejects or certifies documents)

### Administrator Console
- **Live Analytics Dashboard**: Real MongoDB aggregations rendered with Recharts (Status Distribution, Monthly Registrations, Category Distribution, Approval/Rejection Trends)
- **Provider Directory & Applications Queue**: Search by name/email/business, filter by status, category, and registration date range, sortable columns, pagination, **CSV Export** (`GET /api/admin/providers/export`), and **Bulk Review Actions** (`PATCH /api/admin/providers/bulk-review`)
- **Activity & Audit Logs**: Chronological feed of submissions and administrator review decisions (`/admin/activity`)
- **Provider & Document Review Workspace**:
  - Inspect full profile, readiness checklist, and review history
  - Stream private verification documents via backend-authorized endpoints (never exposing raw Cloudinary private URLs or API secrets)
  - Transition applications through `Under Review`, `Approved`, `Rejected` (mandatory remarks), or `Request Additional Information`, plus private internal notes

### Platform Enhancements
- Light & Dark theme toggle, route-level code splitting (`React.lazy`), SEO/OpenGraph metadata, PWA `manifest.webmanifest`, and GitHub Actions CI ([.github/workflows/ci.yml](.github/workflows/ci.yml))

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router DOM, Axios, React Hook Form, Zod, Lucide React, Recharts, Sonner
- **Backend**: Node.js, Express.js, MongoDB Atlas, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Multer, Cloudinary Node.js SDK, Zod, Helmet, CORS, `express-rate-limit`, `cookie-parser`

---

## Project Structure

```text
servicehub/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   └── layout/
│   │   ├── context/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   ├── auth/
│   │   │   ├── common/
│   │   │   ├── provider/
│   │   │   └── public/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── backend/
│   ├── config/
│   │   ├── cloudinary.js
│   │   └── db.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   │   ├── seed-admin.js
│   │   └── setup-env.js
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── app.js
│   ├── server.js
│   └── package.json
├── .gitignore
├── package.json
├── render.yaml
└── README.md
```

---

## Prerequisites

- **Node.js** >= 20.x
- **npm** >= 10.x
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Cloudinary** account (for profile photos and authenticated verification documents)

---

## Installation & Setup

### 1. Install Dependencies

From the project root:

```bash
npm run install:all
```

### 2. Automatic Environment & JWT Secret Setup

Run the setup command from the project root:

```bash
npm run setup
```

`backend/scripts/setup-env.js` automatically:
- Creates `backend/.env` from `backend/.env.example` if missing
- Generates a cryptographically strong 512-bit secret via `crypto.randomBytes(64).toString('hex')` when `JWT_SECRET` is empty or missing
- Preserves all existing environment variables and never overwrites an existing valid `JWT_SECRET`
- Never logs or prints the generated secret
- Creates `frontend/.env` from `frontend/.env.example` if missing

### 3. Configure Environment Variables

Edit `backend/.env` and replace the placeholders with your actual credentials:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<db_username>:<db_password>@cluster0.jwpjeec.mongodb.net/servicehub?retryWrites=true&w=majority
JWT_SECRET=<auto-generated-by-npm-run-setup>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=<your_cloudinary_cloud_name>
CLOUDINARY_API_KEY=<your_cloudinary_api_key>
CLOUDINARY_API_SECRET=<your_cloudinary_api_secret>

ADMIN_NAME=ServiceHub Administrator
ADMIN_EMAIL=<your_admin_email>
ADMIN_PASSWORD=<strong_admin_password>
ADMIN_PHONE=+10000000000
```

> **Security Note**: Never commit `.env` files, real credentials, or generated secrets to Git. The server refuses to start if `JWT_SECRET` is missing.

### 4. Seed the Administrator Account

Once `MONGO_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are configured in `backend/.env`:

```bash
npm run seed:admin
```

---

## Running the Application

### Development (Backend + Frontend concurrently)

```bash
npm run dev
```

- Backend API: `http://localhost:5000`
- Frontend Vite App: `http://localhost:5173`

### Production Build & Start

```bash
npm run build
npm run start
```

---

## API Endpoint Reference

### Health, Docs & Public
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and database health check |
| `GET` | `/api/docs` | Interactive Swagger UI API documentation |
| `GET` | `/api/docs.json` | OpenAPI 3.0 specification JSON |
| `GET` | `/api/categories` | Active service categories & subcategories |

### Authentication
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a new service provider |
| `POST` | `/api/auth/login` | Log in (provider or admin), sets HttpOnly cookie |
| `POST` | `/api/auth/google` | Google OAuth provider sign-in (requires `GOOGLE_CLIENT_ID`) |
| `POST` | `/api/auth/forgot-password` | Request password reset email |
| `POST` | `/api/auth/reset-password` | Complete password reset using token |
| `POST` | `/api/auth/logout` | Clear authentication cookie |
| `GET` | `/api/auth/me` | Return authenticated user & CSRF token |

### Provider Portal (`role: provider`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/providers/profile` | Fetch user, provider profile, application, completion & readiness |
| `PUT` | `/api/providers/profile` | Save onboarding fields (blocked while Under Review/Pending) |
| `POST` | `/api/providers/photo` | Upload profile photo (JPG/PNG/WEBP, max 5 MB) |
| `POST` | `/api/providers/documents` | Upload private verification doc (PDF/JPG/PNG, max 10 MB) |
| `GET` | `/api/providers/documents/:documentId` | Authorized stream/download of own verification document |
| `DELETE` | `/api/providers/documents/:documentId` | Remove uploaded verification document |
| `POST` | `/api/providers/submit` | Submit completed Draft application |
| `GET` | `/api/providers/status` | Application status, review remarks, and sanitized history |
| `POST` | `/api/providers/resubmit` | Resubmit Rejected application after edits |

### Admin Console (`role: admin`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Live KPIs, Recharts series, and recent providers |
| `GET` | `/api/admin/activity` | Chronological audit log of application & review events |
| `GET` | `/api/admin/providers` | Paginated, searchable, filterable, sortable provider directory |
| `GET` | `/api/admin/providers/export` | Download filtered provider records as sanitized CSV |
| `PATCH` | `/api/admin/providers/bulk-review` | Batch review action (`under_review`, `approve`, `reject`) |
| `GET` | `/api/admin/providers/:id` | Full provider & application inspection record |
| `GET` | `/api/admin/providers/:id/documents/:documentId` | Authorized private document stream/download |
| `PATCH` | `/api/admin/providers/:id/review` | Transition status (`under_review`, `approve`, `reject`, `request_info`) |
| `GET` | `/api/admin/applications` | Paginated applications queue |
| `GET` | `/api/admin/applications/:id` | Application detail view |
| `POST` | `/api/admin/categories` | Add new extendable service category |

### Notifications & AI Assistant (Authenticated)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/notifications` | Fetch paginated notifications & unread count |
| `PATCH` | `/api/notifications/:id/read` | Mark a single notification as read |
| `PATCH` | `/api/notifications/read-all` | Mark all notifications as read |
| `POST` | `/api/ai/assist` | Context-aware onboarding & compliance assistant |

---

## Database Models

- **User**: `name`, `email` (unique), `phone`, `passwordHash`, `role` (`provider` | `admin`), `isActive`, timestamps
- **Provider**: `userId` (unique ref), `profilePhoto`, `dateOfBirth`, `businessName`, `professionalTitle`, `biography`, `experience`, `skills`, `qualifications`, `certifications`, `serviceCategories`, `subcategories`, `services`, `pricing`, `availability`, `location`, `profileCompletion`, timestamps
- **Application**: `providerId` (unique ref), `userId` (unique ref), `documents[]`, `status` (`Draft` | `Pending` | `Under Review` | `Approved` | `Rejected`), `submittedAt`, `resubmittedAt`, `reviewedAt`, `reviewedBy`, `reviewRemarks`, `internalNotes`, `reviewHistory[]`, timestamps
- **Notification**: `userId` (ref), `title`, `message`, `type`, `isRead`, `metadata`, `createdAt`
- **Category**: `name`, `slug`, `description`, `subcategories[]`, `isActive`, `sortOrder`, timestamps

---

## Security Architecture

- **Password Security**: `bcryptjs` (12 salt rounds)
- **Authentication**: HttpOnly JWT cookies (`SameSite=Lax` in development, `SameSite=None; Secure` in production)
- **CSRF Protection**: HMAC-SHA256 CSRF token bound to the JWT session (`X-CSRF-Token` header verified via `crypto.timingSafeEqual`)
- **Document Protection**: Verification documents use Cloudinary `authenticated` delivery mode and are never returned as raw URLs; authorized providers and admins stream files through `/api/providers/documents/:documentId` and `/api/admin/providers/:id/documents/:documentId`
- **Input & File Validation**: Zod request schemas prevent mass assignment; Multer + magic-byte checks validate file signatures and sizes
- **Hardening**: Helmet headers, explicit `CLIENT_URL` CORS allowlist, authentication rate limiting, ObjectId validation, and sanitized production errors

---

## Testing

Run the automated backend integration test suite (uses `mongodb-memory-server` and Supertest):

```bash
npm test
```

Verify the production frontend TypeScript compilation and Vite bundle:

```bash
npm run build
```

---

## Running with Docker

1. Run `npm run setup` so `backend/.env` has a generated `JWT_SECRET`.
2. Build and start MongoDB, Backend, and Frontend containers:

```bash
docker compose up --build
```

- Frontend (Nginx + SPA + `/api` proxy): `http://localhost:5173`
- Backend API: `http://localhost:5000`
- Swagger UI: `http://localhost:5000/api/docs`

---

## Deployment Readiness

- **Frontend (Vercel)**: `frontend/vercel.json` includes SPA rewrite rules. Set `VITE_API_URL` in Vercel project environment variables to your Render backend URL (e.g., `https://your-servicehub-api.onrender.com/api`).
- **Backend (Render)**: `render.yaml` configures the Node service (`backend/`), `npm start`, and `/api/health`. Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), and rotated `CLOUDINARY_*` variables in Render's environment settings.

---

## End-to-End Demo Workflow

1. **Provider Registration**: Visit `/register`, create a provider account, and enter the onboarding wizard.
2. **Onboarding & Uploads**: Complete Steps 1–5 (including profile photo, Identity Proof, and Address Proof) and save draft or submit in Step 6.
3. **Admin Review**: Sign in as the seeded administrator at `/login`, inspect the analytics dashboard, open the applicant in **Applications Queue**, preview protected documents, and mark **Under Review**, **Reject** (with remarks), or **Approve**.
4. **Resubmission & Verification**: If rejected, the provider sees the remarks banner, updates details/documents, and clicks **Resubmit Application**, after which the administrator approves the provider.
