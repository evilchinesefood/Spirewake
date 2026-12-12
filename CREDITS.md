# Twin Spire • Foundry audio credits

Each row identifies one playable cue. Source IDs point to the exact recordings and terms below.
Created elements include original text performances rendered with Kokoro, synthesized percussion,
resonant metal, turbine noise, discharge sweeps, room impulses and processing. No commercial game audio was used.

## Announcer

The same [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) lead runs through all calls.
The model weights use [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).
Nine calls layer in VoiceBosch's [WARLORD](https://opengameart.org/content/warlord-video-game-announcer)
performances with timing, filtering, compression, saturation and reverb changes.
The adapted recordings and the assembled `public/announcer.mp3` are released under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Retain the credit and use
the same license when distributing adaptations of these recordings.

| ID | Words | Trigger | Origin |
| --- | --- | --- | --- |
| `three` | Three! | 3 seconds to start | Created |
| `two` | Two! | 2 seconds to start | Created |
| `one` | One! | 1 second to start | Created |
| `start` | Start! | Match start | Sourced + created • S47 |
| `blood` | First blood! | First elimination of the round | Sourced + created • S48 |
| `headshot` | Headshot! | Lethal precision hit | Sourced + created • S49 |
| `doubleKill` | Double kill! | Two quick eliminations | Sourced + created • S50 |
| `tripleKill` | Triple kill! | Three quick eliminations | Sourced + created • S51 |
| `quadKill` | Quad kill! | Four quick eliminations | Created |
| `pentaKill` | Penta kill! | Five quick eliminations | Created |
| `annihilation` | Annihilation! | Six or more quick eliminations | Sourced + created • S52 |
| `spree` | Killing spree! | Five eliminations in one life | Created |
| `rampage` | Rampage! | Ten eliminations in one life | Sourced + created • S53 |
| `dominating` | Dominating! | Fifteen eliminations in one life | Sourced + created • S54 |
| `unstoppable` | Unstoppable! | Twenty eliminations, then every five | Sourced + created • S55 |
| `ourTaken` | Your flag taken! | Other team steals your flag | Created |
| `theirTaken` | Enemy flag taken! | Your team steals a flag | Created |
| `ourDropped` | Your flag dropped! | Your flag falls | Created |
| `theirDropped` | Enemy flag dropped! | Enemy flag falls | Created |
| `ourReturned` | Your flag returned! | Your flag returns to base | Created |
| `theirReturned` | Enemy flag returned! | Enemy flag returns to base | Created |
| `ourCaptured` | Your flag captured! | Enemy scores | Created |
| `theirCaptured` | Enemy flag captured! | Your team scores | Created |
| `lead` | You take the lead! | Your team pulls ahead | Created |
| `behind` | They take the lead! | Opponents pull ahead | Created |
| `minute` | One minute left! | 60 seconds remaining | Created |
| `thirty` | Thirty seconds! | 30 seconds remaining | Created |
| `ten` | Ten seconds! | 10 seconds remaining | Created |
| `overtime` | Sudden death! | Tied when time expires | Created |
| `win` | Victory! | Your team wins | Created |
| `loss` | Defeat! | Opposing team wins | Created |

## Combat, movement and interface

All effects in `public/sounds.mp3` are new edits. Recordings have been cut, retimed,
filtered, layered with original synthesis, compressed and given new room reflections.
Keep the Michel Baradari credit for the CC BY 3.0 explosion layers.

| ID | Use | Origin | Sources |
| --- | --- | --- | --- |
| `beam` | Shock Rifle discharge | Sourced + created | S01, S02, S03 |
| `orb` | Shock orb launch | Sourced + created | S04, S05 |
| `sniper` | Sniper Rifle crack and bolt | Sourced + created | S06, S07, S08, S09 |
| `rocket` | Rocket ignition | Sourced + created | S06, S10, S02 |
| `salvo` | Three staggered rocket ignitions | Sourced + created | S06, S06, S11, S12 |
| `blast` | Rocket detonation and debris | Sourced + created | S11, S06, S13, S14 |
| `orbBlast` | Shock orb impact | Sourced + created | S06, S15, S14 |
| `combo` | Shock combo implosion | Sourced + created | S16, S11, S17 |
| `ricochet` | Sniper impact and spall | Sourced + created | S18, S07, S08 |
| `arc` | Shock beam strike | Sourced + created | S13, S19 |
| `jump` | Boot push and exertion | Sourced + created | S20, S21, S18 |
| `double` | Midair booster | Sourced + created | S10, S22, S05 |
| `dash` | Suit air brake | Sourced + created | S23, S24, S08 |
| `jet` | Jetpack turbine loop | Sourced + created | S25, S26, S10 |
| `jetOff` | Jetpack purge | Sourced + created | S05, S27 |
| `hook` | Grapple launch, chain and winch | Sourced + created | S13, S28, S29, S18 |
| `bounce` | Wall rebound | Sourced + created | S30, S14, S31 |
| `land` | Landing suspension | Sourced + created | S32, S33, S08 |
| `step0` | Metal boot 1 | Sourced + created | S34, S02 |
| `step1` | Metal boot 2 | Sourced + created | S35, S02 |
| `step2` | Metal boot 3 | Sourced + created | S36, S02 |
| `step3` | Metal boot 4 | Sourced + created | S37, S02 |
| `weapon` | Weapon clamp release | Sourced + created | S17, S03, S38 |
| `health` | Health injector | Sourced + created | S39, S40, S13 |
| `spawn` | Suit reconstruction | Sourced + created | S41, S39, S14 |
| `resupply` | Pickup pad reactivation | Sourced + created | S42, S18 |
| `hit` | Armor hit and pain | Sourced + created | S43 (6.89–7.41 s), S08, S18 |
| `hurt` | Heavy wound | Sourced + created | S44, S02, S13 |
| `hurtOther` | Opponent hit | Sourced + created | S45, S08 |
| `eliminated` | Fatal impact, dying breath and suit collapse | Sourced + created | S43 (0.44–1.96 s), S46, S09 |
| `confirm` | Hit marker | Sourced + created | S13, S02 |
| `frag` | Elimination confirmation | Sourced + created | S14, S18, S05 |
| `flag` | Flag relay | Sourced + created | S07, S39 |
| `score` | Capture bell | Sourced + created | S14, S14, S17 |
| `switch` | Sound check and equipment latch | Sourced + created | S13, S08 |

## Recording index

Source links lead to the original download page or the exact file in a pinned mirror.
Each archive name follows its author. For archived recordings the hash identifies the extracted file.

| ID | Source file | Author and source | License |
| --- | --- | --- | --- |
| S01 | `laser_large_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/laser_large_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S02 | `thud2.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S03 | `clink1_0.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S04 | `force_field_000.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/force_field_000.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S05 | `door_close_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/door_close_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S06 | `explodemini.wav` | [Michel Baradari • apollo-music.de](https://opengameart.org/content/2-high-quality-explosions) • explosions.7z | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| S07 | `bing1.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S08 | `thud3.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S09 | `door_close_000.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/door_close_000.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S10 | `thruster_fire_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/thruster_fire_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S11 | `explode.wav` | [Michel Baradari • apollo-music.de](https://opengameart.org/content/2-high-quality-explosions) • explosions.7z | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| S12 | `space_engine_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S13 | `clink3.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S14 | `bong1.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S15 | `laser_retro_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/laser_retro_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S16 | `force_field_004.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/force_field_004.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S17 | `door_close_001.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/door_close_001.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S18 | `clink2.wav` | [Brian MacIntosh](https://opengameart.org/content/metal-impact-sounds) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S19 | `computer_noise_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/computer_noise_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S20 | `metal_steps_07.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S21 | `slightscream-04.flac` | [qubodup](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) • slightscreams.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S22 | `slightscream-10.flac` | [qubodup](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) • slightscreams.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S23 | `space_engine_small_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_small_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S24 | `thruster_fire_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/thruster_fire_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S25 | `space_engine_large_000.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_large_000.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S26 | `space_engine_low_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_low_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S27 | `space_engine_small_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_small_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S28 | `door_open_001.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/door_open_001.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S29 | `engine_circular_004.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/engine_circular_004.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S30 | `metal_steps_16.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S31 | `slightscream-05.flac` | [qubodup](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) • slightscreams.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S32 | `metal_steps_21.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S33 | `metal_steps_04.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S34 | `metal_steps_01.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S35 | `metal_steps_06.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S36 | `metal_steps_12.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S37 | `metal_steps_19.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S38 | `computer_noise_000.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/computer_noise_000.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S39 | `door_open_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/door_open_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S40 | `force_field_003.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/force_field_003.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S41 | `space_engine_002.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/space_engine_002.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S42 | `computer_noise_001.ogg` | [Kenney • Sci-Fi Sounds](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/addons/kenney%20sci-fi%20sounds/computer_noise_001.ogg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S43 | `death pain grunts.wav` | [TheBardOfBlasphemy](https://opengameart.org/content/grunts-male-death-and-pain) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S44 | `slightscream-09.flac` | [qubodup](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) • slightscreams.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S45 | `slightscream-07.flac` | [qubodup](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) • slightscreams.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S46 | `metal_steps_22.wav` | [Thimras](https://opengameart.org/content/metal-footsteps-on-concrete) • metal_steps_48k24b.7z | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| S47 | `01._start.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S48 | `08._first_blood.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S49 | `09._headshot.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S50 | `03._double_kill.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S51 | `04._triple_kill.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S52 | `24._annihilation.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S53 | `02._rampage.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S54 | `05._dominating.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| S55 | `06._unstoppable.wav` | [VoiceBosch • WARLORD](https://opengameart.org/content/warlord-video-game-announcer) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

## Build inputs

Start with an empty directory `$ROOT` outside the checkout. Install NumPy, SciPy, FFmpeg and `kokoro-onnx==0.6.1`.
Download the linked OpenGameArt files under `$ROOT/raw/<page-slug>/`, unpack the 7z archives in place,
and preserve the percent-encoded filename for `death%20pain%20grunts.wav`. Check out the
[Kenney mirror](https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/tree/c094967fe930c57ddb376f67c75f8aa0296690b7/) as `$ROOT/scifi`.
Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [ONNX v1.0 release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
as `$ROOT/kokoro.onnx` and `$ROOT/voices.bin`. Run `python3 tools/voice.py "$ROOT"` and then
`python3 tools/soundbank.py "$ROOT"` from the repository. The game needs only the two MP3s and cue sheet.

## SHA-256 of source files

```
e5e0b6ccc4d5720c8174a3e5b7cc6f9be3057352a89cbb2e99a00efc6fe5cc11  S01
5fb5c1b37a95cb6716d0bb529a0b9fe1ae9f3e2228b8f30c5c3dcbb1b570a3af  S02
0d439cd2b1f36f501b94c39661e39f91d160affe25c79f77dff7a2cd0ed7eadd  S03
c2916f2a062c8ddd1aca2826d134fe90847037db31342726ffb0f9097afe339c  S04
01c7d15e90ae1b218812597d04c20e3df872367ebf22cd99d66dddd5fdb542a4  S05
59eac39b32c9a89dfe9f18a3477b7ad6ca780e757e0aa1d92688beb46db1803a  S06
d14941ce27e6b409e0cd941eaad7201d613070a4c3eb9c3627fec4cf3ae686e4  S07
3aa636679ffdc9602d27655ca59a7c7342ae137b68e54c61aad0fb3c414506ca  S08
c9134651ebbd7c016f90393aee495ff8120bd343bb7569b689a7506987ebd6c2  S09
5f7731c30196d73777d62eec7cb36a28bf63852e70244057b7625b888e71a3a8  S10
ea324b675203a509e1c5adf0c4acc94ab407684b30d9d4191507a2d4f72aea9a  S11
e100065a0c2ddc2c4aa301fe5b002e251fb31a07bad674a51183964a6b6a0e6a  S12
dd07516e51e9092efc36d13668de7d29d096955a437894cedeb5064933e2650f  S13
a6558d186f2843aefa212d567963b0ad79a6f78614bcf650f519620fc1549a6d  S14
4442b847419f5f203ef8ba16f19957124884da176c843d68d48a22e9cd022796  S15
05609bb296cbc287ae95ac8924c89809d69c89d7bb357cc6a117ec1b1ef65e09  S16
2153e83ff9880c78f9539aa5dcce80fc9e3b39c6fa0f8dec9325ec6d7ea2c9d5  S17
ecbf5a221f2aff32376b8584eea875d0b7d9963d22f6c16e237f5e7b63f51dc2  S18
5b1b73bbe6e6ad1b1d39422f640f1bbee3376e8e18916f9305b04b9d143f5cf3  S19
9f283f49b55d0c648916bd8e216538215facf95937e87e66a50016c9cfdc8293  S20
63e100536d4821d6b7c13593c8e74732d47ac39dce1ce7078371f19dda5c392e  S21
27a55ecc5d6927d4ae338876e9f63675dd3caf439ff0f4b9e7b89004e4a748d2  S22
3d7da67ca2d24ca2abd1e257556d74ff28cf152402968c2035d6f1ea92517f25  S23
04f558ca5abf30788e49ed4370289dfd7e38c7f054d2ea35c2a013210374f1e5  S24
885aeda16116b715be5e8fd03d0d77959761015e1ca5823fd3b53d4fd965107f  S25
3b1adf8645a40c35fcad25eee224c82c9836dc443102a9af5586eb22cbedabcc  S26
78f6c1f0a46e3693f56ed6922bd23e5af9a4093aac9b653c1ce9ee7b33081c29  S27
8c204ca94eb722d3af95f29221f4551938ca3c217fda32c14dabe2cf6a9c782b  S28
ce286b2d637b0d71c230f0f12bc95c1d2a8cf0419aa13e66fcdde1f9096acae7  S29
551a5a10aac3f14ad09495a9f3d16c3057903076074ebf972356b86c8ab882a7  S30
0659fb515b329319cf4f76055a752aeb0e88fb91872814455155492f18808a99  S31
c1fd532da501c0cf36ab823ea0442f2b0c9f04461d9a16833b37c53c829f7d70  S32
2c073ad3c562aeed7d16b604200a2a91b8bcc4eadaf294e9c3e219e0e7a5eb8c  S33
5ff917bbdcb6277aac9639e1692d91002b08c607dfd59973a4f9562294e91336  S34
7ba8e86f10be3b90c249c81f4320d4fa7de77750fee111942ae34f62e3416192  S35
cfbcec15123cee332bfa26670dfed1b88ef132d2130aacbf5d2b485db5505a37  S36
7d2a4102c34ca280b1022f0d181e86ec991929c47f6e3d98a0bbf553777e35b3  S37
1527944e16eb14b48ee03fe3e7ce6aae94262833a4e1f83928d451a7414fe4e1  S38
84473b70b0b2f69bd325fffee5790f030ff6597d178efddc7e4c201933a6c6c1  S39
15e3fe971ffd3415e5ab641d3a4d043fb31f6712b0956315b524ba29c3889cda  S40
5a1b1cc6d335944dd9ef94578b6bad939195d3020f61780c19425d2f6b3583db  S41
29b4842f6d8c0ba2b0cb00bfaff3b852b492bb43197a82e697917aacbe106757  S42
3f00fba827f20ff9ccea1bc07d2c21ab8d3a36e81b48a6005cf8459f02779586  S43
5bcf2acd79e11da4250bda1b49362e2771b91d4cc575f047fa3562f88300a4e5  S44
4386642c49cb7e93342eb6a55294f59fe1a7a425292eb3a1e54ed6bb2f421776  S45
0aa40fab54621da8f05a0f4533efc39060f70c929e06262995452d22b1a01303  S46
e01b662fb2ab2ea1675b7f76e9f7da5651b9cf770f12c2c90bd6f8e3a0e8dc08  S47
cfaf6773b0eba0acc4b938a51643356642c858da4dc17ea5fecca7f439519208  S48
09208ebb796b45789d786850c540a42e8441c2f4709a8658aa8ea2a36c141b58  S49
fb7980a0f9fd30cba28b9a9eccb4b29bd0c24bff3a0fbe046669afa65d237364  S50
c5711c079b2509bccc4b3689bcd18812054219c7d16fcea4ffc86a32670e3164  S51
1cb72e2baa5448552a2803c1bfc0f912889f3680cbc623204109b527904b60de  S52
1b573716d55af90f387a8f005553e8f6b37f7b4e639fbefca0064f314b2a9493  S53
e363af384e62c1bedf589d748f0d121f31b7d8dad8f8b2128a203c65a070a85f  S54
f17096eceabc41d429d1f3d879872cb87619f776e8585ac60834b0407d11d00c  S55
7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5  kokoro.onnx
bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d  voices.bin
```
