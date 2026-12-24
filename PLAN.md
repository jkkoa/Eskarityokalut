# Eskarityökalut — Product & Technical Plan

> **Status:** Phases 0 and 1 are built: the iPad test page (`testi.html`), the hub, offline support and `Ajastin`. `Äänimittari` (phase 3) is also built. Not yet tried on a real iPad.  
> **Target devices:** Classroom iPads (landscape & portrait). Not planned for the Clevertouch.  
> **Reference sibling project:** [`jkkoa/Eskaripelit`](https://github.com/jkkoa/Eskaripelit)

### Lineup and build order

| Order | Tool | Why it earns its place | Status |
|---|---|---|---|
| 0 | iPad test page | Settles microphone, sound, wake lock and storage before anything depends on them | New |
| 1 | `Ajastin` + `Haaste` | Likely used most often, lowest risk, best evidence (`Haaste`) | Kept, adjusted |
| 2 | `Arpoja` (wheel, pairs, teams) | Remembers turns and absences for you | Kept, adjusted |
| 3 | `Äänimittari` | Useful, but modest evidence and the highest technical risk | Built, microphone not yet checked on the classroom iPad |
| – | `Äänestys` | Nice to have, unsure how often it would be used | Parked |

---

## 1. Philosophy & Digital Justification Filter

Every tool in this hub must justify being digital. A feature belongs here only if it clearly beats physical classroom tools on at least one of:

1. **Dynamic real-time state** that paper or plastic cannot provide (proportional full-room countdown, live acoustic volume feedback, unbiased physics spin).
2. **Visible to the group** on an iPad propped up at the front, without hauling bulky props.
3. **In-the-moment speed** for multi-step logistics (balanced pairs/teams excluding absent children, switching between number/letter/custom wheels in one tap).
4. **Zero ads, zero clutter, zero accounts** — calm, distraction-free UI built specifically for 6–7-year-olds.

### Explicitly Out of Scope (Better Left Physical)
- **Full-day visual schedule (`Päiväjärjestys`)** and **standalone First–Then (`Ensin–Sitten`) / transition cards:** Already laminated and permanently visible in the room without occupying an iPad or board.
- **Behavior / star / token charts:** Extrinsic points risk public comparison.
- **Attendance / mood check-in boards:** Physical magnet boards work better during drop-off and avoid unnecessary personal-data tracking.
- **Multi-widget classroom dashboards (Classroomscreen clones):** Too much simultaneous visual clutter and extraneous cognitive load for preschool children. The one exception is a small running-timer chip (section 2).
- **Station rotation (`Pistekierto`) and guided breathing (`Hengitys`):** Considered and declined, December 2026.
- **Dice, sound boards, attention signals:** A big foam die and a real bell are faster. `Arpoja` already covers `1–6`.
- **Subitising flashes, syllable clapping, clock practice:** Already in `Eskaripelit`, with a `Taulu` mode.

---

## 2. Shared Visual Language & Architecture

Mirror the proven architecture and visual craft of `Eskaripelit`, adapted for **fast teacher utility** rather than child-locked station games:

- **Stack:** Zero-build static offline PWA (`index.html`, `manifest.json`, atomic SHA-256 cached `sw.js`, `.nojekyll`, hosted on GitHub Pages). Zero third-party CDNs or runtime network dependencies.
- **One page, no iframes:** Each tool is a screen inside `index.html`, loaded as its own script. `Eskaripelit` needs iframes to isolate many games; here they would stop the timer whenever the teacher switches tool.
- **The timer belongs to the shell:** A running timer survives switching to `Arpoja` or `Äänimittari` and shows as one small chip in the corner. It stores its end time and calculates what is left from the clock, so a slept or reloaded page still shows the right time. A web page cannot chime while the device is locked, so wake lock matters.
- **Reuse from `Eskaripelit`:** Copy `palette.css`, the fonts, `audio.js` and the service worker scripts. Do not copy `ui.js` (over 3,000 lines, mostly kid lock, game setup and scoring); take only the pointer handling.
- **Shared web address with `Eskaripelit` (must fix first):** Both apps would live on `jkkoa.github.io`, so when opened in Safari they share offline caches and `localStorage`. Apps installed to the iPad Home Screen keep their own copies, so this mainly protects Safari use.
  - `Eskaripelit/sw.js` deletes every cache except its own when it updates, which would wipe this app's offline copy. Change its `activate` filter to `k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME` before this app is published.
  - This app must do the same with its own prefix, and name all storage keys `eskarityokalut:v1:*`.
- **Visual system (`shared/palette.css`):**
  - Flat paper-cutout style: faint cool page (`#F1F6F7`), pure white cards (`#FFFFFF`), zero paper tint or grain.
  - Interactive tap surfaces in soft blue (`--tap: #CFDFE3`, `--edge: #6C8C96`); deep petrol teal ink (`#215A60`).
  - Core accents: Petrol (`#215A60`), Leaf Green (`#2E8450` / `#3CA366`), Sunny Yellow (`#FFC928`), Coral (`#F15346`), Mist (`#C7D6D8`), plus `Eskaripelit`'s soft pastel loop tints for wheel wedges.
  - Self-hosted SIL Andika (`EskariReader`) typography.
  - Color-vision-deficiency (CVD) safe states (position + shape/icon reinforce color).
  - Zero raw hex colors or raw CSS durations outside `shared/palette.css`.
  - Character-free frameless Hub: clean square white tiles directly on the pale page, each with one crisp two-color graphic and the tool name underneath. Zero mascots, zero emojis.
- **Only essential text:** No titles, instructions, praise or status lines inside a tool. Use a number, an icon or a shape first, and a word only when nothing else is clear (such as `Valmis!`). Icon buttons still carry a hidden label for VoiceOver.
- **Control buttons, the same in every tool:** Small white square buttons with petrol outline icons (28 px, line weight 1.7 in a 24-unit drawing, so a clean 2 px line), no other colours, in one row in the top right corner, and nowhere else. The outermost one is always the way out (`✕` while something is running, home otherwise), with sound to its left. A tool's own extra buttons, such as the noise meter's calibration, go further left in the same row.
- **Restricted palette:** Inside a tool use only white, mist, petrol, yellow, coral and green. Pastels are for wheel wedges only.
- **Classroom touch & hardware hygiene:**
  - Ghost-click shield, resting-palm tolerance, iOS gesture prevention (`touch-action: none`).
  - Layouts for iPad portrait and landscape. The timer, light and wheel fill the screen so they read from across the room.
  - **Screen Wake Lock** (`navigator.wakeLock`) while a timer or noise meter is active so the screen never dims or sleeps mid-activity. In Home Screen apps this needs iPadOS 18.4 or later. Re-request it whenever the page becomes visible again.
  - **Accidental-tap protection:** Subtle hold-to-reset or corner lock so children passing the iPad cannot accidentally stop a running timer or clear a list.
- **Audio (`shared/audio.js`):**
  - Lightweight synthesized Web Audio API sounds only (soft marimba chimes, crisp wooden wheel ticks, playful challenge effects). Zero external audio files, zero TTS or recorded voice packs.
  - Set `navigator.audioSession.type = 'playback'` where supported. Otherwise an iPad in silent mode mutes the timer chime.
- **Privacy (`tietosuoja`) & Storage:**
  - 100% local execution. Zero analytics, zero backend, zero cloud sync, zero audio recording.
  - `localStorage` stores only device-local teacher preferences, per-device microphone thresholds, and (in `Arpoja`) optional **first names only** on dedicated classroom iPads, with a `Tyhjennä lista` button that asks once before clearing.
  - Install to the Home Screen on iPads. Safari can delete a site's stored data after 7 days of browsing without a visit to it, for example around a holiday; Home Screen apps are exempt. Also call `navigator.storage.persist()`.
  - Each device has its own list. `Kopioi lista` copies it as text so it can be pasted on another iPad.
  - Daily absent toggles (`Poissa tänään`) are stored in `localStorage` **with today's date** and ignored on any other date. `sessionStorage` would fail both ways: it can survive overnight in an app left open, and vanish mid-day if the iPad closes the app.

---

## 3. Tool Specifications

### Tool 1: `Ajastin` (Time Timer + Playful `Haaste` Mode)

Two modes for two different moments: a calm dial for waiting and working, and a playful balloon for dressing and cleaning up.

#### Mode A: `Ajastin` (Time Timer Clone — Anticipating Transitions)
- **Evidence & rationale:** A visible Time Timer lowered anticipatory anxiety and off-task behaviour in 44 French children aged 7–9 during a 5-minute maths test, with no change in performance ([Hallez & Vallier, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12731990/)). It did not study transitions or 6-year-olds, so its use here is a reasonable extension, not a proven effect.
- **Look:** A square dial with rounded corners, modelled on the classic Time Timer: thick frame, white face, tick marks, numbers `0` to `55` running anticlockwise, coral disc, and a hub with a short hand. Everything that is black on the original is petrol. No brand name or logo.
- **Always 60 minutes,** so a given time is always the same size, as on the physical timer. Short or exact times are what `Haaste` is for.
- **Set by dragging:** The disc turns at half the speed of the finger, clicking softly from minute to minute, so single minutes are easy to hit. A drag can begin anywhere on the dial and adds to the time already shown. Range 1 to 60 minutes. The last time used is remembered (first time: 5 minutes).
- **Start button under the dial:** The same green button as on the balloon screen. Lifting the finger does not start anything. The dial does not move when the button disappears.
- **While it runs the time is locked,** so children cannot add more. Touching the dial does nothing. `✕` (short hold) stops it and returns to the chosen time.
- **At zero:** Three soft marimba notes and an empty face, then the round-arrow button to go again. No flashing, no text.

#### Switching between the two modes
- **One button at the left end of the top right row.** Its picture shows the timer you would go to: a small balloon on the dial screen, a small dial on the balloon screen. Plain petrol outline, like every button in that row.
- **Hidden while a timer runs,** so a child cannot switch by accident. Stop with `✕` first.
- `Ajastin` opens in the mode used last. The first time, that is the dial.
- The row therefore reads: switch, sound, home when idle; and sound, `✕` while running. Sound never moves.

#### Mode B: `Haaste` (Beat-the-Timer Motivator — Dressing & Cleanup)
- **Evidence & rationale:** In one preschool class of 18, a plain buzzer cut clean-up from about 11.6 to 4.3 minutes, for a full year and without prizes ([Wurtele & Drabman, 1984](https://www.sciencedirect.com/science/article/abs/pii/S000578948480009X)). The time was tightened gradually (8, 6, 5, then 4 min) and the class still missed it on roughly a quarter of days. The animation is our addition and is untested.
- **Look: one balloon and one big number on an empty page.** The balloon is `Eskaripelit`'s own `ilmapallo` illustration, redrawn as a vector so it stays sharp at any size. The balloon and its string float and sway in the air. No scenery.
  - **Countdown:** Large digits (`3:00`) show the exact time. The balloon loses air towards its knot, so children who do not read numbers can still see time running out.
  - **Ready in time (`Valmis!`):** The balloon swells and trembles under the finger while the button is held, then bursts into coral shreds and paper confetti. A paper burst opens and shows **the animal that was hiding inside**, taken from the `Eskaripelit` picture set. More time left gives a bigger burst. The time left stays on screen.
  - **Surprise:** All 24 pictures appear once before any repeats.
  - **Time runs out (`0:00`):** The balloon and string drop, the string curls up on the ground and the empty balloon flops down beside it, with two soft notes. The animal is not shown, so there is a reason to try again.
  - **Comfort:** A soft round pop, a mute button, no full-screen flashing, and a calmer version when the iPad's reduced motion setting is on.
- **Choosing an exact time:** Swipe up or down on the minutes or seconds (1 minute or 5 seconds per step, 44 px of travel each, so it is slow enough to be exact). No arrows, no tapping. Range 0:05 to 60:00. The last time used is remembered.
- **Burst size:** Set by the *share* of the chosen time still left, so a short and a long round feel the same.

  | Share left | Confetti pieces | Thrown | Paper star |
  |---|---|---|---|
  | All | 460, in two waves | full distance | 100% |
  | Half | about 200, in two waves | 70% | 85% |
  | Last second | about 50, one wave | 40% | 70% |

  The last second still gets a real burst and the hidden animal, because the group made it.
- **Spacing:** The digits sit level with the middle of the balloon and the button level with its knot. The button is as wide as a four-character time, and nothing moves when the button changes.
- **Stopping early:** The `✕` needs a short hold, so a passing child cannot stop it.
- **`Valmis!` needs a one-second hold:** The biggest bang comes from pressing early, so a stray tap must not set it off. The teacher, or the last child ready, holds it.
- **Whole group only:** The group beats the clock together. Never use it to time one child against others.

---

### Tool 2: `Äänimittari` (build order 3)
**Traffic-light noise meter**

#### Evidence & Rationale
- In three classrooms (grades 1–3), a visual noise display lowered average noise by 1.4 dBA and time above 70 dBA from 33% to 24% ([van Tonder et al., 2016](https://sajce.co.za/index.php/sajce/article/view/265/154)). There was no control group, it ran for 6 days, and one teacher said the children lost interest. Expect a modest effect that fades if it is always on.
- The 2023 *Frontiers in Psychology* preschool study ([record](https://doaj.org/article/764769a2f29a424e899e4bece4ae1541)) tested songs, games and talk about voice levels, not a display. The lesson is to **practise the voice levels with the children** and use the meter as a reminder.
- Use it for short, chosen moments of 5–15 minutes, not all day.
- Background noise directly impairs speech perception and phonological processing in 6-year-olds and drives teacher vocal fatigue via the Lombard effect.
- Visual feedback is most effective when mapped onto color language the children already practice.

#### Fixed Classroom Voice Model
Matches the group's existing traffic-light voice vocabulary so colors never change meaning:
- **Vihreä (`#3CA366`):** Whisper / quiet voice (`Kuiskaus / Hiljainen ääni`)
- **Keltainen (`#FFC928`):** Normal indoor talk (`Normaali puheääni`)
- **Punainen (`#F15346`):** Too loud / outdoor voice (`Liian kova / Ulkoääni`)

#### Key Features & Guardrails
- **One big traffic light and nothing else:** No start button, pictures, goal marker, numbers or sounds. It listens whenever the tool is open, and stops when it is left or the app goes to the background. The lamps fade slowly from one to the next.
- **Completely calm:** No surprise and no reaction to reward noise.
- **Honest signal:** Asks for the microphone with `autoGainControl`, `noiseSuppression` and `echoCancellation` off, and leaves out rumble below 150 Hz. If the iPad still evens out the volume, the light cannot be trusted; `testi.html` shows this.
- **Average:** The mean of the decibel values over the last 2 seconds, adjustable from 1 to 10 in the settings. A dropped pencil or a cough hardly moves it. Going back down needs a clear drop of 3 dB, or a smaller one that lasts 3 seconds.
- **Short screams are ignored:** Sound over the red limit counts only when the room as a whole is loud: when it has gone on for the averaging time plus 1 second without a pause of 0.4 s, or has filled more than 60 % of the last seconds (twice that time). Quieter sound always counts, so the level never stands still. Red comes about 3 seconds after the whole class gets loud (at the 2 second setting), and after about 5 when the loud talk has pauses in it. A longer scream still counts.
- **The microphone heals itself:** If it stops, goes silent or is interrupted, it is opened again within a few seconds.
- **Settings, behind the top right button:** The traffic light becomes a scale in the same three colours, with a small arrow for the level of the last second. Drag the lines between the colours to choose where they change. All lines move only along the straight sides, never into the rounded corners. Below it is a white card as wide as the traffic light, with two sliders on top of each other. The scale and the card together take up exactly the place of the traffic light. The sliders are microphone sensitivity (24 dB up or down, for an iPad that hears the room too quietly or too loudly) and the averaging time. Sensitivity moves every level equally, so it cannot separate levels that sound alike to the iPad. All of it is saved on the device.
- **No decibel number:** The microphone is not calibrated, and a changing number invites children to play with it.
- **Without a microphone** the light stays dark, and a crossed out microphone button below it tries again.
- 100% local `AnalyserNode` amplitude processing: zero recording, zero audio buffering beyond the current frame.

---

### Tool 3: `Arpoja` (build order 2)
**Wheel, pairs and teams**

#### Digital Justification
Wooden name sticks (`nimitikut`) are hard to beat for basic single-turn draws, but a clean wheel + group generator earns its place when it also handles **balanced pairs and teams**, **instant daily absent filtering**, and **reusable number, letter, and custom wheels**.

#### Built-in & Saved Lists (1-Tap Switcher)
1. **`Nimet` (Class First Names):**
   - Stored locally on the device (`localStorage`, first names only).
   - Quick teacher edit drawer (paste one name per line, add/remove, `Tyhjennä lista`).
   - 1-tap **`Poissa tänään`** gray-out toggles (dated, see section 2), so absent children are excluded from the wheel, pairs and teams today and are back tomorrow.
2. **`Numerot`:**
   - Instant presets (`1–6`, `1–10`, `1–20`) plus custom `min–max` range (useful for stations, ThinkMath warmups, movement counts).
3. **`Kirjaimet`:**
   - Instant Finnish presets: `A–Ö`, `Vokaalit` (`A E I O U Y Ä Ö`), `Konsonantit`, or selectable custom letter subsets (aligned with KÄTS letter progression).
4. **`Omat listat`:**
   - Create and save local custom wheels (e.g., songs, discussion prompts).
   - Ship one ready list, `Liikkeet` (jump, balance, crawl…), so a movement break is one tap.

#### Modes
- **`Pyörä` (Wheel of Fortune — all list types):**
  - Tap **`Pyöräytä`** or flick the wheel directly.
  - Crisp ~2.5–3.5 s deceleration (exciting without dragging out circle time).
  - Soft wooden/marimba tick on each wedge boundary.
  - Unbiased uniform random selection (using `crypto.getRandomValues` when available) determining the landing wedge before physics animation.
  - Readable radial SIL Andika labels on soft `Eskaripelit` pastel wedges, scaling cleanly up to ~22 items on an iPad.
  - **`Kaikki vuorollaan`** is **on by default for names** and **remembered across days** until everyone has had a turn or the teacher taps `Nollaa kierros`. Absent children keep their turn. This is where the digital version beats name sticks: nobody has to remember who was the helper last Thursday.
- **`Parit` (Pairs — `Nimet` list):**
  - Instant random pairs from present children (cleanly forms one trio on odd counts).
  - **Discreet tap-to-swap:** Tapping two names quietly swaps them so the teacher can adjust any pairing on the spot without ever storing sensitive pairing/behavior rules.
- **`Ryhmät` (Teams — `Nimet` list):**
  - Choose `2 / 3 / 4 / 5` balanced teams (or target group size), using only present children, with the same discreet tap-to-swap adjustment and 1-tap reshuffle.

---

### Parked: `Äänestys`
**Class vote that builds a bar chart**

- **Why:** Children get a real say in what happens, and practise comparing amounts with data they made themselves. Both fit the pre-primary curriculum's aims for participation and for presenting observations.
- **Design:** 2–4 choices with a picture or short word. Each child taps once, and a block drops onto that column. A counter shows `18 / 21` using today's attendance count, never names.
- **`Piilota tulos` on by default:** Columns stay hidden until everyone has voted, so children do not just follow the crowd. Then they rise together, and the class counts and compares.
- **Guard:** A short pause after each tap stops double votes, and the teacher can undo the last one.
- **Honest limit:** Magnets on a board also work. The gains are the hidden result and the speed, so build it only if you catch yourself wanting it.

---

## 4. Proposed Directory Structure

```text
Eskarityokalut/
├── .nojekyll
├── README.md
├── PLAN.md
├── index.html              # Frameless Hub + every tool's screen
├── testi.html              # iPad test page (phase 0)
├── manifest.json           # PWA manifest
├── sw.js                   # Atomic content-hashed offline Service Worker
├── fonts/                  # Self-hosted SIL Andika (regular + bold woff2)
├── icons/                  # PWA icons (180, 192, 512, maskable, SVG favicon)
├── shared/
│   ├── palette.css         # Single source of truth (tokens, colors, radii, motion)
│   ├── style.css           # Base layout, touch hygiene, iPad layouts
│   ├── ui.js               # Storage, ghost-click shield, hold buttons, app updates
│   ├── timer.js            # The running timer: end time, wake lock, survives a reload
│   ├── app.js              # Shell: hub tiles, moving between hub and tools
│   ├── audio.js            # Synthesized Web Audio chimes, ticks, challenge sounds
│   └── hub-icons.js        # Clean 2-color SVG hub icons
├── tools/
│   ├── ajastin/            # Time Timer + Haaste mode
│   ├── aanimittari/        # Traffic-light acoustic voice meter
│   └── arpoja/             # Wheel of Fortune + Pairs/Teams + built-in lists
├── img/animals/            # The 24 hidden animals, from Eskaripelit
└── scripts/
    ├── sw-hash.mjs         # Content-hash generator for sw.js
    ├── sync-sw-cache.mjs   # Updates sw.js precache manifest
    └── check-ui.mjs        # Automated UI/token/SW-hash checks
```

---

## 5. Implementation Phases

Build one tool, use it with the class for about a week, then start the next. Each phase ends with something usable, checked on the classroom iPad.

0. **iPad test page.** One plain page that reports: iPadOS version, wake lock, whether sound plays in silent mode, microphone level with the settings actually applied, and whether saved data survives a restart. **Gate:** if quiet, talking and loud do not separate clearly, `Äänimittari` is not built.
1. **Thin shell + `Ajastin`.** Palette, fonts, sound, offline support, hub, and both timer modes. Fix the `Eskaripelit` cache deletion before publishing. *Done when:* the timer is right after the iPad sleeps, and works in airplane mode.
2. **`Arpoja`.** Class list, dated absences, remembered turns, then pairs and teams, then the wheel animation. *Done when:* 10,000 simulated draws are even, nobody is drawn twice in a round, and absences clear the next day.
3. **`Äänimittari`.** Only if phase 0 passed. *Done when:* a dropped pencil does not change the light, a short scream does not either, and sustained loud talk does within about 3 seconds.

---

## 6. Open Decisions

1. **iPadOS version?** Below 18.4 the screen may sleep during a timer in the Home Screen app. The test page answers this.
2. **Leaving a running timer.** The corner button is `✕` while a timer runs, so there is no way to another tool until it is stopped. Decide this, together with the timer chip from section 2, when `Arpoja` gives somewhere to go.

**Settled:** the balloon design for `Haaste`; iPad only; the name stays `Eskarityökalut`.
