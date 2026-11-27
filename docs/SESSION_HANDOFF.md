# Dostiyaari — Session Handoff

> Purpose: carry context into a fresh Kilo Code session. Everything below was
> verified by reading the actual files in this repo and by running the local
> validation harness on 2026-11-26. Items are tagged **[DONE]**, **[PENDING]**, or **[UNVERIFIED]** so the next session knows what is real.
>
> No browser testing and no live Supabase testing have been performed. The only
> execution evidence is a local PGlite (WASM Postgres) harness. Do not claim otherwise.

---

## 1. Project overview, goals, excluded features

**Dostiyaari** is a Telegram-style private chat + people-discovery web app. It is **not** a social feed.

Goals:
- Email/password auth with email verification and bot protection.
- Forced onboarding to create a profile (18+ only).
- Discover people by username; send / receive / accept / reject friend requests.
- One-to-one private conversations between friends, with real-time messaging.
- Blocking, with interaction prevention in both directions.

Excluded (intentionally, do not build unless asked):
- Public feed / posts / likes / comments / stories.
- Group chats (conversations are strictly 1:1).
- Avatar/photo uploads (profile shows initials; upload is **[PENDING]**).
- Any social-media "follower" model — only mutual friendship.

---

## 2. Tech stack, dependencies, environment

- **Framework:** Next.js `16.4.6` (App Router, React `19.3.0`). Note: this Next version has breaking changes vs older training data — consult `node_modules/next/dist/docs/` before writing framework code (see `AGENTS.md`).
- **Language:** TypeScript `^5`, `strict: true`, path alias `@/*` → repo root.
- **Styling:** Tailwind CSS `4.3.3` (via `@tailwindcss/turbopack`), dark UI.
- **Icons:** `lucide-react` `^1.76.0`.
- **Auth/DB:** Supabase — `@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.119.1`.
- **Bot protection:** Cloudflare Turnstile via `@marsidev/react-turnstile` `^1.6.3`.
- **Lint:** ESLint `^9` + `eslint-config-next` `16.4.6`.

Environment variables (names only — values live in `.env.local`, never commit them):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- (Turnstile secret is configured server-side in Supabase, not in the app bundle.)

Setup: `npm install`, then `npm run dev`. No `middleware.ts` exists; auth gating is done per-route/layout (see §5).

---

## 3. Folder structure & important files

```
app/
  layout.tsx                    # root layout, Geist fonts, metadata
  page.tsx                      # public marketing landing page
  login/ signup/                # auth (client components + Turnstile)
  forgot-password/ reset-password/
  auth/callback/route.ts        # exchanges ?code for session, redirects to next|/onboarding
  onboarding/                   # page.tsx + actions.ts (createProfile)
  (main)/                       # auth-gated segment (layout redirects to /login)
    layout.tsx                  # sidebar + user card; export const instant = false
    actions.ts                  # logout() server action
    dashboard/ page.tsx
    discover/  page.tsx + actions.ts    # search + relationship states + Send Request (Phase 4A)
    requests/  page.tsx + actions.ts    # incoming (accept/reject) + outgoing (cancel) (Phase 4A)
    chat/      page.tsx + actions.ts    # inbox + realtime list (Phase 4B)
      components/
        ConversationList.tsx   # realtime conversation list with delivery receipts
        MessageList.tsx        # realtime messages with edit/delete
        MessageInput.tsx       # auto-resize textarea + send
      [conversationId]/
        page.tsx               # server component: auth + membership check
        ConversationView.tsx   # client: header + MessageList + MessageInput
    profile/   page.tsx + actions.ts    # updateProfile
    settings/  page.tsx
  _components/
    profile-editor.tsx          # view/edit profile form
    change-password-form.tsx    # reused by settings + reset-password
    logout-button.tsx
lib/supabase/
  server.ts                     # createClient() server (cookies, @supabase/ssr)
  client.ts                     # createClient() browser
supabase/migrations/
  20261126070000_dostiyaari_social_graph.sql   # the ONLY migration; 809 lines
docs/SESSION_HANDOFF.md         # this file
AGENTS.md, README.md, tsconfig.json, package.json
```

---

## 4. Supabase configuration & existing database schema

**Config:** `@supabase/ssr` with cookie-based sessions. Server client reads `cookies()` (so `(main)` routes are dynamic — `export const instant = false` in `(main)/layout.tsx`). Auth callback uses `exchangeCodeForSession`.

**`profiles` table (pre-existing, owned by earlier work — DO NOT drop/rename/alter):**
`id` (= `auth.users.id`), `username`, `full_name`, `avatar_url`, `bio`, `dob`, `created_at`. The Phase 3 migration does **not** touch `profiles`.

**Phase 3 migration adds 6 tables** (all user FKs → `auth.users(id) on delete cascade`):
- `friend_requests(id, sender_id, receiver_id, status∈{pending,accepted,rejected}, created_at, updated_at)`
  - no-self check; partial unique indexes: one pending per ordered pair, and one pending per unordered pair (no reciprocal pending).
- `friendships(user_id, friend_id, created_at)` — canonical order `user_id < friend_id`, PK `(user_id, friend_id)`.
- `conversations(id, created_at, updated_at)`.
- `conversation_members(conversation_id, user_id, joined_at)` — PK `(conversation_id, user_id)`.
- `messages(id, conversation_id, sender_id, content(1..4000), created_at, edited_at, deleted_at)`.
- `user_blocks(blocker_id, blocked_id, created_at)` — directional, no-self.

RLS enabled on all six; policies are restrictive and block-aware. See §7.

---

## 5. Authentication, onboarding, profile — [DONE]

- **Signup** (`app/signup/page.tsx`): Turnstile required, email-domain allowlist (gmail/yahoo/outlook/hotmail/icloud/protonmail/proton.me), password ≥6 + match, `signUp` with `emailRedirectTo=/auth/callback`. Shows "verify email" screen.
- **Login** (`app/login/page.tsx`): Turnstile required, `signInWithPassword`, friendly error mapping, redirect to `/dashboard`.
- **Forgot/reset password**: `resetPasswordForEmail` → callback `?next=/reset-password`; reset page verifies session then reuses `ChangePasswordForm`.
- **Auth callback** (`route.ts`): validates `next` starts with `/` (open-redirect safe), default `/onboarding`.
- **Onboarding** (`onboarding/actions.ts`): requires `email_confirmed_at`; validates full name (2–80), username (3–20, `[a-z0-9_]`), DOB; **18+ enforced**; upserts `profiles`; handles `23505` (username taken); redirects `/dashboard`.
- **Profile** (`profile/actions.ts`): re-verifies `auth.getUser()`, normalizes/validates, updates only own row, maps `23505`, revalidates paths.
- **Logout** (`(main)/actions.ts`): server-side `signOut()` then redirect `/login`.
- **Route protection**: `(main)/layout.tsx` and each page call `auth.getUser()` and `redirect("/login")` if absent.

---

## 6. Completed phases

### Phase 1 — Foundation [DONE]
Next.js app scaffold, Supabase SSR clients, landing page, auth pages, Turnstile, email verification, auth callback, protected `(main)` layout with sidebar.

### Phase 2 — Onboarding & Profile [DONE]
Onboarding (18+, username rules, DOB), profile view/edit, settings (password change, logout), dashboard with quick actions. Avatar upload explicitly deferred.

### Phase 3 — Social graph & messaging schema (migration only) [DONE]
Single migration `20261126070000_dostiyaari_social_graph.sql` (see §4/§7). No app code consumes it yet.

### Phase 4A — Discover Users & Friend Requests [DONE]
- **Discover page** (`app/(main)/discover/page.tsx`): username search via `ilike`, lists profiles (excludes self). Per-card relationship state computed from `friend_requests`, `friendships`, `user_blocks`: "Send Friend Request" / "Request Sent" / "Pending Request" / "Friends" / "Blocked".
- **Send Friend Request** (`app/(main)/discover/actions.ts`): Server Action `sendFriendRequest` inserts into `friend_requests` (`sender_id = auth.uid()`). Relies on DB constraints/triggers for self/friend/block/duplicate rejection; surfaces friendly errors. Wrapper `sendFriendRequestAction` exported for plain form action (serializes correctly).
- **Requests page** (`app/(main)/requests/page.tsx`): Lists incoming pending requests (Accept/Reject via RPCs) and outgoing pending requests (Cancel). Uses `RequestCard` component with loading states.
- **Request actions** (`app/(main)/requests/actions.ts`): `acceptFriendRequest` → `accept_friend_request` RPC; `rejectFriendRequest` → `reject_friend_request` RPC; `cancelFriendRequest` → direct DELETE (RLS-authorized). All use `revalidatePath` for `/discover`, `/requests`, `/dashboard`.
- **Build/runtime fixes**: Fixed `Date.now()` prerender error in `app/page.tsx` (build-time constant); fixed Server Action serialization error by exporting wrapper actions from `"use server"` modules.
- **Validation**: `npm run build` ✅, `npx tsc --noEmit` ✅, `npm run lint` (only pre-existing errors in unrelated files).

### Phase 4B — Direct Conversations & Real-time Messaging [DONE]
- **Chat inbox** (`app/(main)/chat/page.tsx`): Server component fetches initial conversations (with other user + last message), renders `ConversationList` client component.
- **Conversation list** (`app/(main)/chat/components/ConversationList.tsx`): Realtime subscriptions on `conversations`, `conversation_members`, `messages` tables. Updates list on new conversation, new message, or membership change. Shows delivery receipts (✓ sent, ✓✓ read/edited via `edited_at`), unread counts, formatted timestamps.
- **Conversation page** (`app/(main)/chat/[conversationId]/page.tsx`): Server component checks auth + membership via `conversation_members`; redirects to `/login` or `/chat` if not a member. Fetches other user profile. Renders `ConversationView`.
- **Conversation view** (`app/(main)/chat/[conversationId]/ConversationView.tsx`): Client component with header (back link, other user avatar/name), `MessageList`, `MessageInput`. `handleSend` inserts into `messages` (RLS column-granted).
- **Message list** (`app/(main)/chat/components/MessageList.tsx`): Initial fetch + realtime subscriptions (INSERT/UPDATE/DELETE on `messages` with `conversation_id` filter). Own messages: edit (inline), delete (confirm). Delivery receipts: ✓ for sent, ✓✓ for edited (via `edited_at` trigger). Auto-scroll to bottom.
- **Message input** (`app/(main)/chat/components/MessageInput.tsx`): Auto-resize textarea (max 120px), Enter to send (Shift+Enter for newline), disabled state, placeholder icons for attach/emoji/voice.
- **Create conversation** (`app/(main)/chat/actions.ts`): Server Action `createConversation` calls `create_direct_conversation` RPC (friends-only, 1:1, idempotent). Revalidates `/chat`, `/discover`, `/dashboard`.
- **Validation**: `npm run build` ✅, `npx tsc --noEmit` ✅, `npm run lint` (only pre-existing errors in unrelated files).

---

## 7. Phase 3 migration path, security architecture, test result

**Design:** writes that must be authorized/atomic go through `SECURITY DEFINER` RPCs; clients have **no** direct INSERT/UPDATE path for friendships, conversations, members, or `friend_requests.status`.

RPCs (execute granted to `authenticated` only):
- `accept_friend_request(request_id)` — status→accepted + canonical friendship, atomic.
- `reject_friend_request(request_id)` — status→rejected.
- `create_direct_conversation(other_user)` — friends-only, 1:1, idempotent reuse.

Caller-scoped helpers (SECURITY DEFINER, `search_path=''`, self-relative only — cannot probe arbitrary users): `blocks_exist_between_me_and`, `am_i_conversation_member`, `am_i_friends_with`, `i_have_block_with_member`.

Concurrency: `pair_advisory_lock(a,b)` (canonical, order-independent key; execute revoked from public, **not** granted to clients). Acquired inside accept / create-conv / and via BEFORE triggers on `user_blocks` insert, `messages` insert, `friend_requests` insert, `friendships` delete — always **after** authorization, **before** state read. `lock_message_pair()` also explicitly re-queries `user_blocks` and raises `'cannot send message: a block exists'`; `lock_friendship_delete_pair()` authorizes `auth.uid()` ∈ {user_id, friend_id} before locking.

Other triggers: `set_updated_at` (friend_requests, conversations), `enforce_one_to_one_members` (≤2, row-locked), `touch_conversation_on_message`, `set_message_edited_at` (only writer of `edited_at`).

**Privilege hygiene:** `revoke all … from public` first, then from `anon`, then clear `authenticated` (table + column). Grants to `authenticated`: table `select` (+`delete` on all but `conversations`), column `insert` on `friend_requests(sender_id,receiver_id)`, `messages(conversation_id,sender_id,content)`, `user_blocks(blocker_id,blocked_id)`, column `update(content)` on `messages` only. `authenticated` never gets table-level INSERT/UPDATE.

**Latest test result (verified by running the harness today):**
`PASS=95  FAIL=0  INFO=1`. The single INFO is a disclosure, not a failure:
> PGlite is single-connection: true parallel races are NOT validated; pair locks are verified statically + sequentially.

---

## 8. Current phase — Phase 4C: Unfriend / Block / Report UI [PENDING]

State on disk today:
- Schema exists for `user_blocks` (directional), `friendships` (mutual), `friend_requests` (status transitions).
- RPCs exist for accept/reject requests and create conversations.
- No UI surfaces for unfriend, block, or report yet.
- All prior phases (1–4B) are **[DONE]** and validated.

---

## 9. Exact next implementation goals & requirements (Phase 4C)

1. **Unfriend:** From chat header or profile, call a new RPC (or use DELETE on `friendships` with RLS authorization) to remove friendship. Should also handle conversation cleanup (optional: leave conversation, or keep history but prevent new messages).
2. **Block user:** From chat header or profile, insert into `user_blocks` (RLS column-granted). Trigger `lock_friendship_delete_pair` will delete any existing friendship. Block prevents: new friend requests, new conversations, message sending (trigger `lock_message_pair` raises error).
3. **Report user:** New table `user_reports` (reporter_id, reported_id, reason, details, status, created_at). UI to submit report; admin/moderation view out of scope for now.
4. **UI surfaces:** Add "More options" menu in chat header (already has `MoreVertical` icon placeholder) with Unfriend/Block/Report actions. Add similar on profile page.
5. **Empty/loading/error states** consistent with existing dark Tailwind style.
6. **No new tables/columns** unless explicitly requested; reuse Phase 3 schema + add `user_reports` if needed.
7. Keep authorization in the DB (do not re-implement security checks only on the client).

Out of scope for 4C: avatar/photo upload, group chats, public feed.

---

## 10. Coding rules, security constraints, design direction

- **Only** modify/add what the task requires. Do not modify existing source or the migration unless explicitly asked (this handoff created no code changes).
- All user FKs reference `auth.users(id)`; never reference `profiles` for identity.
- Never trust client-supplied user IDs; always derive from `auth.getUser()`/`auth.uid()`.
- Writes to protected tables go through RPCs/triggers; clients keep column-scoped grants.
- SECURITY DEFINER functions must pin `search_path=''` and use fully-qualified names.
- No secrets/keys in code or commits. No emojis in code unless asked. No code comments unless asked.
- UI language: English UI with occasional Hinglish in older copy — match surrounding file style. Dark theme, Tailwind, `lucide-react` icons.
- Read `node_modules/next/dist/docs/` before using Next.js APIs (breaking changes).

---

## 11. Build & validation commands

- Dev server: `npm run dev`
- Production build: `npm run build`
- Lint: `npm run lint`
- Type check: `npx tsc --noEmit` (no dedicated script; `tsconfig` is strict)
- **DB migration validation (local, no live DB):**
  harness at `C:\Users\Pawan\AppData\Local\Temp\kilo\sqlval\validate.mjs`
  (PGlite + `@electric-sql/pglite`). Run:
  `node validate.mjs` from that directory. Expected: `ALL CHECKS PASSED`,
  `PASS=95 FAIL=0 INFO=1`.

Note: the harness lives **outside** the repo (temp dir). If it is missing in a new environment, it must be recreated before DB validation can run.

---

## 12. Known limitations & unfinished work

- **[UNVERIFIED]** No browser/E2E testing; no live Supabase run. Only local PGlite.
- **[UNVERIFIED]** True concurrent races not tested (PGlite is single-connection); pair-lock correctness argued statically + sequentially.
- **[PENDING]** Phase 4C: Unfriend / Block / Report UI surfaces (schema exists, no UI).
- **[PENDING]** Avatar/photo upload (profile shows initials).
- **[PENDING]** Migration has not been applied to a real Supabase project.
- Temp validation harness is not version-controlled; recreate if absent.