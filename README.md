# Super Class Bros

A hidden multiplayer game that runs on top of a fake Canvas LMS dashboard. The course cards, to-do items and buttons are the platforms. Everything runs in the browser, so it works on GitHub Pages with no server of our own.

## Play

1. Open the site.
2. Click the star inside the **A** of **UCAS** (top right), or press the backtick key (`` ` ``).
3. A small bar appears in the bottom-left corner. Press the backtick again, or click **×**, to leave.

Share a room by adding it to the link: `https://YOUR-SITE/?room=MYROOM`

## The menu

The bar shows your name, whether you are IT, your tag count, the connection dot and how many players are in the room.

- **⋯** opens the menu. At the top it shows which server and game type you are in (each game type has its own color), and the **Party** and **Lobby** buttons. Below that:
  - this server's own buttons: **Levels** and **Grind** in the Platformer, or the practice bot options in Tag, its variants and Overdue;
  - **Restart** (**Respawn** outside the Platformer), **Style** (name, color and skins), **Keys** (change the controls) and **Chat**. A small dot on **Style** shows when you have earned a new skin.
- **Lobby** lists every server by name (like UCAS-1) with who is in it. Inside each server there is a colored tag for every game type, with how many are playing it. **Click a tag to join that game type on that server.** So a server is one thing, not six: friends on the same name can play different game types and still see each other in the Lobby. **Add a server** takes just a name and opens it in the game type you are in.
- **Party** (see "Party" below) lets you stay with one player.
- **Levels** (Platformer only) lists the levels with your best times and the campaign total.
- **Chat** is for Tag, its variants and Overdue. The Platformer has no chat.
- With accounts set up (see "Accounts"), the menu also shows **Sign in with Google**.
- **–** hides the whole menu. Click the **▴ Menu** tab, or press `H`, to bring it back.
- **×** leaves the game.

## Server types

| Type | What it is |
|---|---|
| **Tag** | One player is IT and passes it on by touching someone. |
| **Infection**, **Freeze Tag**, **Hot Potato** | Tag variants (see below). Every round a random player (or bot) starts as IT. |
| **Overdue** | A team game on the same page: a red floor rises, grab dots to push it down (see below). Nobody is IT. |
| **Platformer** | Run through the levels to the flag and beat your best time (see below). |

A server is a name (UCAS-1). Each game type on it is its own room: players only see and chat with the others in the same game type. Use **Lobby** to see who is playing what, and to join a game type by clicking its tag. Tag colors: Tag yellow, Infection green, Freeze Tag sky blue, Hot Potato orange, Overdue red, Platformer purple.

### Party: stay with one player
Open **Party** in the menu and click **Follow** next to a player. From then on you go where they go: when they change level, server or game type, you are taken there too. It is made for showing a friend something while you talk, and knowing where they are.
- While you follow, **the level is theirs to pick**: your Levels buttons, `[` `]` and the Lobby tags tell you to stop following first, and finishing a level does not move you on (it just restarts it, until they move).
- **Wait for both of us to finish a level** (a box in the Party menu, remembered by the browser). On: the player you follow stays on a level after finishing it, with a note, until you have finished it too; then they move on and you go with them. Off: they move on when they like and you are dragged along, finished or not.
- The Party menu lists everyone online with their game type and level, and tells you who is following you. If the player you follow goes quiet for about 20 seconds, you stop following.
- Following uses the lobby messages, so both of you need to be in the game. Levels only travel between built-in levels: if they are on a map of their own, you are told so.

### Who is on which level
In the Platformer, the **Levels** box shows how many players are on this server's Platformer, and a purple "2 here" tag on each level that has players on it (hover it for their names).

### Practice bots

- **Bot: ON/OFF** turns the practice bots on or off. They switch off by themselves when a real player joins.
- **Bots: Easy / Normal / Hard / Mixed** sets how good they are. Easy bots are slower, react late and never hook or dash. Hard bots react quickly and use everything. Mixed gives different bots different levels.
- **Bot: Normal / Always IT** (plain Tag only): Always IT makes the bots chase you forever, so you can practice running. After a bot tags you it freezes for half a second, so you get a head start and a "TAGGED!" message.
- Plain Tag has 1 bot. The tag variants and Overdue have 2. The dev panel can change the number (up to 8).

## Controls

| Action | Keys |
|---|---|
| Move | `A` `D` or arrow keys |
| Jump (double jump, wall jump) | `W`, `Up` or `Space` |
| Dive in mid-air / drop through a ledge | `S` or `Down` |
| Grapple hook (locks onto the nearest card) | `E`, `Q` or `/` |
| Grapple straight up | `F` or `.` |
| Dash (hold a direction to dash that way) | `Shift`, `C` or `M` (0.25s cooldown in Tag, 0.1s in the Platformer) |
| Restart (the level in the Platformer, your position elsewhere) | `R` |
| Hide / show the menu | `H` |
| Platformer: slide | Hold `S` while running on the ground |
| Platformer: slide again (stacking) | `S` once more, between 0.25s and 0.8s into a slide |
| Platformer: slide climb | Slide into a wall |
| Platformer: rope slingshot | Dash while hooked |
| Platformer: flip dimension | `Enter` |
| Platformer: next / previous level | `]` / `[` |
| Platformer: reset this level's best time | `G` twice within 3 seconds |
| Game on / off | `` ` `` |

Every control above except `H`, `[` `]`, `G` and the backtick can be changed in the **Keys** menu: click a key to remove it, or **+** to add another (up to 4 per control, each control needs at least one). Giving a key that is already used to another control moves it there. Your keys are saved in this browser. The hint line in the menu shows your current keys.

While hooked, left and right pump the swing, `W` reels the rope in, `S` lets it out, and jumping releases it.

Scrolling the page changes your map, and other players' maps are not affected.

## Browser zoom and window size

The game world is always about 1440 units wide, whatever the window size or browser zoom. Everyone runs at the same speed relative to the screen, so tagging works between players with different zoom levels or monitors. Very small windows are clamped so the runner doesn't shrink to nothing.

## Developer mode

Developer mode is only for accounts you mark as developers. In Firebase console > Firestore, open (or add) the document `grants/<your user id>` (the user id is under Authentication > Users) and add a field `dev` (number) set to `1`. Then sign in and add `?dev=1` to the link once (for example `http://localhost:8000/?dev=1`). The link choice is remembered by the browser, and `?dev=0` turns it off. Signing out turns developer mode off.

It adds a **Developer** box to the menu (`⋯`) with:

- **Hitboxes**, **Stats**, **Fly**, **Infinite jumps** and **Click to teleport**.
- **Bots**: add or remove practice bots (0 to 8).
- **Slow motion**: run the game slower, handy for checking a jump or a slide.
- **Auto-save my ghost when I beat the dev time**: see "Dev ghosts and medals" below.

It also adds an **Editor** button next to **Levels** in the Platformer, for the level editor. Every server type works without it. Without a `dev` grant, `?dev=1` does nothing. The check runs in the browser, so someone who edits the game code in their own browser could still turn the tools on for themselves. They only get local tools, though: the database rules still protect everyone's data.

## The Platformer

The Platformer does not use the page. It plays on its own level, drawn on the screen: a fixed 1440 x 810 world that is scaled to fit your window, so browser zoom and window size don't change the map. Run to the flag (or through all the flags, in order).

- **Every level start and every respawn counts down 2, 1, GO.** You can't move and the clock doesn't run until GO.
- Every attempt and every level starts in dimension A.
- Movement: double jump, wall jump, grapple, 8-way dash (hold a direction when you dash, 0.1s cooldown, **3 dashes after leaving the ground**), slide and slide stacking, slide climb, rope slingshot, spring pads, speed boosts, and `Enter` to flip dimensions on levels that have them.

### Movement details

| Move | How it works |
|---|---|
| **8-way dash** | Hold a direction (including up or down) when you dash. Dashing cancels a swing. |
| **Spring pads** | Golden pads with a dark zigzag. Landing on one bounces you. |
| **Slide** | Hold `S` while running on the floor or a card. Sliding makes you 7 tall instead of 18, so you can slide under low gaps (anything at least 7 tall). |
| **3 dashes** | After you leave the ground you have 3 dashes; pips above your head show what is left once you use one. They all come back when you stand on the floor, a ledge or a card, touch the side of a card, bounce on a spring, touch any flag, or grab a coin. No-wall-jump cards never refill them, and neither do the level's edges, boosts or the grapple. The rope slingshot uses a dash too. The 0.1s cooldown still applies. |
| **Slide stacking** | A slide lasts 0.8s. After 0.25s, press `S` again before it ends and you slide again with more speed (each chained slide keeps 1.25x your speed and adds 130, and every stack raises the speed limit). It stacks up to 6 times, to at most 3.4x the run speed. On the Penguin level, stacking with perfect timing crosses in about 2.05s. If you jump out of a stacked slide you keep the speed, and it fades gradually. |
| **Slide climb** | Slide into a wall and you run up it. The faster your slide, the faster and higher you climb: about 155 high from a plain slide, 345 at 700 speed and 665 at 1000 (a full stack). Each fresh press of `S` while climbing adds a little climb speed (+20, up to 950); holding it does nothing more, and it never fast-falls you off. Run out of wall and you hop over the top, keeping your upward speed. Every wall works, including no-wall-jump cards and the level's edges. Jump to wall-jump off (on a no-wall-jump card you let go with a normal jump instead), hold away from the wall to let go, or dash or grapple out of it. |
| **Rope slingshot** | Dash while hooked to snap the rope. You fly on the way you were swinging with 1.2x your swing speed, plus 150, plus a bonus for a long rope (up to 200), plus a little lift. It caps at 1600. Release just past the bottom of a swing for distance, or near the top for height; on the way down it throws you at the ground. Hanging still, it flings you forward and up. It uses the dash cooldown. Only in the Platformer: in Tag a dash still cancels the rope. |
| **Dimensions** | `Enter` flips which half of the level is solid. Things in the other dimension are ghosted. Dimension A cards and ledges are light blue with "/" stripes, dimension B dark violet with "\" stripes, so they can be told apart by pattern as well as colour. |
| **Phase exits** | A card can have a phase exit (Left, Right, Up or Down, shown as an arrow on it). Phasing into it by flipping dimension, or it appearing on you, always pushes you out of that side, even straight through the whole card: Up puts you on top, Down underneath. If there is no room on that side (for example Down on a card standing on the floor), the normal push happens. Cards without one work as before. |
| **Dash drains** | Purple zones with crossed-out dash arrows. They are not solid. While you are inside one you have no dashes (and a rope slingshot needs a dash, so none of that either). Get them back as usual once you are out: land, touch a wall, a flag or a coin. |
| **Phase dash** (maps that turn it on) | Flip during a dash, or just before it. The rest of the dash goes through every card, ledge and spring. Where it ends, you are pushed out of whatever you are in, like phasing into a card (phase exits count). On a map with dimensions it flips them too. |
| **Hook zip** (maps that turn it on) | Flip while hooked. You teleport to the hook point (just next to it, on your side of the rope) and keep your swing speed. The rope lets go, and the dimension does not flip. |
| **Flag types** | Red pennants are checkpoints, taken in order (numbered when there are several): the next one glows yellow, later ones are grey and done ones green. Purple ★ pennants are finish flags: once every checkpoint is done (or if there are none), touching any one of them wins. Blue square flags are trigger flags with a key number: touching one makes every object with the same key appear (it turns green once used). Flags have the same soft gradient as the cards. Touching any flag refills your dashes. |
| **No-wall-jump cards** | Cards with an orange top with **dark vertical bars**, an orange border and tint (no text). You can't wall slide or wall jump on them, and they don't refill your dashes, but they are still solid. A card in one dimension shows its dimension stripes in a thin band under the top. |
| **Speed boosts** | Orange zones with moving arrows. You pass through them. Each boost has a speed. When you enter one, and every 0.1 seconds while you stay in it, your speed in its direction is raised to the boost's speed if it is lower. If you are already faster that way, nothing happens. Speed across it is kept, so a long up boost works like a lift. The grapple cannot be used to get through one: you can't fire a hook from inside a boost that pushes you away from the hook ("Jammed"), and a rope that is pulled tight against such a push snaps. A boost that pushes you towards the hook (a lift under a hook above you) keeps working with the rope. Boosts themselves are not affected. After you leave, the extra speed fades out like after a stacked slide. |
| **Grappling the edges** | The top edge of the level can be hooked, like a card. The side walls can't. The hook still prefers what it hits in front of you, and a card along the top edge covers it (a no-grapple card there blocks it). |
| **No-grapple cards** | Cards with a yellow top with **dark dots**, a yellow border and tint. The hook ignores them and goes for something else (another card, a ledge or the top of the screen). They are still solid. A card that is both fades smoothly from bars (orange) into dots (yellow). Normal cards have a sage top. |
| **Gravity blocks** | Two blocks, both solid, neither green like the cards. A **flip block** is deep violet with arrows sliding **up** and a solid glowing border: **touch it on any side and gravity flips for you**, so you fall up. A **restore block** is deep teal with arrows sliding **down** and a dashed border: touch it on any side and gravity goes back to normal. Gravity also goes back when you touch any normal block (another card, a ledge, a spring) or the floor, and a reminder at the top says so while it is flipped. While it is flipped you are drawn upside down and everything works like it does the right way up: you can walk on the underside of blocks (the top of the level is the ground then), jump away from them, wall jump, slide, dash, hook, reel the rope, slingshot and ride boosts. **The controls turn with you**: the jump key and "up" mean away from your feet, the way you jump, so dashing "up" or firing the hook straight up goes away from the block you stand on (down on the screen), and "down" goes towards it. Hook zip and phase dash work the same way. Gravity is the right way up at the start of every attempt. Ghosts are not drawn flipped, and a Practice checkpoint keeps your gravity. |
| **Portals** | Glowing rings, each pair in its own colour (cyan, orange, pink, yellow, blue, red) and with its own **shape in the middle** (circle, triangle, square, diamond, plus, cross), so the two ends of a pair match by shape too. They are not solid. **Walk into one and you come out of the other portal with the same link number, with your speed.** You can't go straight back: step out of the one you came out of first. A portal with no partner does nothing, and a rope lets go when you go through. |

### Best times and the campaign

- Your best time on each level is saved in the browser, with a ghost of that run that races you next time. A slower run doesn't replace it. Ghosts start where you stood when GO showed, then move (older ghosts, recorded before this, are given that start point too).
- **Levels** in the menu shows every level with its best time. Click **Play** to go to one, or **↺** to forget that level's time (it asks first). Pressing `G` twice within 3 seconds does the same for the level you are on.
- **Campaign total** is the sum of your best times on all 5 levels. It shows once every level has a time; until then the Levels screen says how many you have finished.
- Times are saved per layout. If a level's file changes (a card moved, a flag added), it counts as a new level with no time. Changing it back brings the old time back. Renaming it or changing its texts does not reset it.
- Times are per browser. Clearing the site's data deletes them.

### Hiding ghosts, exporting and importing times

In the Levels box, **Dev**, **Mine** and **Rivals** (on/off) hide or show the Dev ghost, your own best-run ghost and your rivals' ghosts (nothing is deleted).

- **Import rival** (everyone): pick a times file from a friend, or a single ghost file, and their runs race you as ghosts, labeled with their name and time. The Levels list shows the fastest rival on each level ("vs Ryan 0.99s"). Your own times, ghosts, medals and skins are never changed by it. Up to 5 rivals are kept in the browser. Importing the same rival again replaces their old runs, and clicking a rival's name under the buttons stops racing them. A rival is named after the player saved in the file, or else the file name.
- **Export times** (everyone): downloads every best time with its ghost as `super-class-bros-times-<your name>.json`, with your name inside, so whoever imports it sees who they are racing.
- **Restore times** (developer mode): loads a times file or a ghost file as your own times, keeping whichever time is faster. Use it to get back times lost from a browser.

### Dev ghosts and medals

The `dev-ghosts` folder holds the developer's best run on each level, one file per level, listed in `dev-ghosts/1-index.json`. A file only counts for the exact layout it was recorded on, so after you change a map its old dev ghost is ignored.

**Only some worlds have dev times.** In `maps/worlds.json`, a world with `"devTimes": true` (Tutorial and Bot) has the Dev ghost and medals. Every other world (`"devTimes": false`, or no setting, which is what a new folder gets) has neither, even if a ghost file matches one of its maps, and **Auto-save** never saves a dev ghost there. Only these worlds count for the Gold Medalist and Dev Ghost skins.

- **Medals**: a level with a dev ghost has medal times based on the dev time: 🥉 Bronze (1.7x), 🥈 Silver (1.35x), 🥇 Gold (1.15x), and ★ Dev for beating it. The HUD and the Levels list show the medal you have and the next one to aim for.
- **The Dev ghost and the dev time stay hidden until you beat the Gold time.** Then a gold Dev ghost races you alongside your own Best ghost, until you beat the dev time; after that only your own ghost shows. This way the dev's times never put new players off.
- **Beating the dev time** gives you a faint yellow glow on that level (other players on the same level see it too). It lasts as long as your best is faster than the dev time.
- **Updating your dev times** (developer mode): tick **Auto-save my ghost when I beat the dev time** in the Developer box. When you beat a dev time (or finish a level that has no dev ghost yet), the run downloads as `ghost-<level name>.json` and is used straight away. Put the file in `dev-ghosts`, replacing the old one. For a level that had no dev ghost, also add the file name to `dev-ghosts/1-index.json`. Regular players never download anything.
- In developer mode you always see the Dev ghost and the dev time.
- **Medal times by hand**: a ghost file can have `"gold"`, `"silver"` and/or `"bronze"` (seconds). Those replace the automatic times (1.15x, 1.35x, 1.7x the dev time). When Gold is set by hand, the automatic Silver and Bronze are worked out from the Gold time instead (Gold x 1.35/1.15 and x 1.7/1.15), so they stay slower. All medal times are rounded **up** to the tenth of a second (1.42 s becomes 1.5 s); the dev time is not rounded. A new dev time from auto-save keeps the hand-set times.
- The `gold-times` folder holds the runs the Gold times were taken from (not used by the game, safe to leave out of the upload).
- **Console commands** (developer mode, press F12 and type in the Console, on the level you want):

| Command | What it does |
|---|---|
| `scb.run()` | Downloads your best run on this level as `run-<level>-<time>.json`, whatever its time (same format as a dev ghost file) |
| `scb.run('last')` | The same for the last run you finished |
| `scb.medals()` | Shows this level's dev time and medal times, and which ones are set by hand (and warns if they are out of order) |
| `scb.setMedal('gold')` | Makes your best time here the Gold time, and downloads the updated `ghost-<level>.json` (put it in `dev-ghosts`, replacing the old one) |
| `scb.setMedal('gold', 1.4)` | Sets Gold to 1.4 s. Works for `'silver'` and `'bronze'` too |
| `scb.setMedal('gold', null)` | Back to the automatic Gold time |



### Maps

The maps live in the `maps` folder, grouped into **worlds**: one folder per world (`tutorial`, `bot`, `warp`, `grapple`, `community` for maps made by friends). `maps/worlds.json` lists the worlds in order, and each world folder has a `1-index.json` listing its maps **in play order**. The worlds play one after another, and the Levels box shows a heading for each. The Tutorial world:

| # | Map | What it is |
|---|---|---|
| 1 | Basic | Four cards in a row, run to the flag |
| 2 | Jump | A gap you have to jump |
| 3 | Swing | A long gap with a card to grapple from |
| 4 | Swing and Swap | The same, with a wall in dimension A and a platform in dimension B |
| 5 | Penguin | One long card: a slide-stacking speed course |

- Pick a level from **Levels**, or press `]` for the next one and `[` for the previous one (also during the countdown). After the last level it wraps to the first.
- **Finishing a level moves you on to the next one** after 3 seconds. On your own map it starts that map again. Tick **Grind** (next to **Levels** in the menu) to loop the level you are on instead, to keep going for a faster time. It is remembered by the browser.
- **Practice** (shows next to **Grind** when Grind is on): tick it, then **left-click** the level to save a checkpoint. It keeps everything: where you are, your speed and facing, dashes, the hook, a slide, the clock, the flags done, the dimension, the trigger flags hit and the coins taken. Restarting (`R`, or finishing, since Grind restarts the level) puts you back there straight away, with no countdown. Click again to move it (one checkpoint at a time), **right-click** to clear it. While Practice is on, and for the rest of any run it was on in, finishing saves nothing: no best time, ghost, medal or dev ghost. Turn it off and restart to go for real times again.
- **Camera** (next to Grind, in the Platformer): **Off** shows the whole level. **1.5x** and **2x** zoom in on your runner and follow you, looking a little ahead the way you are moving, and never past the edges of the level. The time and messages at the top and the countdown stay where they are. The level editor always shows the whole level. The choice is remembered by the browser.
- **To add a map:** save it from the level editor and put the file in a world folder (for example `maps/warp`). That is all: new files are added to the end of that world, in name order. To change the order, reorder that folder's `1-index.json`. To add a world, make a new folder in `maps`. It is added after the others, named after the folder (`my-world` becomes "My World"); change the name or the order in `maps/worlds.json`. A file or folder whose name starts with `_` is left out, for drafts. New dev ghost files in `dev-ghosts` are picked up the same way.
- **How that works:** on localhost the game reads the folders itself. On GitHub, the workflow in `.github/workflows/publish.yml` runs `build-indexes.mjs` before each publish, which rebuilds the `1-index.json` files and `worlds.json`. Run `node build-indexes.mjs` yourself to update the files in your folder too.
- Editing a built-in map makes it **your own map**. It is remembered by the browser and stays in the Levels list as "Your map". Its best time is saved too, but it isn't part of the campaign. The files in `maps` are never changed by the game.
- The maps are loaded when the page opens, so they need the site to be served (GitHub Pages, or `python -m http.server`). If they can't be loaded you still get the first map, built into `engine.js`.

### Level editor

Only in developer mode. Start the Platformer, open `⋯` and click **Editor** (next to **Levels**). The game pauses and a toolbar appears.

| Tool | What it does |
|---|---|
| **Select** | Click to pick something and drag it. Drag the blue corner to resize it. Drag on empty space to select a group. |
| **Card** | Drag out a solid box, or just click for a default one. |
| **No-WJ** | A card you can't wall jump off. Any selected cards can be switched with the **No wall jump** and **No grapple** boxes, and a card can have both. |
| *(cards)* | **Phase exit**: pick Left, Right, Up or Down for the selected cards (see the Platformer movement table), or Nearest side for the normal push. |
| **Ledge** | A thin one-way platform. Drag sideways to set its width. |
| **Spring** | A bouncy pad. |
| **Boost** | Drag out a speed boost zone (or click for a 60 x 60 one). Pick its **direction** (8 ways) and **speed** (100 to 2000; running is about 295) in the boxes below. With nothing selected, the boxes set what the next boost gets. |
| **Flag** | Place a flag. Its **type** box sets what it is: **Checkpoint** (in order; the last one finishes, unless there are finish flags), **Finish** (any one wins, after the checkpoints) or **Trigger** (with a **key**, 1 to 99). With nothing selected, the boxes set what the next flag gets. |
| **Coin** | A coin. Grabbing it refills your 3 dashes, and it comes back 2.5s later. It is only taken when you are missing a dash. Coins can be any size: drag the square on the right edge of a selected coin, or type it in **Coin size** (radius 4 to 60, usually 6). The size box also sets the size of the next coin you place. |
| **Drain** | Drag out a dash drain zone: inside it, all your dashes are gone. |
| **Gravity** | Drag out a gravity flip block. Any selected cards can also be switched with the **Gravity block (flips you up)** box. |
| **Restore** | Drag out a gravity restore block (flips gravity back). Also a box on selected cards. A card is one or the other, never both. |
| **Portal** | Drag out a portal. The **Portal link** box (also shown for a selected portal) is the pair number: place two portals with the same number. After the second of a pair, the next portal gets the next number. |
| **Moves on this map** | Tick **Phase dash** or **Hook zip** (under Map name) to turn that move on for this map only. Other maps, and their times and medals, are not affected. |
| *(any object)* | **Appears on trigger key**: select cards, ledges, springs, boosts, drains or portals and give them a key. They stay hidden until a trigger flag with that key is touched. Leave it empty for "always there". |
| **Start** | Move the spawn point. |
| **Text** | Click to place a line of text, then type it in the **Text** box (up to 80 characters). **Size** sets how big it is (8 to 96). Use it for hints like "Slide here". |
| **Erase** | Click something to delete it. |

Selecting, copying and moving (Select tool):

| Do this | To |
|---|---|
| Drag on empty space | Box select: everything the box touches is selected |
| `Shift`-click (or `Ctrl`-click) | Add a thing to the selection, or remove it |
| Drag a selected thing | Move the whole selection, keeping its layout |
| Click one thing of a group | Pick just that one |
| `Ctrl+C`, `Ctrl+X` | Copy, cut (the start point is never copied) |
| `Ctrl+V` | Paste, with the top-left of the group where your pointer is. Copies keep their size and dimension, and are selected afterwards |
| `Ctrl+D` | Duplicate: copy and paste a little to the side |
| `Ctrl+A` | Select everything |
| Arrow keys | Move the selection by one snap step |
| `Delete` | Remove the selection |
| `Esc` | Deselect, and a second `Esc` leaves the editor |

The **Copy**, **Paste**, **Duplicate** and **Delete** buttons do the same. What you copy stays copied when you switch maps, so you can build one map from parts of another. The number boxes work on one selected thing; the **Dimension** picker changes everything selected at once.

Other controls: **Snap** (grid size, or Off), **Dimension** (which half of the map new or selected things belong to), number boxes for the exact `x y w h` of the selected thing, and **Play** to test the map from its spawn. Your work is remembered by the browser.

- **Save file** downloads the map as a `.json` file. **Load file** opens one.
- **Share with room** sends your map to everyone in the same Platformer room. They get it straight away unless they are editing.
- **First map** loads the first map from the `maps` folder, and **Clear everything** empties the map (they ask first).
- A map can also come from a link: `?mode=platformer&map=maps/mine.json` (any http or https address that serves the file). It becomes "Your map".

### Map file format

Everything is in design units. `(0, 0)` is the top-left corner, `y` grows downward, and the floor is at `y = 810`. Boxes use their top-left corner plus a size. Points (`spawn`, `flags`, `pickups`) are where the thing stands, so a flag at `y: 810` stands on the floor. `dim` is `"both"`, `"a"` or `"b"`.

```json
{
  "format": "super-class-bros-level",
  "version": 1,
  "name": "Basic",
  "size": [1440, 810],
  "spawn": {"x":310,"y":500},
  "cards": [
    {"x":300,"y":500,"w":160,"h":120,"dim":"both"},
    {"x":470,"y":500,"w":160,"h":120,"dim":"both"},
    {"x":640,"y":500,"w":160,"h":120,"dim":"both"},
    {"x":810,"y":500,"w":160,"h":120,"dim":"both"}
  ],
  "ledges": [],
  "springs": [],
  "boosts": [],
  "flags": [
    {"x":960,"y":500}
  ],
  "pickups": [],
  "drains": [],
  "portals": [],
  "texts": [
    {"x":320,"y":440,"text":"Run to the flag!","size":24}
  ]
}
```

`cards` are solid, `ledges` can be jumped up through, `springs` bounce you. `drains` are dash drain boxes and `portals` are portals (each with a `"link"`, 1 to 99; two with the same number are a pair). A card with `"grav":true` is a gravity flip block, and one with `"gravBack":true` a restore block. A coin can have an `"r"` (its radius, 4 to 60; left out when it is the usual 6). Phase blockers were removed: an old map with `"blockers"` still loads, without them (use a card's phase exit instead). Maps without these can leave the lists out. `"moves"` lists the extra moves the map turns on: `"phaseDash"`, `"hookZip"` or both. It is left out when there are none. A flag can have `"type":"any"` (finish flag) or `"type":"trigger"` with a `"key"` (1 to 99); plain checkpoints have no type. Cards, ledges, springs, boosts, blockers and drains can have a `"key"`: they are hidden until a trigger flag with that key is touched. `boosts` are speed boost zones: a box plus `dir` (degrees: 0 right, 90 up, 180 left, 270 down, or the diagonals in between) and `power`, the speed it brings you up to (100 to 2000; running is about 295). Maps without boosts can leave the list out. A card with `"phaseExit"` (`"left"`, `"right"`, `"up"` or `"down"`) always pushes you out that side when you phase into it. A card with `"noWallJump":true` can't be wall jumped, and one with `"noGrapple":true` can't be hooked. A card can have both. The fields are left out on normal cards. `texts` are drawn on the level and don't collide: `x`/`y` is the left end of the line, `size` is 8 to 96, and `text` is up to 80 characters. Ledges are always 12 tall and springs 14 tall. A map holds up to 200 of each kind. Anything loaded from a file, a link or another player is checked first: unknown fields are dropped, numbers are clamped into the level, and broken entries are skipped.

### Tag variants

- **Infection**: IT stays IT and everyone they touch becomes IT too. The round ends when everyone is IT. Then the bots swarm you for a few seconds, and the next round starts with a new random IT, so they either get infected by you or infect you.
- **Freeze Tag**: IT freezes people. A free runner touching a frozen one thaws them. The round ends when everyone is frozen. Frozen players thaw by themselves after 12 seconds.
- **Hot Potato**: IT has a 12 second fuse. When it runs out they are out. Pass it on by touching someone. The last one standing wins.

The two practice bots play in all of them, so you can try them alone. In Freeze Tag the free bots also rescue frozen teammates.

### Overdue

A team game on the dashboard page, with the same controls and platforms as Tag. Nobody is IT.

- After 4 seconds a red **OVERDUE** floor starts rising from the bottom of the screen. It starts slowly and speeds up the longer the round goes. **The bot difficulty sets how fast it rises:** Easy is 0.6x, Normal 1x, Hard 1.5x (Mixed counts as Normal). A change before the floor starts moving counts for that round; later it applies from the next round. Online, the host's setting is used. If it reaches your feet you are caught: you turn see-through and wait for the next round.
- Yellow **on time** dots sit on the cards, to-do items and header. Grabbing one pushes the floor back down for everyone and a new dot appears somewhere higher. There are 6 dots for one player and one fewer for each extra runner (bots count), never fewer than 2.
- The round ends when everyone is caught, and the next one starts with everyone back at the top of the screen. The score is how long the team lasted. Your best for each difficulty is saved in the browser and shown at the top of the screen.
- The two practice bots play too. They go for the nearest dot, and go higher when the floor gets close. Like in Tag, they switch off when a real player joins.
- Online, the player with the lowest id runs the floor and the dots and shares them. Everyone else follows. If that player leaves, the next one takes over. Dots are placed by the host's page layout, so on a very different window size a dot can end up somewhere odd for you.

The Platformer code is in the `PLATFORMER` section at the bottom of `engine.js`. No tagging or bot runs in that mode. Two unused experiments are still in the code (aimed grapple and dash charges); nothing in the game turns them on.

## Skins

Skins are special looks you earn, shown in **Style** under **Skins**. Each is about the size of a normal runner and looks clearly different (your color choice is replaced by the skin's own look while you wear it). Other players see the skin you wear. Locked skins show how to earn them and how far along you are.

| Skin | How to earn it |
|---|---|
| **Graduate** (cap, gown, tassel) | Finish every level (the campaign) |
| **Gold Medalist** (medal, shine) | Beat the Gold time on every level that has a dev ghost |
| **Dev Ghost** (halo, hollow eyes, glow) | Beat the dev time on every level that has a dev ghost |
| **Shadow Ninja** (headband, sword) | Stay un-tagged ("not IT") for 30 s in a row against hard bots, with no other players in the room. The bots must all be set to Hard (not Mixed) |
| **Alarm Clock** (clock head, bells) | Be alive for a minute in Overdue (on any difficulty) |
| **Crispy** (singed, smoking) | Get blown up by the fuse in Hot Potato |
| **Medic** (nurse cap, red cross) | Unfreeze 10 runners in Freeze Tag (running total) |
| **Zombie** (green, stitched, red eye) | Infect 10 runners in Infection (running total) |
| **Architect** (hard hat, blueprint) | Secret. Make a map: **Save file** in the level editor, with at least one card and a flag (the editor is developer mode only, so only map makers get it) |
| **Bolt** (robot, antenna, scanner visor) | Finish every map in the Bot world |
| **Rift** (purple, glitching copies, portal ring) | Finish every map in the Warp world |
| **Spider** (black, legs, red hourglass) | Finish every map in the Grapple world |
| **Party Pal** (pink, party hat, confetti) | Finish every map in the Community world |
| **Comet** (blue, fiery tail, spinning star) | Slingshot off a rope at 1000 or more speed (Platformer) |
| **Prodigy** (purple, gold crown, gem) | Get a Gold time (or better) on your first finish of a level |
| **Anchor** (navy sailor, white anchor) | Get a Gold time (or better) without dashing once (the rope slingshot counts as a dash) |
| **Short Stack** (pancakes on the head) | Chain 4 slide stacks in a row, which is the top slide speed |
| **Devil** (the Dev Ghost as a devil) | Secret. Beat every time in `dev-ghosts/best_times.json` |

- What you have earned and the counters (unfrozen, infected, your best streaks) are saved in the browser, and with an account they follow you: skins from every device are added together and counters keep the larger value.
- If the list of levels or the dev times change later, skins you already earned stay yours.
- In developer mode every skin can be tried ("Dev preview") without earning it.
- **Secret skins** (Architect and Devil) are not listed in the Style menu, and give no hint, until you have them, so nobody feels cheated by a skin they cannot get. Developer mode cannot preview them either. The racing Dev ghost wears the Devil.
- **The Devil challenge** reads `dev-ghosts/best_times.json` (a file from **Export times**). You must beat (not tie) every time in it whose map is still in a world with the same layout. A map changed since the file was exported drops out of the challenge until you export again. Without the file, the Devil cannot be earned. A world skin needs at least one map in its world.
- To add a skin, add one entry to `SKINS` in `skins.js` (its colors, what it adds on top, and how to earn it) and give it a rule in the SKINS AND UNLOCKS section of `engine.js`.

## Accounts (optional)

With accounts, a player signs in with Google and their **best times, ghosts, skins, name, color and keys** follow them to any device (home and school). Without them the game works exactly as before, with everything saved in the browser. Accounts are off until you fill in `firebase-config.js`.

**What it does**
- The menu gets an account line with **Sign in with Google**. Until someone clicks it, nothing from Google is loaded.
- Times are always saved in the browser first, then copied to the account. When a device signs in, its times and the account's are merged and **the faster time always wins**, so nothing is lost and a slower run never overwrites a faster one.
- Name, color, keys and the skin being worn use the most recent change. A new best is sent right away (only if the account does not already have a faster one); settings and newly earned skins a moment after they change.
- Skins and counters are added together across devices: a skin earned anywhere stays earned, and counters keep the larger value.
- **Sign out** asks whether to also remove the saved times and skins from this device (the account keeps them). Do that on shared computers. If a different account signs in on a device that holds someone else's times and skins, it asks whether to add them to the new account or throw them away.
- **Delete** removes the account and everything stored online for it (the times on this device stay).
- Forgetting a level's time (the arrow in Levels, or `G G`) also removes it from the account.

**What is stored.** In your Firebase project: Firebase keeps the Google sign-in (name and email, visible to you in the console). The game's database only holds the player's id, best times with their ghosts, earned skins and counters, name, color, worn skin and keys. The game never stores or shows anyone's email. If players are under 13, check with the school before turning accounts on: Google sign-in collects an email address.

**Setup (about 10 minutes, free tier)**
1. Go to [console.firebase.google.com](https://console.firebase.google.com), **Add project** (you can turn Analytics off).
2. **Build > Authentication > Get started > Sign-in method > Google > Enable**, pick a support email, save.
3. **Authentication > Settings > Authorized domains > Add domain**: add `YOUR-USERNAME.github.io` (`localhost` is already there).
4. **Build > Firestore Database > Create database** (production mode, any location).
5. **Firestore > Rules**: paste the contents of `firestore.rules` and **Publish** (do this again whenever `firestore.rules` changes, for example when skins were added). These rules let each signed-in player read and write only their own data, and only data in the shape the game writes.
6. **Project settings (gear) > General > Your apps > Web (`</>`)**: register an app, then copy the `firebaseConfig` values into `firebase-config.js` (replace `null`). These values are public by design.
7. Upload `cloud.js` and `firebase-config.js` with the other files. Reload the site: the account line appears in the menu.

**Granting a skin.** A skin can be given to one account without being earned. In Firestore, add a collection `grants`, with a document whose id is the account's user id (find it under Authentication > Users) and a field `skins` (an array) such as `["devil"]`. The rules let a player read only their own grant and let nobody write grants from the game, so only you, in the Firebase console, can give one. After signing in, the skin shows in that account's Style menu. This works for any skin, so it can also be a prize for someone.

**Good to know**
- A signed-in player's page load reads their saved records once (one read per level time). The free tier allows 50,000 reads a day.
- Times come from the player's own browser, so a determined player could fake one. That only affects their own account; there is no public leaderboard.
- Signing in uses a pop-up window, so pop-up blockers can stop it (the game says so).

## Files

| File | What is in it |
|---|---|
| `index.html` | The page and the game menus |
| `style.css` | Styles |
| `engine.js` | Game rules: config, physics, collision, grapple, Tag and variants, Overdue, bots, Platformer levels, best times and the level editor, drawing, dev tools |
| `online.js` | Networking and player snapshots |
| `skins.js` | The skins: how each one looks and how it is earned |
| `cloud.js` | Accounts: Google sign-in, the online database and the syncing (only loads Firebase once someone signs in) |
| `firebase-config.js` | Your Firebase project settings. Leave `null` to keep accounts off |
| `firestore.rules` | The database rules to paste into the Firebase console (not used by the site itself) |
| `app.js` | Menus (including the Levels screen, the Lobby and the Keys menu), chat, keyboard and key bindings, the fake dashboard, start/stop, the editor toolbar |
| `maps/` | `worlds.json`, and one folder per world with its maps (`.json`) and a `1-index.json` that lists them in play order |
| `dev-ghosts/` | The dev ghost files and `1-index.json`, which lists them (see "Dev ghosts and medals") |
| `build-indexes.mjs` | Rebuilds `maps/worlds.json` and every `1-index.json` from what is in the folders |
| `.github/workflows/publish.yml` | Publishes the site on every push, after running `build-indexes.mjs` |

The old version with Fight mode (and its own follow camera, for the page) is saved in `fight-version/`, for anyone who wants to build on it. It is a full copy of the site: put its files together in one folder to run it.

## Tweaking

| What | Where |
|---|---|
| Dash cooldowns, jump, gravity, grapple range | `DEFAULTS` at the top of `engine.js` |
| How good Easy / Normal / Hard bots are | `AI_LEVELS` at the top of `engine.js` |
| Hot Potato fuse, Freeze Tag auto-thaw | `POTATO_FUSE`, `FROZEN_AUTO_THAW` in `engine.js` |
| Solid cards or one-way cards (Tag) | `SOLID_CARDS` in `engine.js` |
| Slide speed, duration and stacking | `SLIDE` in `engine.js` |
| The map order | each world's `1-index.json`, and `maps/worlds.json` for the worlds |
| Medal times (how much slower than the dev time) | `MEDALS` in `engine.js` |
| Slide stacking strength | `SLIDE_STACK_MUL`, `SLIDE_STACK_ADD`, `SLIDE_CAP_STEP`, `SLIDE_CAP_MAX` in `DEFAULTS` |
| Dashes after leaving the ground, coin respawn time | `DASH_LIMIT` (3), `COIN_RESPAWN` (2.5s) in `engine.js` |
| Sliding hitbox height | `SLIDE_H` (7) in `engine.js` |
| Slide stacking timing | `SLIDE.COOLDOWN` (0.25s) and `SLIDE.DURATION` (0.8s) in `engine.js` |
| Slide climb height and speed | `CLIMB` in `engine.js` |
| Rope slingshot strength | `SLING` in `engine.js` |
| Platformer countdown length | `COUNTDOWN` in `engine.js` |
| How long the bot freezes after tagging you | `BOT_PAUSE` in `engine.js` |
| Overdue: grace period, how far a dot pushes the floor, how fast it rises, the speed at each difficulty | `OVERDUE_GRACE`, `OVERDUE_PUSH`, `overdueSpeed`, `OVERDUE_SPEED` in `engine.js` |
| Space between course cards | `gap-[44px]` on the `course-grid` section in `index.html` |

## Run it on your computer

Browsers block the scripts if you double-click `index.html`, so serve the folder instead. In a terminal inside the project folder:

```
python -m http.server 8000
```

Then open `http://localhost:8000`. If you don't have Python, run `npx serve` instead.

## Put it on GitHub Pages

1. Make sure the folder holds only the files above plus the `maps` and `dev-ghosts` folders. **No screenshots, schedules, photos or anything personal.** Everything uploaded to a public repo is public, and deleting it later doesn't reliably take it back.
2. On GitHub, click **New repository**. Name it, choose **Public**, and leave "Add a README" unticked.
3. On the empty repo page, click **uploading an existing file**.
4. Drag in the individual files and the `maps` and `dev-ghosts` folders (not the folder that holds everything), then click **Commit changes**. Open the `maps` folder in the repo afterwards and check the map files are there.
5. Add the publish workflow: click **Add file → Create new file**, type `.github/workflows/publish.yml` as the name, paste in the contents of that file from your folder, and commit. (Folders starting with a dot can be skipped by drag and drop, so this is the reliable way.)
6. Go to **Settings → Pages**. Under **Build and deployment**, set Source to **GitHub Actions**. Every push now publishes the site, with the map lists rebuilt from the folders. The **Actions** tab shows each run.
7. Wait 1 to 2 minutes. The link appears at the top of that page: `https://YOUR-USERNAME.github.io/REPO-NAME/`.
8. Open the link, press Ctrl+Shift+R, and test with two devices in the same room.

To update the site, open a file in the repo, click the pencil icon, edit it and commit. Or use **Add file → Upload files** to replace files. Pages refreshes in about a minute.

## Troubleshooting

- **Page looks unstyled:** your browser or an extension is blocking `cdn.tailwindcss.com`. Allow it.
- **Menu dot stays amber and nobody shows up:** the free public relay servers may be down or blocked by the network. Many school networks block them. Try a different network, or a phone hotspot.
- **Console says a connection to a broker was interrupted:** harmless if the dot turns green. The game tries the next server by itself.
- **Nothing happens when opened from a file:** serve it as described above, or use the Pages link.
- **Old behavior after an update:** hard refresh with Ctrl+Shift+R.

## Credits

Inspired by the Canvas LMS dashboard. Built with Tailwind CSS (CDN), MQTT.js and PeerJS for networking.
