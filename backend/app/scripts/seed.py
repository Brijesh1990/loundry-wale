"""Idempotent database seed script for Loundry Wale.

Seeds RBAC roles & permissions, initial super admin (from env vars), 8 laundry
categories, configurable INR service prices, 14 days of pickup slots, starter
serviceable pincodes, coupons, FAQs, promotional banners, and application settings.

Usage:
    python -m app.scripts.seed
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_session_factory
from app.core.security import generate_referral_code, hash_password, normalize_indian_phone
from app.models import (
    ApplicationSetting,
    Banner,
    Coupon,
    Faq,
    Permission,
    PickupSlot,
    Role,
    Service,
    ServiceArea,
    ServiceCategory,
    ServicePrice,
    User,
)
from app.models.enums import DiscountType, ItemUnit, PricingUnit, RoleCode

ROLES: list[tuple[str, str, str]] = [
    (RoleCode.SUPER_ADMIN, "Super Admin", "Platform owner with unrestricted administrative access"),
    (RoleCode.ADMIN, "Admin", "Operations manager for orders, catalog, pricing, staff, and reports"),
    (RoleCode.CUSTOMER, "Customer", "Registered household customer who books and tracks laundry"),
    (RoleCode.DELIVERY_STAFF, "Delivery Staff", "Field executive handling assigned pickups and deliveries"),
    (RoleCode.LAUNDRY_OPERATOR, "Laundry Operator", "Facility operator handling wash, dry, iron, and QC stages"),
]

PERMISSIONS: list[tuple[str, str]] = [
    ("services:manage", "Create, edit, and deactivate categories, services, and prices"),
    ("orders:view_all", "View all customer orders"),
    ("orders:assign", "Assign delivery staff and laundry operators to orders"),
    ("orders:update_status", "Advance or cancel order statuses"),
    ("payments:manage", "View payments, confirm COD collection, and issue refunds"),
    ("coupons:manage", "Create, edit, and toggle promotional coupons"),
    ("users:manage", "View and activate/deactivate customer accounts"),
    ("staff:manage", "Create and manage delivery staff and operator profiles"),
    ("reports:view", "View revenue, bookings, and service analytics reports"),
    ("settings:manage", "Edit general website and pricing settings"),
    ("reviews:moderate", "Publish or hide customer reviews"),
    ("tickets:manage", "Respond to and resolve customer support tickets"),
    ("audit:view", "Inspect platform audit logs"),
    ("roles:manage", "Manage role-permission assignments and admin accounts"),
]

ADMIN_PERMISSION_CODES = {
    "services:manage",
    "orders:view_all",
    "orders:assign",
    "orders:update_status",
    "payments:manage",
    "coupons:manage",
    "users:manage",
    "staff:manage",
    "reports:view",
    "settings:manage",
    "reviews:moderate",
    "tickets:manage",
    "audit:view",
}

CATEGORIES: list[dict[str, Any]] = [
    {"name": "Wash & Fold", "slug": "wash-and-fold", "icon": "Shirt", "sort_order": 1,
     "description": "Everyday garments washed hygienically in separate drums and neatly folded."},
    {"name": "Wash & Iron", "slug": "wash-and-iron", "icon": "Sparkles", "sort_order": 2,
     "description": "Deep-cleaned and crisply steam-ironed office and everyday wear."},
    {"name": "Dry Cleaning", "slug": "dry-cleaning", "icon": "ShieldCheck", "sort_order": 3,
     "description": "Gentle hydrocarbon solvent care for silks, suits, blazers, and ethnic couture."},
    {"name": "Steam Ironing", "slug": "steam-ironing", "icon": "Flame", "sort_order": 4,
     "description": "Zero-scorch commercial vacuum steam pressing safe on delicate weaves."},
    {"name": "Shoe Cleaning", "slug": "shoe-cleaning", "icon": "Footprints", "sort_order": 5,
     "description": "Hand-brushed deep cleaning, deodorizing, and restoration for sneakers & leather."},
    {"name": "Carpet Cleaning", "slug": "carpet-cleaning", "icon": "Layers", "sort_order": 6,
     "description": "Allergen extraction and low-moisture shampooing for home rugs and carpets."},
    {"name": "Curtain Cleaning", "slug": "curtain-cleaning", "icon": "Blinds", "sort_order": 7,
     "description": "Backing-safe wash or dry clean with crisp vertical pleat finishing."},
    {"name": "Premium Fabric Care", "slug": "premium-fabric-care", "icon": "Crown", "sort_order": 8,
     "description": "White-glove specialist care for bridal lehengas, sherwanis, and cashmere."},
]

# Configurable starter INR prices (editable by admins via Phase 5 admin CRUD).
SERVICES_SEED: list[dict[str, Any]] = [
    {
        "category_slug": "wash-and-fold",
        "name": "Wash & Fold",
        "slug": "wash-and-fold",
        "short_description": "Hygienic separate-load wash with RO water, tumbled soft and folded to cupboard-ready stacks.",
        "description": "Every customer order runs in an individual drum with RO-purified soft water and skin-safe detergent, dried gently and folded neatly.",
        "pricing_unit": PricingUnit.PER_KG,
        "min_order_amount": Decimal("199.00"),
        "turnaround_hours_standard": 48,
        "turnaround_hours_express": 24,
        "is_express_available": True,
        "is_featured": True,
        "sort_order": 1,
        "prices": [
            ("Regular Wash & Fold", ItemUnit.KG, Decimal("79.00")),
            ("Woollens & Winterwear", ItemUnit.KG, Decimal("119.00")),
            ("Bedsheet / Linen Bundle", ItemUnit.KG, Decimal("99.00")),
        ],
    },
    {
        "category_slug": "wash-and-iron",
        "name": "Wash & Steam Iron",
        "slug": "wash-and-iron",
        "short_description": "Crisp workwear and daily clothes washed gently and finished on vacuum steam presses.",
        "description": "Collar and cuff pre-spotting, soft-water wash, and calibrated commercial steam pressing returned folded or hung.",
        "pricing_unit": PricingUnit.PER_PIECE,
        "min_order_amount": Decimal("199.00"),
        "turnaround_hours_standard": 48,
        "turnaround_hours_express": 24,
        "is_express_available": True,
        "is_featured": True,
        "sort_order": 2,
        "prices": [
            ("Shirt / T-Shirt", ItemUnit.PIECE, Decimal("25.00")),
            ("Trouser / Jeans", ItemUnit.PIECE, Decimal("35.00")),
            ("Kurta / Kurti", ItemUnit.PIECE, Decimal("35.00")),
            ("Wash & Iron (By Weight)", ItemUnit.KG, Decimal("119.00")),
        ],
    },
    {
        "category_slug": "dry-cleaning",
        "name": "Eco Dry Cleaning",
        "slug": "dry-cleaning",
        "short_description": "Solvent-based gentle care for Kanjeevaram silks, suits, blazers, and ethnic wear.",
        "description": "Closed-loop odorless hydrocarbon dry cleaning that lifts stains while preserving zari borders, suit structure, and silk luster.",
        "pricing_unit": PricingUnit.PER_PIECE,
        "min_order_amount": Decimal("249.00"),
        "turnaround_hours_standard": 72,
        "turnaround_hours_express": 24,
        "is_express_available": True,
        "is_featured": True,
        "sort_order": 3,
        "prices": [
            ("Formal Blazer / Jacket", ItemUnit.PIECE, Decimal("249.00")),
            ("2-Piece Suit", ItemUnit.PIECE, Decimal("349.00")),
            ("Silk Saree (Plain / Zari)", ItemUnit.PIECE, Decimal("279.00")),
            ("Designer Kurti / Dress", ItemUnit.PIECE, Decimal("149.00")),
            ("Silk Shirt / Formal Trouser", ItemUnit.PIECE, Decimal("129.00")),
        ],
    },
    {
        "category_slug": "steam-ironing",
        "name": "Steam Ironing",
        "slug": "steam-ironing",
        "short_description": "Zero-scorch commercial steam pressing that relaxes creases without shiny iron marks.",
        "description": "High-pressure temperature-controlled steam pressing ideal for cotton shirts, linen trousers, and pleated sarees.",
        "pricing_unit": PricingUnit.PER_PIECE,
        "min_order_amount": Decimal("149.00"),
        "turnaround_hours_standard": 24,
        "turnaround_hours_express": 12,
        "is_express_available": True,
        "is_featured": True,
        "sort_order": 4,
        "prices": [
            ("Shirt / Top", ItemUnit.PIECE, Decimal("15.00")),
            ("Trouser / Jeans", ItemUnit.PIECE, Decimal("20.00")),
            ("Cotton / Silk Saree", ItemUnit.PIECE, Decimal("49.00")),
            ("Blazer / Sherwani", ItemUnit.PIECE, Decimal("69.00")),
        ],
    },
    {
        "category_slug": "shoe-cleaning",
        "name": "Shoe & Sneaker Spa",
        "slug": "shoe-cleaning",
        "short_description": "Manual horsehair-brush detailing, midsole whitening, suede care, and UV deodorizing.",
        "description": "100% hand-cleaned footwear restoration with pH-neutral foams, insole sanitizing, and controlled air drying.",
        "pricing_unit": PricingUnit.PER_PAIR,
        "min_order_amount": Decimal("249.00"),
        "turnaround_hours_standard": 72,
        "turnaround_hours_express": 36,
        "is_express_available": True,
        "is_featured": True,
        "sort_order": 5,
        "prices": [
            ("Canvas / Sports Sneakers", ItemUnit.PAIR, Decimal("249.00")),
            ("Leather Formal / Loafers", ItemUnit.PAIR, Decimal("349.00")),
            ("Suede / Nubuck Boots", ItemUnit.PAIR, Decimal("449.00")),
        ],
    },
    {
        "category_slug": "carpet-cleaning",
        "name": "Carpet & Rug Revival",
        "slug": "carpet-cleaning",
        "short_description": "HEPA dusting, allergen extraction, and low-moisture shampooing for home rugs.",
        "description": "Deep two-sided dusting, spot treatment, clean-water extraction, and flat-bed dehumidified drying.",
        "pricing_unit": PricingUnit.PER_SQFT,
        "min_order_amount": Decimal("399.00"),
        "turnaround_hours_standard": 96,
        "turnaround_hours_express": None,
        "is_express_available": False,
        "is_featured": True,
        "sort_order": 6,
        "prices": [
            ("Synthetic / Tufted Carpet", ItemUnit.SQFT, Decimal("29.00")),
            ("Woollen / Hand-Knotted Rug", ItemUnit.SQFT, Decimal("45.00")),
            ("Shaggy / High-Pile Carpet", ItemUnit.SQFT, Decimal("39.00")),
        ],
    },
    {
        "category_slug": "curtain-cleaning",
        "name": "Curtain & Drapery Care",
        "slug": "curtain-cleaning",
        "short_description": "Dust-free wash or dry clean for sheer, blackout, and lined panels with crisp pleats.",
        "description": "Hardware-safe cleaning tailored for grommets and blackout backing with vertical pleat steam finishing.",
        "pricing_unit": PricingUnit.PER_PIECE,
        "min_order_amount": Decimal("299.00"),
        "turnaround_hours_standard": 72,
        "turnaround_hours_express": 48,
        "is_express_available": True,
        "is_featured": False,
        "sort_order": 7,
        "prices": [
            ("Window Curtain (Single Panel)", ItemUnit.PIECE, Decimal("149.00")),
            ("Door / Full-Length Panel", ItemUnit.PIECE, Decimal("199.00")),
            ("Blackout / Lined Heavy Drape", ItemUnit.PIECE, Decimal("279.00")),
        ],
    },
    {
        "category_slug": "premium-fabric-care",
        "name": "Premium & Bridal Couture",
        "slug": "premium-fabric-care",
        "short_description": "White-glove specialist care for bridal lehengas, sherwanis, and heirloom textiles.",
        "description": "Senior specialist intake, embellishment netting, gentle solvent care, and acid-free tissue keepsake packaging.",
        "pricing_unit": PricingUnit.PER_PIECE,
        "min_order_amount": Decimal("499.00"),
        "turnaround_hours_standard": 120,
        "turnaround_hours_express": None,
        "is_express_available": False,
        "is_featured": False,
        "sort_order": 8,
        "prices": [
            ("Bridal Lehenga (Heavy Work)", ItemUnit.PIECE, Decimal("1199.00")),
            ("Embroidered Sherwani", ItemUnit.PIECE, Decimal("699.00")),
            ("Pashmina / Cashmere Shawl", ItemUnit.PIECE, Decimal("499.00")),
        ],
    },
]

SERVICE_AREAS_SEED: list[tuple[str, str, str, str]] = [
    ("560102", "HSR Layout", "Bengaluru", "Karnataka"),
    ("560034", "Koramangala", "Bengaluru", "Karnataka"),
    ("560038", "Indiranagar", "Bengaluru", "Karnataka"),
    ("560066", "Whitefield", "Bengaluru", "Karnataka"),
    ("400050", "Bandra West", "Mumbai", "Maharashtra"),
    ("400076", "Powai", "Mumbai", "Maharashtra"),
    ("110016", "Hauz Khas", "New Delhi", "Delhi"),
    ("122002", "DLF Cyber City", "Gurugram", "Haryana"),
    ("500081", "HITEC City", "Hyderabad", "Telangana"),
    ("411007", "Aundh", "Pune", "Maharashtra"),
    ("600020", "Adyar", "Chennai", "Tamil Nadu"),
]

DAILY_SLOT_WINDOWS: list[tuple[time, time]] = [
    (time(9, 0), time(11, 0)),
    (time(11, 0), time(13, 0)),
    (time(14, 0), time(16, 0)),
    (time(16, 0), time(18, 0)),
    (time(18, 0), time(20, 0)),
]

SETTINGS_SEED: list[tuple[str, Any, bool]] = [
    ("business.name", "Loundry Wale", True),
    ("business.tagline", "Your Laundry, Our Responsibility.", True),
    ("business.phone", "+91 98765 43210", True),
    ("business.email", "care@loundrywale.in", True),
    ("business.hours", "Mon – Sun, 8:00 AM – 9:00 PM IST", True),
    ("business.address", "HSR Layout Sector 2, Bengaluru, Karnataka 560102", True),
    ("promo.top_bar_text", "Free doorstep pickup & delivery on orders above ₹499 · 24-Hr Express available", True),
    ("tax.gst_rate", 18.0, True),
    ("pricing.express_surcharge_percent", 50.0, True),
    ("pricing.delivery_charge", 49.0, True),
    ("pricing.free_delivery_threshold", 499.0, True),
    ("booking.cancellable_statuses", ["booking_confirmed", "pickup_assigned"], False),
]

FAQS_SEED: list[tuple[str, str, str, int]] = [
    ("Pickup & Delivery", "How does doorstep pickup and delivery work?",
     "Choose your services, select a saved address, and reserve a 2-hour pickup window. Our verified rider collects and tags your laundry, and delivers it back fresh after multi-point quality inspection.", 1),
    ("Hygiene & Care", "Do you mix my clothes with other customers’ laundry?",
     "Never. Every customer order is washed in an individual drum with RO-filtered soft water and skin-safe detergent.", 2),
    ("Turnaround", "How fast is Express Laundry compared to Standard delivery?",
     "Standard Wash & Fold and Wash & Iron take 48 hours, and Dry Cleaning takes 72 hours. Express Laundry prioritizes eligible orders for 24-hour delivery (12 hours for Steam Ironing).", 3),
    ("Pricing & Payments", "Are prices fixed or can I pay Cash on Delivery?",
     "All item prices are transparently displayed in INR and verified on the server before confirmation. You can pay online via Razorpay or choose Cash on Delivery.", 4),
    ("Orders & Cancellations", "Can I cancel my pickup?",
     "Yes. You can cancel a booking directly from your dashboard anytime before garments are picked up, at zero fee.", 5),
]


def seed_all(session: Session) -> dict[str, int]:
    """Run all idempotent seeders in a single session. Returns inserted counts."""
    counts: dict[str, int] = {}

    # 1. Roles
    roles_by_code: dict[str, Role] = {}
    added_roles = 0
    for code, name, desc in ROLES:
        role = session.scalar(select(Role).where(Role.code == code))
        if role is None:
            role = Role(code=code, name=name, description=desc)
            session.add(role)
            session.flush()
            added_roles += 1
        roles_by_code[code] = role
    counts["roles_added"] = added_roles

    # 2. Permissions & role_permissions
    perms_by_code: dict[str, Permission] = {}
    added_perms = 0
    for code, desc in PERMISSIONS:
        perm = session.scalar(select(Permission).where(Permission.code == code))
        if perm is None:
            perm = Permission(code=code, description=desc)
            session.add(perm)
            session.flush()
            added_perms += 1
        perms_by_code[code] = perm
    counts["permissions_added"] = added_perms

    super_admin_role = roles_by_code[RoleCode.SUPER_ADMIN]
    existing_sa_codes = {p.code for p in super_admin_role.permissions}
    for code, perm in perms_by_code.items():
        if code not in existing_sa_codes:
            super_admin_role.permissions.append(perm)

    admin_role = roles_by_code[RoleCode.ADMIN]
    existing_admin_codes = {p.code for p in admin_role.permissions}
    for code in ADMIN_PERMISSION_CODES:
        if code not in existing_admin_codes:
            admin_role.permissions.append(perms_by_code[code])

    # 3. Initial Super Admin (only from env vars; never hardcoded)
    settings = get_settings()
    added_admin = 0
    if settings.SEED_SUPER_ADMIN_EMAIL and settings.SEED_SUPER_ADMIN_PASSWORD:
        email = settings.SEED_SUPER_ADMIN_EMAIL.strip().lower()
        existing = session.scalar(select(User).where(User.email == email))
        if existing is None:
            phone = normalize_indian_phone(settings.SEED_SUPER_ADMIN_PHONE or "9876543210")
            admin_user = User(
                role_id=super_admin_role.id,
                full_name="Loundry Wale Super Admin",
                email=email,
                phone=phone,
                password_hash=hash_password(settings.SEED_SUPER_ADMIN_PASSWORD),
                is_active=True,
                email_verified_at=datetime.now(UTC).replace(tzinfo=None),
                referral_code=generate_referral_code("LWSA"),
            )
            session.add(admin_user)
            added_admin = 1
    counts["super_admin_added"] = added_admin

    # 4. Categories
    cats_by_slug: dict[str, ServiceCategory] = {}
    added_cats = 0
    for item in CATEGORIES:
        cat = session.scalar(select(ServiceCategory).where(ServiceCategory.slug == item["slug"]))
        if cat is None:
            cat = ServiceCategory(**item)
            session.add(cat)
            session.flush()
            added_cats += 1
        cats_by_slug[item["slug"]] = cat
    counts["categories_added"] = added_cats

    # 5. Services & configurable INR prices
    added_services = 0
    added_prices = 0
    for svc_data in SERVICES_SEED:
        svc = session.scalar(select(Service).where(Service.slug == svc_data["slug"]))
        if svc is None:
            svc = Service(
                category_id=cats_by_slug[svc_data["category_slug"]].id,
                name=svc_data["name"],
                slug=svc_data["slug"],
                short_description=svc_data["short_description"],
                description=svc_data["description"],
                pricing_unit=svc_data["pricing_unit"],
                min_order_amount=svc_data["min_order_amount"],
                turnaround_hours_standard=svc_data["turnaround_hours_standard"],
                turnaround_hours_express=svc_data["turnaround_hours_express"],
                is_express_available=svc_data["is_express_available"],
                is_featured=svc_data["is_featured"],
                sort_order=svc_data["sort_order"],
            )
            session.add(svc)
            session.flush()
            added_services += 1

        for order_idx, (item_name, unit, price) in enumerate(svc_data["prices"], start=1):
            exists = session.scalar(
                select(ServicePrice).where(
                    ServicePrice.service_id == svc.id,
                    ServicePrice.item_name == item_name,
                )
            )
            if exists is None:
                session.add(
                    ServicePrice(
                        service_id=svc.id,
                        item_name=item_name,
                        unit=unit,
                        unit_price=price,
                        sort_order=order_idx,
                    )
                )
                added_prices += 1
    counts["services_added"] = added_services
    counts["prices_added"] = added_prices

    # 6. Pickup slots (next 14 days)
    today = date.today()
    added_slots = 0
    for offset in range(14):
        slot_date = today + timedelta(days=offset)
        for start_t, end_t in DAILY_SLOT_WINDOWS:
            exists = session.scalar(
                select(PickupSlot).where(
                    PickupSlot.slot_date == slot_date,
                    PickupSlot.start_time == start_t,
                )
            )
            if exists is None:
                session.add(
                    PickupSlot(
                        slot_date=slot_date,
                        start_time=start_t,
                        end_time=end_t,
                        capacity=10,
                        booked_count=0,
                    )
                )
                added_slots += 1
    counts["pickup_slots_added"] = added_slots

    # 7. Serviceable pincodes
    added_areas = 0
    for pincode, area_name, city, state in SERVICE_AREAS_SEED:
        if session.scalar(select(ServiceArea).where(ServiceArea.pincode == pincode)) is None:
            session.add(ServiceArea(pincode=pincode, area_name=area_name, city=city, state=state))
            added_areas += 1
    counts["service_areas_added"] = added_areas

    # 8. Starter coupons
    now_naive = datetime.now(UTC).replace(tzinfo=None)
    coupons_seed = [
        ("WELCOME20", "Flat 20% off your first laundry pickup", DiscountType.PERCENT,
         Decimal("20.00"), Decimal("200.00"), Decimal("299.00"), 1),
        ("SILKCARE15", "15% off Dry Cleaning & Premium Fabric Care", DiscountType.PERCENT,
         Decimal("15.00"), Decimal("300.00"), Decimal("599.00"), 2),
        ("SHOESPA100", "Flat ₹100 off Shoe & Sneaker Spa orders", DiscountType.FIXED,
         Decimal("100.00"), Decimal("100.00"), Decimal("498.00"), 2),
    ]
    added_coupons = 0
    for code, desc, dtype, dval, max_d, min_o, per_u in coupons_seed:
        if session.scalar(select(Coupon).where(Coupon.code == code)) is None:
            session.add(
                Coupon(
                    code=code,
                    description=desc,
                    discount_type=dtype,
                    discount_value=dval,
                    max_discount=max_d,
                    min_order_amount=min_o,
                    valid_from=now_naive - timedelta(days=1),
                    valid_until=now_naive + timedelta(days=365),
                    usage_limit=1000,
                    per_user_limit=per_u,
                )
            )
            added_coupons += 1
    counts["coupons_added"] = added_coupons

    # 9. Application settings
    added_settings = 0
    for key, val, is_public in SETTINGS_SEED:
        if session.scalar(select(ApplicationSetting).where(ApplicationSetting.key == key)) is None:
            session.add(ApplicationSetting(key=key, value=val, is_public=is_public))
            added_settings += 1
    counts["settings_added"] = added_settings

    # 10. FAQs
    added_faqs = 0
    for category, question, answer, order in FAQS_SEED:
        if session.scalar(select(Faq).where(Faq.question == question)) is None:
            session.add(Faq(category=category, question=question, answer=answer, sort_order=order))
            added_faqs += 1
    counts["faqs_added"] = added_faqs

    # 11. Promotional Banner
    added_banners = 0
    banner_title = "Laundry Day? Leave It to Us!"
    if session.scalar(select(Banner).where(Banner.title == banner_title)) is None:
        session.add(
            Banner(
                title=banner_title,
                subtitle="Free doorstep pickup & delivery on orders above ₹499 · 24-Hr Express available",
                cta_text="Schedule Pickup",
                cta_link="/services",
                sort_order=1,
            )
        )
        added_banners = 1
    counts["banners_added"] = added_banners

    return counts


def main() -> None:
    session_factory = get_session_factory()
    with session_factory() as session:
        try:
            counts = seed_all(session)
            session.commit()
        except Exception:
            session.rollback()
            raise
    print("Seed completed:", counts)


if __name__ == "__main__":
    main()
