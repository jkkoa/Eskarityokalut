# Eskarityökalut — Product & Technical Plan

> **Status:** Planning only (no application code built yet).  
> **Target devices:** Classroom iPads (landscape & portrait) and 65" Clevertouch interactive board.  
> **Reference sibling project:** [`jkkoa/Eskaripelit`](https://github.com/jkkoa/Eskaripelit)

### Lineup and build order

| Order | Tool | Why it earns its place | Status |
|---|---|---|---|
| 0 | Device test page | Settles microphone, sound, wake lock and storage before anything depends on them | New |
| 1 | `Ajastin` + `Haaste` | Likely used most often, lowest risk, best evidence (`Haaste`) | Kept, adjusted |
| 2 | `Arpoja` (wheel, pairs, teams) | Its class list is the base for `Pistekierto` | Kept, adjusted |
| 3 | `Pistekierto` | Groups, stations and timer in one view; hard to do on paper | **New** |
| 4 | `Äänimittari` | Useful, but modest evidence and the highest technical risk | Kept, moved last of the core tools |
| 5 | `Hengitys`, then `Äänestys` | Small builds, each with one clear job | **New** |

---

## 1. Philosophy & Digital Justification Filter

Every tool in this hub must justify being digital. A feature belongs here only if it clearly beats physical classroom tools on at least one of:

1. **Dynamic real-time state** that paper or plastic cannot provide (proportional full-room countdown, live acoustic volume feedback, unbiased physics spin).
2. **Whole-room visibility** on a 65" Clevertouch without hauling bulky props.
3. **In-the-moment speed** for multi-step logistics (balanced pairs/teams excluding absent children, switching between number/letter/custom wheels in one tap).
4. **Zero ads, zero clutter, zero accounts** — calm, distraction-free UI built specifically for 6–7-year-olds.

### Explicitly Out of Scope (Better Left Physical)
- **Full-day visual schedule (`Päiväjärjestys`)** and **standalone First–Then (`Ensin–Sitten`) / transition cards:** Already laminated and permanently visible in the room without occupying an iPad or board.
- **Behavior / star / token charts:** Extrinsic points risk public comparison.
- **Attendance / mood check-in boards:** Physical magnet boards work better during drop-off and avoid unnecessary personal-data tracking.
- **Multi-widget classroom dashboards (Classroomscreen clones):** Too much simultaneous visual clutter and extraneous cognitive load for preschool children. The one exception is a small running-timer chip (section 2).
- **Dice, sound boards, attention signals:** A big foam die and a real bell are faster. `Arpoja` already covers `1–6`.
- **Subitising flashes, syllable clapping, clock practice:** Already in `Eskaripelit`, with a `Taulu` mode.

---

## 2. Shared Visual Language & Architecture

Mirror the proven architecture and visual craft of `Eskaripelit`, adapted for **fast teacher utility** rather than child-locked station games:

- **Stack:** Zero-build static offline PWA (`index.html`, `manifest.json`, atomic SHA-256 cached `sw.js`, `.nojekyll`, hosted on GitHub Pages). Zero third-party CDNs or runtime network dependencies.
- **One page, no iframes:** Each tool is a screen inside `index.html`, loaded as its own script. `Eskaripelit` needs iframes to isolate many games; here they would stop the timer whenever the teacher switches tool.
- **The timer belongs to the shell:** A running timer survives switching to `Arpoja` or `Äänimittari` and shows as one small chip in the corner. It stores its end time and calculates what is left from the clock, so a slept or reloaded page still shows the right time. A web page cannot chime while the device is locked, so wake lock matters.
- **Reuse from `Eskaripelit`:** Copy `palette.css`, the fonts, `audio.js` and the service worker scripts. Do not copy `ui.js` (over 3,000 lines, mostly kid lock, game setup and scoring); take only the pointer handling.
- **Shared web address with `Eskaripelit` (must fix first):** Both apps would live on `jkkoa.github.io`, so in an ordinary browser they share offline caches and `localStorage`.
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
- **Classroom touch & hardware hygiene:**
  - Ghost-click shield, resting-palm tolerance, iOS gesture prevention (`touch-action: none`).
  - Dual-viewport scaling for iPad (portrait + landscape) and 65" Clevertouch (`@media (min-width: 1400px)`).
  - **Screen Wake Lock** (`navigator.wakeLock`) while a timer or noise meter is active so the screen never dims or sleeps mid-activity. In Home Screen apps this needs iPadOS 18.4 or later. Re-request it whenever the page becomes visible again.
  - **Accidental-tap protection:** Subtle hold-to-reset or corner lock so children passing the Clevertouch cannot accidentally stop a running timer or clear a list.
- **Audio (`shared/audio.js`):**
  - Lightweight synthesized Web Audio API sounds only (soft marimba chimes, crisp wooden wheel ticks, playful challenge effects). Zero external audio files, zero TTS or recorded voice packs.
  - Set `navigator.audioSession.type = 'playback'` where supported. Otherwise an iPad in silent mode mutes the timer chime.
- **Privacy (`tietosuoja`) & Storage:**
  - 100% local execution. Zero analytics, zero backend, zero cloud sync, zero audio recording.
  - `localStorage` stores only device-local teacher preferences, per-device microphone thresholds, and (in `Arpoja`) optional **first names only** on dedicated classroom iPads/Clevertouch, with a `Tyhjennä lista` button that asks once before clearing.
  - Install to the Home Screen on iPads. Safari can delete a site's stored data after 7 days of browsing without a visit to it, for example around a holiday; Home Screen apps are exempt. Also call `navigator.storage.persist()`.
  - Each device has its own list. `Kopioi lista` copies it as text so it can be pasted on the other device.
  - Daily absent toggles (`Poissa tänään`) are stored in `localStorage` **with today's date** and ignored on any other date. `sessionStorage` would fail both ways: it can survive overnight in an app left open, and vanish mid-day if the iPad closes the app.

---

## 3. Tool Specifications

### Tool 1: `Ajastin` (Time Timer + Playful `Haaste` Mode)

Two 1-tap modes tailored to two distinct real-world preschool scenarios — no transition picture cards or extra setup bloat.

#### Mode A: `Ajastin` (Time Timer Clone — Anticipating Transitions)
- **Evidence & rationale:** A visible Time Timer lowered anticipatory anxiety and off-task behaviour in 44 French children aged 7–9 during a 5-minute maths test, with no change in performance ([Hallez & Vallier, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12731990/)). It did not study transitions or 6-year-olds, so its use here is a reasonable extension, not a proven effect.
- **Design:**
  - Large proportional disappearing disk (Petrol/Sage shifting calmly to warm Ochre in the final stretch — never alarming flashing red).
  - 1-tap duration presets (`3 / 5 / 10 / 15 / 20 min`) plus direct drag/tap adjustment on the dial.
  - **One fixed 20-minute face**, so five minutes is always the same size and children learn what it looks like. On a 60-minute face, 3 minutes is too thin a sliver to read across the room. Longer times switch to a clearly different 60-minute face.
  - `+1 min` while running, for when an activity needs a little longer.
  - Optional toggle for numeric `MM:SS` readout (useful for teachers, hideable when pure spatial time is preferred).
  - Soft marimba chime at `0:00` (mutable).
  - Pause/resume and accidental-tap guard on reset.

#### Mode B: `Haaste` (Beat-the-Timer Motivator — Dressing & Cleanup)
- **Evidence & rationale:** In one preschool class of 18, a plain buzzer cut clean-up from about 11.6 to 4.3 minutes, for a full year and without prizes ([Wurtele & Drabman, 1984](https://www.sciencedirect.com/science/article/abs/pii/S000578948480009X)). The time was tightened gradually (8, 6, 5, then 4 min) and the class still missed it on roughly a quarter of days. The animation is our addition and is untested.
- **Solving the bomb-timer reward paradox:** With standard bomb timers, children often love watching the explosion, which accidentally rewards dawdling until `0:00`. Our design flips the incentive:
  - A prominent **`Valmis!`** button sits on screen during the countdown.
  - **Beating the timer (tap `Valmis!` before `0:00`):** Triggers the big playful payoff + shows remaining time (e.g., `Ehdittiin! 0:42 jäljellä`).
  - **Running out of time (`0:00`):** Triggers a funny, low-key, non-startling anti-climax (zero loud blast, zero shaming for slower dressers).
- **`Valmis!` needs a one-second hold:** If a tap launches the rocket, the quickest way to see it is to tap straight away. The teacher, or the last child ready, holds it.
- **Whole group only:** The group beats the clock together. Never use it to time one child against others.
- **Fast presets:** Short challenge durations (`2 / 3 / 5 / 8 min`) + custom adjustment.
- **Theme: `Raketti` first.** The countdown fuels the rocket. `Valmis!` launches it; `0:00` gives a small smoke cough and a gentle flop. Being ready causes the good thing, so it needs no explaining. `Pommi` has to teach children that the bomb *not* exploding is the win. Add it later only if the rocket wears out.

---

### Tool 2: `Äänimittari` (build order 4)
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
- **Target Ceiling Toggle (`Tavoite`):** Teacher selects **`Vihreä`** (quiet tasks, story) or **`Keltainen`** (normal talk, play, meals). A clear visual indicator highlights the active target lens while the live traffic light shows the room's actual voice level.
- **Anti-scream-bait signal processing:**
  - Request microphone with `autoGainControl: false`, `noiseSuppression: false`, and `echoCancellation: false` so browser DSP does not compress loud rooms or boost silence.
  - ~1.5–2.0 s rolling RMS average with hysteresis (requires sustained loudness before stepping up, preventing false spikes from a dropped pencil or cough and removing the "yell to make balls bounce" temptation).
- **Check what the device really does:** Browsers may ignore those three settings. Read them back with `getSettings()`. Several Clevertouch models list a *noise-cancelling* microphone, which may flatten exactly the sound we want to measure.
- **Ignore our own sounds:** Pause measurement while a chime plays.
- **Honest per-device calibration:**
  - Skip misleading uncalibrated "dB" readouts.
  - Provide a tucked calibration drawer with a live smoothed level bar and two draggable threshold markers (**Green -> Yellow** and **Yellow -> Red**), saved per device in `localStorage`.
- **CVD-safe & non-punitive presentation:**
  - Classic vertical 3-light traffic light housing so position + subtle icon + color reinforce one another.
  - Silent by default; optional gentle throttled marimba note (at most once every 15–20 s) if sustained above target.
  - 100% local `AnalyserNode` amplitude processing — zero recording, zero audio buffering beyond the current frame.

---

### Tool 3: `Arpoja` (build order 2)
**Wheel, pairs and teams**

#### Digital Justification
Wooden name sticks (`nimitikut`) are hard to beat for basic single-turn draws, but a clean wheel + group generator earns its place when it also handles **balanced pairs and teams**, **instant daily absent filtering**, and **reusable number, letter, and custom wheels** visible across the room on a 65" Clevertouch.

#### Built-in & Saved Lists (1-Tap Switcher)
1. **`Nimet` (Class First Names):**
   - Stored locally on the device (`localStorage`, first names only).
   - Quick teacher edit drawer (paste one name per line, add/remove, `Tyhjennä lista`).
   - 1-tap **`Poissa tänään`** gray-out toggles (dated, see section 2), so absent children are excluded from the wheel, pairs, teams and `Pistekierto` today and are back tomorrow.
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
  - Readable radial SIL Andika labels on soft `Eskaripelit` pastel wedges, scaling cleanly up to ~22 items on iPad and 65" Clevertouch.
  - **`Kaikki vuorollaan`** is **on by default for names** and **remembered across days** until everyone has had a turn or the teacher taps `Nollaa kierros`. Absent children keep their turn. This is where the digital version beats name sticks: nobody has to remember who was the helper last Thursday.
- **`Parit` (Pairs — `Nimet` list):**
  - Instant random pairs from present children (cleanly forms one trio on odd counts).
  - **Discreet tap-to-swap:** Tapping two names quietly swaps them so the teacher can adjust any pairing on the spot without ever storing sensitive pairing/behavior rules.
- **`Ryhmät` (Teams — `Nimet` list):**
  - Choose `2 / 3 / 4 / 5` balanced teams (or target group size), using only present children, with the same discreet tap-to-swap adjustment and 1-tap reshuffle.

---

### Tool 4: `Pistekierto` (new, build order 3)
**Station rotation: who goes where, and for how long**

- **Problem:** In station work the teacher forms groups, remembers who goes where, watches the clock and announces every change, often while teaching one station.
- **Why digital:** It joins three things that change together. Paper shows the groups but not the time or the next move. This is a practical judgement; we found no study of such a tool.
- **Setup (under 30 seconds):** Pick 2–5 stations and minutes per station. Groups come from `Ryhmät` with today's absences removed.
- **Running view:** One column per station with its picture and the names now there, plus one shared time disk.
- **Change:** Chime, then the names slide to their next station. The next round starts **only when the teacher taps**, because moving 20 children never takes a fixed time.
- **Stations:** A small set of built-in two-colour pictures (iPad, book, pencil, blocks, game, craft, movement, teacher) with an editable label. The last setup is remembered.
- **Leave out:** Per-child tracking, different times per station, saved history.

### Tool 5: `Hengitys` (new, build order 5)
**One-minute calm-down**

- **Evidence:** In a randomised study of 342 children aged about 7, a one-minute animated video guiding four slow breaths lowered heart rate and raised a marker of calm; a similar video without breathing did not ([summary](https://greatergood.berkeley.edu/article/item/how_four_deep_breaths_can_help_kids_calm_down)). The children were already fairly calm, so it is not proven for upset children.
- **Design:** One tap starts four slow breaths. A flower opens on the in-breath and a candle flickers on the out-breath, then a quiet end screen. No settings, no score, no sound by default.
- **Size:** The smallest build here. Good after outdoor play or before a story.

### Tool 6: `Äänestys` (new, build order 5)
**Class vote that builds a bar chart**

- **Why:** Children get a real say in what happens, and practise comparing amounts with data they made themselves. Both fit the pre-primary curriculum's aims for participation and for presenting observations.
- **Design:** 2–4 choices with a picture or short word. Each child taps once, and a block drops onto that column. A counter shows `18 / 21` using today's attendance count, never names.
- **`Piilota tulos` on by default:** Columns stay hidden until everyone has voted, so children do not just follow the crowd. Then they rise together, and the class counts and compares.
- **Guard:** A short pause after each tap stops double votes, and the teacher can undo the last one.
- **Honest limit:** Magnets on a board also work. The gains are the hidden result and the speed, so build this last.

---

## 4. Proposed Directory Structure

```text
Eskarityokalut/
├── .nojekyll
├── README.md
├── PLAN.md
├── index.html              # Frameless Hub + shell that owns the running timer
├── manifest.json           # PWA manifest
├── sw.js                   # Atomic content-hashed offline Service Worker
├── fonts/                  # Self-hosted SIL Andika (regular + bold woff2)
├── icons/                  # PWA icons (180, 192, 512, maskable, SVG favicon)
├── shared/
│   ├── palette.css         # Single source of truth (tokens, colors, radii, motion)
│   ├── style.css           # Base layout, touch hygiene, Clevertouch scaling
│   ├── ui.js               # Pointer hygiene, ghost-click shield, wake lock, storage
│   ├── audio.js            # Synthesized Web Audio chimes, ticks, challenge sounds
│   └── hub-icons.js        # Clean 2-color SVG hub icons
├── tools/
│   ├── ajastin/            # Time Timer + Haaste mode
│   ├── aanimittari/        # Traffic-light acoustic voice meter
│   ├── arpoja/             # Wheel of Fortune + Pairs/Teams + built-in lists
│   ├── pistekierto/        # Station rotation
│   ├── hengitys/           # One-minute breathing
│   └── aanestys/           # Class vote + bar chart
└── scripts/
    ├── sw-hash.mjs         # Content-hash generator for sw.js
    ├── sync-sw-cache.mjs   # Updates sw.js precache manifest
    └── check-ui.mjs        # Automated UI/token/SW-hash/randomness fairness checks
```

---

## 5. Implementation Phases

Build one tool, use it with the class for about a week, then start the next. Each phase ends with something usable, and with a check on both the iPad and the Clevertouch.

0. **Device test page.** One plain page, opened on both devices, that reports: browser version, wake lock, whether sound plays in silent mode, microphone level with the settings actually applied, and whether saved data survives a restart. **Gate:** if quiet, talking and loud do not separate clearly on a device, `Äänimittari` is not offered there.
1. **Thin shell + `Ajastin`.** Palette, fonts, sound, offline support, hub, and both timer modes with `Raketti`. Fix the `Eskaripelit` cache deletion before publishing. *Done when:* the timer is right after the device sleeps, and works in airplane mode.
2. **`Arpoja`.** Class list, dated absences, remembered turns, then pairs and teams, then the wheel animation. *Done when:* 10,000 simulated draws are even, nobody is drawn twice in a round, and absences clear the next day.
3. **`Pistekierto`.** Mostly joins phases 1 and 2. *Done when:* every group visits every station once, for all combinations of 2–5 stations.
4. **`Äänimittari`.** Only where phase 0 passed. *Done when:* a dropped pencil does not change the light, and sustained loud talk does within about 2 seconds.
5. **`Hengitys`, then `Äänestys`.** Independent of the rest, so `Hengitys` can move earlier if you want a quick win.

After phase 2, drop or reorder what follows based on what you actually used.

---

## 6. Open Decisions

1. **Do you run station work with rotating groups?** If not, drop `Pistekierto` and build `Äänimittari` third.
2. **Clevertouch model and age?** Older models run Android 8 or 9, possibly with an old browser. The phase 0 page answers this and the microphone question.
3. **iPadOS version?** Below 18.4 the screen may sleep during a timer in the Home Screen app.

**Settled by default (easy to change):** `Raketti` only at first; the name stays `Eskarityökalut`.
