const Category = require('../models/Category');

const DEFAULT_CATEGORIES = [
  {
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    description: 'Residential, deep cleaning, move-in/move-out, and sanitization services.',
    subcategories: ['Deep Cleaning', 'Regular Housekeeping', 'Carpet & Upholstery', 'Window Cleaning', 'Post-Construction Cleaning'],
    sortOrder: 1,
  },
  {
    name: 'Plumbing',
    slug: 'plumbing',
    description: 'Pipe repair, leak detection, fixture installation, and drainage solutions.',
    subcategories: ['Leak Repair', 'Drain Cleaning', 'Water Heater Service', 'Pipe Installation', 'Bathroom Remodeling'],
    sortOrder: 2,
  },
  {
    name: 'Electrical Services',
    slug: 'electrical-services',
    description: 'Wiring, panel upgrades, lighting installation, and electrical troubleshooting.',
    subcategories: ['Wiring & Rewiring', 'Lighting Installation', 'Circuit Breaker & Panel', 'Smart Home Setup', 'EV Charger Installation'],
    sortOrder: 3,
  },
  {
    name: 'Carpentry',
    slug: 'carpentry',
    description: 'Custom woodwork, furniture assembly, cabinetry, and structural repairs.',
    subcategories: ['Custom Cabinetry', 'Furniture Repair', 'Door & Trim Installation', 'Deck & Patio Woodwork', 'Shelving & Storage'],
    sortOrder: 4,
  },
  {
    name: 'Painting',
    slug: 'painting',
    description: 'Interior and exterior painting, drywall finishing, and specialty coatings.',
    subcategories: ['Interior Painting', 'Exterior Painting', 'Cabinet Refinishing', 'Wallpaper Installation', 'Drywall Patching'],
    sortOrder: 5,
  },
  {
    name: 'Appliance Repair',
    slug: 'appliance-repair',
    description: 'Diagnostics and repair for kitchen, laundry, and HVAC home appliances.',
    subcategories: ['Refrigerator & Freezer', 'Washer & Dryer', 'Oven & Range', 'Dishwasher', 'HVAC Maintenance'],
    sortOrder: 6,
  },
  {
    name: 'Beauty and Wellness',
    slug: 'beauty-and-wellness',
    description: 'Personal styling, grooming, therapeutic massage, and fitness coaching.',
    subcategories: ['Hair Styling', 'Makeup Artistry', 'Massage Therapy', 'Skincare & Esthetics', 'Personal Training'],
    sortOrder: 7,
  },
  {
    name: 'Photography',
    slug: 'photography',
    description: 'Portrait, commercial, event, architectural, and product photography.',
    subcategories: ['Event Photography', 'Portrait & Headshots', 'Real Estate & Architecture', 'Product Photography', 'Video Production'],
    sortOrder: 8,
  },
  {
    name: 'Event Services',
    slug: 'event-services',
    description: 'Event planning, catering coordination, AV setup, and floral design.',
    subcategories: ['Event Planning', 'Catering & Bartending', 'Audio & Lighting', 'Floral & Decor', 'Entertainment & DJ'],
    sortOrder: 9,
  },
  {
    name: 'IT Support',
    slug: 'it-support',
    description: 'Network setup, workstation troubleshooting, cybersecurity, and cloud support.',
    subcategories: ['Home & Office Networking', 'Hardware Repair', 'Software Troubleshooting', 'Data Recovery', 'Cybersecurity Audit'],
    sortOrder: 10,
  },
  {
    name: 'Other Services',
    slug: 'other-services',
    description: 'Specialized professional, consulting, and custom local services.',
    subcategories: ['Landscaping & Lawn Care', 'Moving & Hauling', 'Pest Control', 'Handyman General', 'Custom Professional Services'],
    sortOrder: 11,
  },
];

async function seedDefaultCategories() {
  const existingCount = await Category.countDocuments();
  if (existingCount > 0) {
    return;
  }
  await Category.insertMany(DEFAULT_CATEGORIES);
  console.log(`[seed] Seeded ${DEFAULT_CATEGORIES.length} default service categories.`);
}

module.exports = { DEFAULT_CATEGORIES, seedDefaultCategories };
