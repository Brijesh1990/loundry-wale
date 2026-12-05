# Loundry Wale – API Design

**Base URL:** `/api/v1` · **Format:** JSON · **Auth:** `Authorization: Bearer <access_token>` · **Docs:** `/docs` (Swagger), `/redoc`, `/openapi.json`

## Conventions
- Pagination: `?page=1&page_size=20` (max 100) → `{ "items": [...], "total": n, "page": 1, "page_size": 20, "pages": k }`
- Filtering and sorting: `?q=&status=&from=&to=&sort=-created_at`
- Errors: `{ "detail": "Human readable", "code": "MACHINE_CODE", "errors": [{ "field": "...", "message": "..." }] }`
- Status codes: 200, 201, 204, 400, 401, 403, 404, 409 (conflict/duplicate/slot full), 422 (validation), 429 (rate limited), 503 (DB down)
- Money is returned as strings with 2 decimals (`"125.00"`) to preserve `Decimal` precision. Currency is always INR.
- Mutating booking/payment requests accept an `Idempotency-Key` header.

Legend for **Access**: 🌐 public · 👤 customer · 🚚 delivery_staff · 🧺 laundry_operator · 🛡 admin · 👑 super_admin · 🔐 any authenticated user

## Health & meta
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/health` (root, not versioned) | 🌐 | App + DB health (200/503) |
| GET | `/api/v1/health` | 🌐 | Same, under the versioned prefix (for the Vercel proxy) |

## Auth – `/auth`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/auth/register` | 🌐 | Customer sign-up `{full_name, email, phone, password, referral_code?}` |
| POST | `/auth/login` | 🌐 | `{email, password}` → `{access_token, token_type, expires_in, user}`. Sets refresh cookie. Rate limited. |
| POST | `/auth/refresh` | 🍪 cookie + CSRF header | Rotates the refresh token and returns a new access token |
| POST | `/auth/logout` | 🍪 | Revokes the current refresh token and clears the cookie |
| POST | `/auth/logout-all` | 🔐 | Revokes all sessions |
| POST | `/auth/forgot-password` | 🌐 | `{email}` → always 202 (generic) |
| POST | `/auth/reset-password` | 🌐 | `{token, new_password}` |
| GET | `/auth/me` | 🔐 | Current user + role + permissions |
| POST | `/auth/change-password` | 🔐 | `{current_password, new_password}` |

Admins and staff use the same `/auth/login`. The response `user.role` drives the frontend redirect, and the backend enforces access per endpoint.

## Users / profile – `/users`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET/PATCH | `/users/me` | 🔐 | View / update profile (name, phone) |
| POST | `/users/me/avatar` | 🔐 | Upload avatar (multipart) |
| GET | `/users/me/referral` | 👤 | Referral code + referred count |

## Addresses – `/addresses`
| Method | Path | Access |
|--------|------|--------|
| GET, POST | `/addresses` | 👤 |
| GET, PATCH, DELETE | `/addresses/{id}` | 👤 (owner) |
| POST | `/addresses/{id}/default` | 👤 (owner) |

## Public content – `/public`
| Method | Path | Description |
|--------|------|-------------|
| GET | `/public/settings` | Public settings (business info, promo bar, tax display) |
| GET | `/public/banners` | Active banners |
| GET | `/public/faqs` | FAQs |
| GET | `/public/testimonials` | Published reviews (top rated) |
| GET | `/public/offers` | Active public coupons |
| GET | `/public/service-areas/check?pincode=560001` | `{serviceable, area_name, city}` |
| POST | `/public/contact` | Contact form (rate limited) |
| POST | `/public/newsletter` | Newsletter subscription |
| GET | `/media/{id}` | Serve an uploaded image (cache headers) |

## Catalog – `/categories`, `/services`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/categories` | 🌐 | Active categories with service counts |
| GET | `/services` | 🌐 | `?category=slug&featured=true&q=` |
| GET | `/services/{slug}` | 🌐 | Service detail + active price list |
| POST | `/pricing/calculate` | 🌐 (coupon per-user checks need login) | `{items:[{service_price_id, quantity}], delivery_type, coupon_code?, pincode?}` → breakdown |

Example `POST /pricing/calculate` response:
```json
{
  "lines": [{"service": "Wash & Iron", "item": "Shirt", "unit": "piece", "unit_price": "25.00", "quantity": "5", "line_total": "125.00"}],
  "subtotal": "125.00", "express_surcharge": "0.00", "delivery_charge": "49.00",
  "discount": "0.00", "coupon": null, "tax_rate": "18.00", "tax_amount": "31.32",
  "total": "205.32", "currency": "INR", "min_order_ok": true, "estimated_turnaround_hours": 48
}
```
Tax is applied on (subtotal + surcharge + delivery − discount). All values are computed from DB prices and settings.

## Pickup slots – `/slots`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/slots?date=2026-12-06` or `?from=&to=` | 🌐 | Slots with `available` count, excluding past slots |

## Bookings – `/bookings`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/bookings` | 👤 + `Idempotency-Key` | Create booking `{items, address_id, pickup_slot_id, delivery_type, special_instructions?, coupon_code?, payment_method}` → 201 booking + order |
| GET | `/bookings` | 👤 | My bookings (paginated, `?status=`) |
| GET | `/bookings/{id}` | 👤 owner / 🛡 | Booking details + items + order summary |
| POST | `/bookings/{id}/cancel` | 👤 owner | Cancel if allowed (BR-7) |
| GET | `/customer/dashboard` | 👤 | KPIs: totals, active, completed, pending payments, recent, upcoming pickup |

## Orders & tracking – `/orders`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/orders/{id}/tracking` | 👤 owner | Status, timeline (non-internal history), pickup info, ETA |
| GET | `/orders/{id}/invoice` | 👤 owner / 🛡 | Invoice data (JSON). `?format=html` returns a printable invoice. |
| POST | `/orders/{id}/review` | 👤 owner (delivered) | `{rating, comment}` |

## Delivery staff – `/staff`
| Method | Path | Description |
|--------|------|-------------|
| GET | `/staff/dashboard` | Counts: assigned pickups and deliveries, pending, completed today |
| GET | `/staff/tasks?type=pickup\|delivery&status=` | Assigned tasks with customer contact + address |
| GET | `/staff/tasks/{assignment_id}` | Task detail |
| POST | `/staff/tasks/{assignment_id}/accept` | Accept assignment |
| POST | `/staff/orders/{order_id}/status` | `{to_status, note?}`, limited to field transitions |
| POST | `/staff/orders/{order_id}/notes` | Internal note |
| POST | `/staff/orders/{order_id}/collect-cod` | Mark COD collected on delivery |
| GET | `/staff/history` | Completed tasks |

## Laundry operator – `/operator`
| Method | Path | Description |
|--------|------|-------------|
| GET | `/operator/dashboard` | Count per facility stage |
| GET | `/operator/orders?stage=received_at_facility\|inspection_in_progress\|washing\|drying\|ironing\|quality_check\|ready_for_delivery` | Queue |
| GET | `/operator/orders/{id}` | Order + items + instructions |
| POST | `/operator/orders/{id}/status` | `{to_status, note?}`, facility transitions only |
| PATCH | `/operator/orders/{id}/inspection` | `{inspection_notes}` |

## Payments – `/payments`
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/payments` | 👤 | My payment history |
| POST | `/payments/razorpay/order` | 👤 owner | `{order_id}` → `{key_id, razorpay_order_id, amount_paise, currency}` |
| POST | `/payments/razorpay/verify` | 👤 owner | `{razorpay_order_id, razorpay_payment_id, razorpay_signature}` → verifies HMAC |
| POST | `/payments/razorpay/failure` | 👤 owner | Records a client-reported failure (informational only) |
| POST | `/payments/razorpay/webhook` | Razorpay (HMAC header) | Webhook receiver, idempotent |

## Coupons
| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/coupons/validate` | 👤 | `{code, subtotal}` → discount preview |

## Support & notifications
| Method | Path | Access |
|--------|------|--------|
| GET, POST | `/tickets` | 👤 |
| GET | `/tickets/{id}` | 👤 owner / 🛡 |
| POST | `/tickets/{id}/messages` | 👤 owner / 🛡 |
| GET | `/notifications` | 🔐 (`?unread=true`) |
| GET | `/notifications/unread-count` | 🔐 |
| POST | `/notifications/{id}/read`, `/notifications/read-all` | 🔐 |

## Admin – `/admin` (🛡 admin + 👑 super_admin, plus per-endpoint permissions)
| Area | Endpoints |
|------|-----------|
| Dashboard | `GET /admin/dashboard/summary`, `GET /admin/dashboard/revenue?period=monthly`, `GET /admin/dashboard/bookings?period=weekly`, `GET /admin/dashboard/service-popularity`, `GET /admin/dashboard/status-distribution`, `GET /admin/dashboard/recent-activity` |
| Customers | `GET /admin/customers`, `GET /admin/customers/{id}`, `PATCH /admin/customers/{id}/status` |
| Staff | `GET/POST /admin/staff`, `GET/PATCH /admin/staff/{id}`, `PATCH /admin/staff/{id}/status` (creating admins 👑 only) |
| Categories | `GET/POST /admin/categories`, `PATCH/DELETE /admin/categories/{id}` |
| Services | `GET/POST /admin/services`, `GET/PATCH/DELETE /admin/services/{id}`, `POST /admin/services/{id}/image` |
| Pricing | `GET/POST /admin/services/{id}/prices`, `PATCH/DELETE /admin/prices/{id}` |
| Slots | `GET/POST /admin/slots`, `POST /admin/slots/generate` (date range + template), `PATCH/DELETE /admin/slots/{id}` |
| Service areas | `GET/POST /admin/service-areas`, `PATCH/DELETE /admin/service-areas/{id}` |
| Bookings | `GET /admin/bookings` |
| Orders | `GET /admin/orders` (search/filter), `GET /admin/orders/{id}`, `POST /admin/orders/{id}/assign` `{staff_id, assignment_type}`, `POST /admin/orders/{id}/status`, `POST /admin/orders/{id}/cancel` |
| Payments | `GET /admin/payments`, `POST /admin/payments/{id}/mark-paid` (COD), `POST /admin/payments/{id}/refund` |
| Coupons | `GET/POST /admin/coupons`, `PATCH/DELETE /admin/coupons/{id}` |
| Reviews | `GET /admin/reviews`, `PATCH /admin/reviews/{id}` (publish/hide) |
| Tickets | `GET /admin/tickets`, `PATCH /admin/tickets/{id}` (status/assignee) |
| Content | `GET/POST/PATCH/DELETE /admin/banners`, `/admin/faqs`. `GET /admin/contact-messages` |
| Reports | `GET /admin/reports/revenue?from=&to=&format=csv`, `GET /admin/reports/orders?…` |
| Settings | `GET /admin/settings`, `PUT /admin/settings/{key}` (critical keys 👑 only) |
| Audit | `GET /admin/audit-logs` (permission `audit:view`) |
| Roles | `GET /admin/roles`, `PUT /admin/roles/{id}/permissions` (👑 only) |

The full, live contract is published by FastAPI at `/docs`. `docs/API_DOCUMENTATION.md` tracks implemented endpoints phase by phase.
