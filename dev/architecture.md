# ORBIWORK OS — System Architecture

## Overview
ORBIWORK OS is a production-grade SaaS office management system built with a clean separation between frontend and backend.

## Architecture Diagram
```
[Browser/Mobile]
      |
   [Nginx :80]
   /          \
[Next.js :3000]  [NestJS :4000]
                      |
              [PostgreSQL :5432]
              [Redis :6379]
```

## Backend (NestJS)
- **Modular architecture** — each feature is an independent NestJS module
- **API versioning** — all routes are under `/api/v1/`
- **Global guards** — JWT auth + RBAC enforced globally
- **Global exception filter** — standardized error responses
- **Global response interceptor** — standardized success responses

## Frontend (Next.js App Router)
- **Route groups** — `(auth)` for public, `(dashboard)` for protected routes
- **Zustand** for client-side auth state (persisted to localStorage)
- **React Query** for server state management
- **Axios** with auto token refresh interceptor

## Security Architecture
- **JWT Access Token** — 15min TTL, stored in memory (Zustand)
- **JWT Refresh Token** — 7 day TTL, stored in HttpOnly-style cookie, tracked in DB session
- **Argon2** for password hashing (industry best practice)
- **Helmet** for HTTP security headers
- **Rate limiting** via NestJS ThrottlerModule
- **RBAC** — 3 roles: SUPER_ADMIN, HR_MANAGER, EMPLOYEE

## Real-time (Phase 6)
- **Socket.io** for live dashboard updates
- Events: attendance changes, entry/exit requests, notifications

## Database
- **PostgreSQL 16** via Prisma ORM
- **Redis 7** for caching, rate limiting, session storage

## Office Timing (Asia/Dhaka)
- Start: 09:00 AM
- Late after: 09:10 AM  
- End: 07:00 PM
