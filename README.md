# AmPawn - Pet Adoption Community

A modern, open-source pet adoption platform and community hub connecting shelters, rescues, and potential pet parents. Built with Next.js for SEO-first rendering and deployed on Render.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)]()
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)]()
[![Render](https://img.shields.io/badge/deploy-Render-46E3B7)]()

---

## Features

### For Pet Adopters
- **Advanced Search & Filtering** — Find pets by type, breed, age, location, and more
- **Responsive Design** — Seamless experience across desktop, tablet, and mobile
- **Pet Profiles** — Detailed information including photos, medical history, and personality
- **Direct Contact** — Connect directly with shelters, caregivers and the admins
- **My Adoptions & Adoption History** — Follow each application live and look back at closed ones
- **Notification Bell** — Alerts for messages, adoption progress, comments and likes

### For Admins
- **Pet Listing** — Only admins post pets for adoption
- **Secure** — Supabase Auth with Row-Level Security; private chats stay private, also from admins

### Community & Engagement
- **Community Forums** — Discuss tips, share success stories, and ask for advice
- **Store** — Pet products that all open on Amazon
- **Direct Messaging** — Connect directly with shelters, caregivers, and fellow adopters
- **Admin Panel** — Add pets and products, confirm applications, answer messages to the admins, write posts, and delete posts and comments of other users (they cannot edit them). Admins have no member view

### Technical Highlights
- **SSR + SEO** — Server-rendered pages with dynamic Open Graph meta tags per pet
- **Fast Performance** — Next.js App Router with static generation and ISR
- **Modern UI** — Playful design with Framer Motion animations and shadcn/ui
- **Secure Backend** — Supabase with Row-Level Security (RLS)
- **Type-Safe** — Full TypeScript with strict mode

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript 5 (strict) |
| **Styling** | Tailwind CSS 3 |
| **UI Components** | shadcn/ui (Radix UI) |
| **State** | TanStack Query (React Query) |
| **Animations** | Framer Motion |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth |
| **Storage** | Supabase Storage |
| **Deployment** | Render (Node.js Web Service) |
| **Linting** | ESLint 9 + Prettier |

---

## Getting Started

### Prerequisites

- **Node.js** 22+ ([Download](https://nodejs.org/))
- **npm** 9+ (comes with Node.js)
- **Git** ([Download](https://git-scm.com/))
- **Supabase Account** ([supabase.com](https://supabase.com))

### Installation

```bash
# Clone the repository
git clone https://github.com/lescanoiramarie-cmyk/PLAT-TECH-PROJECT.git
cd PLAT-TECH-PROJECT

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

---

## Environment Setup

Create a `.env.local` file with your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

> **Security**: The anon key is a publishable key — safe to use client-side. Your data is protected by Row-Level Security (RLS) policies in Supabase.

---

## Development

### Available Scripts

```bash
npm run dev          # Start dev server (localhost:3000)
npm run build        # Production build
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # TypeScript check
```

---

## Project Structure

```
PLAT-TECH-PROJECT/
├── app/                    # Next.js App Router (route pages)
│   ├── layout.tsx          # Root layout (Navbar + Footer + Providers)
│   ├── page.tsx            # Home page
│   ├── globals.css         # Global styles
│   ├── providers.tsx       # Client providers (QueryClient, Auth, etc.)
│   ├── not-found.tsx       # Custom 404 page
│   ├── api/pets/route.ts   # REST API (GET + POST)
│   ├── api/pets/[id]/route.ts # REST API (GET + PATCH + DELETE)
│   ├── admin/              # Admin panel
│   ├── my-adoptions/       # Adoption status and history
│   ├── browse/page.tsx
│   ├── pet/[slug]/page.tsx # Dynamic pet page (SSR + generateMetadata)
│   ├── about/page.tsx
│   ├── pet-essentials/page.tsx
│   ├── success-stories/page.tsx
│   ├── sponsors/page.tsx
│   ├── list-pet/page.tsx
│   ├── terms/page.tsx
│   └── privacy-policy/page.tsx
├── views/                  # Page-level view components
├── components/             # Reusable UI components
│   ├── ui/                 # shadcn/ui primitives
│   ├── home/               # Home page sections
│   ├── browse/             # Browse components
│   ├── pet-details/        # Pet detail sections
│   ├── pet-listing/        # Listing form sections
│   ├── Navbar.tsx
│   └── Footer.tsx
├── hooks/                  # Custom React hooks
├── contexts/               # React Context providers
├── lib/                    # Utilities
│   ├── supabase/client.ts  # Browser Supabase client
│   ├── api/pet-payload.ts  # POST /api/pets validation
│   └── supabase/server.ts  # Server Supabase client (SSR)
├── types/                  # TypeScript type definitions
├── constants/              # App constants
├── utils/                  # Utility functions
├── public/                 # Static assets
├── next.config.mjs         # Next.js configuration
├── tailwind.config.ts      # Tailwind CSS configuration
├── supabase_setup.sql      # Database schema, RLS policies and sample data
└── render.yaml             # Render Blueprint (optional)
```

---

## Deployment

### Render

1. Run `supabase_setup.sql` in the Supabase SQL Editor
2. On Render, create a **Web Service** from this repository
   - **Build command**: `npm install && npm run build`
   - **Start command**: `npm run start`
3. Add environment variables **before the first build**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

4. In Supabase, set the Site URL, the Redirect URLs and (optionally) Google sign-in. See [SETUP_GUIDE.md](SETUP_GUIDE.md)

See [PROJECT_DOCS.md](PROJECT_DOCS.md) for the architecture and API testing guide.

---

## Contributing

We welcome contributions! See the [contribution guide](docs/CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Ensure TypeScript check passes (`npm run type-check`)
5. Commit (`git commit -m 'feat: add amazing feature'`)
6. Push (`git push origin feature/amazing-feature`)
7. Open a Pull Request

---

## License

AGPL-3.0 — see [LICENSE](LICENSE) for details. AmPawn is based on the open-source [adoptdontshop](https://github.com/mouhurtik/adoptdontshop) project.

---

<div align="center">

**Made with love for pets looking for their forever homes**

[Report Bug](../../issues) · [Request Feature](../../issues)

</div>
