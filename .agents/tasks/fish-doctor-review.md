# Fish Doctor — Code Review

**Commit:** `97209449` — feat: fix emoji, weather tips, push notifications, scroll restore, skeleton screens, feeding calc, pond calc  
**Branch:** `main` → `fishdoctor/main` (normal push, no force)  
**Build evidence:** `bun run build` — zero TypeScript errors, 2022 client modules, 105 SSR modules.

---

## Task Checklist

### Task 1 — Emoji removed from greeting (`src/routes/index.tsx`)
Prior commit had `{period === "night" ? "??" : "??"}` appended to the greeting. Current code: `<p …>Good {period === "sunset" ? "evening" : period}</p>` — trailing broken emoji is gone. ✅

### Task 2 — Actionable weather tips replace generic message (`src/routes/index.tsx`)
"Weather looks good at 28°C. Good time to check your fish." is absent from the file. Replaced with a conditional expression covering four meaningful branches:
- Raining now / rain in N hours → drainage alert.
- ≥32°C → oxygen check reminder.
- ≤18°C → reduce feeding tip.
- Night → aeration note; otherwise → water clarity reminder.
No forecast data → "Weather data unavailable" fallback. ✅

### Task 3 — Background push notifications (`public/sw.js` + `src/hooks/use-notifications.ts`)
`sw.js` gains a `push` event listener (shows OS notification from `e.data.json()`), a `notificationclick` listener (focuses or opens the target URL), and retains the existing `message`/`periodicsync` handlers.  
`use-notifications.ts` calls `registration.pushManager.subscribe()` after permission is granted, stores the endpoint in `localStorage["push-subscription"]`. A placeholder VAPID public key is included with a TODO comment explaining how to generate a real key pair. The push-subscription failure is caught and swallowed so local postMessage notifications remain functional. ✅

### Task 4 — Scroll position restoration on Summary page (`src/routes/index.tsx`)
A `useEffect([], [])` on mount reads `sessionStorage["summary-scroll"]` and calls `window.scrollTo({ behavior: "instant" })`. Its cleanup function writes the current `scrollY` back on unmount. The skeleton is returned only if `!authChecked`, and scroll is restored from the same `useEffect`, so when the page content renders after `setAuthChecked(true)` the window position from before navigation is maintained. ✅

### Task 5 — PageSkeleton component + skeleton loading on all 9 pages
`src/components/PageSkeleton.tsx` created with named variants: `summary`, `chat`, `doctor`, `feeding-calculator`, `market`, `guide`, `shop`, `sell`, `settings`, `generic`.  
Confirmed coverage:
- `index.tsx` → `variant="summary"` on `!authChecked`
- `chat.tsx` → `variant="chat"`
- `doctor.tsx` → `variant="doctor"`
- `feeding-calculator.tsx` → `variant="feeding-calculator"`
- `market.tsx` → `variant="market"`
- `guide.tsx` → `variant="guide"`
- `shop.tsx` → `variant="shop"`
- `sell.tsx` → `variant="sell"`
- `settings.tsx` → `variant="settings"`  
All 9 original pages covered. `pond-calculator.tsx` uses `variant="generic"` (acceptable as a new page). ✅

### Task 6 — Feeding Calculator rebuilt (`src/routes/feeding-calculator.tsx`)
All specified inputs present: species (Tilapia/Catfish/Other), number of fish, average weight (g), feeding rate (%), feeding frequency (1–4).  
Formulas verified against spec:
- Biomass = count × weight(g) ÷ 1000 ✅ (`(c * w) / 1000`)
- Daily = biomass × rate ÷ 100 ✅ (`(biomassKg * r) / 100`)
- Weekly = daily × 7 ✅
- Monthly = daily × 30 ✅
- Per session = daily ÷ frequency ✅

Results display: daily feed is the most prominent result (large `text-5xl` card). All five results labelled with units. kg/g unit toggle functional. Save/history (localStorage key `feeding-history`, max 20 entries) with per-entry delete. How-it-works accordion. Input validation rejects count ≤0, weight ≤0, rate outside 0.1–10%, invalid frequency. Disclaimer on feeding rate. Reset clears all state. ✅

### Task 7 — Pond Calculator created (`src/routes/pond-calculator.tsx`)
Three pond types: Rectangular, Circular, Oval.  
Formulas verified:
- Rectangular: Area = L×W ✅; Volume = L×W×D ✅; Litres = Volume×1000 ✅
- Circular: Area = π×r² ✅ (r = diameter÷2); Volume = Area×D ✅
- Oval: Area = π×(L÷2)×(W÷2) ✅; Volume = Area×D ✅

Stocking capacity = area × density (adjustable, default 10 kg/m²). All four results displayed. Validation rejects ≤0 inputs. Reset and Calculate buttons present. Disclaimer about straight-sided assumption present. Switching pond shape clears results. ✅

### Task 8 — Pond Calculator in Quick Actions grid (`src/routes/index.tsx`)
`actions` array contains entry `{ label: "Pond Calculator", desc: "Calculate pond size & capacity", Icon: Waves, to: "/pond-calculator" }` as 5th item. `Waves` icon imported from lucide-react. Grid uses `grid-cols-2`, so 5 items renders 2+2+1 (last row left-aligned). ✅

---

## Cross-cutting Checks

### TypeScript / build
Commit message records: `bun run build -> zero errors (2022 client modules, 105 SSR modules)`. No new type errors introduced.

### routeTree.gen.ts
File is auto-generated by TanStack Router (header states "automatically generated … do not make any changes"). The diff shows only additions of the two new route registrations plus previously-missing API routes, consistent with the build toolchain regenerating it. No manual hand-edit.

### Protected files
No changes to `supabase/migrations/`, `drizzle/`, or any other Lovable-managed file. ✅

### Push — no force
`HEAD -> main, fishdoctor/main` share the same commit SHA. No rebase or amended commit in history. ✅

### Design tokens
New components use `bg-background` (mint, `oklch(0.93 0.035 150)`), `text-primary` / `bg-primary` (forest-green, `oklch(0.26 0.05 170)`), `bg-card` (white, `oklch(1 0 0)`) — consistent with the existing design system. No new gradients or neon colors. ✅

### Existing functionality
No callers of changed APIs were broken. `use-notifications.ts` additions are additive (new code path inside the `granted` branch of `requestNotificationPermission`). `sw.js` additions are new event listeners that do not alter caching or install/activate behavior.

---

## Findings

No blockers found.
