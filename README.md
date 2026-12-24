# Vhudzulo

Find a Place. Discover a Community. A South African property marketplace, built with Next.js and PostgreSQL.

## Run it

You need Node.js 24. PostgreSQL 18 comes with the packages, so nothing else has to be installed.

    npm install
    npm run dev

Open http://localhost:3000. `DATABASE_URL` in `.env` decides which database is used:

- **An online database (Neon):** starts empty, with real places and property features only. Everything you do there is real.
- **No setting of your own:** the first start creates `.env` and a database on your computer with demo data.

`npm run dev:demo` always uses the database on your computer, whatever `.env` says. The tests have their own databases there too.

`npm run site` builds the finished site and runs it at full speed. Use it to try the site out, and `npm run dev` while changing the code.

Emails are not sent in development: each one is saved in `.local/mail`, including its link.
Uploaded photos are kept in `.local/uploads`.
The local database is kept in `.vhudzulo` in your home folder, so that OneDrive does not sync it while it is running.

## The first administrator

A new site has no staff, so nobody can approve listings yet. Register on the site, confirm your email address, then run

    npm run make-admin -- you@example.com

Log in and turn on two-factor login. You can then give other people staff roles on `/staff/users`. The command works once per database.

## Demo accounts

These exist only with `npm run dev:demo`, on staging and in the tests. The program refuses to add them to any other database.
Every account uses the password `marula-tree-demo-27` (staging sets its own with `DEMO_PASSWORD`).

| Email | Person |
|---|---|
| seeker@vhudzulo.test | Looks for a home |
| provider@vhudzulo.test | Private seller and landlord |
| agent@vhudzulo.test, owner@vhudzulo.test | Agent and owner of Marula Homes |
| agent-b@vhudzulo.test, owner-b@vhudzulo.test | Agent and owner of Protea Realty |
| developer@vhudzulo.test | Property developer |
| moderator@vhudzulo.test | Listing moderator |
| community@vhudzulo.test | Community moderator |
| admin@vhudzulo.test, superadmin@vhudzulo.test | Administrators |

Staff accounts must set up an authenticator app at first login before the staff area opens.

## The core journey

0. A new person chooses what they want to do when they register, then fills in the form for it (`/welcome` or `/provide/start`).
1. A provider adds a listing with photos and sends it for review (`/provide/listings`).
2. A listing moderator approves it, with a reason (`/staff/listings`).
3. Anyone finds it by place, price or keyword (`/search`). Filters stay in the page address.
4. A logged-in person saves it, sends an enquiry or requests a viewing.
5. The provider replies (`/provide/enquiries`) and confirms the viewing (`/provide/viewings`).

Both sides are emailed at each step. After 60 days a listing leaves the site, and its provider can send it for review again.

## The community

- Anyone can read the comments and reviews on a property page, and discussions under `/areas`. Logged-in people can post, comment, mark posts as helpful and report them.
- A review says "Verified viewing" only when the provider marked the viewing as completed and the seeker confirmed it.
- Community moderators handle reports at `/staff/reports` and can pass one to an administrator. Authors see decisions, and appeal, at `/dashboard/posts`. A different moderator decides an appeal.

## Administration

Administrators suspend and restore people (`/staff/users`) and agencies (`/staff/agencies`). Their listings leave the site and come back with them. `/staff/audit` shows the audit records, which nobody can change.

## Check it

| Command | Checks |
|---|---|
| `npm run typecheck` and `npm run lint` | Types and code rules |
| `npm test` | Permissions, services and login, using a separate test database |
| `npm run test:e2e` | Main journeys on desktop and a 360-pixel phone. Run `npm run build` first, and `npx playwright install chromium` once |

The browser tests use the production build with their own database, emails and photos. To use Edge instead of downloading a browser, set `PW_CHANNEL=msedge`.

## Where things are

| Folder | Contents |
|---|---|
| `src/app` | Pages and API routes. They call services and never the database |
| `src/server/policies` | Every permission rule |
| `src/server/services` | Business rules. Each one checks a policy first |
| `src/server/auth` | Login set-up |
| `prisma` | Tables, migrations and demo data |
| `deploy` | Staging server files |

## Staging

On a Linux server with Docker, copy `.env.staging.example` to `.env.staging`, fill it in, then run the command at the top of `deploy/compose.staging.yml`.

`sh deploy/backup.sh <folder>` saves the database and photos, and `sh deploy/test-restore.sh <file>` proves that a backup works.
