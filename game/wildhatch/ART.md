# WILDHATCH art and sound inventory

I inspected the full Egg Catch storyboard, Battle, Lab and Market references in the supplied kit before implementation. The game uses original assets, with no reference screenshots embedded. Controls, health, labels, timing and feedback are live. The art direction follows the references. Motion uses articulated regions of illustrated 2D sprites, so extreme poses have less freedom than separately hand-drawn animation frames.

## Local assets

The route serves assets from `public/games/wildhatch/`. Numbered WebP files use transparent backgrounds.

| Files | Use |
| --- | --- |
| 0–11 | Twelve base beasts in roster order |
| 12–15 | Guard, egg, Solar Griffin and Venomwing |
| 16–20 | Alternate family poses from the boss sheet, reserved for future art passes |
| 21–24 | Gorilla, Scorpion, Mammoth and Chimera bosses. The Volcanic Dragon uses the red Dragon at boss scale. |
| 26–27, 29–60 | Element variants in family order. Solar Griffin and Venomwing use their dedicated poses instead. |
| teal, ruby | Left and right towers |
| field0–4 | Forest, desert, ice, volcano and shadow scenery |
| lab, market | Separate backdrops for menu compositions |
| avatar, thumb | TAPPYARD catalogue crops and composites |
| sound.mp3 | A local audio sprite. Cue offsets and mix levels live in audio.ts. Sound generated a short orchestral loop and effects in one recording. Some events reuse pitched and trimmed excerpts. |

## Art prompt set

The built-in image generator created the following seven sheets and backgrounds. The common direction was original, hand-painted anime fantasy cel shading with tapered outlines, dimensional luminous highlights, upper-left sunlight, joyful saturated colors and clean silhouettes. Omit text, UI and numbers.

1. Produce a transparent four-by-four action atlas facing right. In row order show Lion, jade Turtle, ivory Eagle, purple Scorpion, silver Wolf, armored Rhino, Spider, Tiger, robed Owl, Gorilla, Stag, red Dragon, stone Guard, a turquoise gold-ribbed egg, a flame-winged lion and a winged golden lion with ivory teal-tipped wings and a purple venom-barbed tail.
2. Paint an open alpine valley with a waterfall, lake, aqueduct, mountain peaks, pines, grass, small wildflowers and three horizontal dirt paths. Keep the skyline in the upper third. Leave out characters and castles.
3. Isolate two mirrored ivory medieval castles with stone steps, tall central towers, smaller turrets, jeweled gates, conical roofs, gold trim and hanging banners. Use teal on the left and ruby on the right.
4. Stack two panoramas. Put a circular gold-inlaid pedestal in a sunlit arched ruin with ivy above, then a bright bazaar with striped awnings, bunting, lamps and cobbles below.
5. Create a transparent three-by-three atlas with turtle-rhino, wolf-scorpion, tiger-spider, gorilla-owl and dragon-stag families followed by the ancient gorilla, sand scorpion, ice mammoth and three-headed shadow chimera.
6. Paint four empty landscape quadrants with open flat ground. Include desert dunes with oasis palms and pyramids, ice spires with frozen falls, an erupting volcano with glowing lava and a moonlit gothic skyline with purple crystals.
7. Create a transparent six-by-six atlas. Rows show winged lions, horned turtles, scorpion-tailed wolves, arachnid tigers, owl-headed gorillas and antlered dragons. Each row progresses through flame spines, ice crystals, lightning horns, venom stingers, boulder armor and shadow flame.

The sheets were separated, cleaned and encoded as local WebP files. The four later fields reuse a tinted path texture. The battle renderer handles path alignment, parallax-free portrait cropping, wing and limb pivots, stance changes, effects and flags. The sound recording was checked for timing, converted to mono MP3, and mapped to gameplay cues. There are no runtime generation requests.
