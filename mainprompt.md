# LOUNDRY WALE – COMPLETE FULL-STACK DEVELOPMENT ROADMAP

## MASTER PROJECT INSTRUCTIONS

Act as a Senior Full-Stack Developer, Python Architect, React Developer, UI/UX Designer, Database Engineer, Security Engineer, QA Engineer, and DevOps Engineer.

Build a complete, professional, production-oriented laundry booking and management platform named **Loundry Wale**.

Use a vibe coding development approach: plan, generate, inspect, implement, test, debug, and improve each module incrementally.

### Mandatory development rules

1. Never generate the entire application in one step.
2. Follow the development phases in the exact order.
3. Inspect the existing project before modifying files.
4. Never overwrite working code unnecessarily.
5. Write clean, reusable, modular, documented code.
6. Implement actual backend API integration, not fake frontend interactions.
7. Every form must have proper validation.
8. Every CRUD operation must connect to MySQL.
9. Every protected route must implement authorization.
10. Test each module before starting the next phase.
11. Never expose passwords, API keys, or database credentials.
12. Never claim deployment or testing succeeded without verifying it.
13. Maintain a DEVELOPMENT_STATUS.md file.
14. Maintain API_DOCUMENTATION.md and README.md.
15. Use Indian Rupees (₹) for pricing and India-oriented address and phone number validation.

### Brand identity

Website name: Loundry Wale

Suggested tagline:
"Your Laundry, Our Responsibility."

Design identity:
- Primary: Deep navy blue #123B56
- Secondary: Fresh aqua #19B6A4
- Accent: Warm yellow #FFCA66
- Background: #F7FAFC
- Text: #172B3A
- White cards with subtle shadows
- Rounded modern UI
- Premium typography
- Consistent iconography

Create a professional laundry-related logo with a clean typography system.

---

# PHASE 0 – PROJECT PLANNING AND REQUIREMENTS

Before coding, prepare a complete technical specification.

Tasks:

1. Understand the laundry booking business workflow.
2. Define all user roles.
3. Define frontend pages.
4. Define backend modules.
5. Define database entities.
6. Define API endpoints.
7. Define security architecture.
8. Define deployment architecture.
9. Define testing strategy.
10. Prepare a development roadmap.

### User roles

- Super Admin
- Admin
- Customer
- Delivery Staff
- Laundry Operator

### Main modules

Customer:
- Registration and login
- Profile management
- Address management
- Service browsing
- Price calculator
- Laundry booking
- Pickup scheduling
- Order tracking
- Online payments
- Coupons
- Order history
- Reviews
- Support tickets

Admin:
- Dashboard
- Customer management
- Staff management
- Service management
- Category management
- Dynamic pricing
- Order management
- Pickup assignment
- Delivery assignment
- Payment management
- Coupon management
- Reports
- Analytics
- Website settings

Delivery staff:
- Staff login
- Assigned orders
- Pickup management
- Delivery management
- Customer contact information
- Status updates
- Delivery history

Laundry operator:
- Incoming orders
- Garment inspection
- Processing queue
- Washing status
- Dry cleaning status
- Ironing status
- Quality check
- Ready-for-delivery status

Deliverables:
- REQUIREMENTS.md
- SYSTEM_ARCHITECTURE.md
- DATABASE_DESIGN.md
- API_DESIGN.md
- DEVELOPMENT_ROADMAP.md

Do not start implementation until the architecture is documented.

---

# PHASE 1 – PROJECT INITIALIZATION AND FOLDER STRUCTURE

Create a monorepo structure:

loundry-wale/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   ├── forms/
│   │   │   └── ui/
│   │   ├── pages/
│   │   │   ├── public/
│   │   │   ├── customer/
│   │   │   ├── admin/
│   │   │   ├── staff/
│   │   │   └── operator/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── utils/
│   │   └── styles/
│   ├── .env.example
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middleware/
│   │   ├── dependencies/
│   │   ├── utils/
│   │   └── main.py
│   ├── alembic/
│   ├── tests/
│   ├── requirements.txt
│   ├── alembic.ini
│   └── .env.example
│
├── docs/
├── .gitignore
├── README.md
└── DEVELOPMENT_STATUS.md

### Frontend dependencies

Install:
- react
- react-dom
- vite
- react-router-dom
- axios
- tailwindcss
- @tailwindcss/vite
- aos
- framer-motion
- react-hook-form
- recharts
- lucide-react
- react-hot-toast

### Backend dependencies

Install:
- fastapi
- uvicorn[standard]
- sqlalchemy
- pymysql
- alembic
- pydantic
- pydantic-settings
- python-jose[cryptography] or an actively maintained JWT implementation
- argon2-cffi
- email-validator
- python-multipart
- pytest
- httpx
- pytest-cov

Use compatible, maintained dependency versions and lock the final tested versions.

Deliverables:
- Working React/Vite project
- Working FastAPI project
- Dependency files
- Environment examples
- Initial health endpoint

---

# PHASE 2 – PROFESSIONAL RESPONSIVE FRONTEND

Build a visually impressive website for Loundry Wale.

Design inspiration:
- Premium Indian laundry service platforms
- Modern SaaS interfaces
- Clean and spacious layouts
- High-quality laundry photography
- Attractive service cards
- Responsive mobile-first layouts

### Public website pages

1. Home
2. About Us
3. Our Services
4. Service Details
5. Pricing
6. How It Works
7. Offers
8. Contact Us
9. FAQ
10. Login
11. Register
12. Privacy Policy
13. Terms and Conditions

### Homepage sections

1. Promotional top bar.
2. Responsive navigation.
3. Brand logo and menu.
4. Hero section with premium laundry image.
5. Headline: "Laundry Day? Leave It to Us!"
6. Schedule Pickup CTA.
7. View Services CTA.
8. Service availability/pincode checker.
9. Popular laundry services.
10. How our service works.
11. Why choose Loundry Wale?
12. Express laundry section.
13. Special offers.
14. Customer testimonials.
15. Frequently asked questions.
16. Newsletter section.
17. Contact information.
18. Professional footer.

### Animation requirements

Use AOS:
- fade-up
- fade-right
- fade-left
- zoom-in
- flip-up

Use Framer Motion for:
- Page transitions
- Interactive service cards
- Mobile navigation
- Modal animations
- Button interactions
- Booking step transitions

Use subtle hover effects, smooth transitions, and loading skeletons.

Do not overuse animation. Respect prefers-reduced-motion.

### Responsive requirements

Test:
- 320px mobile
- 375px mobile
- 425px mobile
- 768px tablet
- 1024px laptop
- 1440px desktop

All pages must have working mobile navigation.

Deliverables:
- Fully responsive public website
- Reusable components
- Attractive UI
- Functional navigation
- Responsive design report

At this phase, connect only the public content to backend APIs when available. Do not use hardcoded fake booking success.

---

# PHASE 3 – DATABASE DESIGN AND MYSQL INTEGRATION

Use MySQL 8+ and SQLAlchemy 2.x.

Design normalized database tables.

### Required tables

1. users
2. roles
3. permissions
4. role_permissions
5. user_addresses
6. service_categories
7. services
8. service_prices
9. pickup_slots
10. bookings
11. booking_items
12. orders
13. order_status_history
14. staff_profiles
15. order_assignments
16. payments
17. payment_events
18. coupons
19. coupon_usages
20. reviews
21. support_tickets
22. notifications
23. audit_logs
24. application_settings

### Database requirements

- Primary keys
- Foreign keys
- Unique constraints
- Proper indexes
- Created and updated timestamps
- Decimal data types for money
- Appropriate relationships
- Soft deletion where necessary
- Transaction management
- Database connection pooling

Use SQLAlchemy 2.x declarative models.

Use Alembic migrations.

Create database initialization and migration commands.

Never store passwords in plain text.

Never store payment card information.

Create initial seed data for:
- Laundry services
- Dry cleaning
- Ironing
- Shoe cleaning
- Carpet cleaning
- Curtain cleaning

Create configurable prices in INR.

Do not assume prices from the reference website. All prices must be configurable by administrators.

Deliverables:
- SQLAlchemy models
- Database migrations
- Seed script
- Database documentation
- Verified MySQL connection

---

# PHASE 4 – AUTHENTICATION AND AUTHORIZATION

Implement secure authentication using FastAPI.

### Features

1. Customer registration
2. Customer login
3. Admin login
4. Staff login
5. Logout
6. Forgot password
7. Password reset
8. User profile
9. Change password
10. Protected routes
11. Role-based access control

### Security requirements

- Argon2 password hashing
- JWT access tokens
- Refresh token rotation
- Secure token storage
- Token expiry
- Refresh token revocation
- Login validation
- Password strength validation
- Rate limiting
- Account status validation
- CORS restrictions

Prefer secure HttpOnly cookies for browser refresh tokens, with appropriate SameSite and Secure settings, CSRF protection, and an appropriate access-token strategy.

Create roles:
- super_admin
- admin
- customer
- delivery_staff
- laundry_operator

Implement authorization on the backend, not just frontend route hiding.

Create reusable authentication dependencies.

Frontend:
- Login form
- Registration form
- Forgot password
- Reset password
- Protected routes
- Role-based dashboard redirects
- Session expiration handling

Test authentication using automated tests.

Deliverables:
- Working registration
- Working login
- Secure authentication
- Role-based permissions
- Authentication tests

---

# PHASE 5 – SERVICE MANAGEMENT AND PRICE CALCULATOR

Implement actual service management.

### Service categories

- Wash & Fold
- Wash & Iron
- Dry Cleaning
- Steam Ironing
- Shoe Cleaning
- Carpet Cleaning
- Curtain Cleaning
- Premium Fabric Care

### Service management

Admin can:
- Add service
- Edit service
- Delete/deactivate service
- Upload service image
- Update description
- Set pricing
- Configure minimum order
- Configure delivery duration
- Configure availability

### Customer pricing calculator

Allow customers to:

1. Select a service.
2. Select a garment category.
3. Enter garment quantity or weight.
4. Select express or standard service.
5. Apply available coupon.
6. Calculate the estimated price.
7. View a transparent price breakdown.

Example:

Service: Wash & Iron
Quantity: 5 shirts
Unit price: ₹25
Subtotal: ₹125
Express surcharge: ₹0
Discount: ₹0
Tax: Configurable
Total: Calculated by backend

All price calculations must happen on the backend using authoritative database prices.

Never trust prices submitted by the browser.

Deliverables:
- Service APIs
- Admin CRUD
- Dynamic price calculator
- Frontend service pages
- Automated pricing tests

---

# PHASE 6 – COMPLETE LAUNDRY BOOKING SYSTEM

This is the most important customer module.

Create a multi-step booking experience.

### Booking steps

Step 1: Select Services
- Choose laundry services
- Select garments
- Enter quantity or weight
- Add special instructions

Step 2: Pickup Address
- Select saved address
- Add new address
- Validate pincode
- Check service availability

Step 3: Pickup Scheduling
- Select date
- Select available pickup slot
- Check slot capacity
- Prevent double booking

Step 4: Delivery Preferences
- Standard delivery
- Express delivery
- Display estimated turnaround

Step 5: Price Summary
- Service subtotal
- Applicable taxes
- Discounts
- Delivery charges
- Final total

Step 6: Confirmation
- Create booking
- Generate unique booking number
- Show booking confirmation
- Send notification

### Backend requirements

- Validate all booking information
- Verify available service
- Validate pickup slot capacity
- Calculate prices server-side
- Save booking and items transactionally
- Prevent duplicate submissions using idempotency
- Create order status history
- Return booking confirmation

### Customer dashboard

Show:
- Total bookings
- Active orders
- Completed orders
- Pending payments
- Recent bookings
- Upcoming pickup
- Quick booking button

Deliverables:
- Complete booking workflow
- My bookings
- Booking details
- Cancellation rules
- Booking confirmation

---

# PHASE 7 – ORDER MANAGEMENT AND LIVE TRACKING

Implement a complete order processing workflow.

### Order statuses

1. Booking Confirmed
2. Pickup Assigned
3. Picked Up
4. Received at Facility
5. Inspection in Progress
6. Washing
7. Drying
8. Ironing
9. Quality Check
10. Ready for Delivery
11. Out for Delivery
12. Delivered
13. Cancelled

Enforce valid status transitions in the backend.

### Admin functionality

- View all orders
- Search orders
- Filter orders
- Assign delivery staff
- Assign laundry operators
- Change processing status
- View order history
- View payment status

### Customer functionality

- Track order
- View order timeline
- View pickup information
- View delivery estimate
- View order items
- View invoices

### Staff functionality

- View assigned orders
- Accept assignment
- Update pickup status
- Update delivery status
- Add internal notes

Every status update must create an audit/history record.

Use polling initially for tracking. WebSockets can be added for real-time updates if the deployment architecture supports them.

Deliverables:
- Working order management
- Staff assignment
- Order tracking timeline
- Status history
- Tracking APIs

---

# PHASE 8 – PAYMENT GATEWAY AND COUPONS

Integrate Razorpay using test mode first.

### Payment features

- Cash on Delivery
- Online payment
- Payment order creation
- Payment verification
- Payment success
- Payment failure
- Payment history
- Refund workflow

### Security

- Never trust frontend payment success.
- Verify payment signatures on backend.
- Validate webhook signatures.
- Handle duplicate webhooks idempotently.
- Store gateway references and transaction status.
- Never store sensitive card details.

### Coupon management

Admin can:
- Create coupon
- Set discount percentage
- Set fixed discount
- Configure expiry
- Configure minimum order
- Set usage limits
- Enable/disable coupon

Customer can:
- Apply coupon
- View discount
- Remove coupon

Deliverables:
- Razorpay test integration
- Payment APIs
- Coupon APIs
- Payment history
- Payment verification tests

Do not enable production payments until the merchant account and production credentials have been configured and verified.

---

# PHASE 9 – ADMIN AND STAFF DASHBOARDS

Create a premium admin dashboard.

### Admin sidebar

- Overview
- Customers
- Services
- Categories
- Pricing
- Bookings
- Orders
- Staff
- Pickup Management
- Delivery Management
- Payments
- Coupons
- Reviews
- Support Tickets
- Reports
- Settings
- Logout

### Dashboard analytics

Use Recharts.

Display:
- Total revenue
- Total customers
- Total bookings
- Active orders
- Completed orders
- Pending orders
- Monthly revenue chart
- Weekly booking chart
- Service popularity
- Order status distribution
- Recent activities

All analytics must come from actual database queries.

### Staff dashboard

- Assigned pickups
- Assigned deliveries
- Pending tasks
- Completed tasks
- Customer details
- Task history

### Laundry operator dashboard

- New orders
- Processing orders
- Washing queue
- Ironing queue
- Quality inspection
- Ready orders

Use responsive tables, filters, pagination, charts, cards, and clear status badges.

Deliverables:
- Admin dashboard
- Staff dashboard
- Operator dashboard
- Working CRUD modules
- Database-driven analytics

---

# PHASE 10 – ADDITIONAL BUSINESS FEATURES

Implement:

1. Customer reviews and ratings
2. Support ticket management
3. Notification system
4. Email notifications
5. Invoice generation
6. Order search
7. Customer profile
8. Address management
9. Referral codes
10. Promotional banners
11. Service availability by pincode
12. Business settings
13. Terms and policies

Use SMTP or a transactional email provider configured through environment variables.

Notifications should be generated from actual application events.

Deliverables:
- Working customer support
- Notifications
- Invoice generation
- Reviews
- Business settings

---

# PHASE 11 – BACKEND TESTING AND FRONTEND TESTING

Act as a professional QA engineer.

### Backend tests

Use pytest.

Test:
- Registration
- Login
- Password hashing
- JWT verification
- RBAC
- Service CRUD
- Pricing
- Booking
- Slot availability
- Order status transitions
- Staff assignment
- Coupons
- Payments
- Validation errors

Use a separate test database.

### Frontend tests

Use Vitest and React Testing Library.

Test:
- Navigation
- Form validation
- Login
- Registration
- Booking workflow
- Price calculator
- Dashboard rendering
- Protected routes
- API error handling

### End-to-end testing

Use Playwright.

Test these complete workflows:

1. Customer registration.
2. Customer login.
3. Service selection.
4. Price calculation.
5. Booking creation.
6. Admin login.
7. Admin order assignment.
8. Operator processing.
9. Delivery staff status update.
10. Customer order tracking.
11. Payment verification in test mode.

### Additional QA

- Responsive testing
- Browser console errors
- Accessibility checks
- Performance checks
- Broken links
- Form validation
- API error handling
- Database consistency
- Security checks

Fix all critical and high-priority bugs before deployment.

Create TESTING_REPORT.md.

---

# PHASE 12 – SECURITY AND PRODUCTION OPTIMIZATION

Review the complete application.

### Backend security

- Strict CORS configuration
- Secure headers
- Request validation
- Rate limiting
- SQL injection protection
- Secure authentication
- Password hashing
- Authorization checks
- Sensitive data protection
- Audit logging
- Secure error responses

### Frontend optimization

- Lazy loading
- Route-based code splitting
- Optimized images
- Production build
- Reusable components
- Loading states
- Error boundaries
- SEO metadata
- Accessibility

### Performance

- Database indexes
- Efficient queries
- Pagination
- API response optimization
- Image compression
- Cache suitable public content
- Avoid unnecessary API calls

Generate:
- SECURITY_AUDIT.md
- PERFORMANCE_REPORT.md
- PRODUCTION_CHECKLIST.md

---

# PHASE 13 – GITHUB INTEGRATION

Prepare a professional GitHub repository.

Repository name:

loundry-wale

Tasks:

1. Initialize Git.
2. Create .gitignore.
3. Exclude .env files.
4. Exclude virtual environments.
5. Exclude node_modules.
6. Exclude Python cache.
7. Add README.md.
8. Add project documentation.
9. Commit frontend.
10. Commit backend.
11. Push to GitHub.

Suggested commit sequence:

- Initial project architecture
- Frontend initialization
- Public website implementation
- Backend architecture
- Database integration
- Authentication
- Service management
- Booking system
- Order tracking
- Payment integration
- Admin dashboard
- Testing and optimization
- Deployment configuration

Never commit API keys, passwords, private keys, database URLs, or production secrets.

---

# PHASE 14 – BACKEND DEPLOYMENT ON RENDER

Deploy FastAPI backend.

Tasks:

1. Push complete source to GitHub.
2. Create a Render Web Service.
3. Connect the GitHub repository.
4. Set backend root directory to backend.
5. Configure Python runtime.
6. Configure build command.
7. Configure start command.
8. Add production environment variables.
9. Configure MySQL connection.
10. Configure CORS.
11. Deploy.
12. Check health endpoint.
13. Check API documentation.
14. Test database connection.
15. Test authentication.
16. Test CRUD APIs.

Suggested build command:

pip install -r requirements.txt

Suggested start command:

uvicorn app.main:app --host 0.0.0.0 --port $PORT

Create:

GET /health

The health endpoint should verify application health and report database availability without exposing credentials.

Use a managed cloud MySQL provider with SSL/TLS support and backups. Do not assume Render's local filesystem is persistent.

---

# PHASE 15 – FRONTEND DEPLOYMENT ON VERCEL

Deploy React/Vite frontend.

Tasks:

1. Connect GitHub.
2. Import loundry-wale repository.
3. Select frontend as root directory.
4. Configure Vite build command.
5. Configure output directory as dist.
6. Add frontend environment variables.
7. Configure SPA route rewrites.
8. Deploy.
9. Test website.
10. Test all routes.
11. Test backend API connectivity.
12. Test mobile layout.
13. Test authentication.
14. Test booking.

Create the Vercel configuration required for React Router SPA routing.

Never put private backend credentials in VITE_ environment variables.

---

# PHASE 16 – ENVIRONMENT VARIABLE CONFIGURATION

Create:

frontend/.env.example

VITE_API_BASE_URL=https://your-backend-domain/api/v1
VITE_APP_NAME=Loundry Wale
VITE_RAZORPAY_KEY_ID=your_public_test_key

backend/.env.example

APP_NAME=Loundry Wale
APP_ENV=production
SECRET_KEY=replace_with_secure_random_secret
DATABASE_URL=mysql+pymysql://USER:PASSWORD@HOST:3306/DATABASE
JWT_SECRET_KEY=replace_with_separate_secure_secret
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=15
JWT_REFRESH_TOKEN_EXPIRE_DAYS=7
FRONTEND_URL=https://your-frontend-domain.vercel.app
CORS_ORIGINS=https://your-frontend-domain.vercel.app
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
SMTP_HOST=your_smtp_host
SMTP_PORT=587
SMTP_USERNAME=your_email
SMTP_PASSWORD=your_email_password

These are examples only.

Read all settings through Pydantic Settings.

Validate mandatory production environment variables during application startup.

Use separate development and production credentials.

Use secure random secrets generated outside the application.

Never commit actual credentials to GitHub.

---

# PHASE 17 – FINAL PRODUCTION ACCEPTANCE TEST

Before declaring the project complete, verify the following.

### Frontend

- [ ] Homepage works.
- [ ] All public pages work.
- [ ] Mobile navigation works.
- [ ] Animations work.
- [ ] Forms validate.
- [ ] Customer dashboard works.
- [ ] Admin dashboard works.
- [ ] Staff dashboard works.
- [ ] Booking workflow works.
- [ ] Order tracking works.
- [ ] No broken links.
- [ ] No major console errors.

### Backend

- [ ] FastAPI deployed.
- [ ] MySQL connected.
- [ ] Alembic migrations applied.
- [ ] Authentication works.
- [ ] RBAC works.
- [ ] CRUD operations work.
- [ ] Booking APIs work.
- [ ] Order APIs work.
- [ ] Payment verification works in test mode.
- [ ] API validation works.
- [ ] Security checks pass.

### Deployment

- [ ] GitHub repository updated.
- [ ] Vercel frontend live.
- [ ] Render backend live.
- [ ] Environment variables configured.
- [ ] CORS working.
- [ ] HTTPS working.
- [ ] Database backups configured.
- [ ] Health endpoint working.
- [ ] Production logs reviewed.

### Final deliverables

1. Complete source code.
2. GitHub repository URL.
3. Live frontend URL.
4. Live backend URL.
5. Swagger documentation URL.
6. Database schema.
7. Environment variable documentation.
8. Admin setup instructions.
9. Customer usage instructions.
10. Deployment guide.
11. Testing report.
12. Security report.

IMPORTANT:

Never report a task as completed until you have actually implemented, tested, and verified it.

If any external account, API credential, payment gateway, domain, or deployment permission is missing, explain exactly what the user must configure.

Build a genuine working business application, not a static demonstration.

END OF MASTER PROJECT SPECIFICATION.