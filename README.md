\# SmartMart



SmartMart is a full-stack web application built with Next.js, NestJS, PostgreSQL, and Prisma. It includes a web frontend, REST API, database integration, and role-based authentication.



\## Tech Stack



| Layer | Technology |

|---|---|

| Frontend | Next.js 16, React 19 |

| Styling | Tailwind CSS 4 |

| Backend | NestJS, TypeScript |

| Database | PostgreSQL |

| ORM | Prisma 7 |

| Database Driver | PostgreSQL (`pg`) with Prisma PostgreSQL adapter |

| Testing | Vitest |



\## Project Structure



```text

SmartMart/

├── apps/

│   ├── api/              # NestJS backend

│   └── web/              # Next.js frontend

├── prisma/

│   ├── migrations/       # Database migrations

│   └── schema.prisma     # Prisma database schema

├── .env.example          # Environment variable template

├── prisma.config.ts      # Prisma configuration

├── package.json          # Root dependencies

└── README.md

```



\## Prerequisites



Install the following before running the project:



\- Node.js 20 or later

\- npm

\- PostgreSQL

\- Git



\## Getting Started



\### 1. Clone the repository



```bash

git clone YOUR\_REPOSITORY\_URL

cd SmartMart

```



\### 2. Install dependencies



Install root dependencies:



```bash

npm install

```



Install backend dependencies:



```bash

cd apps/api

npm install

```



Install frontend dependencies:



```bash

cd ../web

npm install

```



Return to the project root:



```bash

cd ../..

```



\### 3. Configure environment variables



Create the root environment file:



```powershell

Copy-Item .env.example .env

```



Create the backend environment file:



```powershell

Copy-Item .env.example apps/api/.env

```



Update both files with your own PostgreSQL connection details and required authentication secrets.



Important environment variables:



| Variable | Purpose |

|---|---|

| `DATABASE\_URL` | PostgreSQL connection string |

| `NODE\_ENV` | Application environment |

| `PORT` | Backend API port |

| `JWT\_ACCESS\_SECRET` | Access-token signing secret |

| `JWT\_ACCESS\_TTL` | Access-token lifetime |

| `JWT\_REFRESH\_SECRET` | Refresh-token signing secret |

| `JWT\_REFRESH\_TTL` | Refresh-token lifetime |

| `LOGIN\_ATTEMPT\_SECRET` | Login-attempt security secret |

| `OBSERVE\_APP\_KEY` | Optional observability key |

| `OBSERVE\_APP\_SECRET` | Optional observability secret |



Never commit `.env` files or real credentials to Git.



\### 4. Configure the database



Make sure PostgreSQL is running and the database specified in `DATABASE\_URL` exists.



From the project root, run:



```bash

npx prisma generate

npx prisma migrate dev

```



To check migration status:



```bash

npx prisma migrate status

```



\## Running the Application



Run the backend and frontend in separate terminals.



\### Backend



```powershell

cd apps/api

npm run start:dev

```



The API runs at:



```text

http://localhost:3001

```



\### Frontend



```powershell

cd apps/web

npm run dev

```



The frontend runs at:



```text

http://localhost:3000

```



\## API Endpoints



The currently implemented API includes:



| Method | Endpoint | Description |

|---|---|---|

| GET | `/` | API welcome endpoint |

| GET | `/health/database` | Database connectivity check |

| POST | `/auth/register` | User registration |

| POST | `/auth/verify-otp` | OTP verification |

| POST | `/auth/resend-otp` | Resend OTP |

| POST | `/auth/login` | User login |

| POST | `/auth/logout` | User logout |

| GET | `/auth/me` | Current authenticated user |

| POST | `/auth/refresh` | Refresh access token |

| GET | `/admin/users` | Admin user listing |
| GET | `/categories?lang=bn\|en` | Active business categories |
| POST | `/seller/business` | Register a business (signed in) |
| GET | `/seller/business` | Own business, shop and branches |
| POST | `/uploads` | Start a private upload (JPEG, PNG, WEBP or PDF, up to 5 MB) |
| PUT | `/uploads/{id}/content` | Send the file bytes |
| POST, GET | `/seller/verification` | Submit documents and read the result |
| GET | `/admin/verifications` | Review queue (`/{id}` for detail) |
| GET | `/admin/verifications/{id}/documents/{documentId}/link` | Five-minute document link |
| POST | `/admin/verifications/{id}/decision` | Approve, reject or ask for more information |

Every endpoint is also available under `/api/v1`, the base path in the SRS.

Uploaded files are stored in `apps/api/.storage` (ignored by Git; change with `STORAGE_DIR`). This is for development only.

There is no screen for creating the first administrator yet. Register and verify a normal account, then run this against your local database with that account's email:

```sql
INSERT INTO "UserRole" ("userId", "role")
SELECT "id", 'ADMIN' FROM "User" WHERE "email" = 'you@example.com';
```



Protected endpoints require a valid Bearer access token. Admin endpoints require the appropriate admin role.



\## Testing



Run backend tests:



```powershell

cd apps/api

npm test

```



Run backend end-to-end tests. Database tests run only when `TEST_DATABASE_URL` points to a **separate, disposable** database with migrations applied:

```powershell
$env:TEST_DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/smartmart_test"
```

Then run:



```powershell

npm run test:e2e

```



Run test coverage:



```powershell

npm run test:cov

```



Run TypeScript type checking:



```powershell

npm exec -- tsc --noEmit -p tsconfig.json

```



\## Production Build



Build the backend:



```powershell

cd apps/api

npm run build

```



Build the frontend:



```powershell

cd apps/web

npm run build

```



\## Security Notes



\- Keep environment files private.

\- Use strong, unique authentication secrets.

\- Do not commit access tokens, refresh tokens, passwords, or database credentials.

\- Use HTTPS and production-appropriate environment configuration when deploying.

\- Assign administrative roles only to trusted accounts.



\## Development Status



SmartMart is under active development. Features, API endpoints, and documentation may change as development progresses.



