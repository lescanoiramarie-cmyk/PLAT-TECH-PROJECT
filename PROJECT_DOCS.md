# AmPawn: Project Documentation

**Course:** IT 412 Platform Technologies, Final Project
**Members:** GROUP 4
Balahadia, Shaina Marie M.
Calda, Nhel Sander F.
Chavez, Arth Christian D.
Chavez, Arth Christopher D.
Claveria, Daniella C.
Enriquez, Bernadeth L.
Lescano, Ira Marie R.
Llanto, Alyssa B.
**Section:** BA-4101

NOTE: If you want to check the admin dashboard, you may use the credentials:
email: lescanoiramarie@gmail.com
password: ichi_haru

| Item | Link |
|---|---|
| Live application | https://plat-tech-project.onrender.com |
| GitHub repository | https://github.com/lescanoiramarie-cmyk/PLAT-TECH-PROJECT |
| Database | Supabase (managed PostgreSQL) |

AmPawn lets visitors browse pets that need a home. Members apply to adopt, follow the progress live and chat in private. Admins work in the admin panel only, where they manage pets, applications, their own posts, messages to the admins and Amazon products. They can delete posts and comments of other users, but cannot edit them. Dashboard steps are in [SETUP_GUIDE.md](SETUP_GUIDE.md). It is a Next.js application running on Node.js. It is deployed on Render (PaaS) and stores its data in Supabase (managed PostgreSQL).

---

## Part 1. Cloud and PaaS Reflection

We chose a Platform as a Service (PaaS) provider, Render, instead of renting virtual machines from an Infrastructure as a Service (IaaS) provider such as AWS EC2. The Shared Responsibility Model explains why. In every cloud model, some layers are managed by the provider and the rest by the customer. What changes from one model to another is where the line is drawn.

With IaaS, the provider secures the data center, hardware, network, and virtualization layer, and everything above that belongs to us. On EC2 we would have to choose and patch the operating system, install and update Node.js, configure a firewall and a reverse proxy, obtain and renew SSL certificates, restart the app when it crashes, and set up scaling. A forgotten security patch would be our responsibility, not Amazon's.

With PaaS, the line moves up. Render also manages the operating system, the Node.js runtime environment, HTTPS certificates, load balancing, and restarts. We keep the parts that are specific to our project: the code, the data, the configuration, and who is allowed to access what.

| Layer | IaaS (AWS EC2) | PaaS (Render + Supabase) |
|---|---|---|
| Data center, hardware, network | Provider | Provider |
| Virtualization | Provider | Provider |
| Operating system and security patches | **Us** | Provider |
| Node.js runtime installation | **Us** | Provider (we only choose the version) |
| SSL/HTTPS certificates | **Us** | Provider |
| Load balancing, restarts, scaling mechanism | **Us** | Provider (we choose the plan) |
| Build and deployment pipeline | **Us** | Provider (we supply the build command) |
| Database server installation and patches | **Us** | Provider (Supabase) |
| Application code and dependencies | **Us** | **Us** |
| Database schema and Row-Level Security policies | **Us** | **Us** |
| Secrets and environment variables | **Us** | **Us** |
| User data and input validation | **Us** | **Us** |

This division shaped how we worked. Because Render builds and deploys the application from GitHub, we spent our time on features and the API rather than on server administration. Because Supabase runs PostgreSQL, we wrote a schema instead of installing a database server.

Using PaaS did not remove our own responsibilities. Render will deploy insecure code just as readily as secure code. We therefore validate every request before saving it, keep configuration in environment variables instead of in the repository, and use Row-Level Security so that visitors can view pets, only admins can post them, and only the people in a private chat can read it.

PaaS also has trade-offs. We have less control over the server, we depend on the provider's limits and pricing, and a free Render service goes to sleep when idle, which makes the first request slow. IaaS would be the better choice if we needed a custom operating system or full network control. For a small web application built by a student team, less maintenance and faster deployment were worth more than that control.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Client"]
        B["Browser<br/>Browse Pets + List a Pet (admin)"]
    end

    subgraph Render["Render (PaaS)"]
        UI["Next.js pages<br/>Node.js runtime"]
        API["REST API<br/>GET and POST /api/pets"]
    end

    subgraph Supabase["Supabase (managed services)"]
        DB[("PostgreSQL<br/>pet_listings + RLS")]
        ST["Storage<br/>pet-images"]
    end

    GH["GitHub repository"]

    B <-->|"HTTPS: pages"| UI
    B <-->|"HTTPS: JSON"| API
    API <-->|"SELECT / INSERT"| DB
    UI <-->|"SELECT"| DB
    B -.->|"photo upload"| ST
    GH -->|"push triggers auto-deploy"| Render
```

Text version:

```text
+-------------------+   HTTPS    +------------------------+   HTTPS    +----------------------+
|  CLIENT (Browser) | <--------> |  RENDER (PaaS)         | <--------> |  SUPABASE            |
|  - Browse Pets    |  HTML/JSON |  - Next.js on Node.js  |  SQL over  |  - Managed PostgreSQL|
|  - List (admin)   |            |  - GET  /api/pets      |  REST      |  - pet_listings + RLS|
|                   |            |  - POST /api/pets      |            |  - Photo storage     |
+-------------------+            +------------------------+            +----------------------+
                                             ^
                                             | push triggers auto-deploy
                                    +------------------+
                                    |      GitHub      |
                                    +------------------+
```

**How a new pet is saved and displayed**

1. An admin completes the form in **Admin > Listings > Add Pet**. An optional photo is uploaded to Supabase Storage.
2. The browser sends the details as JSON to `POST /api/pets` on Render.
3. The API validates the input (`400 Bad Request`), then checks that the sender is signed in (`401 Unauthorized`) and is an admin (`403 Forbidden`). Row-Level Security in the database checks the role again.
4. Valid input is inserted into `pet_listings`, and the API returns `201 Created`.
5. The Browse page calls `GET /api/pets`, receives `200 OK`, and shows the new pet.

The database schema, security policies, and sample records are in [supabase_setup.sql](supabase_setup.sql). The API code is in [app/api/pets/route.ts](app/api/pets/route.ts).

---

## API Reference

| Method | Route | Purpose | Status codes |
|---|---|---|---|
| GET | `/api/pets` | Retrieve all pets, newest first | `200`, `500` |
| GET | `/api/pets?status=available` | Retrieve only pets with that status (several: `available,urgent`) | `200`, `400`, `500` |
| POST | `/api/pets` | Validate and store a new pet (admins only) | `201`, `400`, `401`, `403`, `500` |
| GET | `/api/pets/{id}` | Retrieve one pet | `200`, `404`, `500` |
| PATCH | `/api/pets/{id}` | Change some fields (owner or admin) | `200`, `400`, `401`, `403`, `404`, `500` |
| DELETE | `/api/pets/{id}` | Delete a pet (owner or admin) | `200`, `401`, `403`, `404`, `500` |

**Required POST fields**

| Field | Rule |
|---|---|
| `name` | Text, up to 100 characters |
| `species` (or `type`) | `Dog`, `Cat`, `Bird`, `Small Pet`, or `Other` (capitalization does not matter) |
| `breed` | Text, up to 100 characters |
| `age` | Text such as `"8 months"`, or a number of years such as `2` |

**Optional POST fields:** `location`, `description`, `medical_info`, `image_url`, `caregiver_name`, `mobile`.

The caregiver's phone number is stored but left out of API responses. It is shown on the pet's own details page.

---

## Postman Testing Guide

Replace `YOUR-APP` with the real Render service name. The first request after a period of inactivity can take about a minute while the free service wakes up.

The `curl` commands below work in Git Bash, macOS, and Linux. In Postman, choose **Import**, paste the command, and press **Send**.

### Test 1. GET all pets: 200 OK

```bash
curl -i https://YOUR-APP.onrender.com/api/pets
```

Expected: `200 OK`

```json
{
  "count": 53,
  "data": [
    { "id": "a1b2c3d4-...", "pet_name": "Buddy", "animal_type": "Dog", "breed": "Labrador Retriever", "age": "2 years", "status": "available" }
  ]
}
```

_(Shortened: each record contains more fields.)_

### Before Test 2: get an admin token

Only admins can post a pet, so the request needs the access token of an admin account. Ask Supabase for it with the admin's e-mail and password. `ANON-KEY` is the value of `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

```bash
curl -X POST "https://oljbzygaazzpkqnuvyfj.supabase.co/auth/v1/token?grant_type=password" \
  -H "apikey: ANON-KEY" -H "Content-Type: application/json" \
  -d '{ "email": "ADMIN-EMAIL", "password": "ADMIN-PASSWORD" }'
```

Copy `access_token` from the answer. In Postman: **Authorization** > **Bearer Token** > paste it. The token works for one hour. Do not include it, or the password, in screenshots.

### Test 2. POST a valid pet: 201 Created

```bash
curl -i -X POST https://YOUR-APP.onrender.com/api/pets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN-TOKEN" \
  -d '{
    "name": "Coco",
    "species": "Dog",
    "breed": "Aspin",
    "age": "3 years",
    "location": "Malvar, Batangas",
    "description": "Friendly and playful.",
    "medical_info": "Vaccinated and dewormed",
    "caregiver_name": "Demo User",
    "mobile": "0900-000-0000"
  }'
```

Expected: `201 Created`

```json
{
  "message": "Pet created successfully",
  "data": { "id": "48f50e3e-...", "pet_name": "Coco", "animal_type": "Dog", "breed": "Aspin", "age": "3 years", "status": "available", "slug": "coco-48f50e3e" }
}
```

Run Test 1 again: `count` has increased by one, and Coco also appears at `https://YOUR-APP.onrender.com/browse`.

### Test 3. POST with missing fields: 400 Bad Request

```bash
curl -i -X POST https://YOUR-APP.onrender.com/api/pets \
  -H "Content-Type: application/json" \
  -d '{ "name": "Coco" }'
```

Expected: `400 Bad Request`

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "species", "message": "species is required" },
    { "field": "breed", "message": "breed is required" },
    { "field": "age", "message": "age is required" }
  ]
}
```

### Test 4. POST with malformed JSON: 400 Bad Request

```bash
curl -i -X POST https://YOUR-APP.onrender.com/api/pets \
  -H "Content-Type: application/json" \
  -d '{ "name": "Coco", '
```

Expected: `400 Bad Request`

```json
{ "error": "Request body must be valid JSON", "details": [] }
```

### Test 5. POST without an admin account: 401 or 403

Send Test 2 again without the `Authorization` line. Expected: `401 Unauthorized`

```json
{ "error": "Please sign in first" }
```

With the token of a normal member, expected: `403 Forbidden`

```json
{ "error": "Only admins can post a pet for adoption" }
```

### Postman settings

| Test | Method | URL | Authorization | Body (raw, JSON) | Expected |
|---|---|---|---|---|---|
| 1 | GET | `/api/pets` | none | none | 200 OK |
| 2 | POST | `/api/pets` | admin token | full payload from Test 2 | 201 Created |
| 3 | POST | `/api/pets` | none | `{ "name": "Coco" }` | 400 Bad Request |
| 4 | POST | `/api/pets` | none | `{ "name": "Coco", ` | 400 Bad Request |
| 5 | POST | `/api/pets` | none, or a member's token | full payload from Test 2 | 401, or 403 |

---

## Testing Evidence

_(Insert screenshots here.)_

1. Postman: GET returning 200 OK
2. Postman: POST returning 201 Created
3. Postman: POST returning 400 Bad Request
4. Supabase Table Editor showing the new row in `pet_listings`
5. Browse page on the live URL showing the new pet
6. Render dashboard showing a successful deployment

---

## Credits

This project is based on the open-source [adoptdontshop](https://github.com/mouhurtik/adoptdontshop) project, licensed under AGPL-3.0 (see [LICENSE](LICENSE)). Our work for IT 412 includes the `/api/pets` REST API and its validation and tests, the Supabase schema and security policies, connecting the Browse and List-a-Pet pages to the API, the adoption status and history pages, live notifications, the admin tools, the Amazon store, and the migration from Cloudflare to Render.
