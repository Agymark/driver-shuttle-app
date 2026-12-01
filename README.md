# Waybill - driver assignments app

A mobile-first web app for shuttle/coach drivers: sign in, see today's and upcoming jobs, open a job, and move it through its live status. Built for the 49x.ai design/UX test task.

**Live demo:** https://driver-shuttle-app.vercel.app (open on a phone, or desktop with the device toolbar).

**Stack:** Vite, React 19, TypeScript (strict), plain CSS with design tokens. No backend: data is local JSON seeded in code and persisted to `localStorage`.

<p align="center">
  <img src="docs/screens/today-light.jpg" width="200" alt="Today: next trip, leave-by time, pinned main action">
  <img src="docs/screens/driving-light.jpg" width="200" alt="Driving view: next turn, next and following stop">
  <img src="docs/screens/trips-light.jpg" width="200" alt="Trips: today, upcoming, past">
  <img src="docs/screens/driving-dark.jpg" width="200" alt="Driving view in dark mode">
</p>

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 77 unit tests (domain, state, map routing)
npm run build      # typecheck + production build into dist/
npm run lint       # oxlint (React hooks, a11y, correctness)
npm run check      # everything above in one go - run before every push
```

Sign in with any email/phone and a password of 4+ characters (mock).

## Reviewing the demo build

**The app always opens at 06:40 (Budapest time) on today's date**, on a scripted working day for one driver and one bus. From there the clock runs normally.

Why: the app enforces real rules (a trip unlocks 30 minutes before pickup, a trip can only be completed at the drop-off, one trip at a time). Opened at a random hour, most buttons would be locked and the flow would look broken. A fixed start makes every reviewer see the same, followable day. *Profile -> Demo tools -> Use real time* switches to the real clock.

**The demo day** (all names are invented; the places are real Budapest locations):

| Time | Job | Why it is there |
|---|---|---|
| 06:40 | At the depot, *Drive to pickup* is already unlocked | First action works straight away |
| 07:00-07:50 | Staff shuttle: Central Bus Station -> Northfield Plant (5 stops) | The daily bread of a shuttle driver |
| 08:20-09:10 | Plant managers: Northfield Plant -> Airport T2 | Continues from where the shuttle ends: no empty run back to the depot |
| break | Today shows "On break · leave by 11:15" | A real gap in a driver's day |
| 11:30-12:30 | Tour group: Airport T2 -> Lakeside Grand Hotel | Airport pickup with a group leader note |
| 14:00-14:40 | City tour: hotel -> Old Town Castle | Several short stops |
| 17:30-18:10 | Group back to the hotel, then back to the depot | End of day: "Take the bus back to the depot" |
| tomorrow, day after | Shuttles (tentative) and a 23:30 -> 00:30 airport run | "Today and the coming days", and a job that crosses midnight |

**Fast path through it** (Profile -> Demo tools):

- **Jump to ...** - moves the clock to the next moment worth seeing: the start window of the next trip, the pickup time, or the drop-off time of the running trip.
- **Change next job** - the dispatcher edits the next trip that has not started (3 rotating variants). A running trip is locked, so the message says which trip was changed instead. Today shows an amber card, the trip shows before/after, and its start stays locked until the driver taps *Got it*.
- **Cancel next job**, **Add job past midnight**, **Clear all** (empty state).
- **Load brief sample** - the exact data from the brief (2 Dec 2026, clock at 04:50). **Play demo** runs the whole brief flow by itself in about 1.5 minutes.
- **Reset demo day** - back to today at 06:40. **Use real time** - the real clock.

Status taps, acknowledgements, theme and the demo clock all survive a reload.

## Key decisions

- **Driver-first UI.** One primary action per screen, 64 px main button, 48-56 px tap targets, large tabular times, high contrast in both themes. One tap starts the next job and opens the live map; *Complete trip* is press-and-hold so a pocket tap cannot end a job. Undo is for mis-taps only: a 7 s toast, plus *Undo last step* for 2 minutes after a tap (so the status record stays trustworthy for dispatch). Taps carry the status the driver saw, so a double tap never skips a step.
- **Look.** Black and white like Uber Driver, one purple signal colour, Inter for text and a narrow departure-board face for times (see *Design notes* below). One real photo, on sign-in and the empty day.
- **Today = one trip, one action.** A headline, the next trip (a map slice, the bus plate, when to leave, pickup and drop-off) and the rest of today as short rows. The main action is pinned above the tab bar, so nothing (a break, a change card, a long list) can push it off screen. Three tabs: Today, Trips (Today / Upcoming / Past), Profile.
- **Break between jobs**: after a drop-off the trip screen shows the next job with a green break countdown to its leave-by time and one tap to open it; the home card shows the same countdown.
- **Demo data versioning**: saved demos from an older data version are re-seeded on load (session, theme and clock are kept), so data changes reach existing users.
- **One answer first: when do I go?** The biggest thing on Home is the leave-by time ("Leave by 05:05 · in 25 min": pickup minus a fixed lead time from `src/brand.ts`), then an amber "Leave now", then a red "20 min late" with a call button; during a break it reads "Break · leave by 13:50". Below it one row says where (pickup with a direction arrow, drop-off with a flag, times, bus plate) and one button does the next step. Starting a job jumps straight to the live map. This order came out of a test round with driver personas: when the pickup time was the biggest number, drivers read it as their leave time.
- **Changes cannot be missed on the map**: a pulsing red strip sits under the top panel until the driver taps *Got it*. More than 30 min late before pickup shows a call-the-dispatcher prompt.
- **Motion with a purpose**: screens slide in, cards stagger, the route draws itself, the bus glides between stops, the next stop pings, urgent states pulse. All animation is off with *reduce motion*.
- **Play demo** (Profile -> Demo tools) runs the whole flow by itself in about 1.5 minutes, for the screen recording.
- **Today + a tentative tomorrow.** Rosters change during the day (substitutions, delays), so the driver sees today and tomorrow marked *Tentative*; anything further out is planning, which belongs to the dispatcher. This covers the brief's "coming days" without promising a schedule that will change. Untouched jobs from earlier days are dropped; a job the driver is still on after midnight stays.
- **Sign-in**: a photo on top, a plain sheet with two fields and one black button.
- **Finished jobs fold away** under "N completed" in each day so open work is always on top.
- **Simple navigation.** Three tabs: *Today* (the one trip that matters now, then the rest of today as short rows), *Trips* (Today / Upcoming / Past) and *Profile* (appearance, text size, sign-out, collapsed demo tools). One status indicator and one big action per screen.
- **Driving view (built in, no hand-off to Google Maps).** Tapping *Drive to pickup* or *Start trip* opens a sat-nav screen: the map follows a position puck facing the way, a black banner gives the next turn and its distance ("1.2 km - Turn right onto Üllői út"), the strip below names the next stop and the one after it, and the bottom sheet shows minutes and distance to the stop, the expected arrival, on-time/late and the one action. Near a stop it switches to *Arriving now* and the main button lights up; from 10 min late it offers a one-tap message to dispatch. Pull the sheet up for all stops, client, notes, quick messages and history. Turns come from the OSRM router's steps (`src/ui/map/guidance.ts`, unit tested); the drive to the first pickup is routed from the depot.
- **Photos** are hot-linked from Unsplash (free licence, credited in Profile). They are decorative; if they fail to load (offline) the cards fall back to a plain navy surface. Swap in your own via `src/content/photos.ts`.
- **Real map, no API key.** Leaflet + MapLibre with OpenFreeMap vector tiles (Positron by day, Fiord at night; OSM raster fallback without WebGL). Stops are real Budapest places (`src/data/places.ts`: the brief's names are mapped onto real locations); the route follows real roads via the public OSRM router (cached, straight-line fallback offline). Other stops of the network are drawn for context. The map code is lazy-loaded so sign-in stays fast.
- **Trip view before the start.** A full-screen map with a top panel ("Central Bus Station to Northfield Plant", plate, date, status) and a bottom sheet with when to leave, a stop bar, the next stop and the one action; pull it up for all stops and job details. Once the trip starts it becomes the driving view.
- **Punctuality is real, no guessed traffic.** Delay and ETA come from the clock and the driver's own status taps (`src/domain/punctuality.ts`, tested). An earlier hour-based traffic estimate was removed: a guessed number on a driver's screen does more harm than good.
- **Bell = in-app notifications**: leave-by reminder, running late, dispatcher changes. Push notifications would need a server and service worker (next steps).
- **Theme follows the phone** (`system` by default): light by day, dark navy at night. Manual override in the menu.
- **Operator time, not device time.** Times show in the offset written in the data (+01:00), so a driver's phone timezone cannot shift a pickup. "Today" is computed in that offset.
- **Ownership split.** The driver owns `status`; the dispatcher owns everything else. A pending change is *derived* (current dispatcher fields vs. the last acknowledged snapshot), so it survives restarts and several updates collapse into one clear diff.
- **A started trip is locked.** Once the driver taps *Drive to pickup*, the bus and route are committed: dispatcher updates to that trip are ignored (`mergeDispatcherUpdate`, tested) and the dispatcher can only change trips that have not started. Changes therefore never interrupt driving.
- **Breaks are explicit.** After a trip is completed the driver goes back to Today, where the leave-by line reads "On break · leave by 13:50" with a small cup and the time left (`breakWindow`, tested). The next trip has not started yet, so this is exactly the window in which the dispatcher can still change it.
- **No early starts, one trip at a time.** *Drive to pickup* unlocks 30 minutes before pickup (`START_WINDOW_MIN`); before that the button is locked and says "Available from 13:35", and it also stays locked while another trip is running. The reducer enforces the same rule (`startBlock`, tested), so a driver cannot jump ahead to the next job during a break.
- **Complete only at the drop-off.** *Complete trip* stays disabled ("Complete at Central Bus Station") until the bus has reached the last stop, enforced in the reducer as well as the UI (`atFinalStop`, tested). Without GPS in this prototype "reached" means the scheduled drop-off time; with a location feed the same function becomes "within ~150 m of the drop-off".
- **No passenger count on the main screens.** The driver cannot know how many people will actually board, so the count is not shown at a glance; the dispatcher's booked number stays in the trip details (the brief lists passengers), labelled as an estimate.
- **Acknowledge before acting.** Status changes are blocked in the reducer (not only the UI) while a change is unacknowledged or the job is cancelled.
- **Stale updates are ignored** (older `updatedAt`); a new unknown id appears as "New assignment".
- **After midnight.** Itinerary stops are only `HH:mm`, so a stop earlier than the previous one is treated as the next day (+1). A job from yesterday stays on top under "Carried over" while the driver is on it or until its end time passes; a job whose end passed without being started is marked *Missed* and no longer blocks the next one.
- **Defensive persistence.** Stored state is fully validated on load; corrupt or foreign data falls back to a fresh seed. An error boundary offers *Reset local data*.
- **Hash routing** (`#/assignments/:id`): deep links and the back button work on any static host.
- Per Gergo's email: browser-only, design/UX focus, no iOS/Android build.

## Extensions beyond the brief

Built-in turn-by-turn driving view, call dispatcher and one-tap prefilled messages (running late, no-show, vehicle problem, road closed; fictional number in `src/brand.ts`), dispatcher notes, cancelled jobs, status history with times, undo window, screen kept awake during a trip, theme switch, offline notice, haptics where supported.

## Deviations from the brief

- **Horizon: today + the next two days, the coming days marked *Tentative*.** Shuttle rosters change during the day, so later days are shown as a plan, not a promise. `HORIZON_DAYS` in `src/domain/schedule.ts`; a real build would let the operator choose.
- **Dispatcher changes only before the start.** The brief has the driver acknowledge changes; here a change to a trip that has not started must be acknowledged before the trip can start, and a trip that has started is locked against changes (see *Key decisions*). A real system would still need an emergency cancel for a running trip; that is the one rule I would revisit first.

## Design notes (latest round)

- Direction taken from real driver apps (shuttle/charter driver apps for the structure, Uber Driver for the look): black and white, big tight headlines, grey secondary text, black pill buttons, one signal colour (purple, from the app icon) for the route, the current trip and links. Amber means "leave now", red only means late, green means break or on time.
- No cards around content: the home screen is a headline, a map block, then plain rows separated by thin lines (boxes inside boxes read as a template). Trips are a flat list; the current one is marked with a purple bar.
- One corner scale, set by size, in `tokens.css`: 4 px bars, 10 px small boxes (plate badge, labels), 16 px content blocks (map, banners), 24 px surfaces over the map (sheets, top panel); every button and chip is a pill, icon buttons are circles.
- Pickup and drop-off use a direction arrow and a flag; the bus plate is a small black sign.
- Typeface: Uber's own Uber Move is proprietary, so text uses Inter (its usual free stand-in) with tighter tracking on headlines. Clock times use Barlow Semi Condensed, a narrow DIN-like face, so times read like a departure board; this is the one typographic signature of the app.
- One rule for times everywhere: on time shows the planned time; running late shows the estimate big and red with the timetable time faint and struck through ("14:40 ~~14:33~~"), in the driving view, the stop list and on Today.
- One identifier on screen: the bus plate. The job number (ASG-1042) only appears in the trip details and in messages to dispatch. Trips and Today both count to the leave-by time ("Leave in 25 min").
- An unseen dispatcher change is one amber card on Today ("Dispatch changed your 14:05 trip · Changed: pickup place, start time · Review") that opens the trip.
- Motion only where it means something: a check that draws itself when a trip is completed, a hairline that fills during a break, and a soft ring on the main button when it is time to leave or the bus is arriving. All of it is off with reduced motion.
- Profile has a Large text option for drivers reading from the cradle; it scales the panels, not the map.
- No self-registration: drivers get accounts from the operator.

## Left out (on purpose)

Real auth and sync, push notifications and a service worker, localisation (all copy is already in one file), GPS position (the bus is placed by the timetable and the driver's taps, so the driving view is a faithful demo of the flow, not real navigation), a heading-up rotating map (the map stays north-up; the arrow turns), passenger list / no-show flow, driving-hours tracking, automated UI/e2e tests, landscape layout.

## Next steps

1. Event outbox to dispatch: every status tap and acknowledgement sent with timestamp (and GPS), shown as sent/pending.
2. Push notifications (service worker + Web Push) for dispatcher changes and leave-by, with sound and vibration.
3. Passenger count and no-show flow at boarding; problem reports to dispatch (today a prefilled SMS from the trip screen).
4. GPS-based bus position, heading-up map and live ETA; a real traffic source; voice prompts for turns.
5. Localisation (HU / RO / DE); landscape layout for mounted phones.
6. Port to React Native, reusing `src/domain` and `src/state` unchanged.

Findings from a review with ten driver personas and a dispatcher are reflected in the list above.

## Customise the look

Everything visual is driven from three files, so a re-skin does not touch components:

| What | Where |
|---|---|
| Colours, fonts, corner radius, headline style, button depth | `src/styles/tokens.css` -> **1. BRAND** block |
| Dark / light surfaces and text | `src/styles/tokens.css` -> **2. THEME** block |
| App name, tagline, dispatcher phone, default theme | `src/brand.ts` |
| Every visible text (wording, translation) | `src/content/copy.ts` |

Open **`#/styleguide`** (Profile -> *Design system* link at the bottom) to see every token and component in both themes while you edit.

Tokens are layered: *brand* -> *theme* -> *semantic*. Components only use semantic tokens (`--accent`, `--surface`, `--radius`...), never raw colours. CSS uses cascade layers (`tokens, reset, layout, components, screens, utilities`), so an override in a later layer always wins without `!important`.

Quick examples: set `--brand-display-case: none` for sentence-case headings; `--brand-press-depth: 0` for flat buttons; change `--brand-accent` to re-colour every action, plate and highlight.

UI primitives in `src/ui` (`Button`, `LinkButton`, `IconButton`, `Chip`, `StatusChip`, `Plate`, `Field`, `Photo`, `Screen`, `Section`, `TabBar`) are the only places that own markup + class names; screens compose them.

## Structure

```
src/domain   pure logic: types, time, status, schedule, change diffing (unit tested)
src/state    reducer, storage validation, store provider
src/data     seed data and dispatcher simulator
src/screens  Login, Today (Assignments), Trips, Detail + DriveView, Profile, Styleguide
src/ui       primitives (Button, Chip, Field, Photo, Screen, TabBar) + cards, banners, stepper, toast
src/ui/map   map view, OSRM routing, turn-by-turn guidance (unit tested)
src/styles   tokens.css, reset, layout, components, screens (cascade layers)
src/brand.ts brand config      src/content/copy.ts  all UI text
```

## AI usage

Built with Claude (Anthropic) as pair-programmer; all decisions above are explained in this document.
