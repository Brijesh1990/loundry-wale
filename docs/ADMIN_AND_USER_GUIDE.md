# Loundry Wale – Admin Setup & Customer Usage Guide

---

## 1. Admin & Super Admin Setup Instructions

### Initial Super Admin Bootstrap
1. Configure `backend/.env` (locally) or Render environment variables (in production) with:
   - `DATABASE_URL` pointing to MySQL 8
   - `SEED_SUPER_ADMIN_EMAIL`
   - `SEED_SUPER_ADMIN_PASSWORD` (minimum 8 chars with uppercase, lowercase, digit & special character)
   - `SEED_SUPER_ADMIN_PHONE` (valid 10-digit Indian mobile)
2. Apply migrations and run the idempotent seeder:
   ```bash
   alembic upgrade head
   python -m app.scripts.seed
   ```
3. Sign in at `/login` using the Super Admin credentials — you will be redirected automatically to `/admin`.
4. **Security best practice:** Remove `SEED_SUPER_ADMIN_PASSWORD` from production environment variables once the Super Admin account is verified.

### Day-to-Day Operations in `/admin`
- **Services & INR Pricing (`/admin/services`):** Manage categories, services, turnaround hours, minimum order amounts, uploaded service images (PNG/JPEG/WEBP, ≤ 2 MB), and per-kg / per-piece INR rate items.
- **Pickup Slots (`/admin/pickups`):** Use the bulk slot generator to schedule upcoming 2-hour pickup windows with capacity limits, and assign riders to pending pickups.
- **Order Dispatch (`/admin/orders` & `/admin/orders/:id`):** Search/filter orders, assign `pickup`/`delivery` riders (`delivery_staff`) and facility `processing` staff (`laundry_operator`), and view full status history & GST invoices.
- **Delivery Dispatch (`/admin/deliveries`):** Assign delivery riders once orders reach `ready_for_delivery`.
- **Payments & Refunds (`/admin/payments`):** Monitor Razorpay transactions, settle Cash on Delivery payments (`Mark Paid`), and issue full or partial refunds.
- **Promotional Coupons (`/admin/coupons`):** Create percentage or flat-INR coupons with validity dates, minimum order totals, and per-user/global caps.
- **Staff Onboarding (`/admin/staff`):** Create `delivery_staff` and `laundry_operator` accounts with vehicle numbers and serviceable pincodes (`super_admin` can also create `admin` accounts).
- **Business CMS & Settings (`/admin/settings`):** Configure serviceable Indian pincodes, promotional banners, Help Center FAQs, support hours, GST rate, and free-delivery threshold.
- **Reports & Audit Trail (`/admin/reports`):** Export date-bounded Revenue and Orders CSV reports and inspect immutable security audit logs.

---

## 2. Staff & Operator Workflows

- **Delivery Staff (`/staff`):** Sign in to see assigned pickup and delivery tasks with customer address & phone details. Accept tasks, mark orders `picked_up` → `received_at_facility` (or `out_for_delivery` → `delivered`), record internal rider notes, and mark Cash on Delivery collected.
- **Laundry Operator (`/operator`):** Sign in to inspect the facility queue across 6 stages (`Inspection`, `Washing`, `Drying`, `Ironing`, `Quality Check`, `Ready for Delivery`), record fabric inspection notes, and advance garments through each stage (including QC rework when needed).

---

## 3. Customer Usage Guide

1. **Explore & Estimate:** Browse `/services` and `/pricing`, check your 6-digit Indian pincode serviceability on the homepage, or calculate an instant server-verified INR bill on `/price-calculator`.
2. **Register & Sign In:** Create an account on `/register` with your name, email, 10-digit Indian mobile, and strong password (optional referral code supported), then sign in on `/login`.
3. **Schedule a Pickup (`/book`):** Complete the 6-step booking wizard:
   - Select services & garment quantities
   - Choose or add a saved Indian doorstep address
   - Reserve an available 2-hour pickup slot
   - Choose Standard or Express (24-hr) delivery
   - Apply an active coupon code (see `/offers`)
   - Choose Online Payment (Razorpay) or Cash on Delivery and confirm
4. **Pay & Track Live (`/orders/:id/track`):** Complete online payment via Razorpay Checkout (verified server-side), follow real-time 13-stage progress updates, download/print your GST Tax Invoice, and submit a verified 1–5 star review after delivery.
5. **Manage Account & Support:** Cancel bookings before pickup on `/bookings/:id`, manage addresses on `/addresses`, view receipts on `/payments`, check notifications via the header bell icon, or open a support ticket on `/support`.
