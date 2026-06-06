# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Unified low-code platform — supports visual form/page design, data modeling, and form submission management. This is the next iteration (Phase 2+) building on the architecture established in `low_code_platform/` (Phase 1 infrastructure completed 2026-05-27). The repository is currently empty and ready for setup.

## Technology Stack

- **Frontend**: Vue 3 (Composition API + `<script setup>`), Vite 8, TypeScript, Element Plus, Pinia, Vue Router 4, Axios, vuedraggable
- **Backend**: Node.js, Koa 2, TypeScript, Prisma ORM, PostgreSQL, JWT + bcrypt, Joi validation
- **Module system**: ESM (`import`/`export`) throughout

## Dev Commands

### Backend
```bash
cd server
npm run dev              # tsx watch (auto-reload on changes)
npm run build            # Compile TypeScript to dist/
npm run seed             # Seed default roles and component schemas
```

### Frontend
```bash
cd client
npm run dev              # Vite dev server (port 5173, proxies /api to :3000)
npm run build            # vue-tsc -b && vite build
npm run preview          # Preview production build
```

## Database Setup

1. Ensure PostgreSQL is running (default: localhost:5432)
2. Create the database: `createdb low_code_platform`
3. Configure `server/.env` with DATABASE_URL, JWT_SECRET, PORT
4. Run `npm run db:push` to apply the schema
5. Run `npm run db:seed` to seed defaults

## Project Structure (from Phase 1)

```
low_code_platform/
├── client/                    # Vue 3 SPA
│   ├── src/
│   │   ├── api/               # Axios instance + endpoint modules
│   │   ├── layouts/           # MainLayout (sidebar+header), AuthLayout
│   │   ├── router/            # Vue Router with auth guards
│   │   ├── stores/            # Pinia stores (auth)
│   │   ├── types/             # TypeScript interfaces
│   │   ├── views/             # Page components
│   │   ├── App.vue
│   │   └── main.ts
│   ├── vite.config.ts         # Dev proxy /api -> localhost:3000
│   └── package.json
├── server/                    # Koa REST API
│   ├── prisma/
│   │   └── schema.prisma      # Data models (User, Role, Project, Page, ComponentSchema, DataModel, Submission)
│   ├── src/
│   │   ├── config/            # Server config (port, JWT secret)
│   │   ├── middleware/        # auth (JWT verify), errorHandler, validate (Joi)
│   │   ├── routes/            # auth (register, login, /me)
│   │   ├── types/             # TypeScript types
│   │   ├── utils/             # AppError, prisma client
│   │   ├── seed.ts            # Database seed script
│   │   └── index.ts           # Koa entry point
│   ├── .env                   # DATABASE_URL, JWT_SECRET, PORT
│   └── package.json
└── CLAUDE.md
```

## Key Architecture Decisions

### Backend (Koa + Prisma + PostgreSQL)
- **Koa over Express**: Lighter-weight, async-first middleware model
- **Prisma**: Type-safe database access, auto-generated client, declarative migrations
- **PostgreSQL**: Preferred for JSON support (dynamic component/page storage)
- **JWT auth**: 7-day expiry, verified via Koa middleware, stored in localStorage on client
- **Error handling**: Custom `AppError` class with status code, caught by centralized `errorHandler` middleware

### Frontend (Vue 3 + Element Plus + Pinia)
- **Vite proxy**: Dev server proxies `/api/*` to backend :3000, avoiding CORS issues
- **Auth flow**: Login/register POST -> receive JWT -> localStorage -> Axios interceptor -> route guard
- **Layout**: Admin area uses MainLayout with collapsible sidebar; auth pages standalone
- **Store pattern**: Pinia stores (not plain reactive() singletons)

### Data Models (Prisma)
- **User** -> **Role** (M:N via UserRole) — RBAC foundation
- **Project** -> **Page** (1:M) — form/page hierarchy
- **Page** -> **Submission** (1:M) — form submissions
- **DataModel** — standalone data schema definitions
- **ComponentSchema** — registry of reusable component definitions

## Sibling Projects (Reference Context)

Three prior implementations exist alongside this repo for reference:

- **`low_code_platform/`** — Phase 1 infrastructure (Koa + Prisma + PostgreSQL, Pinia stores, auth scaffold). The direct predecessor to this repo.
- **`form_designer/`** — Vue 3 + Element Plus client-only form designer with RBAC, localStorage persistence, reactive() singleton stores (no backend).
- **`form_designer_new/`** — Full-stack evolution with Express + MySQL, dual design modes (flat fields + component tree), public form/page submission, NodeRenderer recursive rendering pattern.
- **`api_manager/`** — API integration bridge polling SQL Server and forwarding to external APIs.
