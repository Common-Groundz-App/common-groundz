# Phase 11.5 — Cross-account regression and signoff

## Audit result for Phase 11.4A
- Implementation is complete: secure owner-only RPC deployed and verified (authenticated only, anon 401), 17 database-role checks, 38 focused tests, full suite 1,430 passed, build OK.
- Later owner-pin, expansion and Timeline-accent polish all landed on top (1,438 tests passing, build OK) with no uncommitted work.
- Only leftover: real signed-in acceptance. This was never possible here because sign-in sessions can't be created automatically for this project. It was deliberately handed to Phase 11.5, so it is not a gap in 11.4A.

## Goal
Sign off Phases 10–11.4A plus the owner-review pin with real signed-in checks across accounts. No new features; only fix defects found.

## Test accounts
- A: author with one Public review (with votes, Timeline, a video) on a test entity.
- B: another signed-in viewer (in A's Circle if possible).
- C: guest (signed out).
Approach (mixed): once two test logins are added as secrets, I run the browser checks at desktop 1280px and phone 390px, light and dark. Real-phone feel and video playback are checked by you from a short checklist I provide. Without test logins, the whole checklist goes to you to run by hand.

## Checklist
1. Helpful voting: B votes/unvotes A's review on Entity, Profile and Details; counts agree everywhere; A cannot vote on own review; reload keeps state.
2. Visibility transitions: A switches Public → Private → Public. While Private, A sees the historical Helpful total; B and C see no review, no count, nothing on direct Details URLs. Back to Public restores count and B's vote.
3. Most Helpful sorting: Entity and A's Profile order correctly; positions stay put while voting; A's Profile mixes Private and Public correctly.
4. Owner pin: A sees own review pinned (Public indigo / Private amber), collapse/expand instant, filters ignore it, no duplicate below, counts correct; B and C see it in normal order with blue Timeline line.
5. Media: video stops when the pinned review collapses.
6. Account switching: A → B → A and sign out; no leftover private labels, counts or pinned cards from the previous account.
7. Slow network: throttled reads plus visibility change mid-request; no stale data appears.
8. Earlier pending acceptance folded in: Phase 10.5 cross-account visibility QA, 11.1–11.4 signed-in vote/readback.

## Outcome
- Each check recorded pass/fail with screenshots in docs/verification/phase-11-5-signoff.md.
- Any defect: small scoped fix plus a regression test, then recheck.
- Roadmap 10.5, 11.1–11.4A acceptance items closed when passed; Phase 11 signed off.

## Technical details
- Sign-in uses Playwright with the test credentials kept as project secrets, never in code or logs; no edits to auth tables.
- Database cross-checks with read-only queries; any fixture data created is removed afterwards.
- Full Vitest suite and build after any fix.
