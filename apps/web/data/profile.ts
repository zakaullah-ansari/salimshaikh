/**
 * Single source of truth for Dr. Salim G. Shaikh's academic portfolio.
 *
 * Data policy: every credential, date, degree, publication, and course below
 * comes directly from the provided AIKTC staff profile / Scholar summary.
 * No citation counts, h-index, co-author lists, email addresses, or unverified
 * profile IDs are fabricated. External links use scoped searches until exact
 * profile URLs are supplied.
 */

export type SocialPlatform = "scholar" | "linkedin" | "email" | "website"

export interface SocialLink {
  platform: SocialPlatform
  label: string
  href: string
  description: string
}

export interface NavItem {
  label: string
  /** Hash anchor (`#about`) or absolute path with hash (`/#about`). */
  href: string
}

export interface Education {
  id: string
  degree: string
  field: string
  institution: string
  year: string
  /** Exact conferral date when provided (e.g. Ph.D.). */
  awardedOn?: string
  thesis?: string
  isDoctorate?: boolean
}

export type ResearchIcon =
  "brain" | "heart-pulse" | "shield-check" | "radio" | "cloud-rain" | "watch"

export type ResearchVisual =
  "pipeline" | "flow" | "ensemble" | "network" | "forecast" | "wearable"

export interface ResearchArea {
  id: string
  eyebrow: string
  title: string
  description: string
  icon: ResearchIcon
  tags: string[]
  visual: ResearchVisual
  /** Spans two columns in the UIAble-style asymmetric bento grid. */
  wide?: boolean
  flagship?: boolean
}

export type PublicationTopic =
  "Dengue Prediction" | "Recommender Systems" | "IoT & Wearables"

export interface Publication {
  id: string
  title: string
  venue: string
  publisher?: string
  year: number
  isReview: boolean
  /** Canonical `PublicationTopic`s plus any additional admin-managed topics. */
  topics: string[]
  /**
   * Optional co-author list. Intentionally omitted because co-author metadata
   * was not included in the source brief; link out to Scholar for full records.
   */
  authors?: string[]
  /** Direct Google Scholar title lookup (or verified DOI / publisher record URL). */
  scholarUrl: string
  /** Truthful outbound CTA label for `scholarUrl` (Scholar vs DOI / venue record). */
  recordLabel?: string
  /** Bare DOI (`10.xxxx/…`) when one is recorded; feeds `ScholarlyArticle` JSON-LD. */
  doi?: string
}

export type CourseCategory =
  "Data & Information" | "Systems" | "Networks" | "Programming"

export interface Course {
  id: string
  title: string
  /** Canonical `CourseCategory` or an admin-managed category label. */
  category: string
}

function scholarTitleSearch(title: string): string {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${title}"`)}`
}

export const profile = {
  name: "Dr. Salim G. Shaikh",
  monogram: "SS",
  role: "Associate Professor & Head of Department",
  departmentShort: "CSE (AIML)",
  department:
    "Computer Science & Engineering (Artificial Intelligence & Machine Learning)",
  institution: "Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC)",
  institutionShort: "AIKTC",
  location: "New Panvel, Maharashtra, India",
  tagline: "Machine Learning for Healthcare & Vector-Borne Disease Prediction",
  statusLabel: "Associate Professor & HoD · CSE (AIML), AIKTC",
  heroHeadlineLine1: "Advancing Machine Learning",
  heroHeadlineLine2: "for Predictive Healthcare.",
  heroSummary:
    "Ph.D. in Computer Science & Engineering from Amity University, Jaipur (2024), researching optimized ensemble classifiers and recommender systems for dengue fever prediction and healthcare decision support.",
  introduction:
    "Computer Science researcher and academic leader working on machine learning recommender systems for vector-borne disease prediction, with a particular focus on dengue fever.",
  bio: [
    "Dr. Salim G. Shaikh is an Associate Professor and Head of the Computer Science & Engineering (Artificial Intelligence & Machine Learning) Department at Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC), New Panvel.",
    "He was awarded his Ph.D. in Computer Science & Engineering from Amity University, Jaipur on 16th May 2024. His doctoral research designed a machine learning recommender system for vector-borne disease, culminating in work on optimized ensemble classifiers for dengue fever prediction and recommendation published in Elsevier's Biomedical Signal Processing and Control.",
    "His broader research spans healthcare recommender systems, wireless communication, rainfall forecasting, and wearable health monitoring. Alongside departmental leadership, he teaches foundational and advanced computer science subjects across data structures, operating systems, networks, information retrieval, and programming.",
  ],
  collaborationNote:
    "Open to conversations with academic peers, prospective researchers, and industry collaborators around applied machine learning in healthcare, recommender systems, and intelligent prediction models.",
} as const

export const navigation: readonly NavItem[] = [
  { label: "About", href: "#about" },
  { label: "Research", href: "#research" },
  { label: "Publications", href: "#publications" },
  { label: "Method", href: "#methodology" },
  { label: "Teaching", href: "#teaching" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
]

/**
 * Scoped profile lookups — replace `href` with Dr. Shaikh's canonical
 * Google Scholar (`citations?user=...`) and LinkedIn profile URLs when available.
 */
export const scholarLink: SocialLink = {
  platform: "scholar",
  label: "Google Scholar",
  href: "https://scholar.google.com/scholar?q=%22Salim+G.+Shaikh%22+dengue+recommender",
  description: "Publications, citations & research record",
}

export const linkedInLink: SocialLink = {
  platform: "linkedin",
  label: "LinkedIn",
  href: "https://www.linkedin.com/search/results/people/?keywords=Salim%20G.%20Shaikh%20AIKTC",
  description: "Academic leadership & professional network",
}

export const socialLinks: readonly SocialLink[] = [scholarLink, linkedInLink]

export const education: readonly Education[] = [
  {
    id: "phd-cse",
    degree: "Ph.D.",
    field: "Computer Science & Engineering",
    institution: "Amity University, Jaipur",
    year: "2024",
    awardedOn: "16th May 2024",
    thesis:
      "Design the Recommender System for Vector-Borne Disease by using Machine Learning technique",
    isDoctorate: true,
  },
  {
    id: "me-ce",
    degree: "M.E.",
    field: "Computer Engineering",
    institution: "Savitribai Phule Pune University",
    year: "2013",
  },
  {
    id: "be-it",
    degree: "B.E.",
    field: "Information Technology",
    institution: "Dr. Babasaheb Ambedkar Marathwada University",
    year: "2007",
  },
]

export const researchAreas: readonly ResearchArea[] = [
  {
    id: "dengue-prediction",
    eyebrow: "Flagship Research",
    title: "Vector-Borne Disease & Dengue Prediction",
    description:
      "Optimized ensemble classification and recommendation models for vector-borne diseases, specifically dengue fever — the focus of doctoral research at Amity University, Jaipur.",
    icon: "shield-check",
    tags: ["Dengue Fever", "Classification", "Recommendation"],
    visual: "pipeline",
    wide: true,
    flagship: true,
  },
  {
    id: "healthcare-recommender",
    eyebrow: "Decision Support",
    title: "Healthcare Recommender Systems",
    description:
      "Machine learning recommender systems for healthcare analysis, reviewed across models and clinical decision-support techniques.",
    icon: "heart-pulse",
    tags: ["Recommendation Models", "Healthcare Analysis"],
    visual: "flow",
  },
  {
    id: "machine-learning",
    eyebrow: "Core Methodology",
    title: "Machine Learning",
    description:
      "Optimized ensemble classifiers and predictive modeling for data-driven decision support.",
    icon: "brain",
    tags: ["Ensemble Classifiers", "Predictive Modeling"],
    visual: "ensemble",
  },
  {
    id: "wireless-communication",
    eyebrow: "Connected Systems",
    title: "Wireless Communication",
    description:
      "Wireless communication and sensor networks connecting distributed devices — also taught at AIKTC.",
    icon: "radio",
    tags: ["Wireless Sensor Networks", "Communication"],
    visual: "network",
  },
  {
    id: "rainfall-forecasting",
    eyebrow: "Environmental Modeling",
    title: "Rainfall Forecasting",
    description:
      "Data-driven forecasting methods supporting environmental and climate-aware prediction.",
    icon: "cloud-rain",
    tags: ["Forecasting", "Environmental Data"],
    visual: "forecast",
  },
  {
    id: "wearable-monitoring",
    eyebrow: "Applied Sensing",
    title: "IoT & Wearable Health Monitoring",
    description:
      "Wearable health monitoring systems, including continuous monitoring for babies, published in IJCET (2016).",
    icon: "watch",
    tags: ["Wearables", "Health Monitoring"],
    visual: "wearable",
    wide: true,
  },
]

export interface PublicationFilter {
  value: PublicationTopic | "all" | (string & {})
  label: string
}

export const publicationFilters: readonly PublicationFilter[] = [
  { value: "all", label: "All Publications" },
  { value: "Dengue Prediction", label: "Dengue Prediction" },
  { value: "Recommender Systems", label: "Recommender Systems" },
  { value: "IoT & Wearables", label: "IoT & Wearables" },
]

export const publications: readonly Publication[] = [
  {
    id: "bsbc-2023-dengue-ensemble",
    title:
      "Development of optimized ensemble classifier for dengue fever prediction and recommendation system",
    venue: "Biomedical Signal Processing and Control",
    publisher: "Elsevier",
    year: 2023,
    isReview: false,
    topics: ["Dengue Prediction", "Recommender Systems"],
    scholarUrl: scholarTitleSearch(
      "Development of optimized ensemble classifier for dengue fever prediction and recommendation system"
    ),
  },
  {
    id: "ties-2022-healthcare-review",
    title:
      "Recommender system for health care analysis using machine learning technique: a review",
    venue: "Theoretical Issues in Ergonomics Science",
    year: 2022,
    isReview: true,
    topics: ["Recommender Systems"],
    scholarUrl: scholarTitleSearch(
      "Recommender system for health care analysis using machine learning technique: a review"
    ),
  },
  {
    id: "iss-2022-dengue-review",
    title:
      "Several Categories of the Classification and Recommendation Models for Dengue Disease: A Review",
    venue: "Intelligent Sustainable Systems",
    publisher: "Springer",
    year: 2022,
    isReview: true,
    topics: ["Dengue Prediction", "Recommender Systems"],
    scholarUrl: scholarTitleSearch(
      "Several Categories of the Classification and Recommendation Models for Dengue Disease: A Review"
    ),
  },
  {
    id: "ijcet-2016-wearable-babies",
    title: "Wearable health monitoring system for babies",
    venue: "IJCET",
    year: 2016,
    isReview: false,
    topics: ["IoT & Wearables"],
    scholarUrl: scholarTitleSearch(
      "Wearable health monitoring system for babies"
    ),
  },
]

export const courses: readonly Course[] = [
  {
    id: "information-retrieval",
    title: "Information Retrieval",
    category: "Data & Information",
  },
  {
    id: "operating-systems",
    title: "Operating Systems",
    category: "Systems",
  },
  {
    id: "computer-networks",
    title: "Computer Networks",
    category: "Networks",
  },
  {
    id: "data-structures",
    title: "Data Structures",
    category: "Data & Information",
  },
  {
    id: "java",
    title: "Java",
    category: "Programming",
  },
  {
    id: "c-cpp",
    title: "C / C++",
    category: "Programming",
  },
  {
    id: "wireless-sensor-networks",
    title: "Wireless Sensor Networks",
    category: "Networks",
  },
  {
    id: "computer-organization",
    title: "Computer Organization",
    category: "Systems",
  },
]

/* -------------------------------------------------------------------------- */
/* UIAble personal-portfolio inspired blocks (strictly factual, data-driven)  */
/* -------------------------------------------------------------------------- */

export interface AlmaMaterBadge {
  initials: string
  institution: string
  credential: string
}

/** Overlapping alma-mater avatars used in the hero trust strip. */
export const almaMaters: readonly AlmaMaterBadge[] = [
  {
    initials: "AU",
    institution: "Amity University, Jaipur",
    credential: "Ph.D. CSE · 2024",
  },
  {
    initials: "SP",
    institution: "Savitribai Phule Pune University",
    credential: "M.E. Computer Engg · 2013",
  },
  {
    initials: "BA",
    institution: "Dr. B. A. Marathwada University",
    credential: "B.E. IT · 2007",
  },
]

export interface AffiliationMark {
  name: string
  kind: "Institution" | "Alma Mater" | "Publisher" | "Journal"
}

/** Factual institutions & publication venues (replaces a "featured in" logo strip). */
export const affiliationStrip: readonly AffiliationMark[] = [
  { name: "AIKTC", kind: "Institution" },
  { name: "Amity University, Jaipur", kind: "Alma Mater" },
  { name: "Savitribai Phule Pune University", kind: "Alma Mater" },
  { name: "Dr. B. A. Marathwada University", kind: "Alma Mater" },
  { name: "Elsevier", kind: "Publisher" },
  { name: "Springer", kind: "Publisher" },
  { name: "IJCET", kind: "Journal" },
]

export interface WorkflowStep {
  step: string
  title: string
  description: string
  evidence: string
}

/** Research workflow grounded in Dr. Shaikh's thesis and 2022–2023 publications. */
export const researchWorkflow: readonly WorkflowStep[] = [
  {
    step: "01",
    title: "Systematic Literature & Model Review",
    description:
      "Surveying classification and recommendation models for dengue disease and machine learning techniques for healthcare analysis.",
    evidence: "Springer ISS & TIES Reviews · 2022",
  },
  {
    step: "02",
    title: "Vector-Borne Disease Problem Design",
    description:
      "Formulating machine learning recommender system design for vector-borne disease prediction and decision support.",
    evidence: "Doctoral Thesis · Amity University, Jaipur",
  },
  {
    step: "03",
    title: "Optimized Ensemble Classification",
    description:
      "Developing an optimized ensemble classifier for dengue fever prediction paired with a recommendation system.",
    evidence: "Elsevier Biomedical Signal Processing and Control · 2023",
  },
  {
    step: "04",
    title: "Peer Review & Academic Leadership",
    description:
      "Disseminating findings through peer-reviewed venues while leading CSE (AIML) and teaching core computer science at AIKTC.",
    evidence: "Ph.D. Awarded 16 May 2024 · HoD, AIKTC",
  },
]

/** Checklist items mirroring UIAble's "standards" panel using verified facts. */
export const academicCredentials: readonly string[] = [
  "Ph.D. in Computer Science & Engineering — Amity University, Jaipur (16 May 2024)",
  "M.E. in Computer Engineering — Savitribai Phule Pune University (2013)",
  "B.E. in Information Technology — Dr. Babasaheb Ambedkar Marathwada University (2007)",
  "Peer-reviewed work with Elsevier & Springer on dengue prediction and healthcare recommenders",
]

export interface ProcessStandardBlock {
  title: string
  description: string
}

export const processStandards: readonly ProcessStandardBlock[] = [
  {
    title: "Peer-Reviewed Publication Venues",
    description:
      "Research published in Biomedical Signal Processing and Control (Elsevier), Intelligent Sustainable Systems (Springer), TIES, and IJCET.",
  },
  {
    title: "Application-Driven ML Research",
    description:
      "Focused on dengue fever prediction, healthcare recommender systems, and wearable health monitoring.",
  },
  {
    title: "Departmental AIML Leadership",
    description:
      "Head of CSE (Artificial Intelligence & Machine Learning) at AIKTC, New Panvel.",
  },
  {
    title: "Strong Computing Fundamentals",
    description:
      "Classroom teaching across data structures, operating systems, networks, information retrieval, and programming.",
  },
]

export interface FaqItem {
  id: string
  question: string
  answer: string
}

export const faqs: readonly FaqItem[] = [
  {
    id: "research-focus",
    question: "What are Dr. Shaikh's primary research areas?",
    answer:
      "His research focuses on machine learning, healthcare recommender systems, and vector-borne disease prediction (specifically dengue fever), alongside wireless communication, rainfall forecasting, and wearable health monitoring.",
  },
  {
    id: "doctoral-thesis",
    question: "What was the focus of his doctoral thesis?",
    answer:
      'He was awarded his Ph.D. in Computer Science & Engineering from Amity University, Jaipur on 16th May 2024. His thesis is titled "Design the Recommender System for Vector-Borne Disease by using Machine Learning technique".',
  },
  {
    id: "publication-venues",
    question: "Where has his research been published?",
    answer:
      "Selected publications appear in Elsevier's Biomedical Signal Processing and Control (2023), Theoretical Issues in Ergonomics Science (2022), Springer's Intelligent Sustainable Systems (2022), and IJCET (2016). Full records are indexed on Google Scholar.",
  },
  {
    id: "current-role",
    question: "What is his current role at AIKTC?",
    answer:
      "He serves as Associate Professor and Head of the Computer Science & Engineering (Artificial Intelligence & Machine Learning) Department at Anjuman-I-Islam's Kalsekar Technical Campus (AIKTC), New Panvel.",
  },
  {
    id: "courses-taught",
    question: "Which subjects does he teach?",
    answer: `He teaches ${courses.map((course) => course.title).join(", ")}.`,
  },
]

/** Stats derived directly from provided dates and typed collections — no vanity metrics. */
export const academicStats = [
  {
    value: "2024",
    label: "Ph.D. Conferred",
    detail: "Amity Univ., Jaipur · 16 May",
  },
  {
    value: String(education.length).padStart(2, "0"),
    label: "Computing Degrees",
    detail: "B.E. IT · M.E. CE · Ph.D. CSE",
  },
  {
    value: String(publications.length).padStart(2, "0"),
    label: "Selected Publications",
    detail: "Peer-reviewed venues · 2016–2023",
  },
  {
    value: String(courses.length).padStart(2, "0"),
    label: "Courses Taught",
    detail: "Systems, networks, IR & programming",
  },
] as const
