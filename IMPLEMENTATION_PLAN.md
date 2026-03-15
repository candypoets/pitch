# Pitch: Implementation Plan

A decentralized soccer federation built on Nostr with Bitcoin payments.

## Project Context

This project uses:
- **Nutscash** (`~/candypoets/nutscash/`) - **COPY ALL UI PATTERNS FROM HERE** - Reference architecture and UI patterns
- **nipworker** (`~/candypoets/nipworker/`) - Nostr client library with FlatBuffer types

### ⚠️ START FROM SCRATCH

The existing code in `src/` was written before this plan and should be **IGNORED**. Delete and recreate following nutscash patterns. See `AGENTS.md` for detailed design guidelines.

## Architecture Overview

### Navigation Structure (From Nutscash)

```
BASE PANES (Carousel)
├── explore          → Main activity feed (town hall)
└── chat             → DMs and club conversations

SUBS (Stackable via [...void])
├── /explore/match/<id>        → Match detail
├── /explore/player/<npub>     → Player profile  
├── /explore/club/<naddr>      → Club profile
├── /chat/dm/<npub>            → Direct message
└── /chat/group/<group-id>     → Club group chat

MODALS (Overlay)
├── post               → Create Kind 1 post
├── new_challenge      → Create match
├── new_club          → Create club
├── match_control     → Live officiating
├── confirm_attendance → RSVP + payment
├── send_cashu        → Payment
├── wallet            → NIP-60 wallet
└── login             → Auth
```

### Design References from Nutscash (COPY THESE)

| Pitch Component | Nutscash Reference |
|-----------------|-------------------|
| Feed list | `src/routes/explore/feed.svelte` + `VirtualList` |
| Note/Post display | `src/routes/explore/note.svelte` + `_post/` folder |
| Profile page | `src/routes/_kinds/kind0.svelte` |
| Avatar | `src/routes/explore/avatar.svelte` |
| Content parsing | `src/lib/parseContent.ts` |
| Modal system | `src/routes/modals/modal.ts` + `go()` function |
| Pager navigation | `src/controller/pager.ts` + `PagerAnimator` |
| Subscription pattern | `src/controller/nostr.ts` + `useSubscription` |
| Mobile nav | `src/components/MobileNav.svelte` |
| Desktop nav | `src/components/DesktopNav.svelte` |

---

## nipworker Integration

### Standard Kinds (nipworker has typed parsers)

```typescript
// From nutscash src/controller/nostr.ts
import { 
  asKind0, 
  asKind1, 
  asKind3, 
  asKind4,
  fbArray 
} from '@candypoets/nipworker/utils';

// Kind 0 - Profile
const kind0 = asKind0(parsedEvent);
const name = kind0?.name()?.toString();
const about = kind0?.about()?.toString();

// Kind 1 - Post
const kind1 = asKind1(parsedEvent);
const mentions = fbArray(kind1, 'mentions');

// Kind 3 - Contacts
const contacts = fbArray(asKind3(parsedEvent), 'contacts');

// Subscription pattern
import { useSubscription } from '@candypoets/nipworker/hooks';
useSubscription(subId, requests, callback, options);
```

### Custom Kinds (Parse from generic ParsedEvent)

For kinds 30078, 30079, 30080, 30082, 30090, 30091:

```typescript
const content = JSON.parse(parsedEvent.content()?.toString() || '{}');
const tags = parsedEvent.tags(); // string[][]
const id = parsedEvent.id()?.toString();
const pubkey = parsedEvent.pubkey()?.toString();
const createdAt = parsedEvent.createdAt();
```

---

## Event Kinds Reference

| Kind | Purpose | nipworker Support |
|------|---------|-------------------|
| 0 | Player profile | `asKind0()` |
| 1 | Posts, comments | `asKind1()` |
| 3 | Following | `asKind3()` |
| 4 | DMs | `asKind4()` |
| 29 | NIP-29 groups | Generic (future) |
| 1111 | Comments | Generic |
| 7374-7376, 9321, 17375 | Cashu wallet | `Kind7374Parsed`, etc. |
| 30078 | Club metadata | Generic ParsedEvent |
| 30079 | Match scheduled | Generic ParsedEvent |
| 30080 | Match result | Generic ParsedEvent |
| 30082 | Player contract | Generic ParsedEvent |
| 30090 | Match events (goals, cards) | Generic ParsedEvent |
| 30091 | Player participation | Generic ParsedEvent |

---

## Parallel Workstreams

### Phase 0: Skeleton (2 days)
**Must complete before other workstreams**

**Deliverables:**
- DELETE existing `src/` contents
- SvelteKit project structure (copy from nutscash)
- 2-pane carousel (explore, chat)
- nipworker configuration
- PagerAnimator setup
- Modal system configuration
- Shared stores definition

**Key Files to Create:**
```
src/
├── routes/
│   ├── +layout.svelte
│   ├── +page.svelte
│   ├── explore/
│   │   ├── +layout.svelte
│   │   └── [...void]/+page.svelte
│   ├── chat/
│   │   ├── +layout.svelte
│   │   └── [...void]/+page.svelte
│   └── modals/
│       └── modal.ts
├── controller/
│   ├── nostr.ts
│   └── pager.ts
└── stores/
    └── index.ts
```

---

### Workstream A: Authentication (3 days)
**Dependencies: Phase 0**

- Adapt nutscash `src/routes/login.svelte`
- Key storage pattern from `src/stores/key.ts`
- `pubkey` writable store
- Login/logout functions

**Exports:**
```typescript
export const pubkey: Writable<string | null>;
export function login(nsec: string): Promise<void>;
export function logout(): void;
```

---

### Workstream B: Social Feed (4 days)
**Dependencies: Phase 0, A**

- Adapt nutscash `src/routes/explore/feed.svelte`
- Adapt `src/routes/explore/note.svelte` for posts
- Kind 1 posting modal (adapt `modals/post.svelte`)
- Use `asKind1()` parser
- Kind 1111 comments (generic events with `e` tag)
- Filter system (All/Posts/Challenges/Photos)

---

### Workstream C: Player Profiles (3 days)
**Dependencies: Phase 0, A**

- Adapt nutscash `src/routes/_kinds/kind0.svelte`
- Use `asKind0()` parser
- Extended Kind 0 content (position, foot in JSON)
- Avatar component from `src/routes/explore/avatar.svelte`
- Profile editing modal

**Extended Content:**
```json
{
  "name": "Mike",
  "about": "Striker",
  "position": "forward",
  "foot": "right"
}
```

---

### Workstream D: Clubs (4 days)
**Dependencies: Phase 0, A, C**

- Create club modal (Kind 30078)
- Club profile page (adapt kind0.svelte layout)
- Join/leave flow (Kind 30082)
- Club roster display
- ELO rating display
- WOT vouching system

**Club Event (Kind 30078):**
```json
{
  "kind": 30078,
  "content": "{\"name\":\"Wildcats FC\",\"location\":{...}}",
  "tags": [
    ["d", "club-id"],
    ["captain", "<pubkey>"]
  ]
}
```

---

### Workstream E: Chat (4 days)
**Dependencies: Phase 0, A, D**

- Adapt nutscash `src/routes/chat/`
- DMs: Use `asKind4()` from nipworker
- Club groups: Kind 1 with `g` tag (pseudo-groups)
- Match threads

**Group Message (MVP):**
```json
{
  "kind": 1,
  "content": "Practice at 4pm!",
  "tags": [
    ["g", "<club-naddr>"],
    ["p", "<member-npub>"]
  ]
}
```

---

### Workstream F: Matches (4 days)
**Dependencies: Phase 0, A, D**

- Create challenge modal (Kind 30079)
- Challenge acceptance flow
- RSVP system
- Match detail view (adapt note.svelte)
- Notification system

**Match Event (Kind 30079):**
```json
{
  "kind": 30079,
  "content": "{\"title\":\"Wildcats vs Eagles\"}",
  "tags": [
    ["d", "match-id"],
    ["challenger_club", "<naddr>"],
    ["challenged_club", "<naddr>"],
    ["start_time", "1710500000"],
    ["format", "7-a-side"]
  ]
}
```

---

### Workstream G: Live Match Control (5 days)
**Dependencies: Phase 0, A, F**

- Match Control modal (real-time UI)
- Post events: goals, cards, subs (Kind 30090)
- Multi-sig verification flow (captain + captain + referee)
- Match result finalization (Kind 30080)
- Real-time sync

**Match Event (Kind 30090):**
```json
{
  "kind": 30090,
  "content": "{\"type\":\"goal\",\"minute\":23,\"player\":\"<npub>\"}",
  "tags": [
    ["e", "<match-id>", "", "root"],
    ["type", "goal"],
    ["player", "<npub>"]
  ]
}
```

**Verification:** Reply events with confirmations

---

### Workstream H: Payments (3 days)
**Dependencies: Phase 0, A**

- Wallet modal (adapt nutscash `modals/ecash.svelte`)
- NIP-60/61 integration
- Use nipworker `Kind7375Parsed`, `Kind7376Parsed`
- Entry fee payments
- Referee payments

---

## Critical Integration Points

1. **Auth (A) → All Workstreams:**
   - `pubkey` store must be available
   - Login/logout functions

2. **Clubs (D) → Matches (F):**
   - Club selection in challenge creation
   - Shared: Club roster for match RSVP

3. **Matches (F) → Live Control (G):**
   - Match status states
   - Event posting authority

4. **Matches (F) → Payments (H):**
   - Entry fees on match object
   - Payment status tracking

5. **Clubs (D) → Chat (E):**
   - Club `naddr` as group ID
   - Roster determines membership

---

## Shared Stores (Define in Phase 0)

```typescript
// src/stores/index.ts
export const pubkey: Writable<string | null>;
export const clubs: Writable<ParsedEvent[]>;      // Kind 30078
export const matches: Writable<ParsedEvent[]>;    // Kind 30079, 30080
export const feed: Writable<ParsedEvent[]>;       // Kind 1, 1111
export const myMatches: Writable<string[]>;       // Match IDs
export const notifications: Writable<Notification[]>;
```

---

## Execution Timeline

```
Day 1-2:  Phase 0 (Skeleton)
          ↓
Day 3:    Start A, B, C, D, E, F, G, H in parallel
          ↓
Day 6-7:  Integration testing
```

**Total: 7 days** with parallel execution

---

## Communication Protocol

Each workstream must:
1. **Daily check-in:** Post progress and blockers
2. **Interface changes:** Broadcast to all teams immediately
3. **Integration tests:** Verify against Phase 0 skeleton
4. **Completion:** Hand off with usage examples

---

## Key Technical Decisions

| Decision | Choice |
|----------|--------|
| Framework | SvelteKit (same as nutscash) |
| Nostr library | @candypoets/nipworker |
| Styling | Tailwind + DaisyUI |
| Payments | NIP-60/NIP-61 Cashu |
| Mobile nav | Bottom nav (nutscash pattern) |
| Desktop nav | Side nav + carousel |
| Club groups | Pseudo-groups (Kind 1 + `g` tag) for MVP |
| Chat | NIP-29 later if needed |

---

## Reference Documentation

- **Nutscash patterns:** `~/candypoets/nutscash/src/`
- **nipworker API:** `~/candypoets/nipworker/README.md`
- **nipworker types:** `~/candypoets/nipworker/src/generated/nostr/fb.ts`
- **nipworker hooks:** `~/candypoets/nipworker/src/hooks.ts`

---

## Success Criteria

- [ ] 2-pane carousel navigation works
- [ ] Users can create clubs (Tier 2+)
- [ ] Captains can create challenges
- [ ] Players can RSVP to matches
- [ ] Live match control with multi-sig verification
- [ ] Stats derived from verified events
- [ ] Cashu payments for entry fees
- [ ] Chat (DMs + club groups)

---

*Ready for parallel execution by multiple agents.*

---

## Agent Reminders

1. **ALWAYS check nutscash first** - `~/candypoets/nutscash/src/`
2. **Copy exact patterns** - navigation, modals, lists, styling
3. **Use nipworker types** - `@candypoets/nipworker`
4. **Ignore old code** - start fresh per this plan
5. **Read AGENTS.md** - for detailed guidelines
