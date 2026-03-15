# Pitch: Agent Instructions

## ⚠️ CRITICAL: Design Source of Truth

**ALL UI components, layouts, navigation, and styling MUST be derived from nutscash (`~/candypoets/nutscash/`).**

The existing code in `src/` was created before this plan and is **IRRELEVANT**. Do not reference it. Start from scratch following this document.

---

## Design Philosophy

1. **Copy nutscash patterns exactly** - navigation, modals, lists, avatars, etc.
2. **Use nutscash color scheme and Tailwind classes** - maintain visual consistency
3. **Follow nutscash component structure** - how props are passed, how stores are used
4. **When in doubt, look at nutscash first** - only create new patterns if nutscash has no equivalent

---

## Reference Priority

```
1. nutscash src/ (ALWAYS CHECK THIS FIRST)
   ├── components/     → Copy UI patterns
   ├── routes/         → Copy page layouts
   ├── controller/     → Copy logic patterns
   └── stores/         → Copy store patterns

2. nipworker (@candypoets/nipworker)
   ├── hooks.ts        → useSubscription
   ├── utils.ts        → fbArray, fbIterable
   ├── lib/NarrowTypes.ts → asKind0, asKind1, etc.
   └── generated/nostr/fb.ts → FlatBuffer types

3. Implementation Plan (this project)
   └── IMPLEMENTATION_PLAN.md
```

## MANDATORY Reading List

**Before writing ANY code, subagents MUST read:**

### Core nutscash Patterns (DO NOT SKIP)
| File Path | Purpose |
|-----------|---------|
| `~/candypoets/nutscash/src/controller/pager.ts` | Navigation system - PagerAnimator |
| `~/candypoets/nutscash/src/components/Carousel.svelte` | 2-pane carousel layout |
| `~/candypoets/nutscash/src/routes/_kinds/_sub.svelte` | Stacked sub-page pattern |
| `~/candypoets/nutscash/src/routes/modals/modal.ts` | Modal system core |
| `~/candypoets/nutscash/src/routes/modals/modal.svelte` | Modal UI pattern |

### nipworker Types (READ TO KNOW WHAT'S AVAILABLE)
| File Path | Purpose |
|-----------|---------|
| `~/candypoets/nipworker/src/hooks.ts` | useSubscription, useRelayStatus |
| `~/candypoets/nipworker/src/lib/NarrowTypes.ts` | asKind0, asKind1, asKind3, asKind4, asKind7374-7376, asKind9321, etc. |
| `~/candypoets/nipworker/src/utils.ts` | fbArray(), fbIterable() helpers |

### Component Templates (Copy from nutscash)
| Pitch Component | Copy From |
|-----------------|-----------|
| Feed/Notes list | `~/candypoets/nutscash/src/routes/explore/feed.svelte` |
| Note/Post card | `~/candypoets/nutscash/src/routes/explore/note.svelte` |
| Profile display | `~/candypoets/nutscash/src/routes/_kinds/kind0.svelte` |
| Avatar | `~/candypoets/nutscash/src/routes/explore/avatar.svelte` |
| Mobile nav | `~/candypoets/nutscash/src/components/MobileNav.svelte` |
| Desktop nav | `~/candypoets/nutscash/src/components/DesktopNav.svelte` |
| Virtual list | `~/candypoets/nutscash/src/components/VirtualList.svelte` |

### Available Event Parsers (from nipworker)
```typescript
// From ~/candypoets/nipworker/src/lib/NarrowTypes.ts
asKind0(ev)  → Kind0Parsed (profile)
asKind1(ev)  → Kind1Parsed (note/post)
asKind3(ev)  → Kind3Parsed (contacts)
asKind4(ev)  → Kind4Parsed (DMs)
asKind6(ev)  → Kind6Parsed (repost)
asKind7(ev)  → Kind7Parsed (reaction)
asKind17(ev) → Kind17Parsed (kind 17)
asKind10002(ev) → Kind10002Parsed (relay list)
asKind17375(ev) → Kind17375Parsed (Cashu quote)
asKind7374(ev)  → Kind7374Parsed (Cashu proof)
asKind7375(ev)  → Kind7375Parsed (Cashu token)
asKind7376(ev)  → Kind7376Parsed (Cashu history)
asKind9321(ev)  → Kind9321Parsed (Nutzap)
asKind9735(ev)  → Kind9735Parsed (Zap receipt)
```

**For custom kinds (30078, 30079, 30080, etc.):** Use generic `ParsedEvent` and parse `content()` and `tags()` manually.

---

## Key nutscash Patterns to Copy

### Navigation Structure
```
BASE PANES (Carousel)
├── explore          → Main feed
└── chat             → DMs and groups

SUBS (Stackable via [...void])
├── /explore/match/<id>
├── /explore/player/<npub>
├── /explore/club/<naddr>
├── /chat/dm/<npub>
└── /chat/group/<group-id>

MODALS (Overlay)
├── post
├── new_challenge
├── new_club
├── match_control
├── confirm_attendance
├── send_cashu
├── wallet
└── login
```

### Components (Copy from nutscash)
| Pitch Component | nutscash Source |
|-----------------|-----------------|
| Feed list | `src/routes/explore/feed.svelte` + `VirtualList` |
| Note/Post card | `src/routes/explore/note.svelte` |
| Profile display | `src/routes/_kinds/kind0.svelte` |
| Avatar | `src/routes/explore/avatar.svelte` |
| Carousel/Pager | `src/components/Carousel.svelte` + `src/controller/pager.ts` |
| Mobile nav | `src/components/MobileNav.svelte` |
| Desktop nav | `src/components/DesktopNav.svelte` |
| Modal system | `src/routes/modals/modal.ts` |
| Content parsing | `src/lib/parseContent.ts` |

### nipworker Integration Pattern
```typescript
// ALWAYS use nipworker parsers
import { asKind0, asKind1, asKind3, asKind4, fbArray } from '@candypoets/nipworker/utils';
import { useSubscription } from '@candypoets/nipworker/hooks';

// Standard pattern from nutscash src/controller/nostr.ts
```

---

## Technology Stack (Fixed)

| Layer | Choice |
|-------|--------|
| Framework | SvelteKit (same as nutscash) |
| Nostr | @candypoets/nipworker |
| Styling | Tailwind CSS + DaisyUI |
| Icons | lucide-svelte |
| Carousel | PagerAnimator from nutscash |

---

## File Structure (Reset)

**DELETE existing `src/` and recreate:**

```
src/
├── app.css              → Copy from nutscash, adapt colors
├── app.html             → Standard SvelteKit
├── routes/
│   ├── +layout.svelte   → 2-pane carousel shell
│   ├── +page.svelte     → Redirect to /explore
│   ├── explore/
│   │   ├── +layout.svelte
│   │   ├── +page.svelte
│   │   └── [...void]/+page.svelte
│   ├── chat/
│   │   ├── +layout.svelte
│   │   ├── +page.svelte
│   │   └── [...void]/+page.svelte
│   └── modals/
│       └── modal.ts     → Copy nutscash modal system
├── controller/
│   ├── nostr.ts         → nipworker integration
│   └── pager.ts         → Copy from nutscash
├── components/          → Copy/adapt from nutscash
├── stores/
│   └── index.ts         → Per IMPLEMENTATION_PLAN.md
├── lib/
│   └── parseContent.ts  → Copy from nutscash
└── types/
    └── index.ts         → Per IMPLEMENTATION_PLAN.md
```

---

## Checklist for Every Workstream

### Phase 0 Agents (Skeleton)
**MUST READ FIRST:**
- [ ] `~/candypoets/nutscash/src/controller/pager.ts` - understand PagerAnimator class
- [ ] `~/candypoets/nutscash/src/components/Carousel.svelte` - understand carousel structure
- [ ] `~/candypoets/nutscash/src/routes/_kinds/_sub.svelte` - understand sub-page stacking
- [ ] `~/candypoets/nutscash/src/routes/modals/modal.ts` - understand modal system
- [ ] `~/candypoets/nipworker/src/hooks.ts` - understand useSubscription pattern

### All Other Workstreams
**MUST READ FIRST:**
- [ ] Relevant nutscash component files (see table above)
- [ ] `~/candypoets/nipworker/src/lib/NarrowTypes.ts` - check which asKind* parsers exist
- [ ] Phase 0 output to understand project structure

During implementation:
- [ ] Copy nutscash file as starting point
- [ ] Adapt content for soccer domain
- [ ] Keep the same Tailwind classes and styling approach
- [ ] Use nipworker parsers - do NOT write your own

After completion:
- [ ] Visual matches nutscash aesthetic
- [ ] Navigation works the same way (pager + carousel)
- [ ] Mobile and desktop layouts work
- [ ] No custom event parsers (use asKind* from nipworker or generic ParsedEvent)

---

## Implementation Plan Reference

See `IMPLEMENTATION_PLAN.md` for:
- Phase dependencies
- Workstream assignments
- Event kind definitions
- Store interfaces
- Timeline

---

## Reading Instructions for Subagents

When spawned, you **MUST**:

1. **Read the core files FIRST** using ReadFile tool:
   ```
   ~/candypoets/nutscash/src/controller/pager.ts
   ~/candypoets/nutscash/src/components/Carousel.svelte
   ~/candypoets/nutscash/src/routes/modals/modal.ts
   ~/candypoets/nipworker/src/lib/NarrowTypes.ts
   ```

2. **Then read your specific component templates** from the table above

3. **Only THEN start coding**

**DO NOT** assume how something works. **READ THE CODE.**

If a file path in this document is wrong, search for the correct one in nutscash.

## Summary

**Think: "What would nutscash do?"**

Then adapt it for soccer.

**Never guess. Always read the source.**
