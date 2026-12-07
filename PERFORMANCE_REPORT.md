# Loundry Wale – Performance & Optimization Report

_Phase 12 Production Optimization Benchmarks (2026-12-07)_

---

## 1. Summary of Measurable Gains

| Optimization Area | Before Phase 12 | After Phase 12 | Measured Impact |
|---|---|---|---|
| **Studio Image Payload (10 JPGs)** | `6,820.5 KB` (`~6.66 MB`) | **`766.0 KB`** (`~0.75 MB`) | **-88.8%** (`-6.05 MB` saved) |
| **Hero LCP Image (`hero-doorstep.jpg`)** | `642.7 KB` (`1376×768`) | **`80.0 KB`** (`1200×670`, `fetchPriority="high"`) | **-87.6%** transfer size |
| **Main App Entry JS (`index-*.js`)** | `579.78 KB` (`190.14 KB` gzip) | **`79.36 KB`** (`23.15 KB` gzip) | **-86.3%** app chunk size |
| **Admin Dashboard Page Chunk** | `476.43 KB` (`133.41 KB` gzip) | **`10.42 KB`** (`3.09 KB` gzip) + lazy `vendor-charts` | **-97.8%** page code; Recharts never loaded for public/customers |
| **Vite >500 KB Chunk Warnings** | 1 warning (`index-*.js`) | **0 warnings** | **100% resolved** |
| **API JSON Compression** | Uncompressed | **`GZipMiddleware(minimum_size=512)`** | Active on catalog, orders, analytics & reports |
| **Public Read HTTP Caching** | None (re-fetched every visit) | **`Cache-Control: public, max-age=60, stale-while-revalidate=300`** + 60s frontend TTL/dedupe cache | Eliminates redundant public catalog/CMS fetches |

---

## 2. Frontend Bundle & Asset Optimization

### A. Vite 8 / Rolldown Code Splitting ([vite.config.js](file:///d:/Loundary-Wale-app/frontend/vite.config.js))
All 41 routes use `React.lazy()` + `<Suspense fallback={<PageFallback />}>` route-based code splitting, paired with explicit Rolldown `codeSplitting.groups` for long-term vendor browser caching:

| Output Chunk | Raw Size | Gzip Size | Loaded By |
|---|---:|---:|---|
| `dist/index.html` | `2.74 KB` | `1.00 KB` | Initial document |
| `dist/assets/index-*.css` | `66.01 KB` | `11.34 KB` | Global Tailwind v4 stylesheet |
| `dist/assets/vendor-motion-*.css` | `25.93 KB` | `2.21 KB` | AOS animations stylesheet |
| `dist/assets/index-*.js` | `79.36 KB` | `23.15 KB` | Core app shell, router, AuthContext |
| `dist/assets/vendor-react-*.js` | `257.89 KB` | `81.95 KB` | React 19 + React DOM + React Router |
| `dist/assets/vendor-motion-*.js` | `160.96 KB` | `55.39 KB` | Framer Motion + AOS |
| `dist/assets/vendor-ui-*.js` | `97.76 KB` | `35.35 KB` | Lucide Icons + React Hot Toast + Axios |
| `dist/assets/vendor-charts-*.js` | `465.60 KB` | `130.46 KB` | **Lazy-loaded only on `/admin` analytics** |
| `dist/assets/HomePage-*.js` | `22.85 KB` | `6.47 KB` | `/` route only |
| `dist/assets/BookingWizardPage-*.js` | `25.34 KB` | `6.58 KB` | `/book` route only |
| `dist/assets/PriceCalculatorPage-*.js` | `14.95 KB` | `4.47 KB` | `/price-calculator` route only |

- Production build time: **`752ms`** (`vite build`, `target: 'es2022'`, `sourcemap: false`, **0 warnings**).

### B. Image Compression Breakdown (`frontend/src/assets/images/`)
All 10 bespoke brand images were resized to display-optimal dimensions (`1200px` wide for heroes, `900px` wide for cards/sections) with high-quality bicubic resampling at JPEG Q80:

| Image Asset | Final Dimensions | Before | After | Reduction |
|---|---:|---:|---:|---:|
| `hero-doorstep.jpg` | `1200×670` | `642.7 KB` | `80.0 KB` | `-87.6%` |
| `hero-laundry.jpg` | `1200×670` | `745.9 KB` | `115.0 KB` | `-84.6%` |
| `about-facility.jpg` | `900×604` | `712.7 KB` | `81.2 KB` | `-88.6%` |
| `express-delivery.jpg` | `900×604` | `828.4 KB` | `106.7 KB` | `-87.1%` |
| `service-dry-clean.jpg` | `900×604` | `715.9 KB` | `76.1 KB` | `-89.4%` |
| `service-home-care.jpg` | `900×672` | `764.8 KB` | `88.5 KB` | `-88.4%` |
| `service-shoe-care.jpg` | `900×672` | `559.8 KB` | `47.2 KB` | `-91.6%` |
| `service-steam-iron.jpg` | `900×672` | `621.0 KB` | `61.6 KB` | `-90.1%` |
| `service-wash-fold.jpg` | `900×672` | `622.2 KB` | `60.5 KB` | `-90.3%` |
| `service-wash-iron.jpg` | `900×604` | `607.1 KB` | `49.2 KB` | `-91.9%` |
| **Total** | — | **`6,820.5 KB`** | **`766.0 KB`** | **`-88.8%`** |

- Above-the-fold hero uses `fetchPriority="high"`; below-the-fold service & feature images use `loading="lazy"`.
- Uploaded admin catalog images served from `GET /api/v1/media/{id}` emit `Cache-Control: public, max-age=31536000, immutable` + `ETag: "<sha256>"`.

### C. Eliminating Unnecessary Frontend API Calls
- **`usePublicData.js`** ([usePublicData.js](file:///d:/Loundary-Wale-app/frontend/src/hooks/usePublicData.js)): Added a 60-second TTL cache and in-flight request deduplication so navigating between `/`, `/services`, `/pricing`, `/offers`, and `/faq` (or React 19 StrictMode remounts) reuses fresh public catalog/CMS data without firing duplicate HTTP requests.
- **`authService.js` + `AuthContext.jsx`**: In-flight `refreshSession()` deduplication plus a non-secret `sessionStorage` session hint eliminates superfluous guest `/auth/refresh` requests and StrictMode duplicate refreshes.
- **SEO & Runtime Resilience**: Added [RouteMeta.jsx](file:///d:/Loundary-Wale-app/frontend/src/components/common/RouteMeta.jsx), Open Graph + Twitter + `DryCleaningOrLaundry` JSON-LD in [index.html](file:///d:/Loundary-Wale-app/frontend/index.html), [robots.txt](file:///d:/Loundary-Wale-app/frontend/public/robots.txt), [sitemap.xml](file:///d:/Loundary-Wale-app/frontend/public/sitemap.xml), and accessible recovery controls in [ErrorBoundary.jsx](file:///d:/Loundary-Wale-app/frontend/src/components/common/ErrorBoundary.jsx).

---

## 3. Backend & Database Performance Audit

### A. Database Indexes & Schema Efficiency
All 33 InnoDB SQLAlchemy 2.x tables define **64 indexes and unique constraints** covering every high-traffic foreign key, filter, and sort predicate:
- **Order & Booking Hot Paths:** `ix_orders_customer_id`, `ix_orders_status_created (status, created_at)`, `ix_orders_payment_status`, `ix_bookings_customer_id`, `ix_bookings_pickup_slot_id`, `ix_bookings_created_at`, `ix_booking_items_booking_id`.
- **Dispatch & Tracking Hot Paths:** `ix_order_status_history_order_created (order_id, created_at)`, `ix_order_assignments_order_id`, `ix_order_assignments_staff_status (staff_id, status)`, `ix_pickup_slots_date_active (slot_date, is_active)`.
- **Catalog, Payments & Engagement:** `ix_services_category_active (category_id, is_active)`, `ix_payments_order_id`, `ix_payments_customer_id`, `ix_payments_status`, `ix_coupon_usages_coupon_user (coupon_id, user_id)`, `ix_notifications_user_read (user_id, is_read)`, `ix_audit_logs_entity (entity_type, entity_id)`, `ix_audit_logs_created_at`, `ix_media_files_sha256`.

### B. Connection Pooling, Pagination & Query Hygiene
- **SQLAlchemy Pooling ([database.py](file:///d:/Loundary-Wale-app/backend/app/core/database.py)):** Configured with `pool_pre_ping=True`, `pool_size=5`, `max_overflow=10`, and `pool_recycle=280` (staying safely under managed MySQL idle wait timeouts).
- **Eager Loading:** Repositories use `selectinload` / `joinedload` on order items, service prices, addresses, and user roles to prevent N+1 queries.
- **Pagination:** All unbounded listing endpoints (`/bookings`, `/payments`, `/admin/orders`, `/admin/bookings`, `/admin/customers`, `/admin/payments`, `/admin/audit-logs`) enforce server-side `page` & `page_size` (`le=100`).
- **Response Compression & Caching:** `GZipMiddleware(minimum_size=512)` compresses JSON payloads; 8 public catalog/CMS endpoints emit `Cache-Control: public, max-age=60, stale-while-revalidate=300` while private endpoints default to `Cache-Control: no-store`.
