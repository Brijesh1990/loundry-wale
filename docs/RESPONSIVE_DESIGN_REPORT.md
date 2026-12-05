# Loundry Wale – Responsive Design & QA Report (Phase 2)

_Verified live in Chrome via Chrome DevTools on `http://127.0.0.1:5173/` · Date: 2026-12-05_

## 1. Viewport verification matrix

| Viewport | Device class | Result | Layout & interaction observations |
|----------|--------------|--------|-----------------------------------|
| **320 × 740** | Small mobile | **PASS** | Logo tagline hides cleanly `< 360px`, quick CTA hides `< 640px`, hamburger menu sits cleanly inside the viewport with zero clipping, full-height slide-over drawer opens with all 8 nav links + CTAs + phone footer, clicking a link navigates and closes the drawer. |
| **375 × 812** | Standard mobile | **PASS** | Full brand logo + tagline + hamburger align cleanly on one row. Hero, pincode checker, stacked CTAs, service cards, pricing tables (horizontally scrollable wrapper), forms, and mobile drawer work cleanly with zero overflow. |
| **425 × 812** | Large mobile | **PASS** | Crisp mobile header, single-column hero + service cards, full-height mobile drawer opens/closes smoothly, zero overflow. |
| **768 × 1024** | Tablet | **PASS** | Header displays logo + quick `"Schedule Pickup"` CTA + hamburger cleanly on one row; 2-column grids for Services, Special Offers (`sm:grid-cols-2`), and Why Choose Us render without crowding. |
| **1024 × 768** | Laptop | **PASS** | Compacted desktop nav (`hideTaglineAtLg`, `whitespace-nowrap`, tighter `lg:` spacing) displays Logo + all 8 nav links (single line, zero wrap) + Login + Schedule Pickup with zero clipping. |
| **1440 × 900** | Desktop | **PASS** | Full desktop header with tagline, 12-column hero with floating quality/express badges, 3-column service & offer grids, split Express Laundry banner, 4-column workflow & testimonials, newsletter card, and 4-column footer all align cleanly. |

## 2. Public pages & interactive flows verified

All **13 required public pages** (plus Forgot Password and 404) were loaded and verified with **0 uncaught JS errors**, **0 React warnings**, **0 broken static images**, and **0 DevTools issues**:

- `/` (Home — all 18 required sections verified)
- `/about` (About Us)
- `/services` (Our Services — search, category pills, express toggle)
- `/services/:slug` (Service Details — verified `/services/wash-and-fold` and `/services/dry-cleaning`)
- `/pricing` (Pricing — category filter tabs + INR rate tables)
- `/how-it-works` (How It Works — interactive Framer Motion 6-stage explorer)
- `/offers` (Offers — one-click copy promo codes)
- `/contact` (Contact Us — validated form + Indian phone validation + Pincode checker)
- `/faq` (FAQ — search + category filter + accessible animated accordion)
- `/login` (Login — validated form + show/hide password)
- `/register` (Register — validated Indian phone + strong password strength meter + confirm password + terms)
- `/privacy-policy` (Privacy Policy)
- `/terms` (Terms & Conditions)
- `/forgot-password` & 404 fallback

Interactive checks verified live:
- **Schedule Pickup Modal:** opens smoothly, transitions across booking steps with Framer Motion (`Next` / `Previous`), honestly explains Phase 3–6 MySQL booking scope (no fake booking confirmation), closes cleanly.
- **Pincode Checker:** rejects invalid Indian pincode `012345` inline; submits valid `560102` to `GET /api/v1/public/service-areas/check` and renders an honest status message when the Phase 3 DB endpoint isn't active yet.
- **Form Validation:** empty and invalid Indian mobile numbers (e.g., starting with `1` or `5`) trigger inline accessible `role="alert"` errors on `/contact` and `/register`.
- **Reduced Motion:** `<MotionConfig reducedMotion="user">` wraps Framer Motion globally and `AOS.init` disables scroll animations when `prefers-reduced-motion: reduce` is set.

## 3. Issues caught and resolved during live verification

Live browser QA uncovered 5 concrete issues on the first pass; all 5 were fixed and re-verified as **PASS**:

1. **Mobile header overflow at 320px/375px (`Navbar.jsx`):** Tailwind `inline-flex` inside `Button.jsx` overrode `hidden` in Tailwind 4 cascade order, keeping the quick CTA visible on `< 640px` and pushing the hamburger off-screen. **Fix:** wrapped quick CTA in `<div className="hidden sm:block">` and hid the logo tagline `< 360px`.
2. **Mobile drawer trapped inside `<header>` height (`Navbar.jsx`):** `backdrop-blur-sm` on `<header>` created a containing block for `position: fixed` descendants, collapsing the drawer to 64px. **Fix:** moved the drawer `<AnimatePresence>` outside `<header>` as a sibling in a React fragment.
3. **1024px laptop header clipping (`Navbar.jsx`):** 8 full-padding links + logo tagline + CTAs exceeded 1024px. **Fix:** added `whitespace-nowrap`, `hideTaglineAtLg`, and compact `lg:` padding/font sizes expanding at `xl:`.
4. **Low contrast accent badges on dark navy hero banners (`Badge.jsx`):** `bg-accent/25 text-primary` placed dark navy text over `#123B56`. **Fix:** changed `tone="accent"` to solid `bg-accent text-primary` (> 9.5:1 contrast ratio).
5. **Tablet offer card tightness & Chrome autocomplete hint:** switched Homepage Offers grid to `sm:grid-cols-2 lg:grid-cols-3`, shortened pincode placeholder, and added `autoComplete` attributes on pincode/newsletter inputs.

## 4. Automated verification summary

- **Vitest + React Testing Library:** 22 / 22 passed (`npm test`)
- **Oxlint:** 0 warnings, 0 errors (`npm run lint`)
- **Production build (`vite build`):** succeeded with route-based code splitting across all pages
