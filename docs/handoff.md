# Handoff — your academic portfolio

**For:** Dr. Salim G. Shaikh · **From:** your web team · **What this is:** the complete, private handoff for your academic website and its admin panel.

Print it, tick it, sign it. Nothing goes public without your sign-off.

---

## 1. What you're getting

A permanent, fast, secure website at your own domain — plus a private admin panel where you manage every fact on it: publications, specializations, articles, blog posts, teaching, education, experience, achievements, certifications, FAQs, media (photos/PDFs), and the site's identity (name, role, tagline, SEO).

The design is deliberate and quiet: dark-green "Maia" style, light/dark mode, keyboard-accessible, printable, and tuned for search engines (Google Scholar-style structured data, sitemap, social share cards). Only verified facts are ever shown — no invented citations, no vanity metrics.

## 2. What only you can provide (the launch checklist)

| #   | Item                                                                                                               | Status |
| --- | ------------------------------------------------------------------------------------------------------------------ | ------ |
| 1   | **Canonical Google Scholar URL** (`scholar.google.com/citations?user=…`) — the one from your own profile page      | ☐      |
| 2   | **Canonical LinkedIn URL** (`linkedin.com/in/…`)                                                                   | ☐      |
| 3   | **ORCID iD** (optional, free at orcid.org) — disambiguates you from other Salim Shaikhs                            | ☐      |
| 4   | **Portrait photograph** (well-lit, ≥1200px, you own the rights)                                                    | ☐      |
| 5   | **Domain name** choice (e.g. `salimshaikh.com`, `drsalimshaikh.com`, or institution subdomain)                     | ☐      |
| 6   | **Approvals** of every fact shown (Sections §4 below)                                                              | ☐      |
| 7   | **Seed password** for your admin account (delivered separately, never in this document)                            | ☐      |
| 8   | Optional: **list of all publications with DOIs** (for Scholar/DOI links on article cards)                          | ☐      |
| 9   | Optional: **articles or blog posts** ready to publish (or a go-live with an empty — but honest — Articles section) | ☐      |

## 3. How to use it, day to day

**Sign in:** go to `https://<your-domain>/login`. Your session lasts 12 hours idle / 7 days maximum; sign out on shared computers.

**Publish or edit something:**

1. Go to `https://<your-domain>/admin`
2. Open the module (Publications, Articles, Experience, …) — each has List → Create/Edit
3. Save as **Draft**, preview-nothing breaks; when ready, switch to **Publish**
4. It appears on the site instantly (the site updates itself)
5. Every change is recorded in **Audit** — a permanent, read-only history of what changed and when

**Upload a photo/PDF:** Admin → Media → drag-and-drop with alt text (required for images) → it's verified and stored privately; reference it from any module.

**If you break something:** nothing is ever lost — edits are soft-deleted, restorable, and logged. The web team can roll the entire site back to the previous version in minutes.

## 4. The approval checklist — sign every box

Home page sections (all rendered from your verified data): hero (status, headline, tagline) · affiliation strip · About (bio, credentials, education timeline, stats) · Research (6 specializations + collaboration tile) · Publications (4 selected) · Methodology · Teaching (4 disciplines + 8 courses) · FAQ · Contact (address, hours, Scholar/LinkedIn lookup).

Dedicated pages: `/articles` · `/blogs` · `/experience` · `/achievements` · `/certifications`.

☐ Bio text (3 paragraphs) ☐ Research tagline & focus areas ☐ The 4 selected publications (titles, venues, years, DOI links) ☐ Courses list ☐ FAQs ☐ Address & department ☐ Portrait ☐ Tagline & headline

**Signature & date: ________________________**

## 5. What the site guarantees

- **Accuracy:** only facts you approved; nothing invented; empty sections show honest "not published yet" states
- **Accessibility:** WCAG-AA contrast, keyboard navigation, screen-reader labels (independently verified with automated checks)
- **Speed & SEO:** pages pre-rendered; Google gets a sitemap and structured data automatically
- **Privacy:** no trackers, no ads, no visitor cookies; the admin is invisible to search engines
- **Resilience:** if the database hiccups, the site keeps serving its last-good content instead of failing

## 6. What it deliberately does NOT do

- No comments, likes, or view counters (academic gravitas, not social media)
- No content you didn't approve
- No AI-generated articles or auto-fetched metrics

## 7. Going live (who does what)

1. **You** return this checklist complete → 2. **Web team** creates the production database + Vercel project, applies migrations, seeds the baseline, deploys, points your domain at it → 3. **Joint smoke test**: open the site, sign in, publish a throwaway item, verify it appears, delete it → 4. **Handover meeting** (30 min, screen share): tour of the admin → 5. **Site is live.**

## 8. Support & incident handling

- Report issues to the web team with: what you did, what you saw, and the audit entry timestamp (Admin → Audit)
- If the site looks wrong, first hard-refresh; if still wrong, it's on us — rollback is one click
- Never post your password anywhere, including email; the team will never ask for it

## 9. Honesty footer

A website is a promise that your record is real. This one makes that promise computable — keep it true, keep it current, and publish one substantive piece of writing per month; that is the whole secret of being found.
