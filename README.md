# targetupsc

An Android app that guides one aspirant through a single, all-in attempt at the UPSC Civil Services Examination 2028. It covers the whole journey: the exam cycle, what to study, being taught, and being tested.

It is being built one screen at a time. Each screen starts as a mobile-first HTML prototype in `prototype/screens/`, then moves into the React Native app in `app/`. Install the latest Android build from [Releases → app-latest](https://github.com/Nikhil9989/targetupsc/releases/tag/app-latest).

## Screens

| Screen | Status | Prototype |
| --- | --- | --- |
| Home: countdown and full CSE 2028 cycle | Prototype | [prototype/screens/home-countdown.html](prototype/screens/home-countdown.html) |
| Today hub: next block, revision cards, day plan, quiz, concentric learning, current affairs, daily anchor theme, coverage map and Sunday gap sweep, two Optionals (PSIR and Statistics) with a lock-in date | Prototype | [prototype/screens/today-hub.html](prototype/screens/today-hub.html) |
| Learn a theme (core learning module): opening question, the theme across every paper, linked NCERT chapters and fact cards, explain-it-in-your-own-words checks (scored for accuracy, completeness and links, with gaps turned into cards), a 90-minute depth slot, then closing with a mind map, five cards and a 150-word answer while the coverage map lights up | Prototype | [prototype/screens/learn-anchor.html](prototype/screens/learn-anchor.html) |
| Syllabus coverage map: every topic as a square, anchor themes lighting up the papers they reach, gap sweep and depth queue | Prototype | [prototype/screens/syllabus-map.html](prototype/screens/syllabus-map.html) |

Open a prototype in any browser, or on your phone, to try it.

## Layout

```
prototype/screens/   one self-contained HTML file per screen (no build step)
syllabus/            the concentric syllabus map (JSON) and the script that builds it
docs/                exam dates, design rules and the readable syllabus map
app/                 the app: React Native + Expo, Android and web (see app/README.md)
server/              small backend that holds the Claude API key for the app
```

## Docs

- [docs/exam-cycle.md](docs/exam-cycle.md): official and estimated CSE dates, with sources
- [docs/design-principles.md](docs/design-principles.md): the psychology rules every screen follows
- [docs/syllabus-map.md](docs/syllabus-map.md): the official syllabus split into 303 topics, 71 anchor themes, gap sweep and depth queue (data in [syllabus/syllabus-map.json](syllabus/syllabus-map.json), edit [syllabus/build_map.py](syllabus/build_map.py))

## TeachMeBetter Studio (desktop content engine)

Lectures from live classes, subscriptions, YouTube and video files are processed on the desktop by
[TeachMeBetter](https://github.com/Nikhil9989/teachmebetter), which tags them with this repo's syllabus topic IDs and
exports content packs. The contract between the two repositories, and how both stay in step, is in
[contracts/README.md](contracts/README.md).

