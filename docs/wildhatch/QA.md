# WILDHATCH production playthrough

[Run the game and reproduce the checks](../../game/wildhatch/README.md) · [Art and audio inventory](../../game/wildhatch/ART.md)

## Results

- Production build, SEO checks, scoped ESLint, TypeScript and 150 deterministic strategy trials passed. All 36 recipes were checked. A trial can end in defeat. The suite verifies that each stage has a legal winning route.
- Chrome used a temporary profile and the local production server. The opening ran in real time. The full campaign used an accelerated browser clock and recorded player inputs with the starter squad, without extra resources. All 30 stages cleared, including the five bosses.
- Interaction checks included mouse, keyboard, simulated touch, drag cancellation and release, tab hiding, audio shutdown, replay, buying, selling, egg preparation, squad changes and saved progress after navigation.
- Initial game art measured 1,593,280 bytes. The dedicated JavaScript and CSS chunks measured 24,208 and 4,594 bytes when gzipped locally. The audio file is 326,775 bytes. Together these come to about 1.95 MB, excluding shared TAPPYARD code and fonts.
- A short 160-sample measurement during the opening yielded 79 animation callbacks per second in headless desktop Chrome. This does not measure sustained rendering performance on a phone. The small screens below are Chrome viewport emulations. Physical Android performance and the five-person first-play study remain unverified.

## The opening decision

At 1:24, catch Fire above to save 160 HP and hatch Solar Griffin, or intercept Poison in the middle to save 70 HP and hatch Venomwing. After both shots resolve, the fort has 930 or 840 HP respectively. Missing both leaves 770 HP. Dive interrupts the Owl's healing.

![Simultaneous attack forecasts at 1366 by 768](forecast.jpg)
![Venomwing emerging after catching Poison](hatch.jpg)
![Dive interrupting the Owl](dive.jpg)

## Layout and progression

[320 × 640 Market](small.jpg) · [360 × 800 battle](narrow.jpg) · [390 × 844 battle](phone.jpg) · [844 × 390 battle](landscape.jpg) · [768 × 1024 first boss](stage6.jpg)

![Preparing an egg in the Lab](lab-wide.jpg)
![Beast Market](market-wide.jpg)

[First boss](stage6.jpg) · [Sand](stage12.jpg) · [Ice](stage18.jpg) · [Volcano](stage24.jpg) · [Final boss](stage30.jpg) · [Campaign result](result30.jpg)

