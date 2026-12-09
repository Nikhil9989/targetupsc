# targetupsc

An Android app that guides one aspirant through a single, all-in attempt at the UPSC Civil Services Examination 2028. It covers the whole journey: the exam cycle, what to study, being taught, and being tested.

It is being built one screen at a time. Each screen starts as a mobile-first HTML prototype, then moves into the Android app once the platform stack is chosen.

## Screens

| Screen | Status | Prototype |
| --- | --- | --- |
| Home: countdown and full CSE 2028 cycle | Prototype | [prototype/screens/home-countdown.html](prototype/screens/home-countdown.html) |
| Today hub: next block, revision cards, day plan, quiz, concentric learning, current affairs, daily anchor theme, coverage map and Sunday gap sweep, two Optionals (PSIR and Statistics) with a lock-in date | Prototype | [prototype/screens/today-hub.html](prototype/screens/today-hub.html) |

Open a prototype in any browser, or on your phone, to try it.

## Layout

```
prototype/screens/   one self-contained HTML file per screen (no build step)
docs/                exam dates and design rules shared by every screen
android/             the Android app (added when the stack is chosen)
```

## Docs

- [docs/exam-cycle.md](docs/exam-cycle.md): official and estimated CSE dates, with sources
- [docs/design-principles.md](docs/design-principles.md): the psychology rules every screen follows
