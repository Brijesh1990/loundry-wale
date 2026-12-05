/**
 * Public display catalog used strictly as a graceful fallback while Phase 3/5
 * database-backed catalog endpoints are not yet active.
 * Once the backend returns live data from MySQL, API data replaces these entries.
 * Indicative starter rates are admin-configurable and never treated as final order prices.
 */

import heroDoorstepImg from '../assets/images/hero-doorstep.jpg'
import heroLaundryImg from '../assets/images/hero-laundry.jpg'
import aboutFacilityImg from '../assets/images/about-facility.jpg'
import expressDeliveryImg from '../assets/images/express-delivery.jpg'
import washFoldImg from '../assets/images/service-wash-fold.jpg'
import washIronImg from '../assets/images/service-wash-iron.jpg'
import dryCleanImg from '../assets/images/service-dry-clean.jpg'
import steamIronImg from '../assets/images/service-steam-iron.jpg'
import shoeCareImg from '../assets/images/service-shoe-care.jpg'
import homeCareImg from '../assets/images/service-home-care.jpg'

export const BRAND_IMAGES = {
  heroDoorstep: heroDoorstepImg,
  heroLaundry: heroLaundryImg,
  aboutFacility: aboutFacilityImg,
  expressDelivery: expressDeliveryImg,
  washFold: washFoldImg,
  washIron: washIronImg,
  dryClean: dryCleanImg,
  steamIron: steamIronImg,
  shoeCare: shoeCareImg,
  homeCare: homeCareImg,
}

const SLUG_IMAGE_MAP = {
  'wash-and-fold': washFoldImg,
  'wash-and-iron': washIronImg,
  'dry-cleaning': dryCleanImg,
  'steam-ironing': steamIronImg,
  'shoe-cleaning': shoeCareImg,
  'carpet-cleaning': homeCareImg,
  'curtain-cleaning': homeCareImg,
  'premium-fabric-care': dryCleanImg,
}

/** Return uploaded backend image URL if set, else the matching studio brand image. */
export function resolveServiceImage(service) {
  if (service?.image_url) return service.image_url
  return SLUG_IMAGE_MAP[service?.slug] || SLUG_IMAGE_MAP[service?.category_slug] || washFoldImg
}

export const DEFAULT_BUSINESS_INFO = {
  name: 'Loundry Wale',
  tagline: 'Your Laundry, Our Responsibility.',
  promoBarText: 'Free doorstep pickup & delivery on orders above ₹499 · 24-Hr Express available',
  phone: '+91 98765 43210',
  email: 'care@loundrywale.in',
  hours: 'Mon – Sun, 8:00 AM – 9:00 PM IST',
  address: 'HSR Layout Sector 2, Bengaluru, Karnataka 560102',
  cities: ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai'],
}

export const FALLBACK_CATEGORIES = [
  { id: 1, name: 'Wash & Fold', slug: 'wash-and-fold', icon: 'Shirt', description: 'Everyday garments washed hygienically, dried, and neatly folded.' },
  { id: 2, name: 'Wash & Iron', slug: 'wash-and-iron', icon: 'Sparkles', description: 'Deep-cleaned and crisply steam-ironed office & daily wear.' },
  { id: 3, name: 'Dry Cleaning', slug: 'dry-cleaning', icon: 'ShieldCheck', description: 'Gentle hydrocarbon solvent care for silks, suits, and designer wear.' },
  { id: 4, name: 'Steam Ironing', slug: 'steam-ironing', icon: 'Flame', description: 'Wrinkle-free commercial steam pressing safe on delicate weaves.' },
  { id: 5, name: 'Shoe Cleaning', slug: 'shoe-cleaning', icon: 'Footprints', description: 'Deep deodorizing and hand-brush restoration for sneakers & leather.' },
  { id: 6, name: 'Carpet Cleaning', slug: 'carpet-cleaning', icon: 'Layers', description: 'Dust-mite extraction and low-moisture shampooing for home rugs.' },
  { id: 7, name: 'Curtain Cleaning', slug: 'curtain-cleaning', icon: 'Blinds', description: 'Color-safe wash or dry clean with crisp pleat finishing.' },
  { id: 8, name: 'Premium Fabric Care', slug: 'premium-fabric-care', icon: 'Crown', description: 'Bespoke stain treatment & hand-finishing for bridal and heirloom outfits.' },
]

export const FALLBACK_SERVICES = [
  {
    id: 1,
    slug: 'wash-and-fold',
    category_slug: 'wash-and-fold',
    category_name: 'Wash & Fold',
    name: 'Wash & Fold',
    short_description: 'Hygienic separate-load wash with skin-safe detergents, tumbled soft and folded to cupboard-ready stacks.',
    description:
      'Built for busy Indian households and working professionals. Every customer order is washed in an individual drum with RO-purified water, dermatologically gentle detergent, and optional fabric softener—never mixed with another household’s clothes.',
    image_url: washFoldImg,
    pricing_unit: 'per_kg',
    unit_label: 'kg',
    starting_price: 79,
    min_order_amount: 199,
    turnaround_hours_standard: 48,
    turnaround_hours_express: 24,
    is_express_available: true,
    is_featured: true,
    highlights: [
      '100% separate wash per customer — zero mixing',
      'RO-filtered soft water + pH-balanced detergent',
      'Color-sorted wash & low-heat tumble drying',
      'Hygienically folded & sealed in breathable packs',
    ],
    process: [
      'Garment inspection, pocket check & color sorting',
      'Individual drum wash with temperature control',
      'Gentle moisture-sensed drying to protect fibers',
      'Precision folding, quality check & sealed delivery',
    ],
    prices: [
      { id: 101, item_name: 'Regular Wash & Fold', unit: 'kg', unit_price: 79 },
      { id: 102, item_name: 'Woollens & Winterwear', unit: 'kg', unit_price: 119 },
      { id: 103, item_name: 'Bedsheet / Linen Bundle', unit: 'kg', unit_price: 99 },
    ],
  },
  {
    id: 2,
    slug: 'wash-and-iron',
    category_slug: 'wash-and-iron',
    category_name: 'Wash & Iron',
    name: 'Wash & Steam Iron',
    short_description: 'Crisp workwear and everyday clothes washed gently and finished with industrial vacuum steam presses.',
    description:
      'Step out sharp every morning without spending your Sunday over an ironing board. We pre-treat collars and cuffs, wash in soft water, and finish every shirt, trouser, and kurti on temperature-calibrated vacuum steam tables.',
    image_url: washIronImg,
    pricing_unit: 'per_piece',
    unit_label: 'piece',
    starting_price: 25,
    min_order_amount: 199,
    turnaround_hours_standard: 48,
    turnaround_hours_express: 24,
    is_express_available: true,
    is_featured: true,
    highlights: [
      'Collar & cuff stain pre-spotting included',
      'Temperature-controlled industrial steam pressing',
      'Returned on hangers or neatly folded on request',
      '24-hour Express turnaround available',
    ],
    process: [
      'Collar, cuff & underarm pre-treatment',
      'Fabric-safe wash & anti-bacterial rinse',
      'Vacuum-table steam pressing for crisp lines',
      'Hanger or folded packing after final inspection',
    ],
    prices: [
      { id: 201, item_name: 'Shirt / T-Shirt', unit: 'piece', unit_price: 25 },
      { id: 202, item_name: 'Trouser / Jeans', unit: 'piece', unit_price: 35 },
      { id: 203, item_name: 'Kurta / Kurti', unit: 'piece', unit_price: 35 },
      { id: 204, item_name: 'Wash & Iron (By Weight)', unit: 'kg', unit_price: 119 },
    ],
  },
  {
    id: 3,
    slug: 'dry-cleaning',
    category_slug: 'dry-cleaning',
    category_name: 'Dry Cleaning',
    name: 'Eco Dry Cleaning',
    short_description: 'Solvent-based gentle cleaning for Kanjeevaram silks, business suits, blazers, and ethnic couture.',
    description:
      'Delicate fabrics deserve chemistry, not guesswork. Our closed-loop hydrocarbon dry-cleaning machines preserve zari borders, structured suit canvases, and vibrant dyes while lifting oil, food, and makeup stains safely.',
    image_url: dryCleanImg,
    pricing_unit: 'per_piece',
    unit_label: 'piece',
    starting_price: 129,
    min_order_amount: 249,
    turnaround_hours_standard: 72,
    turnaround_hours_express: 24,
    is_express_available: true,
    is_featured: true,
    highlights: [
      'Odorless, fabric-safe hydrocarbon cleaning',
      'Expert spotting for oil, wine, turmeric & ink',
      'Preserves silk sheen, embroidery & zari work',
      'Delivered in protective breathable garment covers',
    ],
    process: [
      'Fiber & embellishment inspection with garment tagging',
      'Targeted pre-spotting by stain specialists',
      'Closed-loop solvent dry clean & gentle conditioning',
      'Hand-steaming, lint removal & protective bagging',
    ],
    prices: [
      { id: 301, item_name: 'Formal Blazer / Jacket', unit: 'piece', unit_price: 249 },
      { id: 302, item_name: '2-Piece Suit', unit: 'piece', unit_price: 349 },
      { id: 303, item_name: 'Silk Saree (Plain / Zari)', unit: 'piece', unit_price: 279 },
      { id: 304, item_name: 'Designer Kurti / Dress', unit: 'piece', unit_price: 149 },
      { id: 305, item_name: 'Silk Shirt / Formal Trouser', unit: 'piece', unit_price: 129 },
    ],
  },
  {
    id: 4,
    slug: 'steam-ironing',
    category_slug: 'steam-ironing',
    category_name: 'Steam Ironing',
    name: 'Steam Ironing',
    short_description: 'Zero-scorch commercial steam pressing that relaxes wrinkles while sanitizing fibers gently.',
    description:
      'Already washed your clothes at home? Hand over the pile for crisp, shine-free steam pressing. Ideal for cotton shirts, linen trousers, pleated sarees, and delicate chiffons that regular flat irons can scorch.',
    image_url: steamIronImg,
    pricing_unit: 'per_piece',
    unit_label: 'piece',
    starting_price: 15,
    min_order_amount: 149,
    turnaround_hours_standard: 24,
    turnaround_hours_express: 12,
    is_express_available: true,
    is_featured: true,
    highlights: [
      'No scorch marks or glossy shine on dark fabrics',
      'High-pressure steam neutralizes odors & germs',
      'Careful pleat setting for sarees & formal wear',
      'Same-day 12-hour express option',
    ],
    process: [
      'Fabric-type sorting (cotton, linen, silk, synthetic)',
      'Calibrated steam press on suction ironing boards',
      'Cooling rack rest so creases stay sharp longer',
      'Neatly packed flat or hung on eco hangers',
    ],
    prices: [
      { id: 401, item_name: 'Shirt / Top', unit: 'piece', unit_price: 15 },
      { id: 402, item_name: 'Trouser / Jeans', unit: 'piece', unit_price: 20 },
      { id: 403, item_name: 'Cotton / Silk Saree', unit: 'piece', unit_price: 49 },
      { id: 404, item_name: 'Blazer / Sherwani', unit: 'piece', unit_price: 69 },
    ],
  },
  {
    id: 5,
    slug: 'shoe-cleaning',
    category_slug: 'shoe-cleaning',
    category_name: 'Shoe Cleaning',
    name: 'Shoe & Sneaker Spa',
    short_description: 'Multi-stage manual detailing, midsole whitening, suede conditioning, and UV deodorizing.',
    description:
      'Monsoon mud, coffee splashes, and yellowed midsoles don’t mean the end of your favorite pair. Our shoe technicians hand-clean mesh, canvas, knit, suede, and full-grain leather using pH-neutral foams and soft horsehair brushes.',
    image_url: shoeCareImg,
    pricing_unit: 'per_pair',
    unit_label: 'pair',
    starting_price: 249,
    min_order_amount: 249,
    turnaround_hours_standard: 72,
    turnaround_hours_express: 36,
    is_express_available: true,
    is_featured: true,
    highlights: [
      '100% hand-brushed detailing — never machine-tumbled',
      'Insole sanitizing & anti-odor UV treatment',
      'Lace wash & leather/suede nourishing finish',
      'Delivered stuffed with shape keepers in dust bags',
    ],
    process: [
      'Material check & dry brushing of loose grit',
      'Deep foam clean of uppers, midsoles, laces & insoles',
      'Controlled air-drying to protect glue & shape',
      'Conditioning, deodorizing & protective polish',
    ],
    prices: [
      { id: 501, item_name: 'Canvas / Sports Sneakers', unit: 'pair', unit_price: 249 },
      { id: 502, item_name: 'Leather Formal / Loafers', unit: 'pair', unit_price: 349 },
      { id: 503, item_name: 'Suede / Nubuck Boots', unit: 'pair', unit_price: 449 },
    ],
  },
  {
    id: 6,
    slug: 'carpet-cleaning',
    category_slug: 'carpet-cleaning',
    category_name: 'Carpet Cleaning',
    name: 'Carpet & Rug Revival',
    short_description: 'Deep vacuum dusting, allergen extraction, and low-moisture shampoo wash for plush rugs.',
    description:
      'Carpets silently trap fine dust, pet dander, and spills. Our multi-pass mechanical dusting and gentle rotary shampoo extraction restore pile softness and vibrant patterns without shrinking backing fibers.',
    image_url: homeCareImg,
    pricing_unit: 'per_sqft',
    unit_label: 'sq ft',
    starting_price: 29,
    min_order_amount: 399,
    turnaround_hours_standard: 96,
    turnaround_hours_express: null,
    is_express_available: false,
    is_featured: true,
    highlights: [
      'Industrial HEPA dust & allergen extraction',
      'Fiber-safe shampoo for wool, jute & synthetic rugs',
      'Pet odor & spill spot neutralization',
      'Flat-bed dehumidified drying prevents warping',
    ],
    process: [
      'High-suction dry dusting from both sides',
      'Spot pre-treatment & gentle rotary foam shampoo',
      'Clean-water extraction rinse',
      'Controlled drying, pile grooming & rolled packing',
    ],
    prices: [
      { id: 601, item_name: 'Synthetic / Tufted Carpet', unit: 'sqft', unit_price: 29 },
      { id: 602, item_name: 'Woollen / Hand-Knotted Rug', unit: 'sqft', unit_price: 45 },
      { id: 603, item_name: 'Shaggy / High-Pile Carpet', unit: 'sqft', unit_price: 39 },
    ],
  },
  {
    id: 7,
    slug: 'curtain-cleaning',
    category_slug: 'curtain-cleaning',
    category_name: 'Curtain Cleaning',
    name: 'Curtain & Drapery Care',
    short_description: 'Dust-free wash or dry clean for sheer, blackout, and lined drapes with crisp pleat finishing.',
    description:
      'Bring back bright, allergen-free windows. We carefully inspect hooks, eyelets, and blackout linings before choosing the safest wet or dry cleaning cycle, then steam-press drapes so they hang effortlessly.',
    image_url: homeCareImg,
    pricing_unit: 'per_piece',
    unit_label: 'panel',
    starting_price: 149,
    min_order_amount: 299,
    turnaround_hours_standard: 72,
    turnaround_hours_express: 48,
    is_express_available: true,
    is_featured: false,
    highlights: [
      'Safe for grommets, eyelets & blackout backing',
      'Removes trapped urban smog & kitchen odor',
      'Zero-shrinkage cycle for linen & cotton panels',
      'Vertical steam finishing for uniform pleats',
    ],
    process: [
      'Hardware check & dust vacuuming',
      'Backing-safe wash or hydrocarbon dry clean',
      'Gentle hang-dry to preserve length',
      'Pleat steam finishing & folded delivery',
    ],
    prices: [
      { id: 701, item_name: 'Window Curtain (Single Panel)', unit: 'piece', unit_price: 149 },
      { id: 702, item_name: 'Door / Full-Length Panel', unit: 'piece', unit_price: 199 },
      { id: 703, item_name: 'Blackout / Lined Heavy Drape', unit: 'piece', unit_price: 279 },
    ],
  },
  {
    id: 8,
    slug: 'premium-fabric-care',
    category_slug: 'premium-fabric-care',
    category_name: 'Premium Fabric Care',
    name: 'Premium & Bridal Couture',
    short_description: 'White-glove individual care for bridal lehengas, sherwanis, cashmere, and heirloom textiles.',
    description:
      'When an outfit carries lifelong memories, standard cleaning isn’t enough. A senior fabric specialist oversees every garment from micro-spotting and bead protection to acid-free tissue folding in keepsake boxes.',
    image_url: dryCleanImg,
    pricing_unit: 'per_piece',
    unit_label: 'piece',
    starting_price: 499,
    min_order_amount: 499,
    turnaround_hours_standard: 120,
    turnaround_hours_express: null,
    is_express_available: false,
    is_featured: false,
    highlights: [
      'Dedicated senior specialist inspection before processing',
      'Protective netting for sequins, zardozi & stonework',
      'pH-neutral silk & cashmere fiber revitalization',
      'Optional archival muslin / tissue storage packing',
    ],
    process: [
      'Detailed photographic intake & embellishment audit',
      'Manual gentle spot removal & delicate solvent cycle',
      'Low-temperature steam finishing on padded forms',
      'Acid-free tissue wrapping in protective garment box',
    ],
    prices: [
      { id: 801, item_name: 'Bridal Lehenga (Heavy Work)', unit: 'piece', unit_price: 1199 },
      { id: 802, item_name: 'Embroidered Sherwani', unit: 'piece', unit_price: 699 },
      { id: 803, item_name: 'Pashmina / Cashmere Shawl', unit: 'piece', unit_price: 499 },
    ],
  },
]

export const FALLBACK_OFFERS = [
  {
    id: 1,
    code: 'WELCOME20',
    title: 'Flat 20% Off Your First Laundry Pickup',
    description: 'Try Loundry Wale doorstep pickup on Wash & Fold, Wash & Iron, or Dry Cleaning.',
    badge: 'New Customer',
    discount_label: '20% OFF',
    min_order_amount: 299,
    max_discount: 200,
    valid_until: 'Admin-configurable launch offer',
    terms: 'Valid once per new customer on orders of ₹299 or more. Discount verified server-side at checkout.',
  },
  {
    id: 2,
    code: 'FREESHIP',
    title: 'Free Doorstep Pickup & Delivery',
    description: 'Zero delivery charges automatically unlocked when your laundry basket crosses ₹499.',
    badge: 'Everyday Value',
    discount_label: '₹0 DELIVERY',
    min_order_amount: 499,
    max_discount: null,
    valid_until: 'Ongoing standard benefit',
    terms: 'Applied automatically by the backend pricing engine on standard orders above ₹499.',
  },
  {
    id: 3,
    code: 'SILKCARE15',
    title: '15% Off Festive & Dry Clean Care',
    description: 'Refresh silk sarees, suits, blazers, and ethnic wear with gentle eco-solvent dry cleaning.',
    badge: 'Dry Clean',
    discount_label: '15% OFF',
    min_order_amount: 599,
    max_discount: 300,
    valid_until: 'Seasonal offer',
    terms: 'Applicable on Dry Cleaning & Premium Fabric Care bookings above ₹599.',
  },
  {
    id: 4,
    code: 'SHOESPA100',
    title: 'Flat ₹100 Off Shoe & Sneaker Spa',
    description: 'Restore two or more pairs of sneakers, formal leather shoes, or suede footwear.',
    badge: 'Footwear',
    discount_label: '₹100 OFF',
    min_order_amount: 498,
    max_discount: 100,
    valid_until: 'Limited period',
    terms: 'Valid on Shoe Cleaning bookings with subtotal ₹498 and above.',
  },
]

export const FALLBACK_TESTIMONIALS = [
  {
    id: 1,
    customer_name: 'Ananya Deshmukh',
    city: 'Bengaluru',
    service: 'Wash & Steam Iron',
    rating: 5,
    comment:
      'Every Monday morning my husband’s office shirts and my linen kurtas come back crisper than new. Pickup riders always arrive within the slot.',
  },
  {
    id: 2,
    customer_name: 'Rohan Kulkarni',
    city: 'Pune',
    service: 'Eco Dry Cleaning',
    rating: 5,
    comment:
      'Trusted them with my wedding bandhgala and my mother’s Kanjeevaram saree. Zero odor, zari intact, and delivered in neat breathable covers.',
  },
  {
    id: 3,
    customer_name: 'Priya Nair',
    city: 'Hyderabad',
    service: '24-Hr Express Laundry',
    rating: 5,
    comment:
      'Booked an Express pickup before a work trip to Delhi. Clothes were picked up at 10 AM and delivered washed, pressed, and packed the next morning.',
  },
  {
    id: 4,
    customer_name: 'Siddharth Verma',
    city: 'Gurugram',
    service: 'Shoe & Sneaker Spa',
    rating: 5,
    comment:
      'Thought my white running shoes were ruined after monsoon rain. They restored the knit mesh and midsoles completely without damaging the sole glue.',
  },
]

export const FALLBACK_FAQS = [
  {
    id: 1,
    category: 'Pickup & Delivery',
    question: 'How does doorstep pickup and delivery work?',
    answer:
      'Choose your services, select a saved address, and pick a 2-hour pickup window. Our verified Loundry Wale executive arrives at your doorstep, tags your laundry bag, and brings it to our facility. Once cleaned and quality-checked, we deliver it back at your doorstep.',
  },
  {
    id: 2,
    category: 'Hygiene & Care',
    question: 'Do you mix my clothes with other customers’ laundry?',
    answer:
      'Never. Every order is processed in its own dedicated machine cycle using RO-filtered water and hygienic, skin-safe detergents. Delicate and dark colors are also separated within your order.',
  },
  {
    id: 3,
    category: 'Turnaround',
    question: 'How fast is Express Laundry compared to Standard delivery?',
    answer:
      'Standard Wash & Fold and Wash & Iron orders are delivered within 48 hours, and Dry Cleaning within 72 hours. With Express Laundry (configurable surcharge), eligible orders are prioritized and returned in 24 hours (12 hours for Steam Ironing).',
  },
  {
    id: 4,
    category: 'Pricing & Payments',
    question: 'Are prices fixed or can I pay Cash on Delivery?',
    answer:
      'All prices are transparently itemized in Indian Rupees (₹) and calculated by our server before you confirm a booking. You can pay online via Razorpay (UPI, cards, net banking) or choose Cash on Delivery when your clothes arrive.',
  },
  {
    id: 5,
    category: 'Orders & Cancellations',
    question: 'Can I reschedule or cancel my pickup?',
    answer:
      'Yes. You can cancel a booking directly from your customer dashboard any time before our pickup executive collects the garments, with zero cancellation fee.',
  },
  {
    id: 6,
    category: 'Hygiene & Care',
    question: 'How do you handle tough stains and delicate ethnic wear?',
    answer:
      'Every garment undergoes a pre-wash inspection at our facility. Our stain technicians apply fabric-specific pre-spotting treatments, and silks, woollens, or embroidered garments are routed to gentle hydrocarbon dry cleaning.',
  },
  {
    id: 7,
    category: 'Pricing & Payments',
    question: 'Is there a minimum order value or delivery charge?',
    answer:
      'Orders above ₹499 qualify for free pickup and delivery. Smaller orders carry a nominal configurable delivery fee shown clearly in your price summary before confirmation.',
  },
  {
    id: 8,
    category: 'Pickup & Delivery',
    question: 'How can I track my laundry order?',
    answer:
      'Once booked, every order gets a live status timeline—from Pickup Assigned and Received at Facility through Washing, Ironing, Quality Check, and Out for Delivery—visible in your dashboard.',
  },
]
