# Loundry Wale – Requirements Specification

> **Tagline:** "Your Laundry, Our Responsibility."
> **Version:** 1.0 (Phase 0) · **Currency:** Indian Rupee (₹, INR) · **Locale:** en-IN, Asia/Kolkata

## 1. Product vision

Loundry Wale is a laundry booking and management platform for Indian cities. Customers schedule a doorstep pickup online. The business collects the garments, processes them at a facility (inspection → wash/dry-clean → dry → iron → quality check), and delivers them back. The platform runs the whole lifecycle: catalogue and pricing, booking, scheduling, staff assignment, facility processing, payments, coupons, notifications, support, and analytics.

## 2. Business workflow

```mermaid
flowchart LR
    A[Customer browses services] --> B[Price calculator / estimate]
    B --> C[Multi-step booking]
    C --> D[Booking confirmed + order created]
    D --> E[Admin assigns pickup staff]
    E --> F[Staff picks up garments]
    F --> G[Received at facility]
    G --> H[Operator inspection]
    H --> I[Washing / Dry cleaning]
    I --> J[Drying]
    J --> K[Ironing]
    K --> L[Quality check]
    L --> M[Ready for delivery]
    M --> N[Admin assigns delivery staff]
    N --> O[Out for delivery]
    O --> P[Delivered + payment settled]
    P --> Q[Customer review]
```

Key business rules:

| # | Rule |
|---|------|
| BR-1 | Prices come only from the database and are configured by admins. The browser never decides a price. |
| BR-2 | A booking needs a serviceable pincode, an active service, and a pickup slot with free capacity. |
| BR-3 | Each pickup slot (date + time window) has a capacity. Booking is blocked once the slot is full. |
| BR-4 | Express delivery adds a configurable surcharge (a percentage) and shortens the turnaround. |
| BR-5 | GST/tax rate, delivery charge and free-delivery threshold can be configured in application settings. |
| BR-6 | Coupons can be percentage or fixed-amount, with expiry, minimum order value, a global usage limit and a per-user usage limit. |
| BR-7 | Customers can cancel only before pickup (status `booking_confirmed` or `pickup_assigned`). Admins can cancel any order that has not been delivered. |
| BR-8 | Order status changes must follow the defined state machine (see SYSTEM_ARCHITECTURE.md §6). Every change is recorded in history. |
| BR-9 | Online payments count as successful only after the backend verifies the signature or webhook. |
| BR-10 | Cash on Delivery (COD) is marked paid by delivery staff or an admin when the order is delivered. |
| BR-11 | Final invoice amount = server-calculated total, with a frozen price snapshot stored on each booking item. |
| BR-12 | Phone numbers use the Indian mobile format (`^[6-9]\d{9}$`, optional `+91`). Pincodes are 6 digits (`^[1-9]\d{5}$`). |

## 3. User roles

| Role | Code | Description |
|------|------|-------------|
| Super Admin | `super_admin` | Owns the platform. Can do everything, including managing admins, roles and permissions, and critical settings. |
| Admin | `admin` | Runs day-to-day operations: catalogue, pricing, orders, staff, payments, coupons, reports. Cannot manage super admins or edit role permissions. |
| Customer | `customer` | Registers, books, pays, tracks orders, reviews, and raises tickets. |
| Delivery Staff | `delivery_staff` | Handles pickups and deliveries assigned to them and updates field statuses. |
| Laundry Operator | `laundry_operator` | Handles in-facility processing: inspection, wash, dry, iron, QC, ready. |

Staff accounts (admin, delivery, operator) are created by admins. They cannot self-register.

## 4. Functional requirements

### 4.1 Public website
- FR-P1 Pages: Home, About, Services, Service Details, Pricing, How It Works, Offers, Contact, FAQ, Login, Register, Privacy Policy, Terms & Conditions.
- FR-P2 Pincode availability checker, backed by the `service_areas` API.
- FR-P3 Services, prices, offers, banners and FAQs come from backend APIs.
- FR-P4 The contact form and newsletter subscription are stored in MySQL.

### 4.2 Customer
| ID | Requirement |
|----|-------------|
| FR-C1 | Register with name, email, Indian mobile number and a strong password. Login, logout, forgot/reset password. |
| FR-C2 | Profile management (name, phone, avatar). Change password. |
| FR-C3 | Address book (CRUD, default address, label Home/Work/Other, pincode validation). |
| FR-C4 | Browse categories and services, and view price lists. |
| FR-C5 | Price calculator: service + garment + quantity/weight + standard/express + coupon → server breakdown. |
| FR-C6 | 6-step booking wizard (services → address → slot → delivery preference → summary → confirmation). |
| FR-C7 | Dashboard: totals, active orders, completed orders, pending payments, recent bookings, upcoming pickup. |
| FR-C8 | Order tracking timeline (polling), items, pickup info, delivery estimate, invoice. |
| FR-C9 | Payments: COD or Razorpay online. Payment history. |
| FR-C10 | Apply and remove coupons. |
| FR-C11 | Review delivered orders (1–5 stars + comment, one review per order). |
| FR-C12 | Support tickets with message threads. |
| FR-C13 | In-app notifications and email notifications. |
| FR-C14 | Personal referral code. Optional referral code at signup. |

### 4.3 Admin / Super Admin
| ID | Requirement |
|----|-------------|
| FR-A1 | Dashboard KPIs and charts built from live DB aggregates. |
| FR-A2 | Customer management (list, search, view, activate/deactivate). |
| FR-A3 | Staff management (create delivery staff/operators/admins, profiles, activation). |
| FR-A4 | Category and service CRUD, image upload, availability, minimum order, turnaround. |
| FR-A5 | Dynamic pricing per service × garment, with unit (piece/kg/pair/sq ft). |
| FR-A6 | Pickup slot management (templates/dates, capacity). |
| FR-A7 | Order management: search, filter, assign pickup/delivery staff and operators, change status, history. |
| FR-A8 | Payments: list, filter, mark COD received, initiate refunds. |
| FR-A9 | Coupons CRUD. |
| FR-A10 | Review moderation (publish/hide). Support ticket handling. |
| FR-A11 | Reports: revenue, bookings, service popularity, CSV export. |
| FR-A12 | Settings: business info, tax, charges, express surcharge, service areas, banners, policies. |
| FR-A13 | Audit log viewer. |

### 4.4 Delivery staff
- FR-D1 Login. Dashboard with assigned pickups and deliveries, pending and completed tasks.
- FR-D2 Accept an assignment. View customer name, phone and address for assigned orders only.
- FR-D3 Status updates: `picked_up`, `received_at_facility`, `out_for_delivery`, `delivered` (+ collect COD).
- FR-D4 Internal notes. Task and delivery history.

### 4.5 Laundry operator
- FR-O1 Queues: incoming (received), inspection, washing/dry-cleaning, drying, ironing, QC, ready.
- FR-O2 Garment inspection notes (damage/stain remarks) per order.
- FR-O3 Status transitions within the facility stages only.

## 5. Non-functional requirements

| Category | Requirement |
|----------|-------------|
| Security | Argon2id hashing, short-lived JWT access tokens, rotating HttpOnly refresh cookies, RBAC enforced on the backend, rate limiting, strict CORS, secure headers, audit logging, no card data stored. |
| Performance | p95 API < 300 ms for typical reads on the free tier. Paginated lists (default 20, max 100). Indexed queries. |
| Availability | Health endpoint reports app and DB status. Managed MySQL with backups. |
| Usability | Mobile-first, responsive from 320 px to 1440 px, WCAG 2.1 AA colour contrast, keyboard navigation, reduced-motion support. |
| Maintainability | Layered backend (routers → services → repositories → models), typed schemas, documented APIs (OpenAPI), automated tests. |
| Localization | ₹ formatting with `Intl.NumberFormat('en-IN')`, IST date display, Indian phone/pincode validation. |
| Compliance | Privacy policy and terms pages. Minimal PII exposure (staff see customer contact only for assigned orders). |

## 6. Out of scope (v1)
- Native mobile apps. Live GPS tracking. Multi-facility/franchise management. SMS/WhatsApp gateway (designed as a future channel). Production Razorpay payments (test mode only until merchant credentials are verified).
