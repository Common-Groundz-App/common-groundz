# Entity V4 Timeline accent correction

## Scope
Restored the 4px Timeline left indicator: owner Public uses the existing indigo theme, owner Private uses amber, Circle/community use blue. Other sides are explicitly 1px. Existing header, badge, tint, radius, content and behavior remain unchanged. Expanded, first-load and collapsed presentations share the same surface selector and existing `has_timeline` format flag; Standard cards receive no thick accent.

Scoped semantic CSS owns directional border widths and left color with specificity greater than dark-mode all-side border utilities. Card's class merging retains these named classes. No CSS class-string ordering dependency, database changes or Timeline eligibility changes were introduced.

## Evidence
- Focused Vitest: 22 passed across pinning, real Timeline hydration, historical Helpful and progressive review lists.
- Full Vitest: 131 files passed; 1,438 tests passed / 3 skipped.
- New real-component regressions: Public/Private repeated collapse does not repeat Timeline fetch; media unmounts while hidden; Public → Private → Public presentation retains collapse and hydrated history.
- Browser isolated fixture imported the actual shared surface selector, Card (including its class merging) and owner banners. Computed borders across 963px and 360px in light/dark: 4px left and 1px other sides for Timeline contexts; 1px all sides for Standard contexts. Expanded/collapsed colors identical; no horizontal overflow; reduced-motion emulation enabled; no page errors.
- Light indigo: rgb(79, 70, 229); dark indigo: rgb(99, 102, 241); amber: rgb(245, 158, 11); Circle/community blue: rgb(59, 130, 246).
- Browser checks caught dark-mode all-side borders overriding the initial accent selector; scoped specificity was strengthened and exact color assertions rerun successfully.
- Automatic preview build log: build OK after final source changes. `git diff --check` passed.

## Not verified
The owner’s actual signed-in card, real visibility mutations and cross-account presentation could not be exercised: `lovable auth-session --json --self` refused because the project uses user-managed Supabase. The guest entity page was still loading during the capture, so that capture is not acceptance evidence. Isolated visual fixtures are not signed-in end-to-end verification.

Standalone TypeScript and production build commands were not run: this environment requires the automatic harness instead. Phase 11.5 has not started.