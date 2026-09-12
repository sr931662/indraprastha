/**
 * Catalogue data — the collections the FastAPI service will own.
 *
 * Imported ONLY by the mock API adapter, which itself is dynamically imported.
 * That keeps ~170 KB of demo content out of every page bundle, and out of the
 * critical path entirely once VITE_USE_MOCKS is off.
 */
import type {
  BlogPost,
  CompletedProject,
  FloorPlan,
  Job,
  Service,
  TurnkeyProject,
} from "../types";

export const services: Service[] = [
  {
    "id": "architecture",
    "name": "Architecture",
    "icon": "compass",
    "tagline": "Concept to construction drawings",
    "summary": "Design-led architecture that resolves site, climate, brief and budget into buildings people want to spend time in.",
    "points": [
      "Concept & schematic design",
      "Design development",
      "Working drawings",
      "Statutory approvals"
    ],
    "hero": "https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1200&q=80",
    "overview": "Our architecture practice works from first principles. Every project starts with an interrogation of the site — orientation, prevailing wind, neighbouring mass, access and drainage — before a single line is drawn. We then test the brief against buildable geometry and a realistic budget, so the design that reaches you has already survived its hardest questions.",
    "solves": [
      "Briefs that outgrow their budget halfway through design",
      "Drawings that look beautiful but cannot be built economically",
      "Approval delays caused by non-compliant early design decisions",
      "Disconnect between the architect's intent and the site team's execution"
    ],
    "process": [
      {
        "title": "Site & brief study",
        "desc": "Measured survey, climate analysis, statutory envelope and a written brief signed off by all stakeholders."
      },
      {
        "title": "Concept design",
        "desc": "Two to three distinct massing options with indicative costs, presented as models and sketches."
      },
      {
        "title": "Design development",
        "desc": "The selected option resolved through plans, sections, materials and service coordination."
      },
      {
        "title": "Documentation",
        "desc": "Tender-grade drawing sets, schedules and specifications ready for procurement."
      },
      {
        "title": "Construction support",
        "desc": "Site visits, RFI responses and shop-drawing review through to handover."
      }
    ],
    "deliverables": [
      "Site analysis and feasibility report",
      "Concept design pack with 3D massing",
      "GFC drawing set (architectural)",
      "Material and finish schedules",
      "Statutory approval drawings",
      "Site coordination through construction"
    ],
    "faqs": [
      {
        "q": "Do you take on small residential projects?",
        "a": "Yes. We work on private residences from roughly 3,000 sq.ft. upward, and treat them with the same documentation rigour as our institutional work."
      },
      {
        "q": "How long does the design stage take?",
        "a": "For a private residence, expect 10–14 weeks from brief to GFC drawings. Larger commercial or institutional projects typically run 18–26 weeks."
      },
      {
        "q": "Can you work with our existing contractor?",
        "a": "Absolutely. We regularly provide design and construction supervision on projects where the client has already appointed a builder."
      }
    ],
    "projects": [
      "aranya-residence",
      "vidya-bhavan",
      "chandni-haveli"
    ]
  },
  {
    "id": "civil-engineering",
    "name": "Civil Engineering",
    "icon": "helmet",
    "tagline": "Engineering that carries the design",
    "summary": "Structural, geotechnical and services engineering delivered by an in-house team that sits beside the architects, not down the corridor.",
    "points": [
      "Structural design & analysis",
      "Soil investigation",
      "Services coordination",
      "Peer review"
    ],
    "hero": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
    "overview": "Engineering is where ambitious architecture either becomes buildable or becomes expensive. Our civil and structural engineers are involved from concept stage, which means slab depths, column grids and service routes are agreed while they are still cheap to change. We design in RCC, structural steel and composite systems, and we size for the actual soil report — not a conservative assumption that quietly adds 15% to your material cost.",
    "solves": [
      "Structural redesign forced by late-stage architectural changes",
      "Over-engineered foundations from generic soil assumptions",
      "Clashes between structure, plumbing and HVAC discovered on site",
      "Existing structures with unknown load capacity"
    ],
    "process": [
      {
        "title": "Geotechnical investigation",
        "desc": "Boreholes, SPT and lab testing to establish safe bearing capacity and settlement behaviour."
      },
      {
        "title": "Structural scheme",
        "desc": "Grid, framing system and foundation type selected against cost, speed and site constraints."
      },
      {
        "title": "Analysis & design",
        "desc": "Full 3D analysis with load combinations per IS codes, seismic and wind checks documented."
      },
      {
        "title": "Detailing",
        "desc": "Bar bending schedules, connection details and construction sequencing notes."
      },
      {
        "title": "Site verification",
        "desc": "Reinforcement checks, pour approvals and as-built structural records."
      }
    ],
    "deliverables": [
      "Geotechnical investigation report",
      "Structural analysis model and calculations",
      "GFC structural drawings and BBS",
      "Services coordination drawings",
      "Third-party peer review reports",
      "Structural stability certificate"
    ],
    "faqs": [
      {
        "q": "Which codes do you design to?",
        "a": "Indian Standard codes as the base — IS 456, IS 800, IS 1893 and IS 875 — with reference to relevant international practice where a client requires it."
      },
      {
        "q": "Do you provide structural audits of existing buildings?",
        "a": "Yes. We carry out non-destructive testing, core sampling and load assessment, and issue a repair or retrofit strategy."
      },
      {
        "q": "Can you peer-review another engineer's design?",
        "a": "We do this regularly for lenders and institutional clients, and issue an independent report with findings ranked by severity."
      }
    ],
    "projects": [
      "meridian-corporate-park",
      "sattva-precision",
      "aurum-medical"
    ]
  },
  {
    "id": "structural-planning",
    "name": "Structural Planning",
    "icon": "layers",
    "tagline": "The grid decisions that set your cost",
    "summary": "Early-stage structural strategy — column grids, framing systems and foundation logic chosen before the design hardens.",
    "points": [
      "Grid optimisation",
      "Framing system studies",
      "Foundation strategy",
      "Cost-per-sqft modelling"
    ],
    "hero": "https://images.unsplash.com/photo-1487017159836-4e23ece2e4cf?auto=format&fit=crop&w=1200&q=80",
    "overview": "Roughly 60% of a building's structural cost is committed in the first three weeks of design. Structural planning is a short, high-leverage engagement where we test grid spacings, slab systems and foundation types against your programme and budget, and hand you a defensible recommendation before the architecture is locked.",
    "solves": [
      "Column grids inherited from a plan that never considered basement parking efficiency",
      "Slab systems chosen by habit rather than by span and loading",
      "Foundation costs discovered only after the soil report arrives",
      "No baseline against which to judge a contractor's rate"
    ],
    "process": [
      {
        "title": "Constraint mapping",
        "desc": "Programme, spans, parking counts and statutory setbacks assembled into one sheet."
      },
      {
        "title": "Option studies",
        "desc": "Three framing strategies modelled with indicative steel and concrete quantities."
      },
      {
        "title": "Cost comparison",
        "desc": "Quantities converted to a per-sq.ft. structural cost using current market rates."
      },
      {
        "title": "Recommendation",
        "desc": "A written strategy with the selected grid, system and foundation type."
      }
    ],
    "deliverables": [
      "Grid and framing option study",
      "Preliminary quantity take-off",
      "Structural cost-per-sq.ft. benchmark",
      "Foundation strategy note",
      "Basement and parking efficiency analysis"
    ],
    "faqs": [
      {
        "q": "Is this useful if we already have an architect?",
        "a": "That is exactly when it is most useful — it gives your architect hard constraints to design within, before the plan is fixed."
      },
      {
        "q": "How long does a structural planning study take?",
        "a": "Typically three to four weeks for a mid-sized development."
      }
    ],
    "projects": [
      "meridian-corporate-park",
      "terraces-kalindi"
    ]
  },
  {
    "id": "construction",
    "name": "Construction",
    "icon": "crane",
    "tagline": "Built by the people who drew it",
    "summary": "Full construction delivery with our own site management, verified vendors and a quality regime documented at every pour.",
    "points": [
      "Site management",
      "Vendor & labour control",
      "Quality assurance",
      "Safety compliance"
    ],
    "hero": "https://images.unsplash.com/photo-1590674899484-d5640e854abe?auto=format&fit=crop&w=1200&q=80",
    "overview": "We build what we design. That single fact removes the most common failure point in Indian construction — the gap between drawing and execution. Our site teams are staffed with engineers who attended the design reviews, materials are procured against specified brands rather than 'equivalent', and every structural pour is signed off against a checklist before concrete is ordered.",
    "solves": [
      "Specification substitution discovered after handover",
      "Schedule slippage with no early warning to the client",
      "Unsafe sites and uninsured labour exposure",
      "Cost escalation claims that arrive without documentation"
    ],
    "process": [
      {
        "title": "Pre-construction",
        "desc": "Method statements, site layout, labour plan and procurement schedule locked before mobilisation."
      },
      {
        "title": "Mobilisation",
        "desc": "Site establishment, safety induction and survey setting-out."
      },
      {
        "title": "Structure",
        "desc": "Foundations through to roof with checklist-gated pours and cube testing."
      },
      {
        "title": "Finishes & services",
        "desc": "MEP first fix, waterproofing, finishes and joinery under a sequenced programme."
      },
      {
        "title": "Snagging & handover",
        "desc": "Joint snag list, testing and commissioning, O&M manuals and as-built drawings."
      }
    ],
    "deliverables": [
      "Detailed construction programme",
      "Weekly progress reports with photographs",
      "Material test certificates and cube results",
      "Safety and compliance records",
      "As-built drawings and O&M manuals",
      "Defect liability cover"
    ],
    "faqs": [
      {
        "q": "What is your defect liability period?",
        "a": "Twelve months from handover as standard, extendable to twenty-four for structural and waterproofing works."
      },
      {
        "q": "How are cost variations handled?",
        "a": "Every variation is quoted, approved in writing and reflected in the running account bill before the work proceeds."
      },
      {
        "q": "Do you take on construction-only contracts?",
        "a": "Yes, provided we are permitted to review the existing design set before we price the work."
      }
    ],
    "projects": [
      "terraces-kalindi",
      "nilgiri-arcade",
      "sattva-precision"
    ]
  },
  {
    "id": "turnkey-development",
    "name": "Turn-Key Development",
    "icon": "building",
    "tagline": "One contract, one accountable party",
    "summary": "Land to keys: feasibility, design, approvals, construction, finishing and handover under a single agreement.",
    "points": [
      "Feasibility & land study",
      "Approvals management",
      "Design & build",
      "Handover with warranty"
    ],
    "hero": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "overview": "Turn-key is our answer to fragmented accountability. Instead of coordinating an architect, a structural consultant, a contractor and three vendors, you sign one contract with a fixed scope, a fixed programme and a single point of responsibility. We carry the coordination risk; you review progress against an agreed schedule.",
    "solves": [
      "Blame shifting between consultants and contractors",
      "Approval timelines nobody owns",
      "Budget that only becomes real after the design is complete",
      "Clients without the bandwidth to run a project daily"
    ],
    "process": [
      {
        "title": "Feasibility",
        "desc": "Land due diligence, statutory envelope, yield study and an indicative development budget."
      },
      {
        "title": "Design freeze",
        "desc": "Architecture, structure and services documented and priced as one package."
      },
      {
        "title": "Approvals",
        "desc": "Sanction drawings, NOCs and utility connections tracked to completion."
      },
      {
        "title": "Execution",
        "desc": "Construction under our own site management against the agreed programme."
      },
      {
        "title": "Handover",
        "desc": "Testing, commissioning, documentation and warranty activation."
      }
    ],
    "deliverables": [
      "Feasibility and yield report",
      "Fixed-scope development agreement",
      "Single integrated programme",
      "Monthly cost and progress dashboard",
      "Complete approval file",
      "Handover kit with warranties"
    ],
    "faqs": [
      {
        "q": "Is the price genuinely fixed?",
        "a": "Yes, against a frozen scope. Changes you request are quoted as variations; changes we cause are absorbed by us."
      },
      {
        "q": "Can I appoint my own architect within a turn-key contract?",
        "a": "We can work with a client-nominated design partner, though the programme guarantee is adjusted to reflect the shared control."
      }
    ],
    "projects": [
      "aranya-residence",
      "terraces-kalindi",
      "nilgiri-arcade"
    ]
  },
  {
    "id": "project-management",
    "name": "Project Management",
    "icon": "target",
    "tagline": "Your interests, represented on site",
    "summary": "Independent PMC services — cost, programme, quality and contract administration on projects built by others.",
    "points": [
      "Cost control",
      "Programme monitoring",
      "Quality audits",
      "Contract administration"
    ],
    "hero": "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1200&q=80",
    "overview": "When you have already appointed a contractor, our project management team represents your side of the table. We verify quantities before they are certified, audit quality against specification, track the critical path weekly and administer the contract so that claims are resolved on evidence rather than volume.",
    "solves": [
      "Running account bills certified without independent verification",
      "Programmes that only report delay after it has happened",
      "Quality issues raised too late to correct economically",
      "Contract disputes escalating for want of documentation"
    ],
    "process": [
      {
        "title": "Baseline",
        "desc": "Contract review, programme baseline and cost plan established and agreed."
      },
      {
        "title": "Monitoring",
        "desc": "Weekly site inspection, progress measurement and early-warning reporting."
      },
      {
        "title": "Certification",
        "desc": "Quantity verification and payment recommendation against actual work in place."
      },
      {
        "title": "Close-out",
        "desc": "Final account settlement, snag closure and documentation handover."
      }
    ],
    "deliverables": [
      "Baseline programme and cost plan",
      "Weekly progress and risk reports",
      "Independent quantity certification",
      "Quality audit reports",
      "Final account and close-out file"
    ],
    "faqs": [
      {
        "q": "Do you manage projects you did not design?",
        "a": "Frequently. Roughly a third of our PMC portfolio is on schemes designed by other practices."
      },
      {
        "q": "How is PMC fee structured?",
        "a": "Usually a percentage of certified construction value, with a floor for smaller projects."
      }
    ],
    "projects": [
      "meridian-corporate-park",
      "aurum-medical"
    ]
  },
  {
    "id": "consultancy",
    "name": "Consultancy",
    "icon": "lightbulb",
    "tagline": "Answers before commitment",
    "summary": "Feasibility studies, technical due diligence, structural audits and expert opinion for owners, lenders and buyers.",
    "points": [
      "Feasibility studies",
      "Technical due diligence",
      "Structural audits",
      "Expert opinion"
    ],
    "hero": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80",
    "overview": "Some of the most valuable work we do produces no building at all. Consultancy engagements answer the question that precedes investment: is this site worth developing, is this building safe, is this price defensible, is this contractor's claim valid.",
    "solves": [
      "Land purchases made without understanding buildable yield",
      "Acquisitions of buildings with undisclosed structural issues",
      "Lending decisions without independent technical assessment",
      "Disputes requiring a credible technical opinion"
    ],
    "process": [
      {
        "title": "Scope agreement",
        "desc": "The question to be answered, the evidence required and the report format, agreed in writing."
      },
      {
        "title": "Investigation",
        "desc": "Site inspection, testing, document review and stakeholder interviews as the scope requires."
      },
      {
        "title": "Analysis",
        "desc": "Findings assessed against codes, market data and comparable evidence."
      },
      {
        "title": "Report",
        "desc": "A written opinion with findings, risks ranked by severity and a clear recommendation."
      }
    ],
    "deliverables": [
      "Feasibility and yield study",
      "Technical due diligence report",
      "Structural condition audit",
      "Repair and retrofit strategy",
      "Independent expert opinion"
    ],
    "faqs": [
      {
        "q": "How quickly can a due diligence report be delivered?",
        "a": "Typically ten to fifteen working days from site access, depending on the testing required."
      },
      {
        "q": "Do you provide opinions for arbitration?",
        "a": "Yes, our senior engineers act as technical experts in arbitration and litigation."
      }
    ],
    "projects": [
      "chandni-haveli",
      "sattva-precision"
    ]
  },
  {
    "id": "renovation",
    "name": "Renovation & Restoration",
    "icon": "recycle",
    "tagline": "Working with what already stands",
    "summary": "Adaptive reuse, heritage restoration and structural retrofit for buildings worth keeping.",
    "points": [
      "Condition assessment",
      "Structural retrofit",
      "Heritage restoration",
      "Adaptive reuse"
    ],
    "hero": "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80",
    "overview": "The greenest building is the one that already exists. Our renovation practice covers everything from seismic retrofit of 1970s frames to the restoration of lime-plastered heritage facades, always beginning with a condition survey that establishes what can be kept and what genuinely must go.",
    "solves": [
      "Older buildings that no longer meet current seismic code",
      "Heritage fabric damaged by inappropriate cement repairs",
      "Buildings whose original use has become obsolete",
      "Renovation budgets set before anyone opened up the structure"
    ],
    "process": [
      {
        "title": "Condition survey",
        "desc": "Measured drawings, material sampling and non-destructive testing of the existing fabric."
      },
      {
        "title": "Strategy",
        "desc": "What is retained, what is repaired and what is replaced, with cost attached to each."
      },
      {
        "title": "Design",
        "desc": "New interventions detailed to be legible against the original fabric."
      },
      {
        "title": "Execution",
        "desc": "Phased works with specialist trades and continuous structural monitoring."
      }
    ],
    "deliverables": [
      "Existing condition and measured drawing set",
      "Material analysis report",
      "Retrofit and repair specification",
      "Phased construction programme",
      "Conservation method statements"
    ],
    "faqs": [
      {
        "q": "Do you work on listed heritage structures?",
        "a": "Yes, including projects requiring approval from state heritage committees."
      },
      {
        "q": "Can a building be occupied during renovation?",
        "a": "Often, with phased works and temporary propping. We assess this during the condition survey."
      }
    ],
    "projects": [
      "chandni-haveli",
      "aurum-medical"
    ]
  },
  {
    "id": "interior-design",
    "name": "Interior Design",
    "icon": "ruler",
    "tagline": "The building, finished properly",
    "summary": "Interiors designed as a continuation of the architecture — detailed, specified and delivered with the same discipline.",
    "points": [
      "Space planning",
      "Joinery detailing",
      "Material & lighting",
      "FF&E procurement"
    ],
    "hero": "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
    "overview": "Interiors are not a decorative layer applied after handover. We design them alongside the architecture so that service routes, ceiling heights and daylight are resolved once. Our detailing packs are made for fabricators, with joinery sections at 1:5 and a specification that names products rather than describing them.",
    "solves": [
      "Interiors that fight the building's structure and services",
      "Fit-out costs discovered only at tender",
      "Joinery built to interpretation instead of drawing",
      "Lighting designed after the ceiling was closed"
    ],
    "process": [
      {
        "title": "Brief & mood",
        "desc": "Use patterns, storage audit and material direction agreed with the client."
      },
      {
        "title": "Space planning",
        "desc": "Layouts tested against circulation, daylight and furniture reality."
      },
      {
        "title": "Detailing",
        "desc": "Joinery, ceiling, flooring and lighting drawings at fabrication scale."
      },
      {
        "title": "Delivery",
        "desc": "Vendor selection, sample approvals, site supervision and styling on completion."
      }
    ],
    "deliverables": [
      "Space plan and furniture layout",
      "Material and finish boards",
      "Joinery and detail drawing set",
      "Lighting layout and specification",
      "FF&E schedule with budget"
    ],
    "faqs": [
      {
        "q": "Do you handle procurement?",
        "a": "We can procure on your behalf at trade rates, or hand you the specification to purchase directly."
      },
      {
        "q": "Can you do interiors only?",
        "a": "Yes, in buildings designed by others, provided we can survey the existing services."
      }
    ],
    "projects": [
      "aranya-residence",
      "terraces-kalindi",
      "nilgiri-arcade"
    ]
  }
];

export const completedProjects: CompletedProject[] = [
  {
    "id": "aranya-residence",
    "name": "Aranya Residence",
    "client": "Private client",
    "location": "Sector 15, Gurugram",
    "city": "Gurugram",
    "type": "Residential",
    "year": 2024,
    "area": "8,400 sq.ft.",
    "duration": "22 months",
    "servicesUsed": [
      "Architecture",
      "Civil Engineering",
      "Interior Design",
      "Turn-Key Development"
    ],
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A courtyard house for a three-generation family, organised around a shaded central void that cools the plan without mechanical help.",
    "overview": "Aranya is a private residence for a family of seven spanning three generations, on a 500 sq.yd. corner plot in old Gurugram. The brief asked for privacy from two busy street edges, independent zones for each generation, and a shared heart that everyone would actually use. Our answer was an inward-facing courtyard plan: solid to the street, entirely glazed to the centre.",
    "challenge": "The plot sits at the junction of two roads carrying constant traffic, with west exposure on the longer edge — the hardest orientation in the Delhi NCR climate. A conventional street-facing layout would have delivered either constant noise or permanently drawn curtains. The family also required that the ground floor remain fully accessible for grandparents, without the house reading as institutional.",
    "approach": "We rotated the entire plan inward. A 22-foot-square courtyard, planted with a single frangipani and lined with a shallow reflecting pool, became the organising void. Every principal room opens onto it. The street facades are treated as protective envelopes — a perforated brick jaali on the west, and a solid stone plinth on the north — while the courtyard elevations are full-height glazed and shaded by a 1.8 m cantilevered chajja.",
    "architecture": "Materials were kept to three: locally fired brick laid in a stack bond jaali, Kota stone flooring in a honed finish, and Burma teak for all joinery and shading louvres. The jaali is not decorative — its 40% porosity was tuned through physical mock-ups to admit western light in winter and block it after 2 pm in summer. Circulation runs along the courtyard as a covered verandah, which doubles as the family's most-used room.",
    "engineering": "The courtyard's 9 m clear spans on two sides required a post-tensioned slab to avoid dropping beams into the verandah soffit. Soil investigation found expansive clay at 2.4 m, so we used an under-reamed pile foundation rather than the conventional raft the plot had been priced for — which saved close to 9% of the substructure budget. Rainwater from the entire roof and courtyard is harvested into a 40,000-litre underground tank feeding the landscape and flushing systems.",
    "execution": "Built under our turn-key contract over 22 months, including a four-month monsoon slowdown. The jaali was the critical path item — 18,000 bricks laid to a 3 mm tolerance by a four-mason team over eleven weeks, with a full-height mock-up panel approved before production started. Interiors and landscape were delivered under the same contract, so the family moved into a completed house rather than a shell.",
    "highlights": [
      {
        "value": "42%",
        "label": "Lower cooling load than a comparable sealed-envelope house of the same footprint"
      },
      {
        "value": "8.2 kW",
        "label": "Rooftop solar array meeting the majority of annual household demand"
      },
      {
        "value": "40,000 L",
        "label": "Rainwater harvesting capacity serving landscape and flushing"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "We asked for a house that felt private without feeling closed. Two summers in, we have not used the drawing-room air conditioner once.",
      "cite": "Homeowner, Aranya Residence"
    }
  },
  {
    "id": "meridian-corporate-park",
    "name": "Meridian Corporate Park",
    "client": "Meridian Holdings",
    "location": "Sector 62, Noida",
    "city": "Noida",
    "type": "Commercial",
    "year": 2023,
    "area": "2,40,000 sq.ft.",
    "duration": "34 months",
    "servicesUsed": [
      "Architecture",
      "Civil Engineering",
      "Structural Planning",
      "Project Management"
    ],
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A 2.4 lakh sq.ft. office campus with a structural grid tuned to parking efficiency, delivering 11% more leasable area than the original scheme.",
    "overview": "Meridian Corporate Park is a two-block office development for a Noida-based landlord letting to IT and professional services tenants. The client came to us with a completed concept from another practice and a returns model that did not close. Our appointment began as a structural planning review and expanded into full design and project management.",
    "challenge": "The inherited scheme used an 8.2 m column grid that produced awkward basement parking bays — 412 cars across three levels where the site should have yielded well over 460. The floor plate was also too deep for the daylight standard the client wanted to market. And the project had a hard delivery date tied to an anchor tenant's lease expiry.",
    "approach": "We re-set the grid to 8.4 × 7.8 m, which is the sweet spot for two parking bays plus circulation in this typology, and reorganised the ramp geometry. That single change added 54 car spaces. We then split the floor plate into two blocks joined by a naturally ventilated atrium, bringing every workstation within 12 m of a facade.",
    "architecture": "The facade is a unitised system with a 1.5 m module, alternating vision glass with insulated spandrel and an external aluminium fin that shades the south-west exposure. The atrium is the building's social device — a full-height void with planted terraces at every third level, used for informal meetings and as the smoke-extraction path, which removed the need for a separate pressurisation shaft.",
    "engineering": "A post-tensioned flat slab was selected over conventional beam-and-slab, reducing floor-to-floor height by 350 mm across ten levels and giving the client an extra usable storey within the same sanctioned height envelope. Seismic design followed IS 1893 Zone IV with a dual system of shear walls at the cores. Services were coordinated in a single federated model before tender, which eliminated on-site clash rework almost entirely.",
    "execution": "Delivered as design plus PMC, with an independent contractor. Our team certified every running account bill against measured work, and the project completed six weeks ahead of the anchor tenant's fit-out date. Total variations across 34 months came to 3.1% of contract value.",
    "highlights": [
      {
        "value": "+11%",
        "label": "Leasable area gained through structural grid optimisation"
      },
      {
        "value": "54",
        "label": "Additional parking bays from the revised basement geometry"
      },
      {
        "value": "3.1%",
        "label": "Total cost variation across a 34-month programme"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "They arrived to review our structure and ended up rewriting the returns model. The grid change alone paid their entire fee several times over.",
      "cite": "Director, Meridian Holdings"
    }
  },
  {
    "id": "vidya-bhavan",
    "name": "Vidya Bhavan Academic Block",
    "client": "Vidya Bhavan Education Trust",
    "location": "Mansarovar, Jaipur",
    "city": "Jaipur",
    "type": "Institutional",
    "year": 2023,
    "area": "96,000 sq.ft.",
    "duration": "26 months",
    "servicesUsed": [
      "Architecture",
      "Civil Engineering",
      "Construction"
    ],
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A senior-school academic block in Jaipur where deep verandahs and a stepped stone jaali hold classrooms below 30°C without air conditioning.",
    "overview": "A 24-classroom academic block with laboratories, a library and an assembly hall, built for an established Jaipur trust on the edge of their existing campus. The trust's operating budget could not absorb the running cost of a fully air-conditioned building, which made passive performance a hard requirement rather than an aspiration.",
    "challenge": "Jaipur summers regularly exceed 44°C. Classrooms occupied from 7:30 am to 2 pm needed to stay usable through May and June on ceiling fans alone. The site was also long and narrow, with the only available frontage facing due west.",
    "approach": "Classrooms were pushed to the north edge with continuous clerestory glazing, and all circulation was placed as a double-height verandah along the west, acting as a thermal buffer. The verandah is screened by a stepped jaali in local Dholpur sandstone, self-shading in section so that the stone never faces the low western sun directly.",
    "architecture": "The building reads as a single stone mass with deep shadow — a direct response to Jaipur's building tradition without any applied ornament. Classroom ceilings are exposed waffle slabs at 3.9 m, which increases the volume of air per student and gives the ceiling fans something to work with. Every classroom has cross ventilation through operable clerestory and low-level louvres.",
    "engineering": "The waffle slab spans 9.6 m column-free across each classroom pair, allowing future reconfiguration without structural work. The stone jaali is carried on a separate stainless-steel sub-frame with sliding connections, isolating it from the frame's thermal movement — a detail we developed after a full-scale mock-up cracked during the first summer trial.",
    "execution": "Constructed by our own team over 26 months, phased around two academic sessions so that the existing campus continued to operate. Stone was quarried and cut locally, with 60% of the site workforce drawn from within 30 km.",
    "highlights": [
      {
        "value": "29.4°C",
        "label": "Peak recorded classroom temperature in June, without air conditioning"
      },
      {
        "value": "24",
        "label": "Classrooms with full cross ventilation and north daylight"
      },
      {
        "value": "60%",
        "label": "Site workforce drawn from within 30 km of the project"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1524230572899-a752b3835840?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1416331108676-a22ccb276e35?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "Our electricity bill for the new block is lower than the old one, and it is four times the size.",
      "cite": "Trustee, Vidya Bhavan Education Trust"
    }
  },
  {
    "id": "sattva-precision",
    "name": "Sattva Precision Works",
    "client": "Sattva Industries",
    "location": "Bhiwadi, Rajasthan",
    "city": "Bhiwadi",
    "type": "Industrial",
    "year": 2022,
    "area": "1,45,000 sq.ft.",
    "duration": "18 months",
    "servicesUsed": [
      "Civil Engineering",
      "Construction",
      "Consultancy"
    ],
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A precision components facility with a vibration-isolated machine bay and a clear-span steel shed erected in a single 14-week campaign.",
    "overview": "A manufacturing facility for precision automotive components, comprising a 32 m clear-span production shed, a vibration-sensitive CNC bay, quality laboratories and an administrative block. Speed to production was the client's dominant constraint.",
    "challenge": "The CNC machines specified require floor vibration below 25 micrometres per second — an order of magnitude tighter than a standard industrial slab delivers. The site also sits 400 m from a state highway carrying heavy freight, and the client needed production running within 20 months of land handover.",
    "approach": "We isolated the CNC bay on an independent 900 mm raft, separated from the main floor slab and the frame footings by a compressible joint filled with closed-cell foam. Ground-borne vibration from the highway was measured over a full week before the foundation design was fixed, which let us size the isolation to the actual spectrum rather than a code assumption.",
    "architecture": "The envelope is deliberately plain: insulated metal panel over a pre-engineered steel frame, with north-light monitors running the full length of the production shed. Those monitors cut daytime artificial lighting almost entirely, which in a two-shift operation is a material saving.",
    "engineering": "The 32 m clear span uses a tapered portal frame at 7.5 m centres. Foundations sit on improved ground — the upper 1.8 m of loose fill was excavated and replaced with compacted granular material tested at every 300 mm lift. Post-completion monitoring recorded 19 micrometres per second at the CNC bay, comfortably inside the tolerance.",
    "execution": "Steel was fabricated off site while foundations progressed, and the entire frame was erected in 14 weeks. The facility reached first production 17 months after land handover, three months inside the client's target.",
    "highlights": [
      {
        "value": "19 µm/s",
        "label": "Measured floor vibration at the CNC bay against a 25 µm/s requirement"
      },
      {
        "value": "32 m",
        "label": "Clear span across the production shed with no internal columns"
      },
      {
        "value": "17 months",
        "label": "Land handover to first production, three months ahead of target"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1590674899484-d5640e854abe?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "They measured the highway vibration for a week before designing anything. Nobody else we spoke to proposed that.",
      "cite": "Plant Head, Sattva Industries"
    }
  },
  {
    "id": "chandni-haveli",
    "name": "The Chandni Haveli Restoration",
    "client": "Private trust",
    "location": "Chandni Chowk, Delhi",
    "city": "Delhi",
    "type": "Renovation",
    "year": 2024,
    "area": "12,600 sq.ft.",
    "duration": "31 months",
    "servicesUsed": [
      "Renovation & Restoration",
      "Architecture",
      "Consultancy"
    ],
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A 19th-century haveli brought back into use as a cultural centre — lime plaster restored, cement repairs reversed, structure quietly retrofitted.",
    "overview": "A late-19th-century courtyard haveli in Chandni Chowk, held by a family trust and unoccupied for nearly two decades. The brief was adaptive reuse as a small cultural centre with exhibition rooms, a reading library and a café, while retaining as much original fabric as the structure allowed.",
    "challenge": "Sixty years of well-meaning cement repairs had trapped moisture behind the original lime plaster, causing the underlying lakhori brickwork to spall. Two timber floor beams had failed outright. The building sits in a dense heritage precinct with no vehicular access closer than 140 m, and every intervention required state heritage committee approval.",
    "approach": "We began with three months of survey and material analysis before proposing anything. Cement plaster was removed by hand, the brickwork allowed to dry through a full summer, and new lime plaster applied to a mix matched by laboratory analysis of surviving original samples. Structural strengthening was placed where it could not be seen — steel flitch plates inside the timber beams, and a stainless-steel tie ring concealed within the courtyard cornice.",
    "architecture": "New interventions are deliberately legible: the café counter, the library shelving and the new stair are all in blackened mild steel and oak, detailed to sit clear of the historic walls with a shadow gap. Nothing new pretends to be old. Original jharokhas were repaired using salvaged timber from a demolished haveli nearby, matched for species and age.",
    "engineering": "The structural audit used borescope inspection and resistance drilling on every timber member. Two beams were replaced, eleven strengthened, and the remainder cleaned and treated. A new lightweight steel mezzanine in the rear wing sits on independent footings, transferring no load to the historic walls.",
    "execution": "All material was carried in by handcart and headload. The project ran 31 months, of which nine were approval and testing periods. Work was carried out by a mixed team of conservation masons and our own site engineers, with a heritage architect on site weekly.",
    "highlights": [
      {
        "value": "83%",
        "label": "Original building fabric retained and restored rather than replaced"
      },
      {
        "value": "11",
        "label": "Historic timber beams strengthened in situ rather than removed"
      },
      {
        "value": "31 months",
        "label": "Programme including nine months of approvals and material testing"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1524230572899-a752b3835840?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "The restraint was the hardest part to sell to the family, and it is now the thing visitors comment on most.",
      "cite": "Trustee, Chandni Haveli Trust"
    }
  },
  {
    "id": "terraces-kalindi",
    "name": "The Terraces at Kalindi",
    "client": "Kalindi Estates",
    "location": "Rajpur Road, Dehradun",
    "city": "Dehradun",
    "type": "Residential",
    "year": 2022,
    "area": "1,10,000 sq.ft.",
    "duration": "28 months",
    "servicesUsed": [
      "Architecture",
      "Structural Planning",
      "Construction",
      "Interior Design"
    ],
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "Forty-two apartments stepped down a 1:6 hillside slope, where every unit gets a terrace and nobody looks into anyone else's living room.",
    "overview": "A 42-apartment development for a Dehradun landowner on a steeply falling site off Rajpur Road, with long views toward the Mussoorie ridge. Our appointment covered architecture, structural strategy, construction and the interior specification for the show apartments.",
    "challenge": "The site falls roughly 18 m across its length at about a 1:6 gradient. A conventional podium-and-tower scheme would have required enormous retaining structures and would have blocked the ridge view for the rear units. Local bylaws also capped the height at four storeys measured from natural ground level.",
    "approach": "Rather than cutting a platform, we stepped the building down the slope in six terraced tiers, each two apartments deep. Every tier's roof becomes the terrace of the units above, so all 42 apartments have private outdoor space and an uninterrupted view over the tier in front. The height cap is met at every point because the building follows the natural contour.",
    "architecture": "The palette is board-formed concrete, local Dehradun quartzite and deodar screens. Circulation runs as an external stepped street along the uphill edge — covered but not enclosed — which removed the need for a mechanically ventilated internal corridor and gave the scheme its social spine.",
    "engineering": "Each tier sits on its own stepped strip footing keyed into the hillside, with a drained retaining wall behind. Structural planning established early that stepped footings on this gradient would cost 34% less than a single deep basement, which is what the original feasibility had assumed. Slope stability was verified with a full geotechnical investigation, including two 15 m boreholes.",
    "execution": "Built by our own team over 28 months. Material handling on the gradient was the dominant logistical problem, solved with a temporary site funicular that ran for the full duration and was reused on a later project.",
    "highlights": [
      {
        "value": "42 / 42",
        "label": "Apartments with private terrace and an unobstructed ridge view"
      },
      {
        "value": "−34%",
        "label": "Substructure cost against the original deep-basement assumption"
      },
      {
        "value": "18 m",
        "label": "Level change accommodated across six stepped tiers"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "Everyone told us to flatten the site. They told us to follow it, and it turned out cheaper as well as better.",
      "cite": "Partner, Kalindi Estates"
    }
  },
  {
    "id": "aurum-medical",
    "name": "Aurum Medical Centre",
    "client": "Aurum Healthcare",
    "location": "Gomti Nagar, Lucknow",
    "city": "Lucknow",
    "type": "Institutional",
    "year": 2021,
    "area": "78,000 sq.ft.",
    "duration": "24 months",
    "servicesUsed": [
      "Architecture",
      "Civil Engineering",
      "Project Management",
      "Renovation & Restoration"
    ],
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A 90-bed multi-speciality centre where the wayfinding was designed before the plan — and patients stopped getting lost.",
    "overview": "A 90-bed multi-speciality medical centre combining a new build with the adaptive reuse of an existing 1980s block. The facility houses outpatient consulting, four operating theatres, diagnostics, inpatient wards and a day-care unit.",
    "challenge": "Healthcare buildings fail their users through circulation before they fail through anything else. The client's existing facility had a well-documented wayfinding problem, with outpatients regularly ending up in clinical zones. The new centre also had to maintain strict separation between clean, sterile and general routes, and remain operational in the existing block throughout construction.",
    "approach": "We planned the circulation diagram before the room layouts. Three separate routes — public, clinical staff and sterile supply — were drawn as distinct paths that never cross except at controlled thresholds. Public circulation reads as a single naturally lit spine running the length of the building, so a first-time visitor can orient themselves without a single sign.",
    "architecture": "The public spine is daylit through a north-facing clerestory the full building length and finished in a warm terrazzo, deliberately unlike the clinical zones' vinyl. That material change does the wayfinding work that signage usually attempts. Ward rooms are arranged so that every bed has a window with a view of sky, not the adjacent wing.",
    "engineering": "The existing 1980s block was audited, found structurally sound but seismically deficient, and retrofitted with jacketed columns and two new shear walls. Operating theatres sit on an isolated slab with dedicated AHU plant. Medical gas, HVAC and electrical services were coordinated in a federated model, essential given the 3.2 m floor-to-floor constraint inherited from the existing block.",
    "execution": "Delivered under our project management, phased so the existing outpatient department never closed. Commissioning included a full infection-control validation before the first patient was admitted.",
    "highlights": [
      {
        "value": "3",
        "label": "Fully separated circulation routes — public, clinical and sterile supply"
      },
      {
        "value": "90",
        "label": "Beds, every one with a window and a view of sky"
      },
      {
        "value": "0",
        "label": "Days of outpatient closure across a 24-month construction programme"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "We have not printed a new direction sign since we moved in. That was not an accident.",
      "cite": "Medical Director, Aurum Healthcare"
    }
  },
  {
    "id": "nilgiri-arcade",
    "name": "Nilgiri Retail Arcade",
    "client": "Nilgiri Developers",
    "location": "Sector 22, Chandigarh",
    "city": "Chandigarh",
    "type": "Commercial",
    "year": 2025,
    "area": "64,000 sq.ft.",
    "duration": "20 months",
    "servicesUsed": [
      "Architecture",
      "Construction",
      "Interior Design",
      "Turn-Key Development"
    ],
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A neighbourhood retail arcade that reads as a shaded street rather than a mall — 96% let before completion.",
    "overview": "A two-level neighbourhood retail arcade in Chandigarh's Sector 22, with 38 shop units, a food court and basement parking. Delivered as a turn-key contract including the common-area interiors and signage system.",
    "challenge": "The client's brief was for an enclosed, air-conditioned mall. Our view was that a sealed box would compete badly against the two existing malls within 3 km, and would carry an operating cost that small retailers could not sustain through the service charge.",
    "approach": "We proposed the opposite: an open-sided arcade organised as a shaded pedestrian street, drawing directly on Chandigarh's own sector-market typology. Units open onto a covered colonnade rather than an internal corridor, so each shop has its own street-facing front door and the common area carries no cooling load at all.",
    "architecture": "The colonnade is formed by a deep exposed-concrete frame with a perforated aluminium ceiling that admits filtered light and lets warm air escape. Planting is integrated at both levels, and the upper walkway is set back to keep the ground-floor shopfronts visible from the street. Signage was designed as part of the architecture, with a fixed zone and typeface for every tenant.",
    "engineering": "A conventional RCC frame on isolated footings, with the colonnade's 6 m cantilever achieved through a back-span into the retail floor plate. Stormwater from the entire roof discharges into a recharge trench along the site boundary rather than the municipal drain.",
    "execution": "Turn-key delivery in 20 months. Because the common areas require no HVAC, the service charge came in at roughly 40% of comparable enclosed centres — which became the client's primary leasing argument. The arcade was 96% let at completion.",
    "highlights": [
      {
        "value": "96%",
        "label": "Units let at practical completion"
      },
      {
        "value": "−40%",
        "label": "Common-area service charge against comparable enclosed centres"
      },
      {
        "value": "0 kW",
        "label": "Cooling load on common areas, which are naturally ventilated throughout"
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80"
    ],
    "quote": {
      "text": "They talked us out of the brief we walked in with. The leasing numbers proved them right.",
      "cite": "Managing Director, Nilgiri Developers"
    }
  }
];

export const turnkeyProjects: TurnkeyProject[] = [
  {
    "id": "verdant-grove",
    "name": "Verdant Grove",
    "status": "ready-to-sell",
    "stage": "Completed · OC received",
    "progress": 100,
    "location": "Sector 84, Gurugram",
    "city": "Gurugram",
    "propertyType": "Villas",
    "configurations": [
      "4 BHK",
      "5 BHK"
    ],
    "areaRange": "3,250 – 4,180 sq.ft.",
    "areaMin": 3250,
    "priceLabel": "₹4.85 Cr",
    "priceValue": 4.85,
    "possession": "Ready to move",
    "possessionYear": 2025,
    "units": 24,
    "unitsAvailable": 6,
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Clubhouse",
      "Swimming Pool",
      "Landscaped Park",
      "24×7 Security",
      "Solar Power",
      "EV Charging"
    ],
    "excerpt": "Twenty-four courtyard villas on a tree-lined 4.2-acre parcel, designed so no villa looks directly into another.",
    "overview": "Verdant Grove is a gated enclave of 24 independent villas on 4.2 acres, developed and built entirely in-house. Every villa is planned around a private courtyard, with the site layout rotated so that no two villas share a direct sightline. Handover is complete and the occupancy certificate has been received — six units remain available.",
    "architecture": "Each villa is a two-storey courtyard house in exposed brick, Kota stone and teak, sharing a common material language across the enclave without repeating an identical elevation. Plot boundaries are defined by planting rather than compound walls, so the site reads as a single landscape with houses set into it. Ceiling heights are 3.3 m on the ground floor and 3.0 m above.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame, seismic Zone IV compliant"
      },
      {
        "k": "Walls",
        "v": "AAC block with external exposed brick cladding"
      },
      {
        "k": "Flooring",
        "v": "Honed Kota stone (living), engineered oak (bedrooms)"
      },
      {
        "k": "Joinery",
        "v": "Burma teak windows, double-glazed low-E units"
      },
      {
        "k": "Kitchen",
        "v": "Modular with quartz counter and chimney provision"
      },
      {
        "k": "Power",
        "v": "Full DG backup, 5 kW rooftop solar per villa"
      },
      {
        "k": "Water",
        "v": "Rainwater harvesting, dual plumbing for recycled water"
      },
      {
        "k": "Parking",
        "v": "Two covered bays per villa with EV charging point"
      }
    ],
    "configTable": [
      {
        "config": "4 BHK",
        "area": "3,250 sq.ft.",
        "plot": "350 sq.yd.",
        "price": "₹4.85 Cr",
        "availability": "3 available"
      },
      {
        "config": "4 BHK + Study",
        "area": "3,640 sq.ft.",
        "plot": "400 sq.yd.",
        "price": "₹5.40 Cr",
        "availability": "2 available"
      },
      {
        "config": "5 BHK",
        "area": "4,180 sq.ft.",
        "plot": "450 sq.yd.",
        "price": "₹6.25 Cr",
        "availability": "1 available"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Dwarka Expressway",
        "dist": "2.4 km"
      },
      {
        "name": "NH-48",
        "dist": "6.1 km"
      },
      {
        "name": "IGI Airport",
        "dist": "28 km"
      },
      {
        "name": "The Shri Ram School",
        "dist": "5.2 km"
      },
      {
        "name": "Medanta Medicity",
        "dist": "11 km"
      },
      {
        "name": "Ambience Mall",
        "dist": "14 km"
      }
    ],
    "progressItems": [
      {
        "label": "Structure",
        "value": 100
      },
      {
        "label": "Facade & envelope",
        "value": 100
      },
      {
        "label": "MEP services",
        "value": 100
      },
      {
        "label": "Landscape & amenities",
        "value": 100
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Is the occupancy certificate in place?",
        "a": "Yes. The OC was received in March 2025 and all six available villas are ready for immediate registration and possession."
      },
      {
        "q": "Can the interiors be customised?",
        "a": "The remaining villas are offered in shell-plus-core or fully finished condition. Our interior team can deliver a bespoke fit-out under a separate agreement."
      },
      {
        "q": "What are the monthly maintenance charges?",
        "a": "₹4.50 per sq.ft. per month, covering security, landscape, clubhouse operation and common-area utilities."
      }
    ]
  },
  {
    "id": "skyline-atria",
    "name": "Skyline Atria",
    "status": "under-development",
    "stage": "Structure at level 14 of 22",
    "progress": 62,
    "location": "Sector 150, Noida",
    "city": "Noida",
    "propertyType": "Apartments",
    "configurations": [
      "2 BHK",
      "3 BHK",
      "4 BHK"
    ],
    "areaRange": "1,180 – 2,640 sq.ft.",
    "areaMin": 1180,
    "priceLabel": "₹1.62 Cr",
    "priceValue": 1.62,
    "possession": "Dec 2027",
    "possessionYear": 2027,
    "units": 216,
    "unitsAvailable": 88,
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Clubhouse",
      "Swimming Pool",
      "Gymnasium",
      "Landscaped Park",
      "24×7 Security",
      "Rainwater Harvesting"
    ],
    "excerpt": "Two 22-storey towers set at an angle to each other so that every apartment has a corner and none faces a neighbour.",
    "overview": "Skyline Atria is a 216-apartment development across two towers on a 3.1-acre plot in Noida's Sector 150 sports-city belt. Construction is underway with the structure currently at level 14 of 22. Eighty-eight apartments remain available across three configurations.",
    "architecture": "The two towers are rotated 18° from each other around a central landscaped deck, which eliminates direct tower-to-tower overlooking entirely and gives every apartment at least two aspects. Balconies are recessed rather than projecting, so they remain usable through the Noida summer, and each is deep enough (2.1 m) to hold a table and chairs rather than just a drying rack.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC shear-wall system, seismic Zone IV"
      },
      {
        "k": "Walls",
        "v": "AAC block with textured exterior finish"
      },
      {
        "k": "Flooring",
        "v": "Large-format vitrified tile, laminated wood in master bedroom"
      },
      {
        "k": "Windows",
        "v": "UPVC double glazed with mosquito mesh"
      },
      {
        "k": "Kitchen",
        "v": "Modular base units, granite counter, utility balcony"
      },
      {
        "k": "Lifts",
        "v": "Four high-speed lifts per tower with ARD"
      },
      {
        "k": "Power",
        "v": "100% DG backup for apartments and common areas"
      },
      {
        "k": "Water",
        "v": "STP with treated-water reuse for landscape and flushing"
      }
    ],
    "configTable": [
      {
        "config": "2 BHK",
        "area": "1,180 sq.ft.",
        "plot": "—",
        "price": "₹1.62 Cr",
        "availability": "31 available"
      },
      {
        "config": "3 BHK",
        "area": "1,760 sq.ft.",
        "plot": "—",
        "price": "₹2.38 Cr",
        "availability": "42 available"
      },
      {
        "config": "3 BHK + Servant",
        "area": "2,050 sq.ft.",
        "plot": "—",
        "price": "₹2.79 Cr",
        "availability": "9 available"
      },
      {
        "config": "4 BHK",
        "area": "2,640 sq.ft.",
        "plot": "—",
        "price": "₹3.65 Cr",
        "availability": "6 available"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Noida–Greater Noida Expressway",
        "dist": "1.1 km"
      },
      {
        "name": "Jewar International Airport",
        "dist": "32 km"
      },
      {
        "name": "Aqua Line Metro (Sector 148)",
        "dist": "3.8 km"
      },
      {
        "name": "Amity University",
        "dist": "12 km"
      },
      {
        "name": "Jaypee Hospital",
        "dist": "9.4 km"
      },
      {
        "name": "DLF Mall of India",
        "dist": "18 km"
      }
    ],
    "progressItems": [
      {
        "label": "Excavation & foundation",
        "value": 100
      },
      {
        "label": "Structure",
        "value": 62
      },
      {
        "label": "Facade & envelope",
        "value": 24
      },
      {
        "label": "MEP services",
        "value": 18
      },
      {
        "label": "Landscape & amenities",
        "value": 5
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Is the project RERA registered?",
        "a": "Yes. Registration details and the approved plan set are available on request and are displayed at the site office."
      },
      {
        "q": "Can I visit the site during construction?",
        "a": "Scheduled site visits run every Saturday with safety equipment provided. Request a slot through the enquiry form."
      },
      {
        "q": "What is the payment plan?",
        "a": "A construction-linked plan is standard, with a down-payment option carrying a 6% discount on the base price."
      }
    ]
  },
  {
    "id": "prakriti-enclave",
    "name": "Prakriti Enclave",
    "status": "coming-soon",
    "stage": "Design freeze complete · approvals in progress",
    "progress": 12,
    "location": "Sahastradhara Road, Dehradun",
    "city": "Dehradun",
    "propertyType": "Plots & Villas",
    "configurations": [
      "Plots",
      "3 BHK",
      "4 BHK"
    ],
    "areaRange": "1,800 – 3,400 sq.ft.",
    "areaMin": 1800,
    "priceLabel": "₹1.95 Cr",
    "priceValue": 1.95,
    "possession": "Mar 2029",
    "possessionYear": 2029,
    "units": 48,
    "unitsAvailable": 48,
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Landscaped Park",
      "Clubhouse",
      "24×7 Security",
      "Solar Power",
      "Rainwater Harvesting",
      "EV Charging"
    ],
    "excerpt": "Forty-eight hillside plots and villas on Sahastradhara Road, with 40% of the site kept as retained native forest.",
    "overview": "Prakriti Enclave is a low-density hillside development of 48 units — a mix of serviced plots and built villas — on 9.4 acres off Sahastradhara Road. Design is frozen and statutory approvals are in progress. Pre-launch registration of interest is open, with priority allocation for early registrants.",
    "architecture": "The masterplan follows the existing contour rather than terracing the hillside flat, which allows 40% of the site to remain as retained native sal and pine forest. Villas are stepped in section, each with a roof terrace at the level of the road above. The built palette is board-formed concrete, local quartzite and deodar — the same language we used at The Terraces at Kalindi.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame on stepped footings, seismic Zone IV"
      },
      {
        "k": "Walls",
        "v": "AAC block with local quartzite cladding"
      },
      {
        "k": "Flooring",
        "v": "Local stone (living), engineered wood (bedrooms)"
      },
      {
        "k": "Joinery",
        "v": "Deodar frames with double glazing"
      },
      {
        "k": "Power",
        "v": "Grid plus 6 kW rooftop solar per villa"
      },
      {
        "k": "Water",
        "v": "Borewell plus rainwater harvesting, on-site STP"
      },
      {
        "k": "Site",
        "v": "40% retained native forest, no compound walls"
      },
      {
        "k": "Access",
        "v": "Internal roads at maximum 1:12 gradient"
      }
    ],
    "configTable": [
      {
        "config": "Serviced plot",
        "area": "1,800 sq.ft.",
        "plot": "200 sq.yd.",
        "price": "₹1.95 Cr",
        "availability": "Register interest"
      },
      {
        "config": "3 BHK villa",
        "area": "2,450 sq.ft.",
        "plot": "250 sq.yd.",
        "price": "₹2.85 Cr",
        "availability": "Register interest"
      },
      {
        "config": "4 BHK villa",
        "area": "3,400 sq.ft.",
        "plot": "320 sq.yd.",
        "price": "₹3.90 Cr",
        "availability": "Register interest"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Sahastradhara Road",
        "dist": "0.4 km"
      },
      {
        "name": "Jolly Grant Airport",
        "dist": "26 km"
      },
      {
        "name": "Dehradun Railway Station",
        "dist": "13 km"
      },
      {
        "name": "Doon International School",
        "dist": "7.2 km"
      },
      {
        "name": "Max Super Speciality Hospital",
        "dist": "8.6 km"
      },
      {
        "name": "Mussoorie",
        "dist": "34 km"
      }
    ],
    "progressItems": [
      {
        "label": "Land acquisition & survey",
        "value": 100
      },
      {
        "label": "Design & documentation",
        "value": 100
      },
      {
        "label": "Statutory approvals",
        "value": 45
      },
      {
        "label": "Site development",
        "value": 0
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1416331108676-a22ccb276e35?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "What does registering interest commit me to?",
        "a": "Nothing. It places you on the priority allocation list and gives you first access to plot selection and pre-launch pricing when approvals complete."
      },
      {
        "q": "Can I buy a plot and build later?",
        "a": "Yes. Serviced plots are sold with all utilities to the boundary. Construction must follow the enclave's design guidelines, which we can execute for you."
      },
      {
        "q": "When will construction begin?",
        "a": "Site development is expected to start within eight weeks of final approval, currently anticipated in the first quarter of 2027."
      }
    ]
  },
  {
    "id": "ivory-court",
    "name": "The Ivory Court",
    "status": "sold-out",
    "stage": "Completed · fully sold",
    "progress": 100,
    "location": "Vaishali Nagar, Jaipur",
    "city": "Jaipur",
    "propertyType": "Apartments",
    "configurations": [
      "3 BHK",
      "4 BHK"
    ],
    "areaRange": "1,950 – 2,880 sq.ft.",
    "areaMin": 1950,
    "priceLabel": "₹1.78 Cr",
    "priceValue": 1.78,
    "possession": "Ready to move",
    "possessionYear": 2024,
    "units": 64,
    "unitsAvailable": 0,
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Clubhouse",
      "Gymnasium",
      "Landscaped Park",
      "24×7 Security",
      "Rainwater Harvesting",
      "Covered Parking"
    ],
    "excerpt": "Sixty-four apartments around a stone-screened central court in Vaishali Nagar. Fully sold within eleven months of launch.",
    "overview": "The Ivory Court is a completed 64-apartment development in Vaishali Nagar, Jaipur, arranged as four low-rise blocks around a central court screened in local sandstone. All units were sold within eleven months of launch and residents took possession in 2024. The project is listed here as part of our delivered portfolio.",
    "architecture": "Four six-storey blocks enclose a central court that functions as the development's climate device as much as its social one — the stone jaali screen on the west edge cuts afternoon heat gain across the whole court. Apartments are single-aspect onto the court or double-aspect at the corners, and every unit has a shaded balcony deep enough to sit in.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame, seismic Zone II"
      },
      {
        "k": "Walls",
        "v": "AAC block with Dholpur sandstone accents"
      },
      {
        "k": "Flooring",
        "v": "Vitrified tile with Kota stone in balconies"
      },
      {
        "k": "Windows",
        "v": "UPVC double glazed"
      },
      {
        "k": "Kitchen",
        "v": "Modular with granite counter"
      },
      {
        "k": "Power",
        "v": "100% DG backup"
      },
      {
        "k": "Water",
        "v": "Rainwater harvesting with recharge wells"
      },
      {
        "k": "Parking",
        "v": "Covered basement parking, 1.5 bays per unit"
      }
    ],
    "configTable": [
      {
        "config": "3 BHK",
        "area": "1,950 sq.ft.",
        "plot": "—",
        "price": "₹1.78 Cr",
        "availability": "Sold out"
      },
      {
        "config": "3 BHK + Study",
        "area": "2,280 sq.ft.",
        "plot": "—",
        "price": "₹2.05 Cr",
        "availability": "Sold out"
      },
      {
        "config": "4 BHK",
        "area": "2,880 sq.ft.",
        "plot": "—",
        "price": "₹2.64 Cr",
        "availability": "Sold out"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Vaishali Nagar main market",
        "dist": "1.2 km"
      },
      {
        "name": "Jaipur International Airport",
        "dist": "18 km"
      },
      {
        "name": "Jaipur Junction",
        "dist": "9.1 km"
      },
      {
        "name": "Maharaja Sawai Man Singh School",
        "dist": "4.4 km"
      },
      {
        "name": "Fortis Escorts Hospital",
        "dist": "6.8 km"
      },
      {
        "name": "World Trade Park",
        "dist": "10 km"
      }
    ],
    "progressItems": [
      {
        "label": "Structure",
        "value": 100
      },
      {
        "label": "Facade & envelope",
        "value": 100
      },
      {
        "label": "MEP services",
        "value": 100
      },
      {
        "label": "Landscape & amenities",
        "value": 100
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Are any resale units available?",
        "a": "We do not handle resale, but our team can put you in touch with the residents' association where an owner has listed a unit."
      },
      {
        "q": "Can I see this project before buying elsewhere?",
        "a": "Yes. We arrange walkthroughs of completed projects for prospective buyers of our current developments — it is the most honest sales tool we have."
      }
    ]
  },
  {
    "id": "meadowline-hub",
    "name": "Meadowline Business Hub",
    "status": "under-development",
    "stage": "Facade installation in progress",
    "progress": 74,
    "location": "Sector 65, Gurugram",
    "city": "Gurugram",
    "propertyType": "Commercial",
    "configurations": [
      "Office suites",
      "Retail units"
    ],
    "areaRange": "640 – 12,400 sq.ft.",
    "areaMin": 640,
    "priceLabel": "₹1.24 Cr",
    "priceValue": 1.24,
    "possession": "Sep 2026",
    "possessionYear": 2026,
    "units": 96,
    "unitsAvailable": 34,
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "24×7 Security",
      "Covered Parking",
      "EV Charging",
      "Cafeteria",
      "High-Speed Lifts",
      "Solar Power"
    ],
    "excerpt": "Boutique office suites from 640 sq.ft. with a naturally ventilated atrium, aimed at owner-occupiers rather than lease investors.",
    "overview": "Meadowline is a 96-unit commercial development on Golf Course Extension Road, offering small-format office suites and ground-floor retail. It is designed for businesses buying their own premises rather than for investors chasing rental yield — which shaped everything from the unit sizes to the lift-to-floor ratio.",
    "architecture": "The building is organised around a nine-storey naturally ventilated atrium with planted terraces, the same device we used at Meridian Corporate Park. Office suites are shallow — no workstation is more than 11 m from a window — and the smallest unit at 640 sq.ft. is genuinely usable rather than a token subdivision.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC post-tensioned flat slab"
      },
      {
        "k": "Facade",
        "v": "Unitised double-glazed curtain wall with external fins"
      },
      {
        "k": "Floor",
        "v": "Bare shell with raised-floor provision"
      },
      {
        "k": "HVAC",
        "v": "VRF with individual unit metering"
      },
      {
        "k": "Lifts",
        "v": "Six passenger lifts plus one service lift"
      },
      {
        "k": "Power",
        "v": "100% DG backup, 8% common-area solar offset"
      },
      {
        "k": "Parking",
        "v": "Three basement levels, 1 bay per 800 sq.ft."
      },
      {
        "k": "Certification",
        "v": "Targeting IGBC Gold"
      }
    ],
    "configTable": [
      {
        "config": "Retail unit (ground)",
        "area": "640 – 1,450 sq.ft.",
        "plot": "—",
        "price": "₹2.85 Cr onward",
        "availability": "5 available"
      },
      {
        "config": "Compact office suite",
        "area": "840 sq.ft.",
        "plot": "—",
        "price": "₹1.24 Cr",
        "availability": "14 available"
      },
      {
        "config": "Standard office suite",
        "area": "1,620 sq.ft.",
        "plot": "—",
        "price": "₹2.32 Cr",
        "availability": "11 available"
      },
      {
        "config": "Full floor plate",
        "area": "12,400 sq.ft.",
        "plot": "—",
        "price": "On request",
        "availability": "4 available"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Golf Course Extension Road",
        "dist": "0.3 km"
      },
      {
        "name": "Sohna Road",
        "dist": "3.6 km"
      },
      {
        "name": "Rapid Metro (Sector 55–56)",
        "dist": "5.4 km"
      },
      {
        "name": "IGI Airport",
        "dist": "24 km"
      },
      {
        "name": "Artemis Hospital",
        "dist": "7.8 km"
      },
      {
        "name": "Worldmark Gurugram",
        "dist": "9.2 km"
      }
    ],
    "progressItems": [
      {
        "label": "Structure",
        "value": 100
      },
      {
        "label": "Facade & envelope",
        "value": 74
      },
      {
        "label": "MEP services",
        "value": 58
      },
      {
        "label": "Interiors & common areas",
        "value": 22
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Are these units suitable for investors?",
        "a": "They can be let, but the design brief prioritised owner-occupiers. If pure rental yield is your objective, our team will tell you honestly whether this is the right fit."
      },
      {
        "q": "Is the space delivered fitted out?",
        "a": "Units are handed over as bare shell with services to the boundary. Our interior team offers a fit-out package priced per sq.ft."
      }
    ]
  },
  {
    "id": "anantara-heights",
    "name": "Anantara Heights",
    "status": "ready-to-sell",
    "stage": "Completed · OC received",
    "progress": 100,
    "location": "Gomti Nagar Extension, Lucknow",
    "city": "Lucknow",
    "propertyType": "Apartments",
    "configurations": [
      "2 BHK",
      "3 BHK"
    ],
    "areaRange": "1,240 – 1,920 sq.ft.",
    "areaMin": 1240,
    "priceLabel": "₹92 L",
    "priceValue": 0.92,
    "possession": "Ready to move",
    "possessionYear": 2025,
    "units": 128,
    "unitsAvailable": 22,
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Clubhouse",
      "Swimming Pool",
      "Gymnasium",
      "24×7 Security",
      "Covered Parking",
      "Landscaped Park"
    ],
    "excerpt": "A completed 128-apartment community in Gomti Nagar Extension, with 22 units available for immediate possession.",
    "overview": "Anantara Heights is a completed residential development of 128 apartments across three blocks in Gomti Nagar Extension. The occupancy certificate is in place, families have moved in, and 22 apartments remain available for immediate registration and possession.",
    "architecture": "Three eight-storey blocks are arranged in a staggered plan around a central green, so that no block presents its full length to another. Apartments are dual-aspect wherever the plan allows, with balconies oriented away from the western sun. The ground floor of each block is lifted on a colonnade, keeping the landscape continuous underneath.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame, seismic Zone III"
      },
      {
        "k": "Walls",
        "v": "AAC block with textured exterior paint"
      },
      {
        "k": "Flooring",
        "v": "Vitrified tile throughout, anti-skid in wet areas"
      },
      {
        "k": "Windows",
        "v": "UPVC sliding with mosquito mesh"
      },
      {
        "k": "Kitchen",
        "v": "Modular base units with granite counter"
      },
      {
        "k": "Lifts",
        "v": "Two lifts per block with power backup"
      },
      {
        "k": "Power",
        "v": "DG backup for common areas and 1 kVA per apartment"
      },
      {
        "k": "Water",
        "v": "STP with treated-water reuse for landscape"
      }
    ],
    "configTable": [
      {
        "config": "2 BHK",
        "area": "1,240 sq.ft.",
        "plot": "—",
        "price": "₹92 L",
        "availability": "9 available"
      },
      {
        "config": "2 BHK + Study",
        "area": "1,480 sq.ft.",
        "plot": "—",
        "price": "₹1.12 Cr",
        "availability": "7 available"
      },
      {
        "config": "3 BHK",
        "area": "1,920 sq.ft.",
        "plot": "—",
        "price": "₹1.46 Cr",
        "availability": "6 available"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Shaheed Path",
        "dist": "1.8 km"
      },
      {
        "name": "Lucknow Airport",
        "dist": "21 km"
      },
      {
        "name": "Ekana Cricket Stadium",
        "dist": "4.2 km"
      },
      {
        "name": "City Montessori School",
        "dist": "3.1 km"
      },
      {
        "name": "Medanta Hospital",
        "dist": "5.6 km"
      },
      {
        "name": "Lulu Mall",
        "dist": "6.4 km"
      }
    ],
    "progressItems": [
      {
        "label": "Structure",
        "value": 100
      },
      {
        "label": "Facade & envelope",
        "value": 100
      },
      {
        "label": "MEP services",
        "value": 100
      },
      {
        "label": "Landscape & amenities",
        "value": 100
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Can I take possession immediately?",
        "a": "Yes. All 22 available apartments are complete with the OC in hand — registration and handover can complete within three weeks."
      },
      {
        "q": "Is home loan assistance available?",
        "a": "The project is approved by all major lenders. Our team can arrange introductions, though we take no commission from any bank."
      }
    ]
  },
  {
    "id": "baugh-villas",
    "name": "Baugh Villas",
    "status": "planning",
    "stage": "Masterplan under review",
    "progress": 6,
    "location": "Sector 82, Mohali",
    "city": "Mohali",
    "propertyType": "Villas",
    "configurations": [
      "3 BHK",
      "4 BHK"
    ],
    "areaRange": "2,600 – 3,750 sq.ft.",
    "areaMin": 2600,
    "priceLabel": "₹2.65 Cr",
    "priceValue": 2.65,
    "possession": "Jun 2030",
    "possessionYear": 2030,
    "units": 36,
    "unitsAvailable": 36,
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Landscaped Park",
      "Clubhouse",
      "24×7 Security",
      "Solar Power",
      "EV Charging",
      "Rainwater Harvesting"
    ],
    "excerpt": "Thirty-six villas planned around a restored seasonal water channel — masterplan currently under design review.",
    "overview": "Baugh Villas is at masterplan stage: a 36-villa enclave on 6.8 acres in Mohali's Sector 82, organised around a seasonal water channel that runs through the site and which the scheme restores rather than culverts. Design review is ongoing and no pricing is final. Early registrations receive design consultation access.",
    "architecture": "The masterplan intent is a linear green spine following the restored channel, with villas set back on both sides and no vehicle crossing at grade. The architectural language is being developed around brick, lime render and a deep-verandah section suited to the Punjab plain's summer.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame, seismic Zone IV (indicative)"
      },
      {
        "k": "Walls",
        "v": "Cavity brick with lime render (proposed)"
      },
      {
        "k": "Site",
        "v": "Restored seasonal channel as central green spine"
      },
      {
        "k": "Access",
        "v": "Vehicle-free central spine, peripheral parking courts"
      },
      {
        "k": "Power",
        "v": "Rooftop solar per villa (indicative 6 kW)"
      },
      {
        "k": "Water",
        "v": "Channel-fed recharge and rainwater harvesting"
      },
      {
        "k": "Status",
        "v": "Masterplan under design review"
      },
      {
        "k": "Approvals",
        "v": "Not yet submitted"
      }
    ],
    "configTable": [
      {
        "config": "3 BHK villa",
        "area": "2,600 sq.ft.",
        "plot": "300 sq.yd.",
        "price": "₹2.65 Cr (indicative)",
        "availability": "Register interest"
      },
      {
        "config": "4 BHK villa",
        "area": "3,750 sq.ft.",
        "plot": "400 sq.yd.",
        "price": "₹3.60 Cr (indicative)",
        "availability": "Register interest"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Airport Road",
        "dist": "2.1 km"
      },
      {
        "name": "Chandigarh International Airport",
        "dist": "11 km"
      },
      {
        "name": "Chandigarh (Sector 17)",
        "dist": "16 km"
      },
      {
        "name": "Sri Guru Harkrishan School",
        "dist": "3.4 km"
      },
      {
        "name": "Max Super Speciality Hospital",
        "dist": "6.2 km"
      },
      {
        "name": "Bestech Square Mall",
        "dist": "4.8 km"
      }
    ],
    "progressItems": [
      {
        "label": "Land acquisition",
        "value": 100
      },
      {
        "label": "Survey & feasibility",
        "value": 80
      },
      {
        "label": "Masterplan design",
        "value": 35
      },
      {
        "label": "Statutory approvals",
        "value": 0
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1416331108676-a22ccb276e35?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "Why list a project this early?",
        "a": "Because buyers who register at masterplan stage can influence unit mix and specification. It also lets you judge us on how the design develops."
      },
      {
        "q": "Is the indicative price binding?",
        "a": "No. Indicative pricing reflects today's cost base and will be confirmed at launch. Registrants are notified before any revision."
      }
    ]
  },
  {
    "id": "riverstone-residences",
    "name": "Riverstone Residences",
    "status": "coming-soon",
    "stage": "Approvals submitted · launch imminent",
    "progress": 22,
    "location": "Tapovan, Rishikesh",
    "city": "Rishikesh",
    "propertyType": "Apartments",
    "configurations": [
      "2 BHK",
      "3 BHK"
    ],
    "areaRange": "1,120 – 1,780 sq.ft.",
    "areaMin": 1120,
    "priceLabel": "₹1.15 Cr",
    "priceValue": 1.15,
    "possession": "Aug 2028",
    "possessionYear": 2028,
    "units": 72,
    "unitsAvailable": 72,
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?auto=format&fit=crop&w=1200&q=80",
    "amenities": [
      "Landscaped Park",
      "24×7 Security",
      "Solar Power",
      "Rainwater Harvesting",
      "Covered Parking",
      "Clubhouse"
    ],
    "excerpt": "Seventy-two low-rise apartments in Tapovan, stepped so that every unit holds a view of the Ganga valley.",
    "overview": "Riverstone Residences is a 72-apartment low-rise development in Tapovan, Rishikesh, currently awaiting final approvals ahead of launch. The scheme steps down its sloping site in four tiers, so that no block obstructs the Ganga valley view from the one behind it.",
    "architecture": "Four four-storey blocks follow the contour, each set back from the one below by a full block depth. All apartments face the valley, with deep balconies in local stone. The scheme deliberately stays low-rise in a location where taller construction would be both visually intrusive and geotechnically demanding.",
    "specifications": [
      {
        "k": "Structure",
        "v": "RCC frame on stepped footings, seismic Zone IV"
      },
      {
        "k": "Walls",
        "v": "AAC block with local river-stone cladding"
      },
      {
        "k": "Flooring",
        "v": "Local stone in living areas, engineered wood in bedrooms"
      },
      {
        "k": "Windows",
        "v": "UPVC double glazed, valley-facing"
      },
      {
        "k": "Power",
        "v": "Grid with rooftop solar for common areas"
      },
      {
        "k": "Water",
        "v": "Spring-fed supply with rainwater harvesting"
      },
      {
        "k": "Site",
        "v": "Four stepped tiers, no unit view obstructed"
      },
      {
        "k": "Approvals",
        "v": "Submitted, decision expected shortly"
      }
    ],
    "configTable": [
      {
        "config": "2 BHK",
        "area": "1,120 sq.ft.",
        "plot": "—",
        "price": "₹1.15 Cr",
        "availability": "Register interest"
      },
      {
        "config": "2 BHK + Study",
        "area": "1,420 sq.ft.",
        "plot": "—",
        "price": "₹1.44 Cr",
        "availability": "Register interest"
      },
      {
        "config": "3 BHK",
        "area": "1,780 sq.ft.",
        "plot": "—",
        "price": "₹1.82 Cr",
        "availability": "Register interest"
      }
    ],
    "locationAdvantages": [
      {
        "name": "Tapovan market",
        "dist": "0.9 km"
      },
      {
        "name": "Laxman Jhula",
        "dist": "1.6 km"
      },
      {
        "name": "Jolly Grant Airport",
        "dist": "34 km"
      },
      {
        "name": "Rishikesh Railway Station",
        "dist": "8.4 km"
      },
      {
        "name": "AIIMS Rishikesh",
        "dist": "12 km"
      },
      {
        "name": "Dehradun",
        "dist": "44 km"
      }
    ],
    "progressItems": [
      {
        "label": "Land acquisition & survey",
        "value": 100
      },
      {
        "label": "Design & documentation",
        "value": 100
      },
      {
        "label": "Statutory approvals",
        "value": 70
      },
      {
        "label": "Site development",
        "value": 0
      }
    ],
    "gallery": [
      "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1416331108676-a22ccb276e35?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80"
    ],
    "faqs": [
      {
        "q": "When does booking open?",
        "a": "Booking opens on receipt of final approval, expected within the current quarter. Registered interest receives 72 hours of priority access."
      },
      {
        "q": "Are these suitable as second homes?",
        "a": "A majority of enquiries so far are for second-home use. Our facility management team offers a caretaking package for non-resident owners."
      }
    ]
  }
];

export const blogPosts: BlogPost[] = [
  {
    "id": "structural-grid-cost",
    "title": "The column grid decides your budget before the design does",
    "category": "Engineering",
    "date": "2026-08-18",
    "readTime": 7,
    "author": "Ar. Rohan Mehta",
    "authorRole": "Principal Architect",
    "featured": true,
    "cover": "https://images.unsplash.com/photo-1487017159836-4e23ece2e4cf?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "Roughly 60% of a building's structural cost is locked in during the first three weeks of design. Here is where it goes, and how to see it coming.",
    "body": [
      {
        "type": "p",
        "text": "There is a moment early in every project — usually week two or three, usually in a room where the client is not present — when someone draws a column grid. It takes about forty minutes. It is rarely revisited. And it will determine somewhere between 55% and 65% of what the structure eventually costs to build."
      },
      {
        "type": "h2",
        "text": "Why the grid carries so much weight"
      },
      {
        "type": "p",
        "text": "A column grid sets three things at once: the span your slab must cross, the load path down to the foundation, and the geometry of everything that has to fit between the columns — parking bays, corridors, service risers. Change the grid after the plan is developed and all three unwind together."
      },
      {
        "type": "p",
        "text": "In basement parking this is unusually visible. A car needs 2.5 m of width and about 5.5 m of depth. Two bays plus a structural column that is not in the way wants a grid somewhere near 8.4 m. Draw the grid at 8.2 m instead, which looks like a rounding difference on paper, and you lose a bay in every second span. Across three basement levels on a mid-sized commercial plot, that is fifty-odd cars."
      },
      {
        "type": "h2",
        "text": "The slab system compounds it"
      },
      {
        "type": "p",
        "text": "Once the span is fixed, the slab system follows, and each option carries a different floor-to-floor penalty. A conventional beam-and-slab arrangement at a 7.5 m span typically needs 500–600 mm of structural depth once you account for the beam. A post-tensioned flat slab across the same span can do it in 200–225 mm."
      },
      {
        "type": "p",
        "text": "On a ten-storey building, that difference is three and a half metres of building height. Within a fixed sanctioned envelope, three and a half metres is an entire additional floor — which is to say the slab decision can add or remove roughly 10% of your saleable area without changing the footprint at all."
      },
      {
        "type": "h2",
        "text": "What to ask for, and when"
      },
      {
        "type": "p",
        "text": "The practical answer is to commission a structural planning study before the architecture hardens. It is a short engagement — three or four weeks — that tests two or three grid and framing strategies against your actual programme and produces a cost per square foot for each."
      },
      {
        "type": "p",
        "text": "The output is unglamorous. It is a table. But it is the only point in the project where changing the answer is free, and it gives you a defensible baseline against which to read every contractor rate that arrives later."
      }
    ]
  },
  {
    "id": "passive-cooling-north-india",
    "title": "Passive cooling still works in a 45°C summer — if you design in section",
    "category": "Sustainability",
    "date": "2026-07-29",
    "readTime": 9,
    "author": "Ar. Ananya Sharma",
    "authorRole": "Design Director",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1449844908441-8829872d2607?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "Two of our buildings hold interior temperatures near 29°C through a Jaipur June without air conditioning. Neither uses any technology invented after 1850.",
    "body": [
      {
        "type": "p",
        "text": "The received wisdom in North Indian practice is that passive cooling is a nice idea that stops working above about 40°C. Our experience says something narrower: passive cooling stops working when it is designed in plan."
      },
      {
        "type": "h2",
        "text": "Plan-thinking versus section-thinking"
      },
      {
        "type": "p",
        "text": "Most sustainability features arrive as plan gestures — a courtyard here, a jaali there, some trees. They are drawn on the plan because that is the drawing everyone looks at. But the thermal behaviour of a building is almost entirely a sectional phenomenon: how high the warm air can rise before it escapes, how deep the shadow falls at 2 pm in May, how much thermal mass sits between the sun and the occupant."
      },
      {
        "type": "h2",
        "text": "Three sectional moves that do the work"
      },
      {
        "type": "p",
        "text": "First, volume. A classroom at 3.9 m with an exposed waffle ceiling holds far more air per occupant than one at 2.9 m with a false ceiling, and gives the ceiling fan a stratified column to work against. At Vidya Bhavan in Jaipur, this alone accounts for a measurable part of the difference."
      },
      {
        "type": "p",
        "text": "Second, self-shading geometry. A stepped jaali that leans out in section shades its own lower courses. The stone never sees the low western sun directly, so it never becomes the radiant heater that a flat west wall inevitably becomes by 4 pm."
      },
      {
        "type": "p",
        "text": "Third, an escape path. Warm air has to go somewhere. A clerestory or a stack vent at the high point of the section converts a sealed room into a chimney. Without it, cross ventilation in plan just moves hot air sideways."
      },
      {
        "type": "h2",
        "text": "The measured result"
      },
      {
        "type": "p",
        "text": "At Vidya Bhavan we logged classroom temperatures through June 2024. The peak recorded reading was 29.4°C on a day when the outside air reached 44.1°C. There is no mechanical cooling in the building. The trust's electricity bill for the new block is lower than for the older, smaller one it replaced."
      },
      {
        "type": "p",
        "text": "None of this is exotic. Deep verandahs, high ceilings, thermal mass and a stack path are the standard vocabulary of pre-electrical building in this climate. What changed is that we stopped drawing them in plan and started sizing them in section."
      }
    ]
  },
  {
    "id": "turnkey-vs-contractor",
    "title": "Turn-key or your own contractor? A straight comparison",
    "category": "Construction",
    "date": "2026-07-11",
    "readTime": 6,
    "author": "Er. Vikram Nair",
    "authorRole": "Head of Construction",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "We offer turn-key delivery, so treat this as a partial account. But the honest comparison has more nuance than either side usually admits.",
    "body": [
      {
        "type": "p",
        "text": "We sell turn-key contracts, so you should read what follows with appropriate suspicion. That said, we also decline turn-key work regularly when it is the wrong fit, and the reasoning behind those refusals is more useful than a sales page."
      },
      {
        "type": "h2",
        "text": "What turn-key actually buys you"
      },
      {
        "type": "p",
        "text": "One contract, one programme, one party who cannot blame anyone else. When the slab is late, there is no argument about whether the architect issued drawings on time, because the same organisation is responsible for both. That single fact removes the most common source of cost and schedule leakage on Indian projects."
      },
      {
        "type": "p",
        "text": "It also gives you a price before the design is fully complete, because the party pricing it is the party completing it. That is genuinely valuable if you are borrowing against the project or reporting to a board."
      },
      {
        "type": "h2",
        "text": "What it costs you"
      },
      {
        "type": "p",
        "text": "Optionality. In a turn-key contract, changing your mind is a variation with a price attached. If you are the kind of client who enjoys the design process and expects to iterate through construction, you will find the structure constraining and expensive."
      },
      {
        "type": "p",
        "text": "You also lose the competitive tension of tendering. A separately tendered contract exposes the construction price to three or four bidders. Turn-key does not. We would argue the coordination savings exceed the tender discount, but we would say that."
      },
      {
        "type": "h2",
        "text": "When we recommend against it"
      },
      {
        "type": "p",
        "text": "If you have an experienced in-house project team, a clear and stable brief, and time to run a proper tender, appointing consultants and a contractor separately will usually cost less. We say this to two or three prospective clients a year."
      },
      {
        "type": "p",
        "text": "If you are a first-time developer, a family building a home while holding a full-time job, or an institution without technical staff, the coordination burden of separate appointments is the thing that will hurt you — not the construction price."
      }
    ]
  },
  {
    "id": "reading-a-soil-report",
    "title": "How to read a soil report without an engineering degree",
    "category": "Engineering",
    "date": "2026-06-24",
    "readTime": 8,
    "author": "Er. Priya Deshmukh",
    "authorRole": "Senior Structural Engineer",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "The four numbers that determine your foundation cost, and the two lines in the report that most clients skip past.",
    "body": [
      {
        "type": "p",
        "text": "A geotechnical report is thirty pages of tables and two pages that matter. If you are commissioning a building, here is how to find the second part."
      },
      {
        "type": "h2",
        "text": "Safe bearing capacity"
      },
      {
        "type": "p",
        "text": "This is the headline number, expressed in kN/m² or t/m². It tells you how much load the soil will carry without excessive settlement. Anything above roughly 200 kN/m² at shallow depth is comfortable for a low-rise building on isolated footings. Below about 100 kN/m², expect a raft or piles, and expect the substructure to become a material line item."
      },
      {
        "type": "h2",
        "text": "Depth of the water table"
      },
      {
        "type": "p",
        "text": "Two consequences. If the water table sits above your basement floor level, you need a tanked waterproofing system and a design that resists uplift — both expensive. And a high water table during excavation means dewatering, which is a running daily cost for as long as the excavation stays open."
      },
      {
        "type": "h2",
        "text": "Soil classification and plasticity index"
      },
      {
        "type": "p",
        "text": "The line to search for is any mention of expansive or black cotton soil, usually accompanied by a plasticity index above about 30. Expansive clay swells when wet and shrinks when dry, which cracks shallow foundations regardless of how well they were designed for load. The remedy is to found below the active zone — under-reamed piles are the usual answer in North India — and it is far cheaper to know this before the foundation is priced."
      },
      {
        "type": "h2",
        "text": "The two lines most clients skip"
      },
      {
        "type": "p",
        "text": "First, the borehole locations. If two boreholes were taken on a 4-acre site, the report is an extrapolation, not a survey. Ask how many, and where. On a sloping or filled site, four is a reasonable minimum."
      },
      {
        "type": "p",
        "text": "Second, the recommendation paragraph at the very end. It usually contains a sentence beginning 'it is recommended that…' followed by the foundation type the geotechnical engineer would choose. If your structural design does not follow it, ask why in writing. There may be a good reason. There should be a reason."
      }
    ]
  },
  {
    "id": "adaptive-reuse-economics",
    "title": "The economics of keeping a building standing",
    "category": "Architecture",
    "date": "2026-06-02",
    "readTime": 7,
    "author": "Ar. Rohan Mehta",
    "authorRole": "Principal Architect",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "Restoration is often assumed to cost more than demolition and rebuild. On the Chandni Haveli project, the arithmetic ran the other way.",
    "body": [
      {
        "type": "p",
        "text": "The standard objection to adaptive reuse is cost. Restoration involves specialist trades, slow work and unpredictable discoveries; new construction is fast and quantifiable. Usually that objection holds. On the Chandni Haveli restoration in Old Delhi, it did not."
      },
      {
        "type": "h2",
        "text": "What made the difference"
      },
      {
        "type": "p",
        "text": "Three things. The site had no vehicular access closer than 140 m, so every load in either direction moved by handcart. Demolition would have meant carting out roughly 900 tonnes of rubble before a single new brick arrived — a cost that does not appear in a standard demolish-and-rebuild comparison because most sites have a road."
      },
      {
        "type": "p",
        "text": "Second, the existing structure was better than it looked. Our condition survey found the lakhori brickwork sound behind the failed cement plaster, and eleven of thirteen timber beams strengthenable in situ. We had budgeted for replacing all thirteen."
      },
      {
        "type": "p",
        "text": "Third, the heritage precinct's approval regime made new construction genuinely uncertain. Restoration approval took nine months. New-build approval, our consultant estimated, would have taken between two and four years with no guaranteed outcome. Time carries a cost that rarely appears in the construction estimate."
      },
      {
        "type": "h2",
        "text": "The general lesson"
      },
      {
        "type": "p",
        "text": "The demolish-versus-restore calculation is usually run on construction cost alone. Run it including disposal, approval risk, programme duration and the embodied carbon you are throwing into a landfill, and the balance shifts more often than the profession assumes."
      },
      {
        "type": "p",
        "text": "It does not always shift far enough. We have also advised clients to demolish, twice in the last three years. But the calculation deserves to be done properly rather than assumed."
      }
    ]
  },
  {
    "id": "buying-under-construction",
    "title": "What to actually check before buying an under-construction home",
    "category": "Real Estate",
    "date": "2026-05-15",
    "readTime": 6,
    "author": "Meera Krishnan",
    "authorRole": "Head of Development",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1590674899484-d5640e854abe?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "We are a developer writing about how to scrutinise developers. Here is the checklist we would want a buyer to bring to us.",
    "body": [
      {
        "type": "p",
        "text": "Buying an unfinished building is an act of faith in an industry that has not always earned it. Here is the diligence we would want a buyer to do on our own projects."
      },
      {
        "type": "h2",
        "text": "Verify the approvals, not the brochure"
      },
      {
        "type": "p",
        "text": "Ask for the RERA registration number and check it yourself on the state portal. The portal lists the sanctioned plan, the declared completion date and — most usefully — any complaints filed. A developer who hesitates at this request has told you something."
      },
      {
        "type": "h2",
        "text": "Walk a completed project"
      },
      {
        "type": "p",
        "text": "Brochure renders tell you about intent; a five-year-old building tells you about execution. Ask to visit a project the developer completed at least three years ago, and once there, look at the things nobody photographs: the condition of the common-area paint, whether the lift is working, whether the STP is running or quietly bypassed, whether the residents' association is at war with the builder."
      },
      {
        "type": "h2",
        "text": "Read the payment plan against the construction plan"
      },
      {
        "type": "p",
        "text": "A construction-linked plan should tie payments to verifiable milestones — foundation complete, tenth slab cast — not to elapsed time. If the schedule front-loads payment well ahead of physical progress, the developer is financing the project with your money at zero interest, and your leverage disappears with each instalment."
      },
      {
        "type": "h2",
        "text": "Ask about the last three handovers"
      },
      {
        "type": "p",
        "text": "Not the marketing answer. Specifically: what date did you commit to at booking, and what date did buyers actually receive keys, for your last three completed projects. The gap between those two numbers is the single most predictive figure available to you."
      }
    ]
  },
  {
    "id": "material-honesty",
    "title": "Three materials, done properly, beat thirty",
    "category": "Design",
    "date": "2026-04-28",
    "readTime": 5,
    "author": "Ar. Ananya Sharma",
    "authorRole": "Design Director",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "A short argument for material restraint, and what it does to a construction budget as well as to a building's appearance.",
    "body": [
      {
        "type": "p",
        "text": "Aranya Residence uses three materials: brick, Kota stone and teak. That was not an aesthetic preference arrived at late — it was a decision made in week one, and it shaped the project's cost as much as its appearance."
      },
      {
        "type": "h2",
        "text": "Restraint is a procurement strategy"
      },
      {
        "type": "p",
        "text": "Every additional material adds a vendor, a lead time, a sample approval cycle, a junction detail with everything it meets, and a trade that has to be sequenced onto site. Three materials produce three junction conditions. Eight materials produce twenty-eight potential ones, and each is a place for water to enter or workmanship to fail."
      },
      {
        "type": "p",
        "text": "Buying deep rather than wide also gets you better material. The teak budget for one house, concentrated into a single species and a single supplier, bought a quality of timber that the same money spread across teak, veneer, laminate and two engineered products would not have."
      },
      {
        "type": "h2",
        "text": "It survives the value-engineering meeting"
      },
      {
        "type": "p",
        "text": "Every project reaches a moment where the budget must come down. A building made of thirty materials offers thirty places to substitute, and each substitution is individually defensible while the cumulative effect quietly dismantles the design. A building made of three offers nowhere to hide: you either keep the brick or you have a different building, and that clarity tends to protect the good decisions."
      },
      {
        "type": "h2",
        "text": "The caveat"
      },
      {
        "type": "p",
        "text": "Restraint only works if the three materials are genuinely appropriate. Three wrong materials used consistently is just a consistently wrong building. The discipline is in the selection, not the arithmetic."
      }
    ]
  },
  {
    "id": "practice-note-2026",
    "title": "Practice note: what we learned building through 2026",
    "category": "Company News",
    "date": "2026-03-20",
    "readTime": 6,
    "author": "Ar. Rohan Mehta",
    "authorRole": "Principal Architect",
    "featured": false,
    "cover": "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1200&q=80",
    "excerpt": "Four completed projects, one difficult restoration and a hiring push. An honest year-end note, including the things that went badly.",
    "body": [
      {
        "type": "p",
        "text": "We completed four projects this year and started six. Rather than a portfolio summary, here is what changed in how we work — including two things we got wrong."
      },
      {
        "type": "h2",
        "text": "Federated modelling before tender is now non-negotiable"
      },
      {
        "type": "p",
        "text": "We began insisting on a coordinated services model before any project goes to tender. On Meridian Corporate Park the model caught 340 clashes that would otherwise have been discovered on site. Site rework on that project was close to zero. We now build this into every commercial appointment as standard scope."
      },
      {
        "type": "h2",
        "text": "Mock-ups earn their cost"
      },
      {
        "type": "p",
        "text": "The stone jaali at Vidya Bhavan cracked during its first summer as a full-scale mock-up, because we had connected it rigidly to the frame. Finding that on a two-metre trial panel cost a few lakh rupees. Finding it on a finished ninety-metre facade would have cost a great deal more, and would have been our liability."
      },
      {
        "type": "h2",
        "text": "What went badly"
      },
      {
        "type": "p",
        "text": "We under-resourced the approvals stage on Prakriti Enclave, assuming the Dehradun process would resemble the NCR one. It does not, and we lost roughly four months learning that. Registrants were informed, but it was our misjudgement and it cost them time."
      },
      {
        "type": "p",
        "text": "We also lost two good engineers to competitors mid-year, in both cases because we had not made the progression path clear enough. We have restructured how project responsibility is assigned as a direct result — it is now attached to named engineers rather than to seniority."
      },
      {
        "type": "h2",
        "text": "Next year"
      },
      {
        "type": "p",
        "text": "Two turn-key launches, the Baugh Villas masterplan through approval, and a deliberate slowing of new commercial intake so that the practice's growth stays behind its hiring rather than ahead of it."
      }
    ]
  }
];

export const jobs: Job[] = [
  {
    "id": "senior-architect",
    "title": "Senior Architect",
    "department": "Architecture",
    "location": "Gurugram",
    "type": "Full-time",
    "experience": "6–9 years",
    "posted": "2026-08-28",
    "salary": "₹18 – 26 LPA",
    "summary": "Lead residential and institutional projects from concept through construction, with direct client contact and full authorship of your schemes.",
    "about": "You will run two to three projects concurrently, owning the design from first site visit to handover. This is a project-leading role, not a production one — you will present to clients yourself, defend your decisions in review, and be on site often enough that the contractor knows your name.",
    "responsibilities": [
      "Lead design development from concept to GFC across concurrent projects",
      "Present schemes directly to clients and statutory authorities",
      "Coordinate with in-house structural and services engineers from concept stage",
      "Review and mentor the work of two to three junior architects",
      "Attend site through construction and resolve design queries on the spot",
      "Own the drawing set's quality and internal consistency"
    ],
    "requirements": [
      "B.Arch. with COA registration",
      "6–9 years of post-qualification experience in practice",
      "Demonstrated authorship of at least two built projects",
      "Fluent in Revit and AutoCAD; comfortable presenting by hand",
      "Working knowledge of NBC and local development control regulations",
      "Willing to be on site regularly — this is not a studio-only role"
    ],
    "preferred": [
      "Experience with courtyard or passive-cooled typologies",
      "Exposure to institutional or healthcare projects",
      "Familiarity with IGBC or GRIHA documentation"
    ]
  },
  {
    "id": "structural-engineer",
    "title": "Structural Engineer",
    "department": "Engineering",
    "location": "Gurugram",
    "type": "Full-time",
    "experience": "3–6 years",
    "posted": "2026-08-21",
    "salary": "₹12 – 18 LPA",
    "summary": "Design RCC and steel structures for buildings you will also see built, sitting alongside the architects rather than receiving their drawings by email.",
    "about": "Our engineers are in the room during concept design. You will size structures for projects from the earliest massing studies, and you will visit the sites where your reinforcement details get executed. Analysis is a large part of the job, but it is not the whole job.",
    "responsibilities": [
      "Analyse and design RCC and structural steel systems using ETABS or STAAD",
      "Produce GFC structural drawings and bar bending schedules",
      "Participate in concept design reviews alongside the architecture team",
      "Interpret geotechnical reports and select appropriate foundation systems",
      "Carry out site inspections and approve reinforcement before pours",
      "Support peer reviews and structural audits of existing buildings"
    ],
    "requirements": [
      "B.E./B.Tech in Civil Engineering; M.Tech in Structures preferred",
      "3–6 years designing building structures in practice",
      "Proficiency in ETABS or STAAD.Pro and AutoCAD",
      "Sound working knowledge of IS 456, IS 800 and IS 1893",
      "Ability to explain a structural decision to a non-engineer"
    ],
    "preferred": [
      "Post-tensioned slab design experience",
      "Seismic retrofit or structural audit exposure",
      "Familiarity with pre-engineered steel buildings"
    ]
  },
  {
    "id": "site-engineer",
    "title": "Site Engineer",
    "department": "Construction",
    "location": "Noida",
    "type": "Full-time",
    "experience": "2–5 years",
    "posted": "2026-08-14",
    "salary": "₹8 – 13 LPA",
    "summary": "Run day-to-day execution at Skyline Atria, our 216-apartment development currently at level 14 of 22.",
    "about": "This is a site-based role at a live high-rise project. You will own a work front, hold the quality checklist, and be the person who says a pour does not happen until the reinforcement is right. It is demanding work with a clear progression path into project management.",
    "responsibilities": [
      "Supervise daily construction activity against the approved drawings",
      "Conduct quality checks and gate concrete pours against the checklist",
      "Maintain daily progress reports, material records and labour deployment",
      "Coordinate subcontractors and resolve on-site sequencing conflicts",
      "Enforce site safety protocols and record compliance",
      "Raise RFIs promptly and track their closure"
    ],
    "requirements": [
      "B.E./B.Tech or Diploma in Civil Engineering",
      "2–5 years of building site experience",
      "Ability to read structural and architectural drawings fluently",
      "Comfortable with AutoCAD and MS Project or Primavera",
      "Willing to be site-based full time"
    ],
    "preferred": [
      "High-rise residential experience",
      "Exposure to post-tensioned slab construction",
      "Safety certification (NEBOSH or equivalent)"
    ]
  },
  {
    "id": "project-manager",
    "title": "Project Manager — Turn-Key",
    "department": "Project Management",
    "location": "Gurugram",
    "type": "Full-time",
    "experience": "8–12 years",
    "posted": "2026-08-05",
    "salary": "₹22 – 32 LPA",
    "summary": "Own the cost, programme and quality of a turn-key development end to end, with authority matching the responsibility.",
    "about": "You will carry a development from feasibility through handover, with the design, engineering and construction teams reporting into your programme. This role has genuine decision authority — including the authority to stop work — and correspondingly genuine accountability.",
    "responsibilities": [
      "Own the master programme and cost plan for one major development",
      "Chair weekly coordination between design, engineering and site teams",
      "Approve variations, certify payments and manage the contract",
      "Report progress, risk and cost to the leadership team monthly",
      "Manage statutory approvals and utility connections to completion",
      "Lead handover, snagging and defect liability closure"
    ],
    "requirements": [
      "B.E./B.Tech in Civil Engineering or B.Arch.",
      "8–12 years in project management on building projects",
      "Delivered at least one project above ₹50 Cr in construction value",
      "Strong command of Primavera or MS Project and cost reporting",
      "Contract administration experience under FIDIC or standard Indian forms"
    ],
    "preferred": [
      "PMP or equivalent certification",
      "Residential development experience",
      "Prior turn-key or design-build delivery"
    ]
  },
  {
    "id": "interior-designer",
    "title": "Interior Designer",
    "department": "Interior Design",
    "location": "Gurugram",
    "type": "Full-time",
    "experience": "3–5 years",
    "posted": "2026-07-24",
    "salary": "₹9 – 14 LPA",
    "summary": "Detail interiors to fabrication standard for residences and show apartments, working alongside the architects who designed the shell.",
    "about": "We treat interiors as a continuation of the architecture, which means you will be involved before the ceiling is closed and the services are fixed. Detailing is the core of this role — our joinery packs go to fabricators at 1:5, and they are expected to be buildable without a phone call.",
    "responsibilities": [
      "Develop space plans, material palettes and lighting layouts",
      "Produce joinery and detail drawings at fabrication scale",
      "Specify FF&E and manage sample approvals with vendors",
      "Coordinate interior services with the architecture and MEP teams",
      "Supervise fit-out on site and resolve fabrication queries",
      "Style completed projects for photography"
    ],
    "requirements": [
      "Degree or diploma in Interior Design or Architecture",
      "3–5 years detailing interiors in practice",
      "Strong detailing ability — portfolio must include joinery sections",
      "Proficiency in AutoCAD, SketchUp and Adobe Creative Suite",
      "Knowledge of the Indian vendor and material market"
    ],
    "preferred": [
      "Revit capability",
      "Experience with high-end residential fit-out",
      "Lighting design exposure"
    ]
  },
  {
    "id": "quantity-surveyor",
    "title": "Quantity Surveyor",
    "department": "Project Management",
    "location": "Remote / Hybrid",
    "type": "Full-time",
    "experience": "4–7 years",
    "posted": "2026-07-10",
    "salary": "₹11 – 16 LPA",
    "summary": "Prepare estimates, verify quantities and hold the cost line across a portfolio of live projects.",
    "about": "You will be the person who says what something actually costs. The role covers pre-contract estimating and post-contract measurement across several concurrent projects, working with our own site teams and with external contractors on PMC engagements.",
    "responsibilities": [
      "Prepare detailed BOQs and cost estimates from drawing sets",
      "Verify contractor quantities and recommend interim payments",
      "Maintain the cost plan and report variance monthly",
      "Evaluate variation claims against contract provisions",
      "Support tender evaluation and rate analysis",
      "Prepare final accounts at project close-out"
    ],
    "requirements": [
      "B.E./B.Tech in Civil Engineering or a Quantity Surveying qualification",
      "4–7 years of building QS experience",
      "Fluent in rate analysis and CPWD/DSR schedules",
      "Advanced spreadsheet capability; measurement software an advantage",
      "Precision and the confidence to defend a number"
    ],
    "preferred": [
      "RICS pathway or membership",
      "Experience across both client-side and contractor-side roles",
      "Familiarity with Candy or CostX"
    ]
  }
];

export const floorPlans: FloorPlan[] = [
  {
    "id": "fp-aranya-courtyard",
    "code": "IND-FP-2417",
    "name": "Aranya Courtyard Villa",
    "category": "Residential",
    "infrastructure": "Independent Villa",
    "style": "Contemporary",
    "builtUpArea": 2450,
    "carpetArea": 2080,
    "dim": {
      "w": 46,
      "d": 54
    },
    "floors": 2,
    "bedrooms": 4,
    "bathrooms": 4,
    "facing": "North-East",
    "flooring": [
      "Kota Stone",
      "Engineered Wood"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 18500,
    "mrp": 24000,
    "rating": 4.9,
    "reviews": 34,
    "sales": 128,
    "author": "Ar. Rohan Mehta",
    "released": "2026-04-12",
    "compliance": [
      "NBC 2016",
      "Vastu compliant",
      "IGBC-ready"
    ],
    "featured": true,
    "sampleRoom": 3,
    "excerpt": "Inward-facing courtyard plan with a shaded verandah spine — the layout behind our Gurugram residence.",
    "description": "A two-storey courtyard house organised around a central shaded void, with all principal rooms opening inward and a solid, protective street facade. The verandah running along the courtyard doubles as circulation and as the family's most-used room, which removes the need for a separate corridor entirely.",
    "rooms": [
      {
        "n": "Living / Dining",
        "a": 420,
        "t": "living"
      },
      {
        "n": "Courtyard",
        "a": 300,
        "t": "generic"
      },
      {
        "n": "Kitchen",
        "a": 165,
        "t": "kitchen"
      },
      {
        "n": "Master Bedroom",
        "a": 240,
        "t": "bed"
      },
      {
        "n": "Bedroom 02",
        "a": 190,
        "t": "bed"
      },
      {
        "n": "Bedroom 03",
        "a": 180,
        "t": "bed"
      },
      {
        "n": "Master Bath",
        "a": 85,
        "t": "bath"
      },
      {
        "n": "Common Bath",
        "a": 70,
        "t": "bath"
      },
      {
        "n": "Study",
        "a": 120,
        "t": "office"
      },
      {
        "n": "Utility",
        "a": 80,
        "t": "utility"
      }
    ]
  },
  {
    "id": "fp-meridian-office",
    "code": "IND-FP-3102",
    "name": "Meridian Office Floor Plate",
    "category": "Commercial",
    "infrastructure": "Office Floor",
    "style": "Minimal",
    "builtUpArea": 12400,
    "carpetArea": 10900,
    "dim": {
      "w": 132,
      "d": 96
    },
    "floors": 1,
    "bedrooms": 0,
    "bathrooms": 4,
    "facing": "North",
    "flooring": [
      "Polished Concrete",
      "Vitrified Tile"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 46000,
    "mrp": 58000,
    "rating": 4.8,
    "reviews": 21,
    "sales": 46,
    "author": "Er. Kavita Iyer",
    "released": "2026-02-28",
    "compliance": [
      "NBC 2016",
      "IGBC Gold pathway",
      "Fire NOC ready"
    ],
    "featured": true,
    "sampleRoom": 5,
    "excerpt": "A 12,400 sq.ft. plate on an 8.4 × 7.8 m grid — no workstation more than 12 m from a facade.",
    "description": "An efficient open-plan office floor plate built on the grid we developed for Meridian Corporate Park. The core is pushed to one edge so the plate reads as a single uninterrupted space, and the depth is held at a level where daylight reaches every workstation.",
    "rooms": [
      {
        "n": "Open Workspace",
        "a": 4800,
        "t": "office"
      },
      {
        "n": "Collaboration Zone",
        "a": 1200,
        "t": "meeting"
      },
      {
        "n": "Board Room",
        "a": 620,
        "t": "meeting"
      },
      {
        "n": "Meeting Room 01",
        "a": 320,
        "t": "meeting"
      },
      {
        "n": "Meeting Room 02",
        "a": 320,
        "t": "meeting"
      },
      {
        "n": "Reception",
        "a": 540,
        "t": "living"
      },
      {
        "n": "Pantry",
        "a": 420,
        "t": "kitchen"
      },
      {
        "n": "Server / IT",
        "a": 260,
        "t": "storage"
      },
      {
        "n": "Washrooms",
        "a": 480,
        "t": "bath"
      },
      {
        "n": "Core / Lifts",
        "a": 640,
        "t": "generic"
      }
    ]
  },
  {
    "id": "fp-kalindi-duplex",
    "code": "IND-FP-1884",
    "name": "Kalindi Terrace Duplex",
    "category": "Residential",
    "infrastructure": "Duplex",
    "style": "Contemporary",
    "builtUpArea": 1980,
    "carpetArea": 1690,
    "dim": {
      "w": 34,
      "d": 52
    },
    "floors": 2,
    "bedrooms": 3,
    "bathrooms": 3,
    "facing": "South-East",
    "flooring": [
      "Engineered Wood",
      "Kota Stone"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF"
    ],
    "price": 14500,
    "mrp": 18000,
    "rating": 4.7,
    "reviews": 28,
    "sales": 96,
    "author": "Ar. Ananya Sharma",
    "released": "2026-03-19",
    "compliance": [
      "NBC 2016",
      "Hill-slope adapted"
    ],
    "featured": false,
    "sampleRoom": 2,
    "excerpt": "Stepped duplex for sloping sites — every unit gets a private terrace and an uninterrupted view.",
    "description": "Drawn for hillside plots where cutting a flat platform is prohibitively expensive. The section steps with the contour so the roof of the lower tier becomes the terrace of the upper, and the external stepped street replaces an internal corridor.",
    "rooms": [
      {
        "n": "Living",
        "a": 330,
        "t": "living"
      },
      {
        "n": "Dining",
        "a": 190,
        "t": "dining"
      },
      {
        "n": "Kitchen",
        "a": 145,
        "t": "kitchen"
      },
      {
        "n": "Master Bedroom",
        "a": 215,
        "t": "bed"
      },
      {
        "n": "Bedroom 02",
        "a": 165,
        "t": "bed"
      },
      {
        "n": "Terrace",
        "a": 240,
        "t": "generic"
      },
      {
        "n": "Bath 01",
        "a": 65,
        "t": "bath"
      },
      {
        "n": "Bath 02",
        "a": 60,
        "t": "bath"
      },
      {
        "n": "Store",
        "a": 70,
        "t": "storage"
      }
    ]
  },
  {
    "id": "fp-sattva-warehouse",
    "code": "IND-FP-4420",
    "name": "Sattva Warehouse Shell",
    "category": "Industrial",
    "infrastructure": "Warehouse",
    "style": "Industrial",
    "builtUpArea": 24000,
    "carpetArea": 23100,
    "dim": {
      "w": 200,
      "d": 120
    },
    "floors": 1,
    "bedrooms": 0,
    "bathrooms": 2,
    "facing": "East",
    "flooring": [
      "Epoxy Screed",
      "Polished Concrete"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF"
    ],
    "price": 38000,
    "mrp": 45000,
    "rating": 4.9,
    "reviews": 12,
    "sales": 31,
    "author": "Er. Vikram Nair",
    "released": "2025-11-08",
    "compliance": [
      "NBC 2016",
      "Factories Act layout",
      "Fire NOC ready"
    ],
    "featured": false,
    "sampleRoom": 4,
    "excerpt": "32 m clear-span PEB shed with a vibration-isolated machine bay and north-light monitors.",
    "description": "A pre-engineered steel warehouse and light-manufacturing shell with a 32 m clear span, north-light roof monitors that cut daytime lighting load, and a structurally isolated bay for vibration-sensitive equipment.",
    "rooms": [
      {
        "n": "Production Floor",
        "a": 12800,
        "t": "generic"
      },
      {
        "n": "CNC / Machine Bay",
        "a": 3600,
        "t": "storage"
      },
      {
        "n": "Raw Material Store",
        "a": 2400,
        "t": "storage"
      },
      {
        "n": "Finished Goods",
        "a": 2200,
        "t": "storage"
      },
      {
        "n": "QC Laboratory",
        "a": 900,
        "t": "office"
      },
      {
        "n": "Admin Block",
        "a": 1100,
        "t": "office"
      },
      {
        "n": "Amenities",
        "a": 620,
        "t": "bath"
      },
      {
        "n": "Loading Dock",
        "a": 1400,
        "t": "generic"
      }
    ]
  },
  {
    "id": "fp-vidya-classroom",
    "code": "IND-FP-2760",
    "name": "Vidya Classroom Block",
    "category": "Institutional",
    "infrastructure": "School Block",
    "style": "Traditional",
    "builtUpArea": 8600,
    "carpetArea": 7400,
    "dim": {
      "w": 148,
      "d": 62
    },
    "floors": 3,
    "bedrooms": 0,
    "bathrooms": 6,
    "facing": "North",
    "flooring": [
      "Kota Stone",
      "Anti-skid Ceramic"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 32000,
    "mrp": 40000,
    "rating": 5,
    "reviews": 17,
    "sales": 54,
    "author": "Ar. Rohan Mehta",
    "released": "2026-01-22",
    "compliance": [
      "NBC 2016",
      "CBSE norms",
      "Barrier-free access"
    ],
    "featured": true,
    "sampleRoom": 0,
    "excerpt": "Passive-cooled classrooms holding under 30°C in a Jaipur June — no air conditioning.",
    "description": "The academic block layout from our Jaipur project: classrooms on the north edge with clerestory glazing, all circulation pushed to a double-height western verandah that acts as a thermal buffer behind a self-shading stone jaali.",
    "rooms": [
      {
        "n": "Classroom 01",
        "a": 640,
        "t": "office"
      },
      {
        "n": "Classroom 02",
        "a": 640,
        "t": "office"
      },
      {
        "n": "Classroom 03",
        "a": 640,
        "t": "office"
      },
      {
        "n": "Classroom 04",
        "a": 640,
        "t": "office"
      },
      {
        "n": "Science Lab",
        "a": 880,
        "t": "office"
      },
      {
        "n": "Library",
        "a": 920,
        "t": "meeting"
      },
      {
        "n": "Verandah",
        "a": 1480,
        "t": "generic"
      },
      {
        "n": "Staff Room",
        "a": 420,
        "t": "meeting"
      },
      {
        "n": "Washrooms",
        "a": 520,
        "t": "bath"
      },
      {
        "n": "Stair / Services",
        "a": 380,
        "t": "generic"
      }
    ]
  },
  {
    "id": "fp-prakriti-cottage",
    "code": "IND-FP-1290",
    "name": "Prakriti Hillside Cottage",
    "category": "Residential",
    "infrastructure": "Farmhouse",
    "style": "Minimal",
    "builtUpArea": 1450,
    "carpetArea": 1240,
    "dim": {
      "w": 38,
      "d": 42
    },
    "floors": 1,
    "bedrooms": 2,
    "bathrooms": 2,
    "facing": "South",
    "flooring": [
      "Kota Stone",
      "Engineered Wood"
    ],
    "formats": [
      "DWG",
      "PDF"
    ],
    "price": 9500,
    "mrp": 12500,
    "rating": 4.6,
    "reviews": 41,
    "sales": 187,
    "author": "Ar. Ananya Sharma",
    "released": "2026-05-06",
    "compliance": [
      "NBC 2016",
      "Seismic Zone IV"
    ],
    "featured": false,
    "sampleRoom": 1,
    "excerpt": "A compact two-bedroom retreat with a deep south verandah and a wood-burning core.",
    "description": "A single-storey cottage for hill plots, planned around a central hearth with a deep south-facing verandah that collects winter sun and shades the glazing through summer. Deliberately small, with generous ceiling height.",
    "rooms": [
      {
        "n": "Living / Hearth",
        "a": 340,
        "t": "living"
      },
      {
        "n": "Verandah",
        "a": 250,
        "t": "generic"
      },
      {
        "n": "Kitchen",
        "a": 130,
        "t": "kitchen"
      },
      {
        "n": "Master Bedroom",
        "a": 195,
        "t": "bed"
      },
      {
        "n": "Bedroom 02",
        "a": 150,
        "t": "bed"
      },
      {
        "n": "Bath 01",
        "a": 60,
        "t": "bath"
      },
      {
        "n": "Bath 02",
        "a": 55,
        "t": "bath"
      },
      {
        "n": "Store",
        "a": 60,
        "t": "storage"
      }
    ]
  },
  {
    "id": "fp-nilgiri-retail",
    "code": "IND-FP-0860",
    "name": "Nilgiri Retail Unit",
    "category": "Commercial",
    "infrastructure": "Retail Unit",
    "style": "Contemporary",
    "builtUpArea": 860,
    "carpetArea": 760,
    "dim": {
      "w": 22,
      "d": 40
    },
    "floors": 1,
    "bedrooms": 0,
    "bathrooms": 1,
    "facing": "West",
    "flooring": [
      "Vitrified Tile",
      "Polished Concrete"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF"
    ],
    "price": 6500,
    "mrp": 8500,
    "rating": 4.5,
    "reviews": 52,
    "sales": 214,
    "author": "Er. Priya Deshmukh",
    "released": "2026-06-14",
    "compliance": [
      "NBC 2016",
      "Shop & Establishment norms"
    ],
    "featured": false,
    "sampleRoom": 0,
    "excerpt": "Colonnade-facing shop unit with mezzanine provision — the module from our Chandigarh arcade.",
    "description": "A repeatable neighbourhood retail module designed to open onto a shaded colonnade rather than an internal mall corridor, so the unit carries its own street frontage and no common-area cooling load.",
    "rooms": [
      {
        "n": "Retail Floor",
        "a": 480,
        "t": "retail"
      },
      {
        "n": "Display Front",
        "a": 120,
        "t": "retail"
      },
      {
        "n": "Back Store",
        "a": 110,
        "t": "storage"
      },
      {
        "n": "Staff / WC",
        "a": 50,
        "t": "bath"
      }
    ]
  },
  {
    "id": "fp-anantara-3bhk",
    "code": "IND-FP-1920",
    "name": "Anantara 3BHK Apartment",
    "category": "Residential",
    "infrastructure": "Apartment Unit",
    "style": "Contemporary",
    "builtUpArea": 1920,
    "carpetArea": 1610,
    "dim": {
      "w": 44,
      "d": 46
    },
    "floors": 1,
    "bedrooms": 3,
    "bathrooms": 3,
    "facing": "North-West",
    "flooring": [
      "Vitrified Tile",
      "Engineered Wood"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 12500,
    "mrp": 16000,
    "rating": 4.8,
    "reviews": 63,
    "sales": 241,
    "author": "Ar. Sameer Qureshi",
    "released": "2026-04-30",
    "compliance": [
      "NBC 2016",
      "RERA carpet definition",
      "Vastu compliant"
    ],
    "featured": true,
    "sampleRoom": 4,
    "excerpt": "Dual-aspect 3BHK with 2.1 m deep balconies that are actually usable, not drying racks.",
    "description": "A dual-aspect apartment unit planned so that living and master bedroom both hold a corner. Balconies are recessed rather than projecting, at a depth that takes a table and two chairs.",
    "rooms": [
      {
        "n": "Living / Dining",
        "a": 420,
        "t": "living"
      },
      {
        "n": "Kitchen",
        "a": 150,
        "t": "kitchen"
      },
      {
        "n": "Master Bedroom",
        "a": 230,
        "t": "bed"
      },
      {
        "n": "Bedroom 02",
        "a": 175,
        "t": "bed"
      },
      {
        "n": "Bedroom 03",
        "a": 160,
        "t": "bed"
      },
      {
        "n": "Balcony",
        "a": 180,
        "t": "generic"
      },
      {
        "n": "Master Bath",
        "a": 75,
        "t": "bath"
      },
      {
        "n": "Bath 02",
        "a": 60,
        "t": "bath"
      },
      {
        "n": "Utility",
        "a": 70,
        "t": "utility"
      }
    ]
  },
  {
    "id": "fp-aurum-clinic",
    "code": "IND-FP-3410",
    "name": "Aurum Diagnostic Suite",
    "category": "Institutional",
    "infrastructure": "Clinic",
    "style": "Minimal",
    "builtUpArea": 3400,
    "carpetArea": 2900,
    "dim": {
      "w": 66,
      "d": 54
    },
    "floors": 1,
    "bedrooms": 0,
    "bathrooms": 3,
    "facing": "East",
    "flooring": [
      "Anti-skid Ceramic",
      "Vitrified Tile"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 26500,
    "mrp": 33000,
    "rating": 4.9,
    "reviews": 15,
    "sales": 38,
    "author": "Er. Kavita Iyer",
    "released": "2026-02-11",
    "compliance": [
      "NBC 2016",
      "NABH layout norms",
      "Barrier-free access"
    ],
    "featured": false,
    "sampleRoom": 2,
    "excerpt": "Three separated circulation routes — public, clinical and sterile — that never cross.",
    "description": "A diagnostic and outpatient suite where the circulation diagram was drawn before the rooms. Public, clinical-staff and sterile-supply routes are fully separated and meet only at controlled thresholds.",
    "rooms": [
      {
        "n": "Waiting / Reception",
        "a": 620,
        "t": "living"
      },
      {
        "n": "Consulting 01",
        "a": 180,
        "t": "office"
      },
      {
        "n": "Consulting 02",
        "a": 180,
        "t": "office"
      },
      {
        "n": "Imaging Room",
        "a": 420,
        "t": "storage"
      },
      {
        "n": "Pathology Lab",
        "a": 380,
        "t": "office"
      },
      {
        "n": "Sample Collection",
        "a": 160,
        "t": "office"
      },
      {
        "n": "Sterile Store",
        "a": 190,
        "t": "storage"
      },
      {
        "n": "Staff Room",
        "a": 210,
        "t": "meeting"
      },
      {
        "n": "Washrooms",
        "a": 240,
        "t": "bath"
      }
    ]
  },
  {
    "id": "fp-baugh-rowhouse",
    "code": "IND-FP-1680",
    "name": "Baugh Row House",
    "category": "Residential",
    "infrastructure": "Row House",
    "style": "Traditional",
    "builtUpArea": 1680,
    "carpetArea": 1420,
    "dim": {
      "w": 26,
      "d": 62
    },
    "floors": 2,
    "bedrooms": 3,
    "bathrooms": 3,
    "facing": "North",
    "flooring": [
      "Terrazzo",
      "Kota Stone"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF"
    ],
    "price": 11500,
    "mrp": 15000,
    "rating": 4.7,
    "reviews": 36,
    "sales": 143,
    "author": "Ar. Rohan Mehta",
    "released": "2026-03-02",
    "compliance": [
      "NBC 2016",
      "Vastu compliant"
    ],
    "featured": false,
    "sampleRoom": 0,
    "excerpt": "Narrow-frontage row house with a rear light court that keeps the middle of the plan daylit.",
    "description": "Designed for 26-foot frontages where the party walls are blind on both sides. A rear light court and a top-lit stair keep daylight in the centre of a deep plan without borrowing from the neighbours.",
    "rooms": [
      {
        "n": "Living",
        "a": 290,
        "t": "living"
      },
      {
        "n": "Dining",
        "a": 175,
        "t": "dining"
      },
      {
        "n": "Kitchen",
        "a": 135,
        "t": "kitchen"
      },
      {
        "n": "Light Court",
        "a": 120,
        "t": "generic"
      },
      {
        "n": "Master Bedroom",
        "a": 200,
        "t": "bed"
      },
      {
        "n": "Bedroom 02",
        "a": 155,
        "t": "bed"
      },
      {
        "n": "Bath 01",
        "a": 62,
        "t": "bath"
      },
      {
        "n": "Bath 02",
        "a": 55,
        "t": "bath"
      },
      {
        "n": "Utility",
        "a": 65,
        "t": "utility"
      }
    ]
  },
  {
    "id": "fp-skyline-studio",
    "code": "IND-FP-0640",
    "name": "Skyline Studio Compact",
    "category": "Residential",
    "infrastructure": "Apartment Unit",
    "style": "Minimal",
    "builtUpArea": 640,
    "carpetArea": 545,
    "dim": {
      "w": 24,
      "d": 28
    },
    "floors": 1,
    "bedrooms": 1,
    "bathrooms": 1,
    "facing": "South-West",
    "flooring": [
      "Vitrified Tile"
    ],
    "formats": [
      "DWG",
      "PDF"
    ],
    "price": 4500,
    "mrp": 6000,
    "rating": 4.4,
    "reviews": 78,
    "sales": 312,
    "author": "Er. Priya Deshmukh",
    "released": "2026-06-28",
    "compliance": [
      "NBC 2016",
      "RERA carpet definition"
    ],
    "featured": false,
    "sampleRoom": 0,
    "excerpt": "A 640 sq.ft. studio that still separates sleeping from living, without a corridor.",
    "description": "A compact studio unit for rental stock. The service wall is consolidated on one side so the remaining space stays a single flexible volume, with a half-height storage spine separating the sleeping alcove.",
    "rooms": [
      {
        "n": "Living / Sleeping",
        "a": 290,
        "t": "living"
      },
      {
        "n": "Kitchenette",
        "a": 95,
        "t": "kitchen"
      },
      {
        "n": "Bathroom",
        "a": 55,
        "t": "bath"
      },
      {
        "n": "Balcony",
        "a": 70,
        "t": "generic"
      }
    ]
  },
  {
    "id": "fp-ivory-podium",
    "code": "IND-FP-5800",
    "name": "Ivory Mixed-Use Podium",
    "category": "Mixed-Use",
    "infrastructure": "Mixed-Use Podium",
    "style": "Contemporary",
    "builtUpArea": 15800,
    "carpetArea": 13600,
    "dim": {
      "w": 158,
      "d": 104
    },
    "floors": 2,
    "bedrooms": 0,
    "bathrooms": 8,
    "facing": "North-East",
    "flooring": [
      "Italian Marble",
      "Polished Concrete",
      "Vitrified Tile"
    ],
    "formats": [
      "DWG",
      "DXF",
      "PDF",
      "RVT"
    ],
    "price": 48000,
    "mrp": 62000,
    "rating": 4.8,
    "reviews": 9,
    "sales": 22,
    "author": "Er. Kavita Iyer",
    "released": "2025-12-15",
    "compliance": [
      "NBC 2016",
      "IGBC Gold pathway",
      "Fire NOC ready",
      "Barrier-free access"
    ],
    "featured": true,
    "sampleRoom": 6,
    "excerpt": "Retail podium with an office deck above and a naturally ventilated central atrium.",
    "description": "A two-level mixed-use podium: retail at grade addressing the street, office suites on the deck above, and a full-height planted atrium that handles smoke extraction and removes the need for a separate pressurisation shaft.",
    "rooms": [
      {
        "n": "Retail Unit 01",
        "a": 1450,
        "t": "retail"
      },
      {
        "n": "Retail Unit 02",
        "a": 1250,
        "t": "retail"
      },
      {
        "n": "Retail Unit 03",
        "a": 1100,
        "t": "retail"
      },
      {
        "n": "Atrium",
        "a": 1800,
        "t": "generic"
      },
      {
        "n": "Food Court",
        "a": 2100,
        "t": "dining"
      },
      {
        "n": "Office Suite A",
        "a": 1600,
        "t": "office"
      },
      {
        "n": "Office Suite B",
        "a": 1400,
        "t": "office"
      },
      {
        "n": "Service Core",
        "a": 900,
        "t": "generic"
      },
      {
        "n": "Washrooms",
        "a": 760,
        "t": "bath"
      },
      {
        "n": "Back of House",
        "a": 640,
        "t": "storage"
      }
    ]
  }
];

