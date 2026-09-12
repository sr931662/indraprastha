
  /* ------------------------------------------------------------------
     Floor plan marketplace — resellable DWG plan sets
     `dim` is the drawing envelope in feet; `rooms` drive the SVG renderer.
     `sampleRoom` is the single room left legible in the locked preview.
     ------------------------------------------------------------------ */
  var LICENSE_TIERS = [
    {
      id: "personal",
      name: "Personal",
      mult: 1,
      blurb: "One build, for your own use.",
      includes: ["Single build on one plot", "PDF + DWG drawing set", "Personal use only", "6 months of updates"],
      excludes: ["Resale or redistribution", "Use in client work"]
    },
    {
      id: "commercial",
      name: "Commercial",
      mult: 2.4,
      blurb: "For one client project.",
      popular: true,
      includes: ["Single client project", "All formats incl. DXF & RVT", "Sell or lease the built asset", "12 months of updates", "Stamped title block"],
      excludes: ["Redistribution as a plan set"]
    },
    {
      id: "extended",
      name: "Extended",
      mult: 5,
      blurb: "Unlimited builds, full modification rights.",
      includes: ["Unlimited builds", "All formats + editable source", "Modify and rebrand", "Lifetime updates", "Priority support"],
      excludes: ["Reselling the plan set itself"]
    }
  ];

  var FLOORING_TYPES = [
    "Vitrified Tile", "Italian Marble", "Engineered Wood", "Kota Stone",
    "Terrazzo", "Anti-skid Ceramic", "Epoxy Screed", "Polished Concrete"
  ];

  var INFRA_TYPES = [
    "Independent Villa", "Apartment Unit", "Duplex", "Row House", "Farmhouse",
    "Office Floor", "Retail Unit", "Warehouse", "Clinic", "School Block", "Mixed-Use Podium"
  ];

  var floorPlans = [
    {
      id: "fp-aranya-courtyard",
      code: "IND-FP-2417",
      name: "Aranya Courtyard Villa",
      category: "Residential",
      infrastructure: "Independent Villa",
      style: "Contemporary",
      builtUpArea: 2450,
      carpetArea: 2080,
      dim: { w: 46, d: 54 },
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      facing: "North-East",
      flooring: ["Kota Stone", "Engineered Wood"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 18500,
      mrp: 24000,
      rating: 4.9,
      reviews: 34,
      sales: 128,
      author: "Ar. Rohan Mehta",
      released: "2026-04-12",
      compliance: ["NBC 2016", "Vastu compliant", "IGBC-ready"],
      featured: true,
      sampleRoom: 3,
      excerpt: "Inward-facing courtyard plan with a shaded verandah spine — the layout behind our Gurugram residence.",
      description:
        "A two-storey courtyard house organised around a central shaded void, with all principal rooms opening inward and a solid, protective street facade. The verandah running along the courtyard doubles as circulation and as the family's most-used room, which removes the need for a separate corridor entirely.",
      rooms: [
        { n: "Living / Dining", a: 420, t: "living" },
        { n: "Courtyard", a: 300, t: "generic" },
        { n: "Kitchen", a: 165, t: "kitchen" },
        { n: "Master Bedroom", a: 240, t: "bed" },
        { n: "Bedroom 02", a: 190, t: "bed" },
        { n: "Bedroom 03", a: 180, t: "bed" },
        { n: "Master Bath", a: 85, t: "bath" },
        { n: "Common Bath", a: 70, t: "bath" },
        { n: "Study", a: 120, t: "office" },
        { n: "Utility", a: 80, t: "utility" }
      ]
    },
    {
      id: "fp-meridian-office",
      code: "IND-FP-3102",
      name: "Meridian Office Floor Plate",
      category: "Commercial",
      infrastructure: "Office Floor",
      style: "Minimal",
      builtUpArea: 12400,
      carpetArea: 10900,
      dim: { w: 132, d: 96 },
      floors: 1,
      bedrooms: 0,
      bathrooms: 4,
      facing: "North",
      flooring: ["Polished Concrete", "Vitrified Tile"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 46000,
      mrp: 58000,
      rating: 4.8,
      reviews: 21,
      sales: 46,
      author: "Er. Kavita Iyer",
      released: "2026-02-28",
      compliance: ["NBC 2016", "IGBC Gold pathway", "Fire NOC ready"],
      featured: true,
      sampleRoom: 5,
      excerpt: "A 12,400 sq.ft. plate on an 8.4 × 7.8 m grid — no workstation more than 12 m from a facade.",
      description:
        "An efficient open-plan office floor plate built on the grid we developed for Meridian Corporate Park. The core is pushed to one edge so the plate reads as a single uninterrupted space, and the depth is held at a level where daylight reaches every workstation.",
      rooms: [
        { n: "Open Workspace", a: 4800, t: "office" },
        { n: "Collaboration Zone", a: 1200, t: "meeting" },
        { n: "Board Room", a: 620, t: "meeting" },
        { n: "Meeting Room 01", a: 320, t: "meeting" },
        { n: "Meeting Room 02", a: 320, t: "meeting" },
        { n: "Reception", a: 540, t: "living" },
        { n: "Pantry", a: 420, t: "kitchen" },
        { n: "Server / IT", a: 260, t: "storage" },
        { n: "Washrooms", a: 480, t: "bath" },
        { n: "Core / Lifts", a: 640, t: "generic" }
      ]
    },
    {
      id: "fp-kalindi-duplex",
      code: "IND-FP-1884",
      name: "Kalindi Terrace Duplex",
      category: "Residential",
      infrastructure: "Duplex",
      style: "Contemporary",
      builtUpArea: 1980,
      carpetArea: 1690,
      dim: { w: 34, d: 52 },
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      facing: "South-East",
      flooring: ["Engineered Wood", "Kota Stone"],
      formats: ["DWG", "DXF", "PDF"],
      price: 14500,
      mrp: 18000,
      rating: 4.7,
      reviews: 28,
      sales: 96,
      author: "Ar. Ananya Sharma",
      released: "2026-03-19",
      compliance: ["NBC 2016", "Hill-slope adapted"],
      featured: false,
      sampleRoom: 2,
      excerpt: "Stepped duplex for sloping sites — every unit gets a private terrace and an uninterrupted view.",
      description:
        "Drawn for hillside plots where cutting a flat platform is prohibitively expensive. The section steps with the contour so the roof of the lower tier becomes the terrace of the upper, and the external stepped street replaces an internal corridor.",
      rooms: [
        { n: "Living", a: 330, t: "living" },
        { n: "Dining", a: 190, t: "dining" },
        { n: "Kitchen", a: 145, t: "kitchen" },
        { n: "Master Bedroom", a: 215, t: "bed" },
        { n: "Bedroom 02", a: 165, t: "bed" },
        { n: "Terrace", a: 240, t: "generic" },
        { n: "Bath 01", a: 65, t: "bath" },
        { n: "Bath 02", a: 60, t: "bath" },
        { n: "Store", a: 70, t: "storage" }
      ]
    },
    {
      id: "fp-sattva-warehouse",
      code: "IND-FP-4420",
      name: "Sattva Warehouse Shell",
      category: "Industrial",
      infrastructure: "Warehouse",
      style: "Industrial",
      builtUpArea: 24000,
      carpetArea: 23100,
      dim: { w: 200, d: 120 },
      floors: 1,
      bedrooms: 0,
      bathrooms: 2,
      facing: "East",
      flooring: ["Epoxy Screed", "Polished Concrete"],
      formats: ["DWG", "DXF", "PDF"],
      price: 38000,
      mrp: 45000,
      rating: 4.9,
      reviews: 12,
      sales: 31,
      author: "Er. Vikram Nair",
      released: "2025-11-08",
      compliance: ["NBC 2016", "Factories Act layout", "Fire NOC ready"],
      featured: false,
      sampleRoom: 4,
      excerpt: "32 m clear-span PEB shed with a vibration-isolated machine bay and north-light monitors.",
      description:
        "A pre-engineered steel warehouse and light-manufacturing shell with a 32 m clear span, north-light roof monitors that cut daytime lighting load, and a structurally isolated bay for vibration-sensitive equipment.",
      rooms: [
        { n: "Production Floor", a: 12800, t: "generic" },
        { n: "CNC / Machine Bay", a: 3600, t: "storage" },
        { n: "Raw Material Store", a: 2400, t: "storage" },
        { n: "Finished Goods", a: 2200, t: "storage" },
        { n: "QC Laboratory", a: 900, t: "office" },
        { n: "Admin Block", a: 1100, t: "office" },
        { n: "Amenities", a: 620, t: "bath" },
        { n: "Loading Dock", a: 1400, t: "generic" }
      ]
    },
    {
      id: "fp-vidya-classroom",
      code: "IND-FP-2760",
      name: "Vidya Classroom Block",
      category: "Institutional",
      infrastructure: "School Block",
      style: "Traditional",
      builtUpArea: 8600,
      carpetArea: 7400,
      dim: { w: 148, d: 62 },
      floors: 3,
      bedrooms: 0,
      bathrooms: 6,
      facing: "North",
      flooring: ["Kota Stone", "Anti-skid Ceramic"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 32000,
      mrp: 40000,
      rating: 5,
      reviews: 17,
      sales: 54,
      author: "Ar. Rohan Mehta",
      released: "2026-01-22",
      compliance: ["NBC 2016", "CBSE norms", "Barrier-free access"],
      featured: true,
      sampleRoom: 0,
      excerpt: "Passive-cooled classrooms holding under 30°C in a Jaipur June — no air conditioning.",
      description:
        "The academic block layout from our Jaipur project: classrooms on the north edge with clerestory glazing, all circulation pushed to a double-height western verandah that acts as a thermal buffer behind a self-shading stone jaali.",
      rooms: [
        { n: "Classroom 01", a: 640, t: "office" },
        { n: "Classroom 02", a: 640, t: "office" },
        { n: "Classroom 03", a: 640, t: "office" },
        { n: "Classroom 04", a: 640, t: "office" },
        { n: "Science Lab", a: 880, t: "office" },
        { n: "Library", a: 920, t: "meeting" },
        { n: "Verandah", a: 1480, t: "generic" },
        { n: "Staff Room", a: 420, t: "meeting" },
        { n: "Washrooms", a: 520, t: "bath" },
        { n: "Stair / Services", a: 380, t: "generic" }
      ]
    },
    {
      id: "fp-prakriti-cottage",
      code: "IND-FP-1290",
      name: "Prakriti Hillside Cottage",
      category: "Residential",
      infrastructure: "Farmhouse",
      style: "Minimal",
      builtUpArea: 1450,
      carpetArea: 1240,
      dim: { w: 38, d: 42 },
      floors: 1,
      bedrooms: 2,
      bathrooms: 2,
      facing: "South",
      flooring: ["Kota Stone", "Engineered Wood"],
      formats: ["DWG", "PDF"],
      price: 9500,
      mrp: 12500,
      rating: 4.6,
      reviews: 41,
      sales: 187,
      author: "Ar. Ananya Sharma",
      released: "2026-05-06",
      compliance: ["NBC 2016", "Seismic Zone IV"],
      featured: false,
      sampleRoom: 1,
      excerpt: "A compact two-bedroom retreat with a deep south verandah and a wood-burning core.",
      description:
        "A single-storey cottage for hill plots, planned around a central hearth with a deep south-facing verandah that collects winter sun and shades the glazing through summer. Deliberately small, with generous ceiling height.",
      rooms: [
        { n: "Living / Hearth", a: 340, t: "living" },
        { n: "Verandah", a: 250, t: "generic" },
        { n: "Kitchen", a: 130, t: "kitchen" },
        { n: "Master Bedroom", a: 195, t: "bed" },
        { n: "Bedroom 02", a: 150, t: "bed" },
        { n: "Bath 01", a: 60, t: "bath" },
        { n: "Bath 02", a: 55, t: "bath" },
        { n: "Store", a: 60, t: "storage" }
      ]
    },
    {
      id: "fp-nilgiri-retail",
      code: "IND-FP-0860",
      name: "Nilgiri Retail Unit",
      category: "Commercial",
      infrastructure: "Retail Unit",
      style: "Contemporary",
      builtUpArea: 860,
      carpetArea: 760,
      dim: { w: 22, d: 40 },
      floors: 1,
      bedrooms: 0,
      bathrooms: 1,
      facing: "West",
      flooring: ["Vitrified Tile", "Polished Concrete"],
      formats: ["DWG", "DXF", "PDF"],
      price: 6500,
      mrp: 8500,
      rating: 4.5,
      reviews: 52,
      sales: 214,
      author: "Er. Priya Deshmukh",
      released: "2026-06-14",
      compliance: ["NBC 2016", "Shop & Establishment norms"],
      featured: false,
      sampleRoom: 0,
      excerpt: "Colonnade-facing shop unit with mezzanine provision — the module from our Chandigarh arcade.",
      description:
        "A repeatable neighbourhood retail module designed to open onto a shaded colonnade rather than an internal mall corridor, so the unit carries its own street frontage and no common-area cooling load.",
      rooms: [
        { n: "Retail Floor", a: 480, t: "retail" },
        { n: "Display Front", a: 120, t: "retail" },
        { n: "Back Store", a: 110, t: "storage" },
        { n: "Staff / WC", a: 50, t: "bath" }
      ]
    },
    {
      id: "fp-anantara-3bhk",
      code: "IND-FP-1920",
      name: "Anantara 3BHK Apartment",
      category: "Residential",
      infrastructure: "Apartment Unit",
      style: "Contemporary",
      builtUpArea: 1920,
      carpetArea: 1610,
      dim: { w: 44, d: 46 },
      floors: 1,
      bedrooms: 3,
      bathrooms: 3,
      facing: "North-West",
      flooring: ["Vitrified Tile", "Engineered Wood"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 12500,
      mrp: 16000,
      rating: 4.8,
      reviews: 63,
      sales: 241,
      author: "Ar. Sameer Qureshi",
      released: "2026-04-30",
      compliance: ["NBC 2016", "RERA carpet definition", "Vastu compliant"],
      featured: true,
      sampleRoom: 4,
      excerpt: "Dual-aspect 3BHK with 2.1 m deep balconies that are actually usable, not drying racks.",
      description:
        "A dual-aspect apartment unit planned so that living and master bedroom both hold a corner. Balconies are recessed rather than projecting, at a depth that takes a table and two chairs.",
      rooms: [
        { n: "Living / Dining", a: 420, t: "living" },
        { n: "Kitchen", a: 150, t: "kitchen" },
        { n: "Master Bedroom", a: 230, t: "bed" },
        { n: "Bedroom 02", a: 175, t: "bed" },
        { n: "Bedroom 03", a: 160, t: "bed" },
        { n: "Balcony", a: 180, t: "generic" },
        { n: "Master Bath", a: 75, t: "bath" },
        { n: "Bath 02", a: 60, t: "bath" },
        { n: "Utility", a: 70, t: "utility" }
      ]
    },
    {
      id: "fp-aurum-clinic",
      code: "IND-FP-3410",
      name: "Aurum Diagnostic Suite",
      category: "Institutional",
      infrastructure: "Clinic",
      style: "Minimal",
      builtUpArea: 3400,
      carpetArea: 2900,
      dim: { w: 66, d: 54 },
      floors: 1,
      bedrooms: 0,
      bathrooms: 3,
      facing: "East",
      flooring: ["Anti-skid Ceramic", "Vitrified Tile"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 26500,
      mrp: 33000,
      rating: 4.9,
      reviews: 15,
      sales: 38,
      author: "Er. Kavita Iyer",
      released: "2026-02-11",
      compliance: ["NBC 2016", "NABH layout norms", "Barrier-free access"],
      featured: false,
      sampleRoom: 2,
      excerpt: "Three separated circulation routes — public, clinical and sterile — that never cross.",
      description:
        "A diagnostic and outpatient suite where the circulation diagram was drawn before the rooms. Public, clinical-staff and sterile-supply routes are fully separated and meet only at controlled thresholds.",
      rooms: [
        { n: "Waiting / Reception", a: 620, t: "living" },
        { n: "Consulting 01", a: 180, t: "office" },
        { n: "Consulting 02", a: 180, t: "office" },
        { n: "Imaging Room", a: 420, t: "storage" },
        { n: "Pathology Lab", a: 380, t: "office" },
        { n: "Sample Collection", a: 160, t: "office" },
        { n: "Sterile Store", a: 190, t: "storage" },
        { n: "Staff Room", a: 210, t: "meeting" },
        { n: "Washrooms", a: 240, t: "bath" }
      ]
    },
    {
      id: "fp-baugh-rowhouse",
      code: "IND-FP-1680",
      name: "Baugh Row House",
      category: "Residential",
      infrastructure: "Row House",
      style: "Traditional",
      builtUpArea: 1680,
      carpetArea: 1420,
      dim: { w: 26, d: 62 },
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      facing: "North",
      flooring: ["Terrazzo", "Kota Stone"],
      formats: ["DWG", "DXF", "PDF"],
      price: 11500,
      mrp: 15000,
      rating: 4.7,
      reviews: 36,
      sales: 143,
      author: "Ar. Rohan Mehta",
      released: "2026-03-02",
      compliance: ["NBC 2016", "Vastu compliant"],
      featured: false,
      sampleRoom: 0,
      excerpt: "Narrow-frontage row house with a rear light court that keeps the middle of the plan daylit.",
      description:
        "Designed for 26-foot frontages where the party walls are blind on both sides. A rear light court and a top-lit stair keep daylight in the centre of a deep plan without borrowing from the neighbours.",
      rooms: [
        { n: "Living", a: 290, t: "living" },
        { n: "Dining", a: 175, t: "dining" },
        { n: "Kitchen", a: 135, t: "kitchen" },
        { n: "Light Court", a: 120, t: "generic" },
        { n: "Master Bedroom", a: 200, t: "bed" },
        { n: "Bedroom 02", a: 155, t: "bed" },
        { n: "Bath 01", a: 62, t: "bath" },
        { n: "Bath 02", a: 55, t: "bath" },
        { n: "Utility", a: 65, t: "utility" }
      ]
    },
    {
      id: "fp-skyline-studio",
      code: "IND-FP-0640",
      name: "Skyline Studio Compact",
      category: "Residential",
      infrastructure: "Apartment Unit",
      style: "Minimal",
      builtUpArea: 640,
      carpetArea: 545,
      dim: { w: 24, d: 28 },
      floors: 1,
      bedrooms: 1,
      bathrooms: 1,
      facing: "South-West",
      flooring: ["Vitrified Tile"],
      formats: ["DWG", "PDF"],
      price: 4500,
      mrp: 6000,
      rating: 4.4,
      reviews: 78,
      sales: 312,
      author: "Er. Priya Deshmukh",
      released: "2026-06-28",
      compliance: ["NBC 2016", "RERA carpet definition"],
      featured: false,
      sampleRoom: 0,
      excerpt: "A 640 sq.ft. studio that still separates sleeping from living, without a corridor.",
      description:
        "A compact studio unit for rental stock. The service wall is consolidated on one side so the remaining space stays a single flexible volume, with a half-height storage spine separating the sleeping alcove.",
      rooms: [
        { n: "Living / Sleeping", a: 290, t: "living" },
        { n: "Kitchenette", a: 95, t: "kitchen" },
        { n: "Bathroom", a: 55, t: "bath" },
        { n: "Balcony", a: 70, t: "generic" }
      ]
    },
    {
      id: "fp-ivory-podium",
      code: "IND-FP-5800",
      name: "Ivory Mixed-Use Podium",
      category: "Mixed-Use",
      infrastructure: "Mixed-Use Podium",
      style: "Contemporary",
      builtUpArea: 15800,
      carpetArea: 13600,
      dim: { w: 158, d: 104 },
      floors: 2,
      bedrooms: 0,
      bathrooms: 8,
      facing: "North-East",
      flooring: ["Italian Marble", "Polished Concrete", "Vitrified Tile"],
      formats: ["DWG", "DXF", "PDF", "RVT"],
      price: 48000,
      mrp: 62000,
      rating: 4.8,
      reviews: 9,
      sales: 22,
      author: "Er. Kavita Iyer",
      released: "2025-12-15",
      compliance: ["NBC 2016", "IGBC Gold pathway", "Fire NOC ready", "Barrier-free access"],
      featured: true,
      sampleRoom: 6,
      excerpt: "Retail podium with an office deck above and a naturally ventilated central atrium.",
      description:
        "A two-level mixed-use podium: retail at grade addressing the street, office suites on the deck above, and a full-height planted atrium that handles smoke extraction and removes the need for a separate pressurisation shaft.",
      rooms: [
        { n: "Retail Unit 01", a: 1450, t: "retail" },
        { n: "Retail Unit 02", a: 1250, t: "retail" },
        { n: "Retail Unit 03", a: 1100, t: "retail" },
        { n: "Atrium", a: 1800, t: "generic" },
        { n: "Food Court", a: 2100, t: "dining" },
        { n: "Office Suite A", a: 1600, t: "office" },
        { n: "Office Suite B", a: 1400, t: "office" },
        { n: "Service Core", a: 900, t: "generic" },
        { n: "Washrooms", a: 760, t: "bath" },
        { n: "Back of House", a: 640, t: "storage" }
      ]
    }
  ];

  function planPrice(plan, tierId) {
    var tier = LICENSE_TIERS.filter(function (t) { return t.id === tierId; })[0] || LICENSE_TIERS[0];
    return Math.round(plan.price * tier.mult);
  }

  function formatINR(v) {
    if (v >= 10000000) return "₹" + (v / 10000000).toFixed(2).replace(/\.00$/, "") + " Cr";
    if (v >= 100000) return "₹" + (v / 100000).toFixed(2).replace(/\.00$/, "") + " L";
    return "₹" + v.toLocaleString("en-IN");
  }

  /* Purchases are simulated and kept in localStorage so an unlocked plan
     survives a reload during a demo. No payment data is involved. */
  var OWNED_KEY = "ind_owned_plans_v1";

  function ownedPlans() {
    try {
      return JSON.parse(localStorage.getItem(OWNED_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function isOwned(planId) {
    return !!ownedPlans()[planId];
  }

  function grantPlan(planId, tierId, buyer) {
    var all = ownedPlans();
    all[planId] = {
      tier: tierId,
      buyer: buyer || "Demo User",
      licenseId: "IND-LIC-" + Date.now().toString(36).toUpperCase().slice(-6),
      purchasedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(all));
    } catch (e) { /* private mode — unlock lasts for this page only */ }
    return all[planId];
  }

  function revokeAllPlans() {
    try {
      localStorage.removeItem(OWNED_KEY);
    } catch (e) { /* nothing to clear */ }
  }
