import type { GameContentData } from '@/components/tappyard/GameContentBelowFold';

export const GAME_CONTENT_DATA: Record<string, GameContentData> = {
  wildhatch: {
    gameId: 'wildhatch', gameTitle: 'WILDHATCH', category: 'Arcade', canonicalUrl: 'https://tappyard.com/games/wildhatch',
    introHeading: 'Play WILDHATCH — Your enemy creates your next monster',
    introText: 'Lion and Eagle can hatch six different allies. The deciding ingredient comes from the other fort. Catch Fire to burn a group with Solar Griffin, or risk more damage to send Venomwing after the healer. Each hybrid joins your collection the instant the egg cracks, even if you lose the fight.',
    howToPlay: 'Choose a portrait and tap one of the three paths. Each beast costs blue energy. Watch the enemy gate for a marked shot and tap the glowing socket in its lane before the ring closes. Move the egg if you change your mind. You get one catch per battle. The new command works only while your hatchling lives.',
    controls: {
      touch: 'Tap or drag a card into a lane. Tap a socket to arm the egg. Tap Egg again to recall it.',
      keyboardMouse: 'Use 1–5 for cards, E for Egg, Up or Down to pick a lane and Enter to commit. Space uses the command. Escape cancels or pauses. M toggles sound.',
    },
    tips: ['A Turtle can hold a lane while a Lion closes in.', 'Let a weaker shot pass to save the egg for a later element.', 'On boss stages, defeat the boss before the bell to break the fort shield.'],
    faqs: [
      { question: 'Does hatching use up my parents?', answer: 'Both parents stay in your collection and can fight in the same squad.' },
      { question: 'What happens if I close WILDHATCH?', answer: 'A battle starts over. Discoveries, gold, purchases and victories stay in this browser when local storage is available.' },
      { question: 'How do I find another evolution?', answer: 'Open the Book to see a recipe clue. Prepare its pair in the Lab and replay a stage with the matching attack.' },
    ],
    about: { genre: 'Real-time strategy', platform: 'Mobile and desktop browsers', price: 'Free', developer: 'TAPPYARD', lastUpdated: 'December 2026' },
  },
  'wheelie-bloom': {
    gameId: 'wheelie-bloom',
    gameTitle: 'Wheelie Bloom',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/wheelie-bloom',
    introHeading: 'Play Wheelie Bloom — Rooftop Rush and Classic',
    introText:
      'Pick one of three Rooftop Rush courses. Learn the four jumps on Sunset Run (205 m), dodge cargo at the docks on Harbor Dash (390 m), or tackle two forks and back-to-back jumps on Neon Heights (632 m). Select Play Classic for the original midnight ride with fireworks, a garage and daily challenges.',
    howToPlay:
      'Use the arrows beside the course name to choose a ride. Build speed before a ramp, release at the edge to level out and accelerate as the tires touch down. At a fork, the low road offers shorter jumps and more speed checks. The skyway skips a gate but needs a strong takeoff. In Classic, line up the golden ring with a star and release to launch a firework.',
    controls: {
      touch:
        'Hold Gas to accelerate or Brake to slow down. Tap Nitro for a burst on the ground. Tap Low road or Skyway before the fork countdown ends. In the air, Gas turns the bike backward and Brake turns it forward. In Classic, hold anywhere on the sky to charge a firework.',
      keyboardMouse:
        'Use D or Right Arrow for gas and A or Left Arrow for brake. Press N or Space for nitro. Choose the skyway with W or Up Arrow and the low road with S or Down Arrow. Press R to retry and P or Escape to pause. Classic uses Space, W, Up Arrow or a held mouse button to charge. Release to launch.',
    },
    tips: [
      'Learn the first ramp before attempting a flip. There is a safety deck beneath it.',
      'Hold gas up to the arrow sign to clear stacked cargo. Releasing too early can send the rear tire into a crate.',
      'Slow to the posted speed when a gate warning appears. Blue paint reduces grip, so brake earlier on those sections. Accelerate once the lights turn green.',
      'Keep the wheels parallel to the roof for a perfect landing. A rough landing costs speed.',
      'Earn nitro with a wheelie, a front-wheel balance, a landed flip or a perfect landing. You can store two charges. Braking or leaving the roof cuts the boost short.',
      'In Classic, target blue stars to connect clusters. A centered firework earns a Perfect Hit bonus.',
    ],
    faqs: [
      {
        question: 'How do I do a backflip or frontflip in Rooftop Rush?',
        answer:
          'Keep holding Gas after takeoff for a backflip, or switch to Brake for a frontflip. Release as the bike comes around. A flip counts when you land safely.',
      },
      {
        question: 'How do I activate Bloom mode?',
        answer:
          'Link three scoring stunts to trigger six seconds of double points and free nitro. Your combo climbs to ×5. Each stunt gives you six seconds to score again. An ordinary landing without a flip breaks the chain.',
      },
      {
        question: 'Where are the fireworks and my garage?',
        answer:
          'Choose Play Classic on the starting screen, after a run or from the pause menu. Classic keeps its own scores, garage, missions and daily ride.',
      },
      {
        question: 'How do checkpoints work in Rooftop Rush?',
        answer:
          'Green flags mark checkpoints on Harbor Dash and Neon Heights. Retry restores your time, landed tricks, points and nitro charges at the last flag. Active boosts, Bloom and your current combo reset. The restart icon takes you back to the start. Checkpoints last only for the current run.',
      },
      {
        question: 'Can I play on a phone?',
        answer:
          'Both modes support touch controls. Rooftop Rush needs a browser with WebGL 2. You can still choose Classic if 3D graphics are unavailable.',
      },
    ],
    about: {
      genre: 'Motorcycle Stunts & Firework Arcade',
      platform: 'Web browser (Mobile Portrait/Landscape, Tablet & Desktop)',
      price: 'Free (Zero Downloads or Mandatory Accounts)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'pop-cascade': {
    gameId: 'pop-cascade',
    gameTitle: 'Pop Cascade',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/pop-cascade',
    introHeading: 'Play Pop Cascade — Free Pachinko Roguelike & Chain Reaction Game Online',
    introText:
      'Pop Cascade is a fast, tactical pachinko roguelike browser game built for mobile thumbs and desktop mice with zero downloads or signups. Drop a luminous pink gumball from the top launcher through a peg field of blue scorers, orange chip boosters, purple multiplier orbs, green +1 free-ball pegs, and explosive bombs. Every peg the gumball touches lights up and charges your energy ring—then tap anywhere mid-flight to trigger a chain-reaction POP that blasts nearby lit pegs, sends your gumball soaring upward for a second pass, and multiplies your final landing slot across 8 escalating rounds.',
    howToPlay:
      'Aim across the top rail and release to drop one gumball per turn. Each peg collision charges both Chips and Multiplier while lighting up the peg; once 3 or more pegs are lit, tap the board or press Spacebar at the ideal cluster to detonate a cyan POP shockwave. Every exploding peg chains outward into neighboring pegs while kicking your gumball high back into the peg field for extra bounces before dropping into one of the seven bottom multiplier slots (×1 to ×10 center). Beat each round score quota within your ball allowance to convert remaining balls into gold and draft 1 of 3 stackable roguelike Relics before advancing toward Round 8.',
    controls: {
      touch:
        'Slide one finger anywhere over the board to sweep the top launcher and aim your drop path, lift your finger to release the gumball, and tap anywhere during flight once 3+ pegs glow to ignite your mid-air POP chain reaction.',
      keyboardMouse:
        'Move your cursor over the peg field and click to drop (or steer left and right with A/D or Arrow keys and launch with Space or Enter). Click anywhere or press Space mid-flight to POP, and press P or Escape anytime to pause.',
    },
    tips: [
      'Wait for your gumball to sink into a dense pocket of 6+ lit pegs before tapping POP—a bigger charge expands your blast radius and bounces the ball higher.',
      'Target purple Multiplier pegs early during a drop so the end-of-drop tally (Chips × Mult × Slot) multiplies your whole board clear.',
      'Look for adjacent red Bomb pegs near crowded clusters: triggering a bomb ignition chains across an extended 62 px radius without consuming a manual pop.',
      'Combine stackable Relic synergies in the Draft overlay—such as Wide Pop plus Chain Link for sweeping cascades, or Twin Drop plus Jackpot Lane for dual center-slot finishes.',
    ],
    faqs: [
      {
        question: 'How does the mid-air POP chain reaction work in Pop Cascade?',
        answer:
          'Every peg touched during a drop stays lit. Once at least 3 pegs are lit, tapping the screen or pressing Spacebar detonates all lit pegs inside the cyan ring around your gumball, blasts the ball upward with upward boost, and spreads secondary explosions to neighboring pegs.',
      },
      {
        question: 'How is each drop scored at the bottom slots?',
        answer:
          'Your accumulated Chips multiply by your live Multiplier and then by the bottom slot multiplier (ranging from ×1 at the edges up to ×10 in the center lane). Multi-ball runs from Twin Drop sum every landed slot multiplier together.',
      },
      {
        question: 'How many rounds and Relics are in a full Pop Cascade run?',
        answer:
          'A complete run spans 8 rounds with rising score quotas from 1,000 up to 1,000,000. Clearing each round converts leftover balls into gold coins and lets you draft or reroll from 11 distinct stackable Relics (up to level 3 each).',
      },
      {
        question: 'Can you enjoy Pop Cascade one-handed on a smartphone?',
        answer:
          'Yes. Pop Cascade renders crisp HTML5 Canvas graphics in a responsive vertical 9:16 board with touch-capture aiming on drag-release, single-tap POP detonation, audio mute toggle, and automatic pause on tab switching.',
      },
    ],
    about: {
      genre: 'Pachinko Roguelike & Chain Reaction Arcade',
      platform: 'Web browser (Mobile Portrait & Desktop HTML5 Canvas)',
      price: 'Free (Zero Downloads or Accounts Required)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'clutch-master': {
    gameId: 'clutch-master',
    gameTitle: 'Clutch Master',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/clutch-master',
    introHeading: 'Play Clutch Master — Free 3D Manual Car Driving Simulator Online',
    introText:
      'Clutch Master is a precision 3D manual car driving simulator built specifically for instant browser fun across desktop, tablet, and phone screens with zero downloads. Instead of simplified arcade auto-acceleration, every run places a believable powertrain beneath your fingers: starter cranking, closed-loop engine idle, continuous clutch friction bite points, an H-pattern 5-speed plus Reverse transmission, downhill deceleration fuel-cutoff, and real road gradients. Whether practicing your very first bite-point launch in the Driving Academy or conquering a +16% mountain pass without rolling back, mastering the machine itself is the reward.',
    howToPlay:
      'Begin by starting the ignition (E or START), pressing Clutch fully down to disengage the gearbox, and selecting 1st gear on the H-pattern shifter. Apply gentle throttle toward roughly 1,600 RPM, then release the clutch slowly through the highlighted amber Bite Zone—notice how the tachometer dips slightly and the chassis hums cleanly as torque transfers to the front wheels. Shift sequentially through 2nd, 3rd, 4th, and 5th gear as speed climbs, clutch in before braking to a halt so the engine never stalls, and use the Parking Brake plus bite-point balance to conquer steep uphill starts and Reverse bay parking challenges.',
    controls: {
      touch:
        'Multi-touch cockpit built for landscape and portrait tablets or phones: drag or hold the vertical CLUTCH slider on the left to modulate the amber Bite Zone, flick-drag or tap the H-pattern Transmission gate on the right, and modulate analog BRAKE and GAS pedals with your right thumb. Toggle Lane Assist anytime for focused shifting or manual steering.',
      keyboardMouse:
        'Use W / Up Arrow for Gas, S / Down Arrow for Brake, A / D for Steering, C for progressive Clutch feathering, keys 1-5 / N / R for gears, Space for Parking Brake, E for Engine Ignition, V to cycle Chase, Hood, and Driver Cockpit cameras, and Escape to Pause. Mouse dragging works seamlessly across every cockpit slider and gate.',
    },
    tips: [
      'Pause briefly right inside the amber Bite Zone (~35%-55% engagement) until you hear the engine load dip and feel steady forward creep before lifting off the clutch completely.',
      'Before stopping on a steep +12% or +16% hill, engage the Parking Brake, find your bite point with ~1,900 RPM on the tach, and release the handbrake cleanly as forward pull takes over.',
      'Avoid dumping the clutch instantaneously from standstill with zero throttle—high drivetrain inertia drags RPM below 430 and stalls the motor.',
      'In Eco Drive mode, short-shift cleanly around 2,100-2,400 RPM and lift off throttle completely down hills so deceleration fuel-cutoff maximizes efficiency.',
    ],
    faqs: [
      {
        question: 'How does the clutch bite point work in Clutch Master?',
        answer:
          'Engine torque and wheel speed interact through continuous clutch torque capacity across a 120 Hz fixed-timestep drivetrain solver. Lifting through the amber friction zone gently synchronizes flywheel and wheel rotation while loading engine RPM realistically.',
      },
      {
        question: 'What driving modes are included in Clutch Master?',
        answer:
          'Clutch Master includes an 8-lesson interactive Driving Academy, steep +12% and +16% Hill Start Challenges, Precision Drive speed corridors, an Eco Drive fuel-conservation route, a 2.2 km Scenic Free Drive loop, and the Master Circuit Gauntlet.',
      },
      {
        question: 'Is Clutch Master intended as an official driving license training course?',
        answer:
          'No. Clutch Master is an original skill-based entertainment simulator designed around responsive mechanical feel for web browsers and is not a substitute for professional real-world driver instruction.',
      },
      {
        question: 'Does Clutch Master support multi-touch mobile phones and landscape/portrait tablets?',
        answer:
          'Yes. Independent pointer capture lets mobile drivers hold or slide the clutch with their left thumb while feathering gas or brake with their right thumb in both landscape and dedicated portrait cockpit layouts.',
      },
    ],
    about: {
      genre: '3D Manual Car Driving & Precision Shift Simulator',
      platform: 'Web browser (Mobile Portrait/Landscape & Desktop WebGL)',
      price: 'Free (Zero Downloads or Mandatory Login)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'slip-shatter': {
    gameId: 'slip-shatter',
    gameTitle: 'Slip Shatter',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/slip-shatter',
    introHeading: 'Play Slip Shatter — Free 3D Precision Gap & Chain Reaction Arcade Game Online',
    introText:
      'Slip Shatter is a high-velocity 3D precision arcade and skill survival game crafted specifically for instant browser play with zero downloads. Pilot a luminous white and lime-green energy orb across a sleek dark arena patrolled by glowing red-orange cracked spheres. Unlike passive dodging games where you simply run away, Slip Shatter turns danger into your primary weapon: approach converging pairs of spheres, thread straight through the narrow seam between them without touching their molten shells, and watch both hazards erupt into tumbling 3D glass fragments while firing radial chain shards into nearby threats.',
    howToPlay:
      'Observe incoming pairs of glossy red-orange fissure spheres as their orbits converge. When two spheres form a navigable opening, a subtle cyan tension filament bridges their facing rims to mark the live snap corridor. Drive your white-lime orb cleanly across that midpoint line without colliding with either sphere. Once you clear the far side safely, both hazards rupture simultaneously into luminous 3D glass crystals and launch directional chain projectiles outward. Steer your exit angle through tight seams to launch shards into neighboring clusters, stack Close Snap, Perfect Snap, and Double Snap multipliers, and keep the combo bar energized as faster Seekers and massive Monolith spheres enter the arena.',
    controls: {
      touch:
        'Steer smoothly with one finger using responsive relative touch drag anywhere across the lower arena—keeping your thumb well clear of the central orb and approaching seams on mobile phones and tablets in both portrait and landscape orientations.',
      keyboardMouse:
        'Glide seamlessly toward your mouse cursor inside the arena, or take crisp digital control using WASD or Arrow keys. Press Escape or P to pause anytime, and hit Enter or Space on the Game Over summary for an immediate zero-delay restart.',
    },
    tips: [
      'Aim your exit vector intentionally: shards erupt along the outward separation cone biased slightly forward along your path, letting skilled movers trigger multi-hit Chain x3 and Chain x4 waves.',
      'Hold nerve on tight openings—threading an ultra-narrow seam earns a 400-point base Perfect Snap, jumps your combo up by +2 steps, and fires extra high-velocity chain projectiles.',
      'Never camp motionless inside an opening or hug arena corners; active threading refreshes the shrinking combo gauge and clears dense clusters before Seekers box you in.',
      'Use massive slow Monoliths as rebounding backboards: let brisk red-orange Cruisers glance close past a Monolith rim to set up huge repeatable Perfect Snap windows.',
    ],
    faqs: [
      {
        question: 'How does passing between two spheres destroy hazards in Slip Shatter?',
        answer:
          'Slip Shatter tracks the live geometric seam between every converging pair of active spheres. Crossing cleanly through that gap at speed without touching either sphere core triggers an instant double shatter on exit while blocking stationary hovering from farming free points.',
      },
      {
        question: 'What is the difference between a Normal Snap, Close Snap, and Perfect Snap?',
        answer:
          'Wider valid openings award a standard Normal Snap (100 × combo points). Threading tighter gaps unlocks a Close Snap (200 × combo points), while skimming straight through razor-thin seams yields a Perfect Snap (400 × combo points, +2 multiplier, brief impact punch, and extra radial chain shards).',
      },
      {
        question: 'Can you enjoy Slip Shatter smoothly on mobile phones without blocking the view?',
        answer:
          'Yes. On touch screens, Slip Shatter switches to responsive relative offset dragging. Place your thumb comfortably near the lower edge of the screen to glide the orb smoothly in all 360 degrees across mid-arena without your finger covering approaching red-orange spheres.',
      },
      {
        question: 'Does Slip Shatter offer reduced screen shake and sound comfort toggles?',
        answer:
          'Yes. From both the Start menu and Pause overlay you can toggle Web Audio sound effects, cycle Screen Shake between Full, Reduced, and Off, toggle Reduced Motion visuals, and enable or hide the subtle touch reticle—all saved automatically in local storage.',
      },
    ],
    about: {
      genre: '3D Precision Skill & Chain Reaction Arcade',
      platform: 'Web browser (Mobile Portrait/Landscape & Desktop WebGL 2)',
      price: 'Free (Zero Downloads or Accounts Needed)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'project-mender': {
    gameId: 'project-mender',
    gameTitle: 'Project Mender',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/project-mender',
    introHeading: 'Play Project Mender — Free 3D Rope Swing Adventure & Physics Puzzle Online',
    introText:
      'Project Mender: The Last Thread is an original 3D physics adventure built directly for your browser. Guide Milo, a small Mender cloaked in warm amber, across shattered floating islands using a living golden thread. Swing across mossy chasms with momentum physics, pull and knot fallen mechanisms into place, rescue companion spirit Pip, turn gear bridges, brave storm skyways, unseal sunken Vault memories, release overloaded rigid clamps safely, weave a flexible network across all six playable story chapters—plus free-roam Open World Play in the 11-island Aeral Sky Archipelago—with zero downloads.',
    howToPlay:
      'Explore each floating island in 3D, spot elevated brass vine rings above chasms, and leap while casting your golden thread with E (or tapping the glowing marker) to swing smoothly across wide drops. Release near the upswing peak to carry forward ballistic momentum. At collapsed bridges, bells, counterweights, and gear turntables, attach your thread with E, hold F (Pull) until aligned, and press Q (Tie). In Open World Play, explore North, East, West, South, and the Sun Spire Peak in any order to collect 10 Golden Sparks, read 4 post-finale Story Echoes, and light 4 Biome Beacons.',
    controls: {
      touch:
        'Steer Milo cleanly with the bottom-left thumbstick while dragging anywhere across the scenery with a free finger to orbit or tilt the 3D camera. Tap contextual Jump, Thread, Pull, Tie, and Interact buttons on the bottom right.',
      keyboardMouse:
        'Move with WASD or Arrow keys, jump with Space, attach or release the thread with E (or clicking a highlighted ring), hold F to pull mechanisms, press Q to tie sockets, press Enter to interact with shrines or memories, and drag mouse to orbit the camera.',
    },
    tips: [
      'Jump slightly before casting onto high rings so gravity lets Milo build crisp pendulum speed through the bottom of the arc.',
      'Release the thread on the rising upswing rather than at the very apex so forward horizontal velocity launches you onto distant ledges.',
      'Hold Pull (F) steadily until a bridge or bough seats flat into its socket before pressing Tie (Q)—letting go early allows counterweights to pull it back up.',
      'In The Whispering Grove, listen to the carved Keeper Memory Stone on Bramble Terrace and release Anchor 1 early enough to hook Anchor 2 cleanly in midair.',
    ],
    faqs: [
      {
        question: 'What is Project Mender: The Last Thread on TAPPYARD?',
        answer:
          'Project Mender is a third-person 3D physics adventure set across floating islands. You control Milo using a golden elastic thread to swing across gaps, pull mechanisms, knot broken bridges, rescue Pip, and restore ancient shrines.',
      },
      {
        question: 'How many chapters can you play in Project Mender online?',
        answer:
          'You can play all 6 complete story chapters directly in your browser (The Broken Path, The Whispering Grove, The Forgotten Works, The Stormbound Isles, The Sea of Memories, and The Last Thread) PLUS free-roam Open World Play across the 11-island Aeral Archipelago with 10 collectible Sparks, 4 Biome Beacons, and 4 post-finale Story Echoes.',
      },
      {
        question: 'Does Project Mender work smoothly on mobile phones without downloads?',
        answer:
          'Yes. Project Mender uses custom WebGL 2 rendering and 120 Hz fixed-step physics with dedicated portrait mobile controls (virtual thumbstick, free-finger camera orbit, and context-sensitive Thread, Pull, Tie, and Interact buttons).',
      },
      {
        question: 'Is my checkpoint progress saved locally between chapters?',
        answer:
          'Yes. Checkpoints and chapter milestones save automatically to browser localStorage as you reach each island, repair bridges, rescue Pip, and complete chapters.',
      },
    ],
    about: {
      genre: '3D Rope Swing Adventure & Physics Platformer',
      platform: 'Web browser (Mobile Portrait & Desktop 3D WebGL 2)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  gyroglide: {
    gameId: 'gyroglide',
    gameTitle: 'GYROGLIDE',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/gyroglide',
    introHeading: 'Play GYROGLIDE — Free Space Tunnel Rotation Arcade Game Online',
    introText:
      'GYROGLIDE is an original space tunnel skill arcade game built around authentic spacecraft reaction-wheel physics. Instead of steering your hull directly, you spin the blazing orange gyroscope core inside your craft: accelerating the rotor clockwise generates equal-and-opposite torque that rotates your ship counter-clockwise. Read incoming cyan tunnel gates ahead, manage rotor RPM momentum, chain clean and perfect passes up to x5 combos, and beat all 50 levels plus Daily and Endless runs instantly in your browser with zero downloads.',
    howToPlay:
      'Spin the tactile bottom rotor wheel or tap steering controls as cyan space tunnel gates rush toward your craft. Every clockwise spin pushes your ship nose counter-clockwise through conservation of angular momentum. Match both wing notches and the dorsal fin within 8 degrees for a gold PERFECT bonus, or stay inside 15 degrees for a CLEAN pass. Watch the ROTOR meter on the left—if spin speed climbs near 100%, motor authority drops until you brake and reverse spin in the opposite direction. Clear all gates with 3 hull points intact to earn up to 3 stars.',
    controls: {
      touch:
        'Drag your finger clockwise or counter-clockwise around the center orange rotor dial—the ship rotates opposite to your rotor spin. Toggle optional L/R tap buttons anytime in Settings.',
      keyboardMouse:
        'Spin the wheel with your mouse or steer cleanly using Left / Right Arrow keys (or A / D). Press P or Escape to pause your flight.',
    },
    tips: [
      'Start rotating a split second earlier than standard tunnel runners because reaction torque builds angular velocity smoothly rather than snapping.',
      'Reversing spin direction when the rotor exceeds 80% RPM delivers stronger braking authority than slowing gently to zero.',
      'Look past the nearest gate toward the second upcoming cyan arch so your reversals chain smoothly across narrow and double-gate bends.',
      'Try Practice Mode from the menu or pause screen to learn tricky Tier 4 and Tier 5 rotating corridors at 72% speed with invulnerability.',
    ],
    faqs: [
      {
        question: 'How does the indirect reaction-wheel control work in GYROGLIDE?',
        answer:
          'Unlike direct steering arcade games, GYROGLIDE models Newton third-law angular momentum between your ship hull and its internal flywheel. Spinning the rotor clockwise accelerates the spacecraft counter-clockwise, while reversing rotor spin brakes rotation rapidly.',
      },
      {
        question: 'What modes and levels are included in GYROGLIDE online?',
        answer:
          'GYROGLIDE includes 50 handcrafted Campaign levels spanning six difficulty tiers, a deterministic seeded Daily Run shared worldwide with streak tracking, a survival Endless Corridor mode with rising speed, and a Practice Mode for learning tough gate sequences.',
      },
      {
        question: 'What happens when the ROTOR gauge nears 100% saturation?',
        answer:
          'Just like real reaction wheels on spacecraft, once internal flywheel speed reaches ceiling capacity, spinning further in the same direction loses motor torque. Reverse your spin direction to dump momentum and swing cleanly the other way.',
      },
      {
        question: 'Can I play GYROGLIDE free on both mobile phones and desktop computers?',
        answer:
          'Yes. GYROGLIDE runs natively inside HTML5 Canvas at up to 120 Hz physics accuracy across portrait mobile phones, tablets, and desktop browsers with circular touch drag, optional L/R buttons, mouse support, and keyboard arrows.',
      },
    ],
    about: {
      genre: 'Space Tunnel Physics & Rotation Skill Arcade',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  patang: {
    gameId: 'patang',
    gameTitle: 'Patang',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/patang',
    introHeading: 'Play Patang — Indian Kite Fighting Above Ahmedabad',
    introText:
      'Fly a paper kite in first person above Ahmedabad at sunset. Your left hand guides the string while your right hand pulls it in or feeds it out. Choose your sail and play a Festival run on one string, or switch to Free Flight for an open sky where you can practice turns without losing a kite.',
    howToPlay:
      'Start by watching the nose of your patang. The camera follows your turns. Lines can pass at different heights, so check for the spark before pulling. Steer to the far side of a rival so your lines cross. A spark marks the pech, the point where the strings meet. Pull in short bursts to wear away their line. When their badge turns red, give them slack. A clean escape can damage their string too. After a cut, chase the loose kite for a repair before your next opponent arrives.',
    controls: {
      touch: 'Drag on the sky to guide the kite. Use a second finger to hold Dheel or tap Kheench while steering.',
      keyboardMouse: 'Drag with the mouse or use WASD or arrow keys. Press Space to pull, E to give slack, P or Escape to pause and M for sound.',
    },
    tips: [
      'Practice letting the kite turn under slack, then pull when its nose points where you want to go.',
      'Follow the string down from the rival kite. Aim just beyond it to start a crossing.',
      'Watch your line length. Holding a pull for too long puts the string under strain.',
      'Catch a loose kite by steering into it as it falls. You can recover up to 22 percent of your string.',
    ],
    supportingPageLink: {
      href: '/guides/patang-kite-fighting-tips',
      label: 'Patang Kite Fighting Tips',
      anchorText: 'Read Patang Kite Fighting Tips: Kheench, Dheel & Pech Timing',
    },
    extraGuideLink: {
      href: '/guides/uttarayan-kite-festival-guide',
      anchorText: 'Explore Gujarat Uttarayan Kite Festival Guide (15 Jan 2027)',
    },
    faqs: [
      {
        question: 'How do you cut an opponent kite in Patang online?',
        answer:
          'Cross the two lines and tap Kheench or Space when you see sparks. Pause between pulls, then repeat until the strength bar under the rival disappears.',
      },
      {
        question: 'What do KHEENCH, DHEEL, and KAI PO CHE mean in this Indian kite flying game?',
        answer:
          'Kheench means pull and Dheel means give slack. Kai Po Che is the victory call you hear on the rooftops after a cut.',
      },
      {
        question: 'How do I set a Festival record?',
        answer:
          'Each rival cut adds a point. Keep going on one string to set your best streak. Free Flight is unscored.',
      },
      {
        question: 'Can I play Patang on both mobile touchscreens and desktop keyboards?',
        answer:
          'Yes. Patang uses WebGL 2 for its 3D rooftop, kites and hands. Play in portrait or widescreen using two-thumb mobile controls (left thumb steers the sky, right thumb taps KHEENCH) as well as mouse drag, WASD or Arrow keys, and Spacebar.',
      },
    ],
    about: {
      genre: 'Indian Kite Fighting & Free Flight',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  tension: {
    gameId: 'tension',
    gameTitle: 'TENSION',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/tension',
    introHeading: 'Play TENSION — Free Physics Games, Ball Bounce & Slingshot Game Online',
    introText:
      'TENSION stands out among free physics games and ball bounce games online with a tactile Catch, Stretch, and Snap mechanic. Position the elastic lavender ribbon underneath falling balls, pull downward like a real slingshot game to aim your trajectory arc, and launch into moving target rings above. Master gravity, wall-bounce bank shots, near-miss recoveries, and four distinct ball weights—Standard, Heavy, Light, and Bouncy—across crisp 60-second browser rounds.',
    howToPlay:
      'In this physics ball game, slide the elastic ribbon horizontally to catch a falling ball (+10 pts). Pull downward and sideways to stretch the ribbon and inspect your live trajectory preview—pulling left launches right, and pulling farther down builds power. Release to snap into target rings (+100 pts, or +150 pts for a Perfect bullseye, plus +50 pts for wall-bounce bank shots) while stacking up to a 5x combo. If a shot misses, catch the returning ball before it crosses the danger floor to earn a +25 Near-Miss Save.',
    controls: {
      touch:
        'Slide one thumb horizontally anywhere in the arena to position the ribbon, keep dragging downward and sideways after catching, and lift your thumb to snap.',
      keyboardMouse:
        'Move your mouse horizontally to position the ribbon, hold click and drag down to stretch and aim, then release to launch. Keyboard: A/D or Arrow keys to move/aim, Arrow Down to stretch, Space/Enter to snap, P to pause, M to mute, and R to restart.',
    },
    tips: [
      'Pulling less than the minimum threshold settles the ribbon safely without launching—use this in tricky puzzle physics games moments to re-center before committing.',
      'Watch the ball markings as the 60-second round progresses: Heavy amber balls sag the ribbon deeper and launch slower, while Light mint balls float higher.',
      'Use Bouncy orchid balls like a classic bounce ball game to bank trick shots off side walls (+50 pts bonus multiplied by your active combo).',
      'Missed a target? Stay ready near the bottom—most free bouncing ball shots fall back into reach for a +25 Near-Miss Save.',
      'Aim for the inner gold bullseye (Perfect Hit) to trigger a crisp impact pause and maximize your 5x combo score.',
    ],
    faqs: [
      {
        question: 'How does slingshot aiming work in this ball bounce game?',
        answer:
          'TENSION uses inverse slingshot aiming: pulling the ribbon downward and to the left launches the ball upward and to the right. The dotted trajectory preview simulates the exact same gravity and wall-bounce physics as real flight.',
      },
      {
        question: 'Do missed shots in TENSION immediately cost a life?',
        answer:
          'No. Unlike strict one-chance target shooting games, missing the ring lets the ball fall back toward the bottom of the arena so you can recover it on the elastic ribbon. You only lose a life if it drops past the red danger floor.',
      },
      {
        question: 'What are the different ball weights in this online physics game?',
        answer:
          'After 15 seconds, rounds introduce Light balls (faster launch, gentler gravity), Heavy balls (stronger gravity, deeper ribbon sag), and Bouncy balls (higher wall and ceiling restitution for bank shots). Each type has distinct inner markings as well as color.',
      },
      {
        question: 'Can I replay the interactive tutorial before playing ranked 60s rounds?',
        answer:
          'Yes. Click the Tutorial button on the TENSION start screen at any time to practice catching, stretching, and snapping without the 60-second timer running.',
      },
    ],
    about: {
      genre: 'Physics Games & Ball Bounce Slingshot Game',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'jam-out': {
    gameId: 'jam-out',
    gameTitle: 'Jam Out',
    category: 'Puzzle',
    canonicalUrl: 'https://tappyard.com/games/jam-out',
    introHeading: 'Play Jam Out — Free Slide Puzzle Game & Block Slide Online',
    introText:
      'Jam Out is a fast neo-brutalist slide puzzle game built for instant browser focus and rhythmic tapping. Every grid packs multi-cell sticker blocks stamped with a directional exit arrow. Tap any unobstructed piece to zip it straight off the board, opening corridors behind it so locked pieces spring free. Whether you race the shared 9x12 Daily Puzzle or push deeper through endless Quick Play levels with 3 hearts, every board is solvable by construction with zero downloads.',
    howToPlay:
      'Scan the board for pieces whose arrow path to the outer border is completely open. Every removal strictly frees grid space, so any clear piece is always safe to slide out. Chaining exits within 1.3 seconds builds your COMBO meter from x2 up through COOL!, SUPER!, WILD!, and INSANE! while scaling Quick Play clear points up to x5. Tapping a blocked piece causes a bump shake (+3 seconds in Daily Puzzle, or -1 heart in Quick Play). Use your one tactical Hint (key H) per run to highlight a guaranteed free block.',
    controls: {
      touch:
        'Tap any unobstructed piece directly on the board to launch it in its arrow direction. Tap the teal Hint bulb or yellow Pause icon at the top HUD.',
      keyboardMouse:
        'Click unobstructed arrow pieces with your mouse. Press H to highlight a free block hint, P or Escape to pause/resume, and M to toggle sound effects.',
    },
    tips: [
      'Start by scanning near outer edges in this slide puzzle online—short 2-cell edge pieces rarely stay blocked for long.',
      'Follow the tail of a cleared piece immediately: newly unlocked pieces pulse white and sparkle right as their blocker exits.',
      'Hold a steady 1.3-second tap rhythm instead of double-tapping blindly so you keep combos alive without eating a +3s bump penalty.',
      'Look ahead one step before clearing long 3-cell or 4-cell blocks; clearing them opens multi-lane chains toward SUPER! and WILD! bonuses.',
      'Save your single Hint per Daily Puzzle for dense middle clusters where two perpendicular arrows overlap visually.',
    ],
    supportingPageLink: {
      href: '/guides/jam-out-tips',
      label: 'Jam Out Strategy Guide',
      anchorText: 'Read Jam Out Strategy Guide: Slide Puzzle Scanning, Combos & Daily Tips',
    },
    faqs: [
      {
        question: 'Is every board in this sliding puzzle game guaranteed solvable?',
        answer:
          'Yes. Both Daily Puzzle (9x12) and endless Quick Play levels generate boards in reverse removal order so every new piece placed already has a completely unobstructed exit path, guaranteeing 100% solvability.',
      },
      {
        question: 'How does the Daily Puzzle work in Jam Out?',
        answer:
          'Every calendar day seeds an identical 9x12 board for all players globally. Your final score is elapsed time plus +3 seconds per bump and +5 seconds if you use your Hint, with 1 to 3 stars and a copyable green/red emoji grid.',
      },
      {
        question: 'What happens if I bump a blocked piece in Quick Play?',
        answer:
          'Bumping a blocked block triggers a board shake, resets your active combo timer, and removes 1 of your 3 hearts. Losing all 3 hearts ends the run and records your high score locally.',
      },
      {
        question: 'How is Jam Out different from classic 15 slide puzzle games?',
        answer:
          'Instead of shuffling tiles inside a cramped 4x4 frame, Jam Out flows like an inverted block escape puzzle: pieces fly completely off the board once their arrow lane is clear, rewarding speed reading and combo chains.',
      },
    ],
    about: {
      genre: 'Slide Puzzle Game & Arcade Block Escape',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  bendroom: {
    gameId: 'bendroom',
    gameTitle: 'BENDROOM',
    category: 'Puzzle',
    canonicalUrl: 'https://tappyard.com/games/bendroom',
    introHeading: 'Play BENDROOM — Free Marble Game & Ball Bounce Physics Puzzle Online',
    introText:
      'Looking for fresh physics games online with tactile 2D motion? BENDROOM reinvents the marble game and ball bounce game from the walls inward: you never push the ball directly. Instead, grab the flexible neon wall surrounding each chamber, pull it outward like a taut bowstring, and release to fire an elastic shockwave ripple across the floor. Built as a crisp HTML5 2D physics puzzle experience, BENDROOM delivers 50 handcrafted levels mixing bumpers, corner wedges, moving shields, timed energy gates, magnetic cores, and spiked hazards with zero downloads.',
    howToPlay:
      'Every stage inside this ball puzzle game places a marble, three collectible crystals, and a locked exit portal inside a soft elastic room. Grab any glowing wall section and drag outward past the stretch threshold until pulsing chevrons and concentric touch rings appear, then release to snap a luminous wave into the chamber. When the wave hits your marble, kinetic force launches it along the rebound vector. Gather all three crystals to open the swirling exit vortex, glide inside within Par Moves for a 3-star clear, or explore free bouncing ball physics anytime inside Practice Mode and Daily Challenge.',
    controls: {
      touch:
        'Touch near any glowing wall edge, drag smoothly outward away from the room center to build tension, and release to fire an inward bounce wave.',
      keyboardMouse:
        'Drag any elastic wall outward with your mouse, or select Top / Right / Bottom / Left walls using WASD or Arrow Keys and hold Space or Enter to charge and release. Press R to restart, P or Escape to pause, and M to mute.',
    },
    tips: [
      'Pull slightly off-center along a wall edge to steer curved bank shots across tight obstacles in this ball bounce game.',
      'Hold a deep stretch for fast long-range rebounds, or release short snaps when guiding your marble near spiked red mines.',
      'Watch timed energy gates cycle before snapping the chamber wall so your marble glides straight through as the gate opens.',
      'Combine pink-gold spring bumpers and corner wedges to clear multiple crystals in one shot and beat Par Moves.',
      'Open Practice Mode inside Level Select whenever you want a free 2D physics sandbox to experiment with angles without move counters.',
    ],
    supportingPageLink: {
      href: '/games/pop-cascade',
      label: 'More Chain Reaction Physics',
      anchorText: 'Also Try Pop Cascade: Pachinko Roguelike Chain Reactions on TAPPYARD',
    },
    faqs: [
      {
        question: 'How is BENDROOM different from other physics puzzle games online?',
        answer:
          'Unlike ordinary marble games where you swipe the ball or tilt a maze, BENDROOM lets you grab and stretch the room walls themselves. Snapping each elastic wall launches an inward energy wave that accelerates the marble.',
      },
      {
        question: 'How many levels and modes are included in this marble game?',
        answer:
          'BENDROOM includes 50 handcrafted campaign levels across 6 progressive difficulty tiers, plus a deterministic seeded Daily Challenge and an unlimited-moves Practice sandbox mode.',
      },
      {
        question: 'How does the 3-star grading system work across levels?',
        answer:
          'Every stage sets a target Par Moves count. Finishing at or below Par awards 3 gold stars, finishing within 2 extra moves awards 2 stars, and clearing with more moves awards 1 star along with shared TAPPYARD Diamonds.',
      },
      {
        question: 'Can I play this bouncing ball puzzle free on mobile and school Chromebooks?',
        answer:
          'Yes. BENDROOM runs instantly in any modern HTML5 browser on iOS, Android, tablets, laptops, and desktop computers with no installs or account walls.',
      },
    ],
    about: {
      genre: 'Physics Games & Ball Bounce Puzzle',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (Zero Downloads or Installs)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'void-feast': {
    gameId: 'void-feast',
    gameTitle: 'Void Feast',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/void-feast',
    introHeading: 'Play Void Feast — Free Black Hole Game & Sinkhole Simulator Online',
    introText:
      'Void Feast delivers high-speed black hole game action straight to your browser with zero wait lobbies or heavy downloads. Steer a hungry neon sinkhole across three color-coded city districts in this responsive hole game online, start beside three starter gems, swallow crates, suburban houses, and skyscrapers as your black hole simulator grows from radius 16 to 112, stack x5 matching color chains to refill Hunger, and compete on everyone’s seeded Daily City challenge.',
    howToPlay:
      'Each fast-paced 60-second hole simulator run pits your growing sinkhole against a steadily draining Hunger gauge. Glide under any city object smaller than 95% of your diameter to feed your black hole, expanding both size and remaining hunger time. Larger buildings render above you, so track the bright dashed cyan ring around your rim while farming smaller props until your radius unlocks towers. Feeding on the same color consecutively builds up to a x5 Chain multiplier for double hunger recovery and boosted points. Steer clear of black spiked bombs (or skirt within 20px for a +25 CLOSE! near-miss bonus), grab the glowing corner Golden Feast orb for x2 scoring and +40% hunger, and aim to clear 100% of the map.',
    controls: {
      touch:
        'Touch and drag anywhere in the arena—the target offsets 46px above your thumb so your black hole stays visible while steering.',
      keyboardMouse:
        'Guide cleanly with mouse cursor movement or WASD / Arrow Keys. Press P or Escape to pause and M to toggle procedural audio.',
    },
    tips: [
      'Collect the three starter gems beside spawn in the opening 4 seconds so your black hole clears crate size right away.',
      'Chain matching colors (Pink, Teal, Amber, or Violet) consecutively up to x5 for faster Hunger refills and larger point drops.',
      'Farm mid-map Neon Market gems and Sunset Suburbs houses before cutting north toward massive Industrial towers.',
      'Graze spiked bombs just outside contact range (under 20px) to earn safe +25 CLOSE! bonuses instead of losing 18 hunger and hole area.',
      'Grab the Golden Feast star orb tucked in an upper corner when hunger runs low for an instant +40% refill and x2 multiplier.',
    ],
    supportingPageLink: {
      href: '/games-like/hole-io',
      label: 'More Hole Arcade Games',
      anchorText: 'Explore Free Browser Hole & Sinkhole Arcade Games on TAPPYARD',
    },
    faqs: [
      {
        question: 'How does feeding a black hole keep my run alive in Void Feast?',
        answer:
          'Swallowing objects refills your draining Hunger bar while growing your black hole radius. Chaining identical item colors up to x5 increases both score and hunger restoration per swallow.',
      },
      {
        question: 'Can I play this black hole game online without downloading an app?',
        answer:
          'Yes. Void Feast runs at 60fps directly in Chrome, Safari, Edge, and Firefox on phones, tablets, and desktops with zero installation or login required.',
      },
      {
        question: 'How does the Daily City 6x4 sharing grid work?',
        answer:
          'Every calendar day seeds the exact same city layout for all players. After your 60-second run ends, the 24-cell map shows Green blocks cleared 67%+, Yellow 34%+, Black below 34%, and White empty blocks to copy and share.',
      },
      {
        question: 'How do I earn TAPPYARD Diamonds in Void Feast?',
        answer:
          'You earn 1 Diamond per 25 points scored plus a +5 Diamond bonus whenever you set a new Daily City personal best (capped at 50 Diamonds per run), synced to your unified TAPPYARD wallet.',
      },
    ],
    about: {
      genre: 'Black Hole Game & Hole Simulator',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  'neon-ricochet': {
    gameId: 'neon-ricochet',
    gameTitle: 'Neon Ricochet',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/neon-ricochet',
    introHeading: 'Play Neon Ricochet — Brick Breaker Online, Ballz & Arcade Shooter',
    introText:
      'Neon Ricochet blends classic brick breaker online precision with high-volume Ballz orb chains in a sleek 60fps arcade game shooter built for instant browser access. Drag anywhere to aim glowing ricochet lines off walls and 45-degree triangles, collect extra orbs to unleash dozens of simultaneous impacts, detonate 3x3 bombs and cross-board lasers, and tackle Endless Waves or the 20-wave seeded Daily Run unblocked with zero downloads.',
    howToPlay:
      'Every turn in this brick breaker game online begins at the bottom cannon. Aim at any upward angle above 12 degrees to preview your bounce line and launch your entire volley of orbs. Each collision lowers a block counter by 1, while glowing +1 Orb pickups expand your volley permanently for future waves. Slice rows or columns with Horizontal and Vertical Laser nodes, detonate Bomb bricks to blast 3x3 clusters around them, and bank shots off angled triangle bumpers before advancing bricks reach the bottom hazard line. Switch between 1x, 2x, and 3x speed or recall orbs anytime, and spend shared TAPPYARD Diamonds on Laser Sight or Purge Row clears.',
    controls: {
      touch:
        'Drag toward targets or pull downward slingshot-style anywhere on screen, then release to fire your Ballz orb stream.',
      keyboardMouse:
        'Aim and click or drag with your mouse, or steer with Left/Right Arrows (A/D) + Spacebar to launch. Press 1/2/3 for speed, R to recall orbs, P to pause, and M to mute.',
    },
    tips: [
      'Thread shallow angles up side channels so your Ballz stream traps above top-row bricks for rapid ceiling rebounds.',
      'Bounce flat shots off 45-degree triangle bumpers to sweep sideways across sturdy high-HP brick clusters.',
      'Collect early +1 Orb pickups before chasing big corner bricks—growing your volley early compounds damage every turn.',
      'Pair 3x3 Bomb blocks with Horizontal/Vertical Laser pickups to wipe packed middle rows in one shot.',
      'Reserve TAPPYARD Diamonds earned every 5 waves (+2 Diamonds) for emergency Purge Row saves when bricks reach row 7.',
    ],
    supportingPageLink: {
      href: '/games-like/brick-breaker',
      label: 'Brick Breaker Online Guide',
      anchorText: 'Explore Free Brick Breaker Online & Ballz Shooter Tips on TAPPYARD',
    },
    extraGuideLink: {
      href: '/games/pop-cascade',
      anchorText: 'Also Try Pop Cascade: Pachinko Roguelike Chain Reactions',
    },
    faqs: [
      {
        question: 'How does Neon Ricochet combine Brick Breaker online and Ballz gameplay?',
        answer:
          'Neon Ricochet delivers classic brick-busting wall angles with modern turn-based Ballz volleys. There is no bottom paddle to miss—instead, you grow your orb stream, bank off 45-degree triangles, trigger bombs and lasers, and stop descending rows.',
      },
      {
        question: 'Can I play Ballz online and Brick Breaker unblocked on any device?',
        answer:
          'Yes. Neon Ricochet is built on pure HTML5 Canvas and runs free in school, work, and mobile browsers with crisp touch slingshot and mouse/keyboard controls.',
      },
      {
        question: 'What is the difference between Endless Mode and the 20-Wave Daily Run?',
        answer:
          'Endless Mode scales indefinitely for personal high scores and deep wave streaks, whereas Daily Run puts every player on the exact same 20-wave seeded layout each day with a copy-ready result share card.',
      },
      {
        question: 'Do I earn TAPPYARD Diamonds playing Neon Ricochet?',
        answer:
          'Yes. Grabbing cyan diamond pickups on the board and passing every 5th wave awards +2 bonus Diamonds synced across your TAPPYARD profile.',
      },
    ],
    about: {
      genre: 'Brick Breaker Online & Arcade Game Shooter',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
  '2048-puzzle': {
    gameId: '2048-puzzle',
    gameTitle: '2048 Neon Fusion',
    category: 'Puzzle',
    canonicalUrl: 'https://tappyard.com/games/2048-puzzle',
    introHeading: 'Play 2048 unblocked and free in your browser',
    introText:
      'Play 2048 unblocked and free directly in your web browser. This modern number merge game brings the classic 2048 puzzle to life with glowing neon tiles, harmonic merge chimes, and 5 diamond undos. Slide matching numbers to combine them, plan your moves, and reach the legendary 2048 tile without downloads.',
    howToPlay:
      'Slide tiles across the 4x4 matrix by swiping on touchscreens or using keyboard arrow keys. When two equal numbers collide, they merge into a single tile with double the value (2 + 2 = 4, 4 + 4 = 8, up to 2048 and beyond). A new tile appears after every move. Keep merging to prevent the grid from filling completely.',
    controls: {
      touch: 'Swipe up, down, left, or right anywhere across the board to slide tiles.',
      keyboardMouse: 'Click and drag across the board with your mouse, or press Arrow Keys (↑, ↓, ←, →) or W, A, S, D.',
    },
    tips: [
      'Keep your largest tile locked into a single corner (the bottom-left or top-left corner works best).',
      'Build monotonic decreasing chains along the border next to your highest tile.',
      'Avoid sliding in the direction that pulls your highest tile away from its designated corner.',
      'Save your unified diamonds for crucial Undo moves (5 diamonds per undo) when the board gets crowded.',
    ],
    supportingPageLink: {
      href: '/games-like/2048',
      label: 'Games Like 2048',
      anchorText: 'Explore Games Like 2048: Free Browser Tile & Merge Alternatives',
    },
    faqs: [
      {
        question: 'How do I play 2048 Neon Fusion?',
        answer:
          'Swipe or use arrow keys to slide tiles across the 4x4 grid. When two tiles with the same number touch, they merge into one tile with twice the value. Your goal is to combine numbers until you produce the 2048 tile.',
      },
      {
        question: 'Does this 2048 game have an undo feature?',
        answer:
          'Yes. 2048 Neon Fusion stores your last 5 moves in history. You can click the Undo button to reverse an accidental slide for 5 diamonds, which you collect by playing games across TAPPYARD.',
      },
      {
        question: 'Is 2048 Neon Fusion free with no download?',
        answer:
          'Yes, 2048 Neon Fusion is 100% free to play directly in Chrome, Safari, Firefox, Edge, and mobile browsers with zero app store installs or file downloads.',
      },
      {
        question: 'How do I win 2048 and what happens after reaching 2048?',
        answer:
          'You win when you create the 2048 tile. Once achieved, you can choose to keep playing in endless mode to reach 4096, 8192, and set personal record scores.',
      },
    ],
    about: {
      genre: 'Sliding Number Merge Puzzle',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'November 2026',
    },
  },

  'color-zen': {
    gameId: 'color-zen',
    gameTitle: 'Block Grid Zen',
    category: 'Relaxing',
    canonicalUrl: 'https://tappyard.com/games/color-zen',
    introHeading: 'A free 10x10 block puzzle you can play online',
    introText:
      'Discover why Block Grid Zen is one of the most relaxing free puzzle games available online. Drag geometric polyomino shapes onto a soothing 10x10 grid, clear full rows and columns with harmonic chimes, and enjoy pure stress-free spatial puzzle flow with no timers and no downloads.',
    howToPlay:
      'You are dealt three polyomino block shapes at a time in your lower tray. Drag each shape onto open spaces on the 10x10 grid. Whenever you fill a complete horizontal row or vertical column with blocks, that entire line clears with a soothing chime synthesizer. Plan ahead so you always have room for your largest 3x3 and 5-block shapes.',
    controls: {
      touch: 'Tap and drag any shape from the bottom tray onto the 10x10 grid. Lift your finger to place.',
      keyboardMouse: 'Click and drag shapes with your mouse cursor onto the board. Release mouse button to place.',
    },
    tips: [
      'Prioritize clearing multiple lines at once to build combos and earn bonus streak points.',
      'Always preserve a 3x3 open pocket on the board to avoid getting stuck when large squares appear.',
      'Keep the center of the grid open and place smaller pieces along the perimeter edges.',
      'Use the Reroll button (5 diamonds) when your current tray shapes cannot fit on the remaining grid.',
    ],
    supportingPageLink: {
      href: '/games-like/block-blast',
      label: 'Games Like Block Blast',
      anchorText: 'Explore Games Like Block Blast: Free 10x10 Block Puzzle Browser Alternative',
    },
    faqs: [
      {
        question: 'How do I play Block Grid Zen?',
        answer:
          'Drag polyomino block pieces from your tray into the 10x10 grid. When a full row or column is filled with blocks, it pops and clears the line, giving you more space and score.',
      },
      {
        question: 'Is there a timer or move countdown?',
        answer:
          'No. Block Grid Zen has zero timers and zero move countdowns. You can take all the time you need to study the grid and enjoy the relaxing acoustic chimes at your own pace.',
      },
      {
        question: 'What does the Reroll button do?',
        answer:
          'The Reroll button lets you exchange your current three shapes for a fresh trio of pieces in exchange for 5 diamonds, giving you an escape route when the board gets crowded.',
      },
      {
        question: 'How do lines clear and score points?',
        answer:
          'Lines clear whenever all 10 cells in any horizontal row or vertical column are completely filled. Clearing multiple rows simultaneously triggers streak multipliers and bonus diamonds.',
      },
    ],
    about: {
      genre: '10x10 Spatial Polyomino Grid Puzzle',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'November 2026',
    },
  },

  'jelly-bounce': {
    gameId: 'jelly-bounce',
    gameTitle: 'Jump Jelly Jump!',
    category: 'Arcade',
    canonicalUrl: 'https://tappyard.com/games/jelly-bounce',
    introHeading: 'A free 3D endless runner you can play in your browser',
    introText:
      'Step into fast-paced arcade runner action with Jump Jelly Jump!, a free 3D endless runner playable directly in your browser. Steer left and right, jump over glowing neon hurdles, slam back down onto booster chevron pads, rack up close-call combos, and trigger diamond-magnet Fever Mode across four scenic zones.',
    howToPlay:
      'Guide your forward-sprinting jelly cube along suspended neon runways. Steer around tall hazard blocks, tap or press Space to vault low neon hurdles, swipe down or press S to fast-slam mid-air, and hit glowing chevron booster pads to soar across deep canyon chasms. Chaining pads, clean hurdles, and close calls triggers Fever Mode with magnetized double diamonds.',
    controls: {
      touch: 'Slide your finger horizontally to steer, quick tap anywhere to jump, and flick down mid-air to fast-slam.',
      keyboardMouse: 'Use A/D or Left/Right Arrows (or click-and-drag) to steer, Space / W / Up Arrow (or click) to jump, and S / Down Arrow to fast-slam.',
    },
    tips: [
      'Aim for the dead center of glowing chevron booster pads to earn +2 Perfect Boost diamonds and higher aerial diamond arcs.',
      'Hop over low neon hurdles with Space or a quick tap for +1 Clean Hurdle bonus, or skim closely past hazard blocks for +2 Close Call diamonds.',
      'Chain 4 boosts or obstacle clears to activate Fever Magnet Mode — nearby diamonds pull automatically to your cube for 2x payouts.',
      'Press S, Down Arrow, or swipe down mid-air to fast-slam onto tracks or booster pads for explosive shockwave bounces and clutch saves.',
    ],
    supportingPageLink: {
      href: '/games-like/3d-runner-games',
      label: 'Games Like Run 3 & Slope',
      anchorText: 'Discover Games Like Run 3, Slope and Subway Surfers: Free 3D Runners Guide',
    },
    faqs: [
      {
        question: 'How do I steer, jump, and slam the jelly cube?',
        answer:
          'Steer using A/D, Left/Right Arrows, or horizontal drag. Jump anytime over neon barriers or clutch gap lips with Space, Up Arrow, W, or a quick tap. Press S, Down Arrow, or flick down mid-air to slam straight back down.',
      },
      {
        question: 'What are booster pads, close calls, and Fever Mode?',
        answer:
          'Booster chevron pads launch you over wide canyon chasms — hitting the center gives a Perfect Boost (+2 diamonds). Skimming near hazards awards Close Call diamonds, and a 4x streak triggers Fever Mode with magnetized 2x diamonds.',
      },
      {
        question: 'What are diamonds used for in Jump Jelly Jump!?',
        answer:
          'Cyan diamonds save straight to your universal TAPPYARD wallet, unlocking 8 custom character skins (Bubblegum, Cyan Drop, Lemon Cube, Grape Candy, Emerald Mint, Rainbow Aura, Golden Comet, and Void Phantom) and powerups across site games.',
      },
      {
        question: 'Can I play Jump Jelly Jump! on mobile phones and tablets?',
        answer:
          'Yes. Jump Jelly Jump! is built with 100% mobile-first WebGL responsive touch controls for iPhone, iPad, Android, and desktop browsers without installing apps.',
      },
    ],
    about: {
      genre: '3D Endless Speed Runner',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'November 2026',
    },
  },

  'quick-tap': {
    gameId: 'quick-tap',
    gameTitle: 'Cyber Dash',
    category: 'Casual',
    canonicalUrl: 'https://tappyard.com/games/quick-tap',
    introHeading: 'A free 1-tap neon reflex game you can play online',
    introText:
      'Cyber Dash is an intense addition to the world of one tap games. Tap anywhere on your screen to fly, flutter, and maneuver through pulsing laser gates. Graze tight obstacles for bonus diamonds, trigger protective revival shields, and test your reaction speed in this free online neon flight runner.',
    howToPlay:
      'Your cyber dart flies continuously forward in a futuristic cyber tunnel. Gravity pulls your ship downward; tap anywhere or press spacebar to flap and gain upward altitude. Time each tap carefully to pass through narrow laser gate openings. Pass close to laser gate edges without crashing to trigger close-graze diamond bonuses.',
    controls: {
      touch: 'Tap anywhere on your screen to flutter and flap upward.',
      keyboardMouse: 'Click the left mouse button or press Spacebar or Up Arrow on your keyboard to flap upward.',
    },
    tips: [
      'Use short, rhythmic taps rather than rapid erratic clicks to maintain stable horizontal flight altitude.',
      'Graze close to laser gate pillars to earn +1 bonus diamond per close shave and build your score streak.',
      'Watch the tunnel background theme evolve as your cleared gate score climbs past 10, 25, and 50 gates.',
      'If you crash, spend 5 diamonds to activate a 2.5-second invulnerability shield and continue your run.',
    ],
    supportingPageLink: {
      href: '/games-like/flappy-bird',
      label: 'Games Like Flappy Bird',
      anchorText: 'Explore Games Like Flappy Bird: Free 1-Tap Neon Flight Alternative',
    },
    faqs: [
      {
        question: 'How do I play Cyber Dash?',
        answer:
          'Tap anywhere on the screen or press spacebar to give your cyber craft an upward flap. Release to allow gravity to pull it down. Guide the craft through the opening of each laser gate.',
      },
      {
        question: 'What happens when I graze a laser gate?',
        answer:
          'Passing within 18 pixels of a laser gate edge without crashing triggers a Close Graze bonus, awarding you bonus diamonds and building your streak multiplier.',
      },
      {
        question: 'Does Cyber Dash have revival shields?',
        answer:
          'Yes. After a system crash, you can spend 5 diamonds once per run to revive immediately with a 2.5-second glowing protective shield that renders you immune to lasers.',
      },
      {
        question: 'How do I beat my high score in Cyber Dash?',
        answer:
          'Maintain a centered altitude before approaching each gate, anticipate opening heights early, and keep your tap rhythm steady as the forward speed gradually accelerates.',
      },
    ],
    about: {
      genre: '1-Tap Neon Reflex Flight Runner',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'November 2026',
    },
  },

  'belt-sort': {
    gameId: 'belt-sort',
    gameTitle: 'Conveyor Sort Rush',
    category: 'Casual',
    canonicalUrl: 'https://tappyard.com/games/belt-sort',
    introHeading: 'Play Conveyor Sort Rush — Free Color Sorting Games & Goods Sort Online',
    introText:
      'Conveyor Sort Rush delivers snappy color sorting games and goods sorting puzzle action built for instant browser access across mobile thumbs and desktop keyboards. As bright geometric shapes roll toward you on a perspective factory conveyor belt, tap the matching color bin before items cross the end line. Hold out until the last 18% gold Perfect Zone to double every score, build Slow-Mo combo streaks, and climb seeded Daily sorting challenges with zero downloads.',
    howToPlay:
      'If you enjoy fast sorting games online, organization games, and shape sorting games without cluttered timers in Endless mode, Conveyor Sort Rush starts cleanly with three bins: Blue Circle, Green Square, and Red Triangle. Sort the front-most piece inside the glowing gold Perfect Zone for x2 points, build consecutive streaks up to x5 plus a +50 Slow-Mo bonus every 10 sorts, unlock the fourth Purple Diamond bin at 25 sorts, and hit 60 sorts to unlock Gold Wildcards (match any bin, x2 points) and Ice Freeze crystals (3-second belt freeze). Compare Endless survival against the 60-second Daily Run.',
    controls: {
      touch:
        'Tap any colored bin box directly with your thumb to dispatch the front item into it. Tap Freeze (left) or Slow-Mo (right) when charged.',
      keyboardMouse:
        'Click bins directly or press keys 1 / 2 / 3 / 4, A / S / D / F, or Left / Down / Right arrows. Press Q for Freeze, Space or E for Slow-Mo, P to Pause, and M to Mute.',
    },
    tips: [
      'Sort inside the gold Perfect Zone (last 18% of the belt) during slow and medium waves to double every sort and climb color sorting rankings.',
      'Reach a x10 streak as early as possible to bank +50 bonus points and keep an emergency Slow-Mo charge ready.',
      'Save Freeze crystals for intense fast goods sorting waves when a heart is low—spike waves are always followed by a breather gap.',
      'Keep your eyes locked on the front piece and prepare your finger for the 4th Purple Diamond bin slide-in at 25 sorts.',
    ],
    supportingPageLink: {
      href: '/games-like/conveyor-sort',
      label: 'More Sorting & Organizing Games',
      anchorText: 'Explore Free Browser Color Sorting & Goods Sorting Games on TAPPYARD',
    },
    faqs: [
      {
        question: 'How is Conveyor Sort Rush different from water sort or ball sort puzzle games?',
        answer:
          'While static ball sort puzzles take minutes per tube, Conveyor Sort Rush turns color sorting and goods sorting into a snappy reflex arcade flow with x2 Perfect Zone timing, Slow-Mo chains, and Ice Freeze power-ups.',
      },
      {
        question: 'How does the Daily Run work in this color sorting game?',
        answer:
          'Daily Run lasts 60 seconds or until 3 hearts are lost, using a seeded conveyor sequence identical for all players on that calendar date plus a shareable color emoji scorecard.',
      },
      {
        question: 'What unlocks at 25 and 60 sorts?',
        answer:
          'At 25 sorts, the fourth Purple Diamond bin slides onto the track. At 60 sorts, golden Wildcard stars (any bin, x2 points) and Ice Freeze crystals appear on the belt.',
      },
      {
        question: 'Do I earn TAPPYARD Diamonds playing Conveyor Sort Rush?',
        answer:
          'Yes! You earn 1 unified TAPPYARD diamond per 25 points scored plus a +5 diamond bonus when setting a new Daily Best (capped at 50 diamonds per run).',
      },
    ],
    about: {
      genre: 'Color Sorting Games & Goods Sorting Puzzle',
      platform: 'Web browser (Mobile, Tablet, Desktop)',
      price: 'Free (No In-App Purchases)',
      developer: 'TAPPYARD',
      lastUpdated: 'December 2026',
    },
  },
};
