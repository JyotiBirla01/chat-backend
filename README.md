# Chat Backend

A clean, simple chat backend built with **Node.js**, **Express 5**, **TypeScript** (strict mode), **PostgreSQL (Prisma)**, **Firebase Firestore (`firebase-admin`)**, and **Zod**.

> **Auth note:** User IDs are currently read from the request body/params with no authentication middleware. In production, user IDs should come from a verified token (e.g., JWT or Firebase Auth ID token), and `GET /chat/:chatId/messages` should also enforce chat membership.

## Architecture

- **PostgreSQL (Prisma)** stores relational metadata: `User`, `Chat`, `ChatMember`.
- **Firestore (`firebase-admin`)** stores high-write chat state:
  - `chats/{chatId}/messages/{messageId}`: `senderId`, `text`, `createdAt` (server timestamp), `readBy` (`{ userId: timestamp }`)
  - `chats/{chatId}/members/{userId}`: `lastSeenMessageId`, `lastSeenMessageAt`, `updatedAt`

```text
routes -> controllers -> services -> repositories -> (PostgreSQL / Firestore)
              ^
         validators (Zod) + central errorHandler
```

## Folder Structure

```text
chat-backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   ├── prisma.ts
│   │   └── firestore.ts
│   ├── controllers/
│   │   ├── chat.controller.ts
│   │   └── user.controller.ts
│   ├── middlewares/
│   │   ├── errorHandler.ts
│   │   ├── notFound.ts
│   │   └── validate.ts
│   ├── repositories/
│   │   ├── chat.repository.ts
│   │   ├── user.repository.ts
│   │   └── message.repository.ts
│   ├── routes/
│   │   ├── index.ts
│   │   ├── chat.routes.ts
│   │   └── user.routes.ts
│   ├── services/
│   │   ├── chat.service.ts
│   │   └── user.service.ts
│   ├── types/
│   │   ├── api.ts
│   │   └── errors.ts
│   ├── validators/
│   │   ├── chat.validator.ts
│   │   └── user.validator.ts
│   ├── app.ts
│   └── server.ts
├── docker-compose.yml
├── firebase.json
├── .firebaserc
├── firestore.rules
├── firestore.indexes.json
├── .env.example
├── tsconfig.json
└── package.json
```

## Prerequisites

- Node.js >= 20
- Docker (for PostgreSQL)
- Java 11+ and Firebase CLI (`npm install -g firebase-tools`) for the local Firestore emulator

## Setup Steps

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Defaults match `docker-compose.yml` and `firebase.json`:
   - `DATABASE_URL="postgresql://chat_user:chat_password@localhost:5432/chat_db?schema=public"`
   - `FIRESTORE_EMULATOR_HOST="localhost:8080"`
   - `FIREBASE_PROJECT_ID="demo-chat-backend"`

3. **Start PostgreSQL**

   ```bash
   docker compose up -d
   ```

4. **Run Prisma migrations and seed sample users**

   ```bash
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```

   Sample seeded users: `user_alice`, `user_bob`, `user_charlie`, `user_diana`.

5. **Start the Firestore emulator** (in a separate terminal)

   **Option A — Docker (no local Java required):**

   ```bash
   docker run -d --name chat-backend-firestore -p 8080:8080 -e FIRESTORE_PROJECT_ID=demo-chat-backend -e PORT=8080 mtlynch/firestore-emulator
   ```

   **Option B — Firebase CLI (requires Java 11+ & `firebase-tools`):**

   ```bash
   npm run emulators:firestore
   ```

   To use a real Firebase project instead of the emulator, comment out `FIRESTORE_EMULATOR_HOST` in `.env` and set `FIREBASE_PROJECT_ID` plus `GOOGLE_APPLICATION_CREDENTIALS` (or `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`).

6. **Start the backend server**

   ```bash
   npm run dev
   ```

   Server listens on `http://localhost:3000`.

## Build & Type Check

```bash
npm run typecheck   # Strict TypeScript check
npm run build       # Compile to dist/
```

## Sample `curl` Requests

Replace `<CHAT_ID>` and `<MSG_ID>` with values returned by earlier calls.

### Health check

```bash
curl http://localhost:3000/health
```

### 1. Create (or retrieve) direct chat

```bash
curl -X POST http://localhost:3000/chat/create \
  -H "Content-Type: application/json" \
  -d '{"userAId":"user_alice","userBId":"user_bob"}'
```

### 2. Send message

```bash
curl -X POST http://localhost:3000/chat/<CHAT_ID>/message/send \
  -H "Content-Type: application/json" \
  -d '{"senderId":"user_alice","text":"Hey Bob!"}'
```

### 3. Get messages (chronological, paginated)

```bash
curl "http://localhost:3000/chat/<CHAT_ID>/messages?limit=50"
curl "http://localhost:3000/chat/<CHAT_ID>/messages?limit=20&before=<MSG_ID>"
```

### 4. Mark message read (idempotent)

```bash
curl -X POST http://localhost:3000/chat/<CHAT_ID>/message/<MSG_ID>/read \
  -H "Content-Type: application/json" \
  -d '{"userId":"user_bob"}'
```

### 5. Update last seen

```bash
curl -X POST http://localhost:3000/chat/<CHAT_ID>/lastseen \
  -H "Content-Type: application/json" \
  -d '{"userId":"user_bob","messageId":"<MSG_ID>"}'
```

### 6. List user chats with member IDs

```bash
curl http://localhost:3000/user/user_alice/chats
```

## Key Design Decisions

1. **Hybrid Storage (PostgreSQL + Firestore)**
   - PostgreSQL enforces relational integrity (`UNIQUE direct_key`, foreign keys, composite PK `(chat_id, user_id)`, efficient join/list queries).
   - Firestore fits append-heavy message streams, per-message read maps, and live client updates if added later.

2. **Race-Safe Direct Chat Creation (`directKey`)**
   - `directKey = [userAId, userBId].sort().join(':')` ensures `(A, B)` and `(B, A)` produce the same key.
   - Combined with a database `UNIQUE` constraint and catching Prisma `P2002`, concurrent requests always converge to one chat.

3. **Deterministic Message Ordering & Cursor Pagination**
   - Firestore queries `ORDER BY createdAt DESC, __name__ DESC` with `limit + 1` to compute `hasMore` without an extra query.
   - Results are reversed before returning so clients receive chronological order (oldest → newest). Using `documentId` as tiebreaker handles messages created at the exact same timestamp.

4. **Idempotent Read Receipts**
   - Uses a Firestore transaction to read `readBy[userId]` first and only write if missing, preserving the first read timestamp.
   - Uses `new FieldPath('readBy', userId)` so user IDs containing dots (`.`) are stored as literal map keys.

5. **Monotonic Last Seen**
   - Verifies message existence inside `chats/{chatId}/messages/{messageId}`, guaranteeing the message belongs to that chat.
   - Uses a Firestore transaction comparing `(createdAt.seconds, createdAt.nanoseconds, messageId)` so last seen never moves backwards.

6. **No N+1 Queries on `GET /user/:userId/chats`**
   - Fetches chats with Prisma `include: { members: { select: { userId: true } } }`, which batches member lookups via a single `IN (...)` query rather than one query per chat.

7. **Repository Interfaces + Dependency Injection**
   - `createApp(repos)` accepts repository interfaces, keeping controllers/services decoupled from Prisma and Firestore.
