// ENGINE: how the game plays. Nothing in here touches the menus or the network.
// Sections: config, state, effects, physics, grapple, tag rules (+ variants), practice bot, drawing,
// dev tools, and the platformer lab (experimental movement and game ideas, dev mode only).

/** Filled in by app.js so the engine can reach the menus and the network without importing them. */
import { SKIN_BY_ID, skinGeometry } from './skins.js';
export const bridge = { send() {}, pushState() {}, toast() {}, updateHud() {}, respawn() {}, mapChanged() {}, saveGhost() {}, recordChanged() {}, unlocked() {}, progressChanged() {}, grantsChanged() {}, devChanged() {}, levelFinished() {} };

// ===========================================================================
// CONFIG
// ===========================================================================

/** Values you can tune live from the dev panel. DEFAULTS never changes; T is what the game reads. */
export const DEFAULTS = {
    GRAVITY: 1220,
    GROUND_ACCEL: 2900,
    AIR_ACCEL: 2100,
    MAX_VX: 295,
    GROUND_FRICTION: 0.80,
    AIR_DRAG: 0.96,
    JUMP_VEL: -530,
    DOUBLE_JUMP_VEL: -475,
    WALL_JUMP_VX: 340,
    WALL_JUMP_VY: -515,
    DASH_SPEED: 640,
    DASH_COOLDOWN: 0.25,      // Tag (and its variants)
    DASH_COOLDOWN_PF: 0.1,    // Platformer
    MAX_GRAPPLE_DIST: 410,
    SLIDE_STACK_MUL: 1.25,    // Platformer slide stacking: a chained slide keeps this much of your speed...
    SLIDE_STACK_ADD: 130,     // ...and adds this much
    SLIDE_CAP_STEP: 0.5,      // every stack raises the speed limit by this many run speeds
    SLIDE_CAP_MAX: 3.4,       // the most (in run speeds) stacking can reach
};
export const T = { ...DEFAULTS };

export const COYOTE_TIME_MAX = 0.12;
export const JUMP_BUFFER_MAX = 0.13;
export const WALL_SLIDE_MAX_VY = 105;
export const DASH_DURATION = 0.14;
export const FAST_FALL_SPEED = 780;
export const SWING_PUMP_FORCE = 880;
export const SWING_DAMPING = 0.996;
export const STEP_TOLERANCE = 7;   // px a runner may sink into a surface and still be lifted on top of it
export const SOLID_CARDS = true;   // false = course cards are one-way ledges
export const TAG_FREEZE = 0.65;    // seconds nobody can be tagged after a tag
export const BOT_PAUSE = 0.5;      // "Always IT" practice: the bot stands still this long after tagging you
export const POTATO_FUSE = 12;         // Hot Potato: seconds the IT player holds the potato
export const FROZEN_AUTO_THAW = 12;    // Freeze Tag: seconds before a frozen player thaws by themselves
export const ROUND_PAUSE = 3;      // seconds the round banner shows before the next round
export const SWARM_EXTRA = 5;      // Infection: bots keep swarming the player this long into the next round
export const MAX_BOTS = 8;
const STAND_H = 18;
const SLIDE_H = 7; // a sliding runner is this tall (standing: 18)

/** Server types. Tag, Infection, Freeze Tag and Hot Potato share the IT rules below. Overdue plays on the same page
 *  with the same bots but has no IT (see OVERDUE). The Platformer has its own levels. */
export const MODES = {
    tag:        { label: 'Tag', color: '#facc15' },        // color: the game type's tag in the Lobby and the menu
    infection:  { label: 'Infection', color: '#22c55e' },
    freeze:     { label: 'Freeze Tag', color: '#38bdf8' },
    potato:     { label: 'Hot Potato', color: '#f97316' },
    overdue:    { label: 'Overdue', color: '#f43f5e' },
    platformer: { label: 'Platformer', color: '#a78bfa' },
};
export const TAG_MODES = ['tag', 'infection', 'freeze', 'potato'];

/** Bot difficulty. speed scales run speed; reaction is how often the bot updates where it thinks you are
 *  (seconds, bigger = more out of date); grapple / dash / jump are the chance it uses that move when it could. */
export const AI_LEVELS = {
    easy:   { label: 'Easy',   speed: 0.62, reaction: 0.45, grapple: 0,   dash: 0,   jump: 0.55 },
    normal: { label: 'Normal', speed: 0.82, reaction: 0.22, grapple: 0.6, dash: 0.5, jump: 0.85 },
    hard:   { label: 'Hard',   speed: 1,    reaction: 0.05, grapple: 1,   dash: 1,   jump: 1 },
};

export const PALETTES = [
    { body: '#2563eb', scarf: '#60a5fa', hat: '#1d4ed8', name: 'Cobalt' },
    { body: '#e11d48', scarf: '#fb7185', hat: '#be123c', name: 'Crimson' },
    { body: '#059669', scarf: '#34d399', hat: '#047857', name: 'Emerald' },
    { body: '#7c3aed', scarf: '#a78bfa', hat: '#6d28d9', name: 'Violet' },
    { body: '#d97706', scarf: '#fbbf24', hat: '#b45309', name: 'Amber' },
    { body: '#0891b2', scarf: '#22d3ee', hat: '#0e7490', name: 'Cyan' },
    { body: '#db2777', scarf: '#f472b6', hat: '#be185d', name: 'Magenta' },
    { body: '#4f46e5', scarf: '#818cf8', hat: '#4338ca', name: 'Indigo' },
    { body: '#16a34a', scarf: '#86efac', hat: '#15803d', name: 'Lime' },
    { body: '#ea580c', scarf: '#fdba74', hat: '#c2410c', name: 'Tangerine' },
];

// Developer mode: only for an account the project owner marked with "dev": 1 (its document in the grants collection, see
// firestore.rules). It turns on once that account has signed in, if the link asked for it: ?dev=1 once (it is remembered),
// ?dev=0 turns it off again. Nobody else gets it, whatever the link says.
const params = new URLSearchParams(location.search);
const devStore = {
    get() { try { return localStorage.getItem('scb-dev'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('scb-dev', v); } catch (e) {} },
};
const devParam = params.get('dev');
if (devParam !== null) devStore.set(devParam === '0' ? '' : '1');
const WANTS_DEV = devParam !== null ? devParam !== '0' : !!devStore.get();
export let DEV = false;
/** The signed-in account is (or, after signing out, is no longer) a developer account. */
export function setDevAccount(on) {
    const next = WANTS_DEV && !!on;
    if (next === DEV) return;
    DEV = next;
    if (!DEV) { // back to a normal player: every dev switch off, and no dev-preview skin
        Object.assign(G.dev, { hitboxes: false, stats: false, fly: false, infJumps: false, teleport: false, timeScale: 1 });
        applyDevFlags();
        if (G.skin && !canWearSkin(G.skin)) setSkin('');
    }
    bridge.devChanged(DEV);
    bridge.mapChanged();
}

// ===========================================================================
// SHARED STATE
// ===========================================================================
export const $ = (id) => document.getElementById(id);
export const canvas = $('ui-tag-canvas');
export let ctx = canvas.getContext('2d'); // (a skin preview borrows it for a moment, see drawSkinPreview)
export const keys = {};

/**
 * The game world ("design space"). It is always ~1440 units wide whatever the window size or browser
 * zoom, so every player runs at the same speed relative to the screen. Page elements are converted
 * into this space when the map is scanned, and the canvas is drawn scaled back up.
 */
export const view = { w: 1440, h: 800, s: 1, ox: 0, oy: 0 }; // ox/oy: where the world starts on screen (letterbox)
const REF_W = 1440;
export const LEVEL_W = 1440;  // the Platformer's fixed world size
export const LEVEL_H = 810;
const MIN_SCALE = 0.7;
const MAX_SCALE = 2.2;

export function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const cleanRoom = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'UCAS-1';
export const cleanMode = (v) => (MODES[v] ? v : 'tag');

const playerId = `guest-${crypto.randomUUID().slice(0, 8)}`;

export const G = {
    active: false,
    mode: cleanMode(params.get('mode')),
    room: cleanRoom(params.get('room')),
    playerId,
    paletteIndex: hashString(playerId) % PALETTES.length,
    name: '',
    botEnabled: true,
    botManual: false,
    botAlwaysIt: false, // Tag practice: the bots are permanently IT and you only run
    botCount: null,     // null = default for the mode (1 in Tag, 2 in the variants); the dev panel can change it
    botLevel: 'normal', // 'easy' | 'normal' | 'hard' | 'mixed'
    swarm: 0,           // Infection: seconds left of the bots rushing the player
    platforms: [],      // one-way ledges
    solids: [],         // fully solid boxes (course cards)
    remotes: new Map(),
    particles: [],
    afterimages: [],
    texts: [],
    tagFreeze: 0,
    clock: 0,           // game time in seconds (only runs while playing, follows dev slow-motion)
    round: { timer: 0, text: '' }, // tag variants: banner + countdown between rounds
    skin: '',           // the skin you wear (see SKINS AND UNLOCKS)
    safeFor: 0,         // seconds you have stayed un-tagged against hard bots (for the Shadow Ninja skin)
    fps: 60,
    dev: { hitboxes: false, stats: false, fly: false, infJumps: false, teleport: false, timeScale: 1 },
};

export const roomKey = () => `${G.mode}-${G.room}`.toLowerCase();
export const palette = () => PALETTES[G.paletteIndex % PALETTES.length];
export const playerName = () => G.name.trim() || `${palette().name} Runner`;
export const isTag = () => TAG_MODES.includes(G.mode);
export const isPlatformer = () => G.mode === 'platformer';
export const isOverdue = () => G.mode === 'overdue';

export function makeRunner(id, over = {}) {
    return {
        id, x: 0, y: 0, w: 14, h: STAND_H, vx: 0, vy: 0,
        grounded: false, coyoteTimer: 0, jumpBufferTimer: 0, wallSide: 0, jumpsLeft: 2,
        dropThroughTimer: 0, fastFalling: false, facing: 1,
        bodyColor: '#2563eb', scarfColor: '#60a5fa', hatColor: '#1d4ed8',
        label: 'Runner',
        isIt: false, itChangedAt: 0, itSince: 0, tagsScored: 0,
        frozen: false, frozenAt: 0, out: false, ghost: false, skin: '',
        walkCycle: 0, dashTimer: 0, dashCooldown: 0, dashDir: 1, dashX: 1, dashY: null, dashCharges: 1, pauseTimer: 0,
        sliding: false, slideTime: 0, slideAge: 0, slideStack: 0, prevDown: false, speedScale: 1,
        climbTime: 0, climbVy: 0, climbDir: 0, airDashes: 3, phasing: false, phaseBuffer: 0, gravFlip: false, portalLock: 0,
        fly: false, infJumps: false,
        grapple: { active: false, ax: 0, ay: 0, length: 0, limit: 0 },
        ...over,
    };
}

const pal = palette();
export const local = makeRunner(playerId, {
    x: 240, y: 80, isIt: isTag(), itChangedAt: Date.now(),
    bodyColor: pal.body, scarfColor: pal.scarf, hatColor: pal.hat,
});

const BOT_COLORS = [
    ['#e11d48', '#fb7185', '#be123c'], ['#0891b2', '#22d3ee', '#0e7490'], ['#16a34a', '#86efac', '#15803d'], ['#d97706', '#fbbf24', '#b45309'],
    ['#7c3aed', '#a78bfa', '#6d28d9'], ['#db2777', '#f472b6', '#be185d'], ['#4f46e5', '#818cf8', '#4338ca'], ['#ea580c', '#fdba74', '#c2410c'],
];
/** The practice bots. Only the first few are active (see botCountFor); each is simulated by this game alone. */
export const bots = Array.from({ length: MAX_BOTS }, (_, i) => makeRunner(i === 0 ? 'local-bot' : `local-bot-${i}`, {
    x: 680 + i * 60, y: 80, facing: -1, dashDir: -1, dashX: -1, label: `Bot ${i + 1}`,
    bodyColor: BOT_COLORS[i][0], scarfColor: BOT_COLORS[i][1], hatColor: BOT_COLORS[i][2],
    aiJumpTimer: 0, aiGrappleTimer: 0, aiHookTime: 0, aiDashTimer: 0,
    level: 'normal', speedScale: AI_LEVELS.normal.speed, seen: { x: 0, y: 0, w: 14, h: 18 }, seenTimer: 0, seenWho: null,
}));
export const bot = bots[0];
export const botCountFor = () => clamp(G.botCount ?? (G.mode === 'tag' ? 1 : 2), 0, MAX_BOTS);
export const activeBots = () => ((isTag() || isOverdue()) && G.botEnabled ? bots.slice(0, botCountFor()) : []);
export const botActive = () => activeBots().length > 0;

/** Give each bot its level. 'mixed' cycles Normal, Hard, Easy across the bots. */
export function setBotLevel(level) {
    G.botLevel = level;
    bots.forEach((b, i) => {
        b.level = level === 'mixed' ? ['normal', 'hard', 'easy'][i % 3] : level;
        b.speedScale = AI_LEVELS[b.level].speed;
    });
}

/**
 * Platformer settings. Omnidash, spring pads, slide and slide stacking, dimensions and moving on to the next
 * level are always on (there are no switches any more). The rest are experiments that are not offered in the menus.
 */
export const PF = {
    grappleMode: 'auto',   // 'auto' = lock onto the nearest card | 'aimed' = pick a target (keyboard friendly)
    dashMode: 'cooldown',  // 'cooldown' (0.1s in the Platformer) | 'charges' (one dash, refilled by landing, touching a wall or hooking)
    dash8: true,           // dash in the direction you are holding, including up and down
    springs: true,         // spring pads in the level bounce you
    slide: true,           // hold S while running to slide
    slideStack: true,      // click S again after the cooldown, before the slide ends: a faster slide
    dimensions: true,      // Tab flips which half of the level is solid (cards, ledges and springs have a dimension)
    dim: 0,
    game: 'race',          // 'sandbox' | 'race' (run through the flags, race your ghost)
    nextMap: true,         // finishing a built-in map moves you on to the next one
    grind: (() => { try { return localStorage.getItem('scb-grind') === '1'; } catch (e) { return false; } })(), // Grind: finishing restarts the same level
    countdown: 0,          // seconds left of the 2, 1, GO before a level starts
    aim: { cands: [], target: null, index: 0, manualUntil: 0, mx: 0, my: 0, mouseAt: 0 },
    pickups: [],
    boosts: [],            // the speed boosts in play (this dimension)
    drains: [],            // dash drains in play (this dimension)
    portals: [],           // portals in play (this dimension)
    hasGrav: false,        // is a gravity block in play?
    mirror: null,          // the world flipped top to bottom, built when gravity is flipped (see withMirror)
    advanceHold: '',       // Party: '' | 'follow' (you stay with another player: no moving on by yourself) | 'wait' (finished, waiting for them)
    partyNote: '',         // the line shown when you are done and waiting
    phaseExits: false,     // does any card in play have a phase exit?
    triggered: new Set(),  // trigger flag keys hit this attempt: objects with that key have appeared
    coinsTaken: new Map(), // coin id -> seconds until it comes back
    race: { flags: [], next: 0, t: 0, done: false, doneAt: 0, best: null, ghost: [], rec: [], recT: 0, ghostRunner: null, sig: '', doneKey: '' },
};
const pfOn = () => isPlatformer();

/** Match the design space to the window. Call on load, on every resize / zoom change, and when the mode changes.
 *  Tag and its variants fit the page. The Platformer is a fixed LEVEL_W x LEVEL_H world, scaled to fit and centered. */
export function resizeView() {
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (isPlatformer()) {
        view.w = LEVEL_W;
        view.h = LEVEL_H;
        view.s = Math.min(W / LEVEL_W, H / LEVEL_H);
        view.ox = (W - LEVEL_W * view.s) / 2;
        view.oy = (H - LEVEL_H * view.s) / 2;
    } else {
        view.s = clamp(W / REF_W, MIN_SCALE, MAX_SCALE);
        view.w = W / view.s;
        view.h = H / view.s;
        view.ox = 0;
        view.oy = 0;
    }
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
}

/** Screen pixels to design space (through the follow camera, when it is zoomed in). */
export function toDesign(clientX, clientY) {
    const x = (clientX - view.ox) / view.s, y = (clientY - view.oy) / view.s;
    if (!pfOn() || CAM.z === 1) return { x, y };
    return { x: CAM.x + (x - LEVEL_W / 2) / CAM.z, y: CAM.y + (y - LEVEL_H / 2) / CAM.z };
}
let camSaved = false; // the follow camera's clip is still on the canvas from the last frame
/** Clear the canvas and set the transform so drawing uses design-space units. */
export function beginFrame() {
    if (camSaved) { ctx.restore(); camSaved = false; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = window.devicePixelRatio || 1;
    const k = dpr * view.s;
    ctx.setTransform(k, 0, 0, k, view.ox * dpr, view.oy * dpr);
}

export function clearScreen() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ===========================================================================
// EFFECTS
// ===========================================================================
export function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 140;
        G.particles.push({
            x, y, color,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 40,
            size: 2 + Math.random() * 2.5,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
        });
    }
}

export const addAfterimage = (r) =>
    G.afterimages.push({ x: r.x, y: r.y, w: r.w, h: r.h, color: r.scarfColor, life: 0.16, maxLife: 0.16 });

/** Floating text that rises and fades (e.g. "TAGGED!"). */
export const popText = (x, y, text, color, life = 0.8) => G.texts.push({ x, y, text, color, life, maxLife: life });

export function drawEffects(dt) {
    for (let i = G.afterimages.length - 1; i >= 0; i--) {
        const img = G.afterimages[i];
        if ((img.life -= dt) <= 0) { G.afterimages.splice(i, 1); continue; }
        ctx.globalAlpha = (img.life / img.maxLife) * 0.45;
        ctx.fillStyle = img.color;
        ctx.beginPath();
        ctx.roundRect(img.x + 1, img.y + 3, img.w - 2, img.h - 5, 4);
        ctx.fill();
    }
    for (let i = G.particles.length - 1; i >= 0; i--) {
        const p = G.particles[i];
        if ((p.life -= dt) <= 0) { G.particles.splice(i, 1); continue; }
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = G.texts.length - 1; i >= 0; i--) {
        const t = G.texts[i];
        t.life -= dt;
        t.y -= 24 * dt;
        if (t.life <= 0) { G.texts.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, t.life * 2);
        ctx.font = '900 14px Lato, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = t.color;
        ctx.shadowColor = 'rgba(15, 23, 42, 0.9)';
        ctx.shadowBlur = 5;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
    }
}

// ===========================================================================
// PHYSICS & COLLISION
// ===========================================================================
const TOL = STEP_TOLERANCE;
const EPS = 1e-3;
const NO_INPUT = { left: false, right: false, up: false, down: false };

/** Strict AABB overlap with a tiny tolerance so flush surfaces do not count as touching. */
export const overlaps = (a, b) =>
    a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;

/** Read the world: the Platformer's level, or the page layout for Tag. Course cards are solid; the rest are one-way ledges. */
export function scanWorld() {
    if (isPlatformer()) { buildLevelWorld(); return; }
    const s = view.s;
    const box = (r, top = r.top, height = r.height) => ({ x: r.left / s, y: top / s, w: r.width / s, h: height / s });
    const platforms = [];
    const solids = [];
    document.querySelectorAll('[data-obstacle="true"]').forEach((el) => {
        if (el.offsetParent === null) return;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        (SOLID_CARDS && el.classList.contains('canvas-card') ? solids : platforms).push(box(r));
    });
    const header = document.querySelector('header');
    if (header) {
        const r = header.getBoundingClientRect();
        platforms.push(box(r, r.bottom, 4));
    }
    PF.pickups = [];
    PF.boosts = [];
    PF.drains = [];
    PF.portals = [];
    PF.hasGrav = false;
    PF.mirror = null;
    G.platforms = platforms;
    G.solids = solids;
}

function land(r, surfaceY) {
    if (r.fastFalling) {
        spawnParticles(r.x + r.w / 2, surfaceY, r.scarfColor, 14);
        r.fastFalling = false;
    }
    r.y = surfaceY - r.h;
    r.vy = 0;
    r.grounded = true;
    r.coyoteTimer = COYOTE_TIME_MAX;
    r.jumpsLeft = 2;
}

const overLedgeX = (r, p) => r.x + r.w - 2 > p.x && r.x + 2 < p.x + p.w;

/** Horizontal pass: stop against the side of a solid box. */
function resolveX(r, prevX) {
    for (const s of G.solids) {
        if (!overlaps(r, s)) continue;
        if (r.vy >= 0 && r.y + r.h - s.y <= TOL) continue; // feet barely inside the top edge: the vertical pass lands us
        if (prevX + r.w / 2 < s.x + s.w / 2) {
            r.x = s.x - r.w;
            if (r.vx > 0) r.vx = 0;
        } else {
            r.x = s.x + s.w;
            if (r.vx < 0) r.vx = 0;
        }
    }
}

/** Vertical pass: land on top of solids, bump the head underneath them. */
function resolveY(r, prevTop, prevBottom) {
    for (const s of G.solids) {
        if (!overlaps(r, s)) continue;
        if (r.vy >= 0 && prevBottom <= s.y + TOL) land(r, s.y);
        else if (r.vy < 0 && prevTop >= s.y + s.h - TOL) { r.y = s.y + s.h; r.vy = 0; }
    }
}

/** One-way ledges: only catch a runner that was above them last step and is falling. Springs launch you. */
function landOnLedges(r, prevBottom) {
    if (r.vy < 0 || r.dropThroughTimer > 0) return;
    for (const p of G.platforms) {
        if (!(overLedgeX(r, p) && prevBottom <= p.y + TOL && r.y + r.h >= p.y)) continue;
        land(r, p.y);
        if (p.spring && pfOn() && PF.springs) {
            r.vy = -830;
            r.grounded = false;
            r.jumpsLeft = 1;
            refillDashes(r);
            spawnParticles(r.x + r.w / 2, p.y, '#4ade80', 10);
        }
        return;
    }
}

/** Where a runner would end up if pushed out of solid s on that side. */
const exitBox = (r, s, side) => (side === 'up' ? { x: r.x, y: s.y - r.h, w: r.w, h: r.h }
    : side === 'down' ? { x: r.x, y: s.y + s.h, w: r.w, h: r.h }
    : side === 'left' ? { x: s.x - r.w, y: r.y, w: r.w, h: r.h } : { x: s.x + s.w, y: r.y, w: r.w, h: r.h });
/** Safety net: if a runner ends up inside a solid (phasing in by flipping dimension, a card appearing, a rope snap), push out the
 *  shortest way. */
function depenetrate(r) {
    for (const s of G.solids) {
        if (!overlaps(r, s)) continue;
        const sides = [['up', r.y + r.h - s.y], ['down', s.y + s.h - r.y], ['left', r.x + r.w - s.x], ['right', s.x + s.w - r.x]].sort((a, b) => a[1] - b[1]);
        const side = sides[0][0];
        if (side === 'up') land(r, s.y);
        else if (side === 'down') { r.y = s.y + s.h; if (r.vy < 0) r.vy = 0; }
        else if (side === 'left') { r.x = s.x - r.w; if (r.vx > 0) r.vx = 0; }
        else { r.x = s.x + s.w; if (r.vx < 0) r.vx = 0; }
    }
}
/** What is directly under the runner's feet: 'floor' | 'solid' | 'ledge' | null. */
export function supportOf(r) {
    const feet = r.y + r.h;
    if (feet >= view.h - 0.5) return 'floor';
    if (G.solids.some((s) => r.x < s.x + s.w && r.x + r.w > s.x && Math.abs(feet - s.y) < 0.75)) return 'solid';
    if (r.dropThroughTimer <= 0 && G.platforms.some((p) => overLedgeX(r, p) && Math.abs(feet - p.y) < 0.75)) return 'ledge';
    return null;
}

/** -1 / 1 if a wall (card side or screen edge) touches the left / right side, else 0. */
function detectWall(r) {
    if (r.x <= 2.5) return -1;
    if (r.x + r.w >= view.w - 2.5) return 1;
    for (const s of G.solids) {
        if (s.noWallJump || r.y + r.h <= s.y + 4 || r.y >= s.y + s.h - 4) continue; // some cards cannot be wall jumped
        if (Math.abs(r.x + r.w - s.x) <= 1.5) return 1;
        if (Math.abs(r.x - (s.x + s.w)) <= 1.5) return -1;
    }
    return 0;
}

/** Keep the runner within the rope length and remove outward velocity, preserving swing energy. */
function applyRope(r) {
    const g = r.grapple;
    const dx = r.x + r.w / 2 - g.ax;
    const dy = r.y + 5 - g.ay;
    const dist = Math.hypot(dx, dy);
    if (dist <= g.length || dist < 0.001) return;
    if (boostAgainstRope(r, g.ax, g.ay)) { // the boost wins: the rope snaps instead of holding you against it
        g.active = false;
        spawnParticles(r.x + r.w / 2, r.y + 5, '#fb923c', 8);
        return;
    }
    const nx = dx / dist;
    const ny = dy / dist;
    r.x = g.ax + nx * g.length - r.w / 2;
    r.y = g.ay + ny * g.length - 5;
    const radial = r.vx * nx + r.vy * ny;
    if (radial > 0) {
        r.vx -= radial * nx;
        r.vy -= radial * ny;
    }
}

function keepInBounds(r) {
    if (r.x < 2) { r.x = 2; if (r.vx < 0) r.vx = 0; }
    if (r.x + r.w > view.w - 2) { r.x = view.w - r.w - 2; if (r.vx > 0) r.vx = 0; }
    if (r.y < 0) { r.y = 0; if (r.vy < 0) r.vy = 0; }
    if (r.y + r.h >= view.h) land(r, view.h);
}

/** Phase exits (Platformer): you start this step inside a card (you phased into it by flipping dimension, or it appeared). A card
 *  with a phase exit pushes you out of that side, straight through it if need be. Other cards push you out the usual way. */
function phaseOut(r) {
    const inLevel = (s, sd) => { const p = exitBox(r, s, sd); return p.x >= 0 && p.x + p.w <= view.w && p.y >= 0 && p.y + p.h <= view.h; };
    for (const s of G.solids) {
        if (overlaps(r, s) && s.phaseExit && inLevel(s, s.phaseExit)) pushOut(r, s, s.phaseExit);
    }
}
function pushOut(r, s, side) {
    if (side === 'up') land(r, s.y);
    else if (side === 'down') { r.y = s.y + s.h; if (r.vy < 0) r.vy = 0; r.grounded = false; }
    else if (side === 'left') { r.x = s.x - r.w; if (r.vx > 0) r.vx = 0; }
    else { r.x = s.x + s.w; if (r.vx < 0) r.vx = 0; }
}
// --- moves a map can turn on (LEVEL.data.moves) ------------------------------------------------------------------
//   phaseDash  flip during a dash (or just before it): the rest of that dash passes through every card, ledge and spring.
//              Where it ends, you are pushed out of whatever you are in, like phasing into a card (phase exits count).
//   hookZip    flip while hooked: you teleport to the hook point (right next to it, on your side of the rope, never
//              inside the card) and keep your swing speed.
// On those maps the flip key does this as well as (phase dash) or instead of (hook zip) flipping the dimension.
export const MOVE_IDS = ['phaseDash', 'hookZip'];
const levelMove = (id) => pfOn() && LEVEL.data.moves.includes(id);
const PHASE_BUFFER = 0.12; // seconds a flip waits for a dash to start (pressing both at once still works)
function startPhase(r) {
    if (r.phasing) return;
    r.phasing = true;
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#a855f7', 12);
}
/** A phase dash in progress: move without touching anything but the edges of the level. */
function phaseStep(r, dt) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.grounded = false;
    keepInBounds(r);
    r.wallSide = 0;
    if (Math.random() < 0.6) G.afterimages.push({ x: r.x, y: r.y, w: r.w, h: r.h, color: '#a855f7', life: 0.2, maxLife: 0.2 });
}
function hookZip(r) {
    const g = r.grapple;
    const vx = r.vx, vy = r.vy;
    for (let i = 0; i < 3; i++) addAfterimage(r);
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#a855f7', 10);
    g.active = false;
    // Arrive at the hook from your side of the rope: the free spot nearest the hook, back along the rope towards you
    const tx = g.ax - r.w / 2, ty = g.ay - 5; // where the rope meets you, put at the hook
    const steps = Math.max(1, Math.ceil(Math.hypot(r.x - tx, r.y - ty) / 2));
    let px = r.x, py = r.y;
    for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const bx = clamp(tx + (r.x - tx) * f, 0, view.w - r.w), by = clamp(ty + (r.y - ty) * f, 0, view.h - r.h);
        if (!G.solids.some((s) => overlaps({ x: bx, y: by, w: r.w, h: r.h }, s))) { px = bx; py = by; break; }
    }
    r.x = px;
    r.y = py;
    r.vx = vx;
    r.vy = vy;
    r.grounded = false;
    r.fastFalling = false;
    r.jumpsLeft = Math.max(r.jumpsLeft, 1);
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#a855f7', 14);
}
/** The flip key: hook zip, phase dash and the dimension flip, as the map allows. */
export function flipAction() {
    if (!pfOn() || inCountdown()) return;
    const r = local;
    if (r.frozen) return;
    if (levelMove('hookZip') && r.grapple.active) { withMirror(r, () => hookZip(r)); return; } // (the other way up with flipped gravity)
    if (levelMove('phaseDash')) { if (r.dashTimer > 0) startPhase(r); else r.phaseBuffer = PHASE_BUFFER; }
    flipDimension();
}
/** Move in small sub-steps so fast dashes/falls cannot tunnel through thin ledges. */
function moveAndCollide(r, dt) {
    if (r.phasing && (r.dashTimer <= 0 || r.grapple.active || !pfOn())) r.phasing = false; // the dash is over: back in the world, pushed out below
    if (r.phasing) { phaseStep(r, dt); return; }
    if (pfOn() && PF.phaseExits) phaseOut(r);
    const steps = Math.min(8, Math.max(1, Math.ceil((Math.max(Math.abs(r.vx), Math.abs(r.vy)) * dt) / 6)));
    const h = dt / steps;
    r.grounded = false;
    for (let i = 0; i < steps; i++) {
        const prevX = r.x;
        const prevTop = r.y;
        const prevBottom = r.y + r.h;
        r.x += r.vx * h;
        resolveX(r, prevX);
        r.y += r.vy * h;
        resolveY(r, prevTop, prevBottom);
        landOnLedges(r, prevBottom);
        if (r.grapple.active) applyRope(r);
        depenetrate(r);
        keepInBounds(r);
    }
    // Standing still on a surface produces no landing event, so confirm support explicitly.
    if (!r.grounded && r.vy >= 0 && supportOf(r)) {
        r.grounded = true;
        r.vy = 0;
        r.coyoteTimer = COYOTE_TIME_MAX;
        r.jumpsLeft = 2;
    }
    r.wallSide = detectWall(r);
}

// --- slide (lab) -----------------------------------------------------------
const standClear = (r) => !G.solids.some((s) => overlaps({ x: r.x, y: r.y - (STAND_H - SLIDE_H), w: r.w, h: STAND_H }, s));

/** Slide tuning. A slide lasts DURATION seconds. After COOLDOWN seconds you can click S again for a faster slide. */
const SLIDE = { DURATION: 0.8, COOLDOWN: 0.25, BOOST: 160, CAP: 1.5, MAX_STACK: 6, FRICTION: 0.99 };

/** Start a slide, or (chain) start the next one from inside a slide for a bit more speed. */
function startSlide(r, chain) {
    if (!r.sliding) {
        r.sliding = true;
        r.y += STAND_H - SLIDE_H;
        r.h = SLIDE_H;
    }
    r.slideTime = SLIDE.DURATION;
    r.slideAge = 0;
    r.slideStack = chain ? Math.min(r.slideStack + 1, SLIDE.MAX_STACK) : 0;
    if (chain && r === local && pfOn() && r.slideStack >= PANCAKE_STACKS) unlockSkin('pancake');
    const cap = T.MAX_VX * Math.min(T.SLIDE_CAP_MAX, SLIDE.CAP + T.SLIDE_CAP_STEP * r.slideStack);
    const speed = chain ? Math.abs(r.vx) * T.SLIDE_STACK_MUL + T.SLIDE_STACK_ADD : Math.abs(r.vx) + SLIDE.BOOST;
    r.vx = (Math.sign(r.vx) || r.facing) * Math.min(speed, cap);
    spawnParticles(r.x + r.w / 2, r.y + r.h, chain ? '#fbbf24' : '#cbd5e1', chain ? 10 : 6);
}

/** Platformer: you get DASH_LIMIT dashes after leaving the ground. Standing on the floor, a ledge or a card, touching
 *  the side of a card, bouncing on a spring, touching a flag or grabbing a coin gives them all back. No-wall-jump
 *  cards never do (and the level's edges and boosts do not either). The 0.1 s cooldown still applies. */
export const DASH_LIMIT = 3;
export function refillDashes(r) { r.airDashes = DASH_LIMIT; }
function refillFromSurfaces(r) {
    if (r.airDashes >= DASH_LIMIT) return;
    const feet = r.y + r.h;
    let on = false;
    if (r.grounded) {
        on = feet >= view.h - 0.5
            || (r.dropThroughTimer <= 0 && G.platforms.some((p) => overLedgeX(r, p) && Math.abs(feet - p.y) < 0.75))
            || G.solids.some((s) => !s.noWallJump && r.x < s.x + s.w && r.x + r.w > s.x && Math.abs(feet - s.y) < 0.75);
    }
    if (!on) on = G.solids.some((s) => !s.noWallJump && feet > s.y + 1 && r.y < s.y + s.h - 1 && (Math.abs(r.x + r.w - s.x) <= 1.5 || Math.abs(r.x - (s.x + s.w)) <= 1.5));
    if (on) refillDashes(r);
}
/** Slide climb (Platformer): sliding into a wall runs you up it. More slide speed climbs faster and higher. It works
 *  on every wall, no-wall-jump cards included. While climbing, each press of S adds a little climb speed. */
export const CLIMB = { MIN_SPEED: 150, SPEED: 0.8, TIME_MIN: 0.2, TIME_PER_SPEED: 1 / 2500, TIME_MAX: 0.65, KEEP: 0.5, LEDGE_POP: 170, PRESS_ADD: 20, MAX_SPEED: 950 };
/** Is there a wall right against this side (dir -1 / 1)? Any card counts, no-wall-jump ones too, and the level's edges. */
function wallAt(r, dir) {
    if (dir < 0 ? r.x <= 2.5 : r.x + r.w >= view.w - 2.5) return true;
    return G.solids.some((s) => r.y + r.h > s.y + 4 && r.y < s.y + s.h - 4 && (dir > 0 ? Math.abs(r.x + r.w - s.x) <= 1.5 : Math.abs(r.x - (s.x + s.w)) <= 1.5));
}
function startClimb(r, speed, dir) {
    if (!standClear(r)) return; // no room to stand up against this wall
    endSlide(r);
    r.climbDir = dir;
    r.climbVy = speed * CLIMB.SPEED;
    r.climbTime = Math.min(CLIMB.TIME_MAX, CLIMB.TIME_MIN + speed * CLIMB.TIME_PER_SPEED);
    r.vy = -r.climbVy;
    r.grounded = false;
    r.coyoteTimer = 0;
    r.facing = dir;
    spawnParticles(r.x + (dir > 0 ? r.w : 0), r.y + r.h, '#fbbf24', 10);
}
/** Stop climbing. Off the top of the wall you get a small hop over the edge; otherwise you keep some of the climb. */
function endClimb(r, overTop = false) {
    if (r.climbTime <= 0) return;
    r.climbTime = 0;
    r.vy = Math.min(r.vy, -r.climbVy * CLIMB.KEEP);
    if (overTop) r.vx = r.climbDir * CLIMB.LEDGE_POP;
}
function endSlide(r) {
    r.sliding = false;
    r.slideStack = 0;
    r.y -= STAND_H - SLIDE_H;
    r.h = STAND_H;
}

// --- actions ---------------------------------------------------------------
/** Dash. In the dash lab, `vec` is the direction held ({x, y}) and a charge replaces the cooldown. */
function triggerDashCore(r, dir, vec = null) {
    if (r.dashTimer > 0 || r.frozen) return;
    const charges = pfOn() && PF.dashMode === 'charges';
    const limited = pfOn() && !charges; // Platformer: only DASH_LIMIT dashes until you refill
    if (limited && r.airDashes <= 0) return;
    if (charges ? r.dashCharges <= 0 : r.dashCooldown > 0) return;
    if (charges) r.dashCharges--; else r.dashCooldown = isPlatformer() ? T.DASH_COOLDOWN_PF : T.DASH_COOLDOWN;
    if (limited) r.airDashes--; // the rope slingshot counts as a dash too
    if (r === local) PF.race.dashed = true; // (the Anchor skin: Gold without dashing)
    if (r.grapple.active && pfOn()) { slingshot(r); return; } // Platformer: dashing on a rope snaps it and flings you
    r.climbTime = 0;
    r.grapple.active = false;
    r.fastFalling = false;
    const face = dir || r.facing || 1;
    let dx = face;
    let dy = null;
    if (vec && pfOn() && PF.dash8 && (vec.x || vec.y)) {
        const m = Math.hypot(vec.x, vec.y);
        dx = vec.x / m;
        dy = vec.y / m;
    }
    r.dashDir = dx ? Math.sign(dx) : face;
    r.facing = r.dashDir;
    r.dashX = dx;
    r.dashY = dy;
    r.dashTimer = DASH_DURATION;
    if (r.phaseBuffer > 0) { r.phaseBuffer = 0; startPhase(r); } // flipped just before dashing: a phase dash
    r.vx = dx * T.DASH_SPEED;
    r.vy = dy === null ? -40 : dy * T.DASH_SPEED;
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, r.scarfColor, 10);
}

/** Rope slingshot (Platformer): dash while hooked to snap the rope. You fly on the way you were swinging, with
 *  your swing speed times SLING.MUL plus a bonus for a long rope, and a little lift. Release just past the
 *  bottom of a swing for distance, near the top for height (on the way down it throws you at the ground). Swinging too slowly to go anywhere flings you the way you face, slightly up. */
export const SLING = { MUL: 1.2, ADD: 150, LIFT: 150, ROPE_BONUS: 0.6, ROPE_BONUS_MAX: 200, MIN_SPEED: 120, MAX: 1600 };
function slingshot(r) {
    const g = r.grapple;
    g.active = false;
    let speed = Math.hypot(r.vx, r.vy);
    let dx, dy;
    if (speed < SLING.MIN_SPEED) { dx = r.facing * 0.8; dy = -0.6; speed = SLING.MIN_SPEED; }
    else { dx = r.vx / speed; dy = r.vy / speed; }
    const out = Math.min(SLING.MAX, speed * SLING.MUL + SLING.ADD + Math.min(SLING.ROPE_BONUS_MAX, g.length * SLING.ROPE_BONUS));
    if (r === local && pfOn() && out >= COMET_SPEED) unlockSkin('comet');
    r.vx = dx * out;
    r.vy = dy * out - SLING.LIFT; // a little lift, like a jump release, so a flat fling does not just drop
    r.fastFalling = false;
    r.jumpsLeft = Math.max(r.jumpsLeft, 1);
    if (dx) r.facing = Math.sign(dx);
    spawnParticles(g.ax, g.ay, '#fbbf24', 8);
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#f59e0b', 14);
    for (let i = 0; i < 3; i++) addAfterimage(r);
}
function handleJumpCore(r) {
    if (r.frozen) return;
    if (r.climbTime > 0 && r.wallSide === 0) endClimb(r); // climbing a no-wall-jump card: let go, then a normal (double) jump
    // Sliding: stand up first (and carry the speed into the jump).
    if (r.sliding) {
        if (!standClear(r)) return;
        endSlide(r);
        r.vx *= 1.15;
    }
    // 1. Release from the grapple: keeps swing momentum and adds a boost.
    if (r.grapple.active) {
        r.grapple.active = false;
        r.jumpBufferTimer = 0;
        r.fastFalling = false;
        r.vy = Math.min(r.vy - 210, -450);
        r.vx *= 1.24;
        r.jumpsLeft = 1;
        spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#fbbf24', 10);
        return;
    }
    // 2. Ground / coyote-time jump
    if (r.grounded || r.coyoteTimer > 0) {
        r.vy = T.JUMP_VEL;
        r.grounded = false;
        r.coyoteTimer = 0;
        r.jumpBufferTimer = 0;
        r.fastFalling = false;
        r.jumpsLeft = 1;
        spawnParticles(r.x + r.w / 2, r.y + r.h, '#94a3b8', 6);
        return;
    }
    // 3. Wall-jump (also how you jump off a slide climb)
    if (r.wallSide !== 0) {
        r.climbTime = 0;
        r.vx = -r.wallSide * T.WALL_JUMP_VX;
        r.vy = T.WALL_JUMP_VY;
        r.facing = -r.wallSide;
        r.wallSide = 0;
        r.jumpBufferTimer = 0;
        r.fastFalling = false;
        r.jumpsLeft = 1;
        spawnParticles(r.x + (r.facing === 1 ? 0 : r.w), r.y + r.h / 2, '#cbd5e1', 8);
        return;
    }
    // 4. Double jump (unlimited with the dev "infinite jumps" switch)
    if (r.jumpsLeft > 0 || r.infJumps) {
        r.vy = T.DOUBLE_JUMP_VEL;
        if (!r.infJumps) r.jumpsLeft = 0;
        r.jumpBufferTimer = 0;
        r.fastFalling = false;
        spawnParticles(r.x + r.w / 2, r.y + r.h, r.scarfColor, 8);
    }
}

/** Mid-air S / Down: dive straight down. */
function fastFallCore(r) {
    if (r.grounded || r.grapple.active || r.vy <= -180 || r.frozen || r.climbTime > 0) return; // while climbing, S only adds climb speed
    r.fastFalling = true;
    r.vy = Math.max(r.vy, FAST_FALL_SPEED);
    spawnParticles(r.x + r.w / 2, r.y, r.scarfColor, 6);
}

/** Dev fly mode: no gravity, no collisions, move freely with the movement keys. */
function flyStep(r, dt, { left, right, up, down }) {
    const speed = T.MAX_VX * 1.6;
    r.vx = ((right ? 1 : 0) - (left ? 1 : 0)) * speed;
    r.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * speed;
    if (r.vx) r.facing = Math.sign(r.vx);
    r.x = clamp(r.x + r.vx * dt, 0, view.w - r.w);
    r.y = clamp(r.y + r.vy * dt, 0, view.h - r.h);
    r.grapple.active = false;
    r.grounded = false;
}

// --- gravity blocks and portals ------------------------------------------------------------------------------------
// A GRAVITY BLOCK is a card with "grav": true. TOUCH one (any side) and gravity flips for you: you fall up, away from it, until
// you touch a gravity RESTORE block (a card with "gravBack": true, the other way up) or any normal block (any other card,
// ledge or spring) or the floor. While it is flipped everything works like it does the right way up, only upside down: the
// physics runs in a mirror (you and the world flipped top to bottom for the step, then flipped back), so you can walk on the
// underside of gravity blocks, jump away from them, wall jump, slide, dash, hook and ride boosts. The top of the level is the
// ground then. The controls turn with you: up (the jump key) is away from your feet for the jump, a dash, the hook and the rope.
// A PORTAL is a see-through zone with a link number. Walk into one and you come out of the next portal with the same number,
// with the speed you had. You cannot go back through until you have stepped out of the one you arrived at.
let mirrored = false;
/** The world flipped top to bottom (built the first time it is needed after a scan, see scanWorld). */
function buildMirror() {
    const flip = (o) => ({ ...o, y: view.h - o.y - o.h });
    const turn = { up: 'down', down: 'up' };
    return {
        solids: G.solids.map((s) => { const m = flip(s); if (turn[s.phaseExit]) m.phaseExit = turn[s.phaseExit]; return m; }),
        platforms: G.platforms.map(flip),
        boosts: PF.boosts.map((b) => ({ ...flip(b), dir: (360 - b.dir) % 360 })),
        drains: PF.drains.map(flip),
    };
}
function mirrorRunner(r) {
    r.y = view.h - r.y - r.h;
    r.vy = -r.vy;
    if (r.dashY !== null) r.dashY = -r.dashY;
    if (r.grapple.active) r.grapple.ay = view.h - r.grapple.ay;
}
/** Run fn the right way up for a runner whose gravity is flipped (and plainly for everyone else). */
function withMirror(r, fn) {
    if (mirrored || !r.gravFlip || !pfOn()) return fn();
    const m = PF.mirror || (PF.mirror = buildMirror());
    const keep = [G.solids, G.platforms, PF.boosts, PF.drains];
    [G.solids, G.platforms, PF.boosts, PF.drains] = [m.solids, m.platforms, m.boosts, m.drains];
    mirrored = true;
    mirrorRunner(r);
    try { return fn(); } finally {
        mirrorRunner(r);
        mirrored = false;
        [G.solids, G.platforms, PF.boosts, PF.drains] = keep;
    }
}
const nearBox = (r, s, m = 1.5) => r.x < s.x + s.w + m && r.x + r.w > s.x - m && r.y < s.y + s.h + m && r.y + r.h > s.y - m;
/** Touching a normal block: any card that is not a gravity block, a ledge or a spring, or the floor. */
const touchesNormal = (r) => r.y + r.h >= view.h - 0.5 || G.solids.some((s) => !s.grav && !s.gravBack && nearBox(r, s)) || G.platforms.some((p) => nearBox(r, p));
function setGravFlip(r, on) {
    r.gravFlip = on;
    r.grounded = false;
    r.coyoteTimer = 0;
    r.fastFalling = false;
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#e879f9', 14);
    if (r === local) popText(r.x + r.w / 2, r.y - 14, on ? 'Gravity flipped' : 'Gravity back', '#f0abfc', 0.9);
}
/** After a step: touching a gravity block flips gravity, touching a restore block puts it back, and so does a normal block. A
 *  gravity block you touch wins over normal blocks you touch at the same time (a restore block wins over a flip block). */
function updateGravity(r) {
    const touched = G.solids.filter((s) => (s.grav || s.gravBack) && nearBox(r, s));
    if (touched.length) {
        if (touched.some((s) => s.gravBack)) { if (r.gravFlip) setGravFlip(r, false); }
        else if (!r.gravFlip) setGravFlip(r, true);
        return;
    }
    if (r.gravFlip && touchesNormal(r)) setGravFlip(r, false);
}
/** Walk into a portal: come out of the next one with the same link number, with your speed. */
function touchPortals(r) {
    const inside = PF.portals.filter((p) => overlaps(r, p));
    if (r.portalLock && !inside.some((p) => p.link === r.portalLock)) r.portalLock = 0; // stepped out of the one you arrived at
    if (r.portalLock || !inside.length) return;
    const from = inside[0];
    const group = PF.portals.filter((p) => p.link === from.link);
    if (group.length < 2) return; // nothing at the other end
    const to = group[(group.indexOf(from) + 1) % group.length];
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, portalColor(from.link), 12);
    r.x = clamp(to.x + to.w / 2 - r.w / 2, 0, view.w - r.w);
    r.y = clamp(to.y + to.h / 2 - r.h / 2, 0, view.h - r.h);
    r.portalLock = from.link;
    r.grapple.active = false;
    if (r.climbTime > 0) endClimb(r);
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, portalColor(to.link), 12);
    for (let i = 0; i < 2; i++) addAfterimage(r);
}
export const PORTAL_COLORS = ['#22d3ee', '#fb923c', '#f472b6', '#facc15', '#60a5fa', '#f87171']; // by link number (no green: that is the cards)
export const portalColor = (link) => PORTAL_COLORS[(Math.max(1, link) - 1) % PORTAL_COLORS.length];
/** Advance one runner by `dt` seconds. input = { left, right, up, down } booleans. */
export function stepRunner(r, dt, rawInput) {
    if (pfOn() && (r.gravFlip || PF.hasGrav)) {
        withMirror(r, () => stepRunnerCore(r, dt, rawInput));
        updateGravity(r);
    } else stepRunnerCore(r, dt, rawInput);
    if (pfOn() && PF.portals.length) touchPortals(r);
}
// The moves you start yourself run in the mirror too, so with gravity flipped every control is the other way up with you: the
// jump key and "up" (for a dash, the straight-up hook and reeling the rope in) all mean away from your feet, the way you jump.
export function handleJump(r) { return withMirror(r, () => handleJumpCore(r)); }
export function fastFall(r) { return withMirror(r, () => fastFallCore(r)); }
export function toggleGrapple(r, straightUp = false) { return withMirror(r, () => toggleGrappleCore(r, straightUp)); }
export function triggerDash(r, dir, vec = null) { return withMirror(r, () => triggerDashCore(r, dir, vec)); }
function stepRunnerCore(r, dt, rawInput) {
    // Frozen runners (Freeze Tag) cannot act at all.
    if (r.frozen) {
        r.vx = 0;
        r.dashTimer = 0;
        r.grapple.active = false;
    }
    const input = r.frozen ? NO_INPUT : rawInput;
    const { left, right, up, down } = input;
    const pressed = down && !r.prevDown; // a fresh press of S, not a held key
    r.prevDown = down;

    for (const k of ['dropThroughTimer', 'dashCooldown', 'coyoteTimer', 'jumpBufferTimer', 'phaseBuffer']) {
        if (r[k] > 0) r[k] -= dt;
    }
    if (r.fly) { flyStep(r, dt, input); return; }
    if (r.climbTime > 0 && (r.dashTimer > 0 || r.grapple.active || r.frozen || (r.climbDir > 0 ? left : right))) endClimb(r); // dash, hook or pull away

    // Drop through a one-way ledge (never through solid cards or the floor)
    if (down && r.grounded && !r.grapple.active && !r.sliding && supportOf(r) === 'ledge') {
        r.dropThroughTimer = 0.22;
        r.grounded = false;
        r.coyoteTimer = 0;
        r.y += 4;
    }

    // Slide (lab): hold S while running on the floor or a card. With stacking on, click S again after the
    // cooldown and before the slide ends to slide again with more speed.
    if (pfOn() && PF.slide) {
        const support = supportOf(r);
        const slideSurface = r.grounded && (support === 'floor' || support === 'solid');
        if (r.sliding) r.slideAge += dt;
        if (!r.sliding) {
            if (down && slideSurface && Math.abs(r.vx) > 150 && !r.grapple.active && r.dashTimer <= 0) startSlide(r, false);
        } else if (PF.slideStack && pressed && r.slideAge >= SLIDE.COOLDOWN && slideSurface && Math.abs(r.vx) > 100) {
            startSlide(r, true);
        }
        if (r.sliding) {
            r.slideTime -= dt;
            const released = !PF.slideStack && !down && r.slideAge >= SLIDE.COOLDOWN;
            if (r.slideTime <= 0 || released || !r.grounded || Math.abs(r.vx) < 60) {
                if (standClear(r)) endSlide(r); else r.slideTime = 0.05; // stay low until there is room to stand
            }
        }
    } else if (r.sliding) endSlide(r);

    // Horizontal control
    if (r.climbTime > 0) { // running up a wall after sliding into it: stay pressed against it
        r.climbTime -= dt;
        if (pressed) { // S while climbing: a little more climb speed, nothing else
            r.climbVy = Math.min(CLIMB.MAX_SPEED, r.climbVy + CLIMB.PRESS_ADD);
            spawnParticles(r.x + (r.climbDir > 0 ? r.w : 0), r.y + r.h, '#fbbf24', 4);
        }
        r.vx = r.climbDir * 60;
        r.vy = -r.climbVy;
        if (Math.random() < 0.5) spawnParticles(r.x + (r.climbDir > 0 ? r.w : 0), r.y + r.h * 0.8, '#cbd5e1', 1);
        if (r.climbTime <= 0) { r.climbTime = 0.0001; endClimb(r); }
    } else if (r.dashTimer > 0) {
        r.dashTimer -= dt;
        r.vx = r.dashX * T.DASH_SPEED;
        if (r.dashY !== null) r.vy = r.dashY * T.DASH_SPEED;
        if (r.dashTimer <= 0 && r.dashY !== null) { r.vx *= 0.55; r.vy *= 0.45; } // do not overshoot after a free-direction dash
        if (Math.random() < 0.75) addAfterimage(r);
    } else if (r.grapple.active) {
        // Pump the pendulum along its tangent
        const rx = r.x + r.w / 2 - r.grapple.ax;
        const ry = r.y + 5 - r.grapple.ay;
        const dist = Math.max(1, Math.hypot(rx, ry));
        const dir = (right ? 1 : 0) - (left ? 1 : 0);
        if (dir) {
            r.vx += dir * (ry / dist) * SWING_PUMP_FORCE * dt;
            r.vy += dir * (-rx / dist) * SWING_PUMP_FORCE * dt;
            r.facing = dir;
        }
        const damp = Math.pow(SWING_DAMPING, dt * 60);
        r.vx *= damp;
        r.vy *= damp;
    } else if (r.sliding) {
        r.vx *= Math.pow(SLIDE.FRICTION, dt * 60); // very little friction
    } else {
        const accel = (r.grounded ? T.GROUND_ACCEL : T.AIR_ACCEL) * r.speedScale;
        const maxVx = T.MAX_VX * r.speedScale;
        // Carrying extra speed from stacked slides: running does not add to it, and it fades out gradually
        // instead of snapping back to the run speed.
        const carrying = pfOn() && PF.slideStack && Math.abs(r.vx) > maxVx;
        if (left) { if (!(carrying && r.vx < 0)) r.vx -= accel * dt; r.facing = -1; }
        if (right) { if (!(carrying && r.vx > 0)) r.vx += accel * dt; r.facing = 1; }
        if (!left && !right) r.vx *= Math.pow(r.grounded ? T.GROUND_FRICTION : T.AIR_DRAG, dt * 60);
        if (carrying && Math.abs(r.vx) > maxVx) r.vx = Math.sign(r.vx) * (maxVx + (Math.abs(r.vx) - maxVx) * Math.pow(0.25, dt));
        else r.vx = clamp(r.vx, -maxVx, maxVx);
    }

    // Gravity (lighter near the jump apex)
    if (r.dashTimer <= 0 && r.climbTime <= 0) {
        const apex = !r.grounded && !r.grapple.active && Math.abs(r.vy) < 95 ? 0.68 : 1;
        r.vy += T.GRAVITY * apex * dt;
    }

    // Reel the grapple cable
    if (r.grapple.active) {
        if (up) r.grapple.length = Math.max(20, r.grapple.length - 255 * dt);
        else if (down) r.grapple.length = Math.min(r.grapple.limit || T.MAX_GRAPPLE_DIST, r.grapple.length + 210 * dt);
    }

    const wasGrounded = r.grounded;
    const slideSpeed = r.sliding ? Math.abs(r.vx) : 0; // for the slide climb: how fast we hit a wall
    const slideDir = Math.sign(r.vx);
    moveAndCollide(r, dt);
    if (pfOn() && slideSpeed > CLIMB.MIN_SPEED && slideDir && Math.abs(r.vx) < 1 && wallAt(r, slideDir)) startClimb(r, slideSpeed, slideDir);
    if (r.climbTime > 0) {
        if (!wallAt(r, r.climbDir)) endClimb(r, true); // ran out of wall: hop over the top
        else if (r.vy > -1) endClimb(r);                  // bumped a ceiling
    }

    if (pfOn()) refillFromSurfaces(r);
    // One dash charge comes back whenever you touch ground, a wall, or hang from a hook.
    if (r.grounded || r.wallSide !== 0 || r.grapple.active) r.dashCharges = 1;

    // Wall slide
    const pushingWall = (r.wallSide < 0 && left) || (r.wallSide > 0 && right);
    if (pushingWall && !r.grounded && r.vy > WALL_SLIDE_MAX_VY && !r.grapple.active) {
        r.vy = WALL_SLIDE_MAX_VY;
        if (Math.random() < 0.25) spawnParticles(r.wallSide > 0 ? r.x + r.w : r.x, r.y + r.h * 0.7, '#cbd5e1', 1);
    }

    if (wasGrounded && !r.grounded && r.vy >= 0) r.coyoteTimer = COYOTE_TIME_MAX; // walked off a ledge
    if (r.grounded && r.jumpBufferTimer > 0) handleJump(r);                         // buffered jump

    r.walkCycle = r.grounded && Math.abs(r.vx) > 15 ? r.walkCycle + Math.abs(r.vx) * dt * 0.14 : 0;
    if (pfOn()) { touchBoosts(r, dt); touchDrains(r); }
}
/** Dash drains: while you are inside one, you have no dashes left (Platformer). Leave it and land, or touch a wall,
 *  a flag or a coin, to get them back. */
function touchDrains(r) {
    if (!PF.drains.length || !PF.drains.some((d) => overlaps(r, d))) return;
    if (r.airDashes > 0 || r.dashCharges > 0) spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#a855f7', 8);
    r.airDashes = 0;
    r.dashCharges = 0;
}
/** Speed boosts: the moment you enter one, and every 0.1 s while you stay inside, your speed in its direction is
 *  raised to its speed (its "power") if it is lower. If you are already faster that way, nothing happens. Speed
 *  across it is kept. It works while grappling: you stay hooked and the rope turns the push into swing speed.
 *  Extra speed fades after you leave, like after a stacked slide. */
const BOOST_EVERY = 0.1;
function touchBoosts(r, dt) {
    const timers = r.boostTimers || (r.boostTimers = new Map()); // boost id -> seconds until it can push again
    for (const id of [...timers.keys()]) if (!PF.boosts.some((b) => b.id === id && overlaps(r, b))) timers.delete(id); // left it
    for (const b of PF.boosts) {
        if (!overlaps(r, b)) continue;
        const wait = (timers.get(b.id) ?? 0) - dt;
        if (wait > 0) { timers.set(b.id, wait); continue; }
        timers.set(b.id, BOOST_EVERY);
        const a = (b.dir * Math.PI) / 180;
        const dx = Math.round(Math.cos(a) * 1000) / 1000;
        const dy = -Math.round(Math.sin(a) * 1000) / 1000; // screen y grows downward
        const along = r.vx * dx + r.vy * dy;
        if (along >= b.power) continue; // already at least this fast that way
        r.vx += dx * (b.power - along);
        r.vy += dy * (b.power - along);
        const speed = Math.hypot(r.vx, r.vy);
        if (speed > BOOST_MAX_SPEED) { r.vx *= BOOST_MAX_SPEED / speed; r.vy *= BOOST_MAX_SPEED / speed; }
        r.dashTimer = 0; // a dash would overwrite the push
        r.fastFalling = false;
        if (dy < 0) { r.grounded = false; r.coyoteTimer = 0; }
        if (dx) r.facing = Math.sign(dx);
        spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#f97316', 5);
        if (Math.random() < 0.9) addAfterimage(r);
    }
}

// ===========================================================================
// GRAPPLE
// ===========================================================================
/** A boost zone you are in that pushes you away from (ax, ay): a rope hooked there would hold you against the push (a taut rope
 *  takes away the part of your speed that pulls it tight), so you could climb or swing straight through a boost that is
 *  meant to stop you. The grapple does not get to do that: this is only checked by the grapple, boosts work as ever. */
function boostAgainstRope(r, ax, ay) {
    if (!pfOn() || !PF.boosts.length) return null;
    const cx = r.x + r.w / 2, cy = r.y + 5;
    const dist = Math.hypot(cx - ax, cy - ay) || 1;
    const ox = (cx - ax) / dist, oy = (cy - ay) / dist; // from the hook towards you
    for (const b of PF.boosts) {
        if (!overlaps(r, b)) continue;
        const a = (b.dir * Math.PI) / 180;
        if (Math.cos(a) * ox - Math.sin(a) * oy > ROPE_BOOST_DOT) return b; // (screen y grows downward)
    }
    return null;
}
const ROPE_BOOST_DOT = 0.35; // a push within about 70 degrees of straight away from the hook counts
function attachHook(r, x, y, dist) {
    const g = r.grapple;
    if (boostAgainstRope(r, x, y)) { // no hooking from inside a boost that pushes you away from the hook: no jump back, no kick
        spawnParticles(r.x + r.w / 2, r.y + 4, '#fb923c', 6);
        if (r === local) popText(r.x + r.w / 2, r.y - 8, 'Jammed', '#fdba74', 0.6);
        return;
    }
    g.active = true;
    g.ax = x;
    g.ay = y;
    g.length = Math.max(24, dist * 0.92);
    g.limit = Math.max(T.MAX_GRAPPLE_DIST, g.length); // far hooks may be longer than the normal range
    r.grounded = false;
    r.fastFalling = false;
    r.jumpsLeft = 1;
    r.dashCharges = 1;
    if (Math.abs(r.vx) < 90) r.vx += r.facing * 115; // small kick when dropping from rest
    spawnParticles(x, y, '#fbbf24', 9);
}

/** Fire the hook diagonally (or straight up). It always locks onto a card: first whatever the aim hits,
 *  then a nearby ledge corner, then simply the nearest card at any distance. Toggles off if already hooked. */
/** The top edge of the level as a grapple anchor (Platformer), also in the "nearest anchor" fallback. The side walls
 *  of the level cannot be hooked. */
export const GRAPPLE_EDGES = { on: true };
function toggleGrappleCore(r, straightUp = false) {
    if (r.grapple.active) { r.grapple.active = false; return; }
    if (r.frozen) return;

    const ox = r.x + r.w / 2;
    const oy = r.y + 4;
    let dx = straightUp ? 0 : r.facing * 0.65;
    let dy = straightUp ? -1 : -0.76;
    const mag = Math.hypot(dx, dy);
    dx /= mag;
    dy /= mag;

    const cards = G.solids.filter((s) => !s.noGrapple); // no-grapple cards are not anchors: the hook passes them by
    const anchors = [...cards, ...G.platforms];
    const range = T.MAX_GRAPPLE_DIST;
    let bestDist = range;
    let hitX = null;
    let hitY = null;

    // 1. Walk along the aim until something is hit.
    for (let d = 18; d <= range && hitX === null; d += 4) {
        const px = ox + dx * d;
        const py = oy + dy * d;
        const side = px <= 3 || px >= view.w - 3;
        if (side && pfOn()) break; // Platformer: the side walls of the level cannot be hooked (the top edge can)
        if (py <= 3 || side) {
            bestDist = d;
            hitX = clamp(px, 3, view.w - 3);
            hitY = Math.max(3, py);
        } else if (anchors.some((p) => px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h)) {
            bestDist = d;
            hitX = px;
            hitY = py;
        }
    }

    // 2. Nothing on the ray: snap to the best nearby ledge corner in the aiming direction.
    if (hitX === null) {
        let bestScore = Infinity;
        for (const p of anchors) {
            for (const c of [{ x: p.x + 4, y: p.y + 2 }, { x: p.x + p.w - 4, y: p.y + 2 }, { x: p.x + p.w / 2, y: p.y + 2 }]) {
                const vx = c.x - ox;
                const vy = c.y - oy;
                const dist = Math.hypot(vx, vy);
                if (dist <= 24 || dist > range || vy >= -10) continue;
                const dot = (vx / dist) * dx + (vy / dist) * dy;
                const score = dist * (1.2 - dot);
                if (dot > 0.68 && score < bestScore) { bestScore = score; bestDist = dist; hitX = c.x; hitY = c.y; }
            }
        }
    }

    // 3. Still nothing: lock onto the nearest card anyway, at any distance. In the Platformer the top edge of the
    //    level counts too (not the side walls).
    if (hitX === null) {
        let nearest = Infinity;
        const pts = (cards.length ? cards : anchors).map((p) => [clamp(ox, p.x + 4, p.x + p.w - 4), clamp(oy - 20, p.y + 2, p.y + p.h)]);
        if (GRAPPLE_EDGES.on && pfOn()) { // ...but not where a card covers the edge (that would hook through it)
            const edges = [[clamp(ox, 3, view.w - 3), 3]];
            for (const [ex, ey] of edges) if (!G.solids.some((s) => ex >= s.x - 4 && ex <= s.x + s.w + 4 && ey >= s.y - 4 && ey <= s.y + s.h + 4)) pts.push([ex, ey]);
        }
        for (const [px, py] of pts) {
            const dist = Math.hypot(px - ox, py - oy);
            if (dist > 24 && dist < nearest) { nearest = dist; bestDist = dist; hitX = px; hitY = py; }
        }
    }

    if (hitX === null) {
        spawnParticles(ox + dx * 65, oy + dy * 65, '#94a3b8', 4);
        return;
    }
    attachHook(r, hitX, hitY, bestDist);
}

// --- aimed grapple (lab) ---------------------------------------------------
// Keyboard first: the nearest hookable point is highlighted, E fires, R picks the next one.
// The pointer (or a trackpad tap) is optional: point near a spot and it is highlighted instead.
const aim = PF.aim;

/** Pointer moved: highlight the point nearest to it (coordinates are screen pixels). */
export function aimPointer(clientX, clientY) {
    const p = toDesign(clientX, clientY);
    aim.mx = p.x;
    aim.my = p.y;
    aim.mouseAt = performance.now();
    aim.manualUntil = 0;
}

/** R key: cycle through the hookable points, nearest first. */
export function aimCycle() {
    aim.index++;
    aim.manualUntil = performance.now() + 3000;
}

function aimCandidates(r) {
    const ox = r.x + r.w / 2;
    const oy = r.y + 4;
    const pts = [];
    for (const b of G.solids) {
        if (b.noGrapple) continue;
        for (const [x, y] of [[b.x + 4, b.y + 2], [b.x + b.w - 4, b.y + 2], [b.x + b.w / 2, b.y + b.h - 2], [b.x + 4, b.y + b.h - 2], [b.x + b.w - 4, b.y + b.h - 2]]) pts.push({ x, y });
    }
    for (const b of G.platforms) pts.push({ x: b.x + 4, y: b.y + 2 }, { x: b.x + b.w - 4, y: b.y + 2 }, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    return pts
        .map((p) => ({ ...p, d: Math.hypot(p.x - ox, p.y - oy) }))
        .filter((p) => p.y < oy + 8 && p.d > 24 && p.d <= T.MAX_GRAPPLE_DIST)
        .sort((a, b) => a.d - b.d);
}

/** Refresh the candidate list and the highlighted target. Runs every frame while aimed mode is on. */
export function updateAim() {
    const r = local;
    const cands = aimCandidates(r);
    aim.cands = cands;
    if (!cands.length) { aim.target = null; return; }
    const now = performance.now();
    if (now < aim.manualUntil) {
        aim.target = cands[aim.index % cands.length];
    } else if (now - aim.mouseAt < 2000) {
        aim.target = cands.reduce((best, c) => (Math.hypot(c.x - aim.mx, c.y - aim.my) < Math.hypot(best.x - aim.mx, best.y - aim.my) ? c : best));
    } else {
        const ahead = cands.filter((c) => (c.x - r.x) * r.facing > 0);
        aim.target = (ahead.length ? ahead : cands)[0];
        aim.index = cands.indexOf(aim.target);
    }
}

/** E key. Classic: lock onto the nearest card. Aimed lab mode: hook the highlighted point (cards and ledges only, never players). */
export function grappleAction(r) {
    if (r.grapple.active) { r.grapple.active = false; return; }
    if (r.frozen) return;
    if (pfOn() && PF.grappleMode === 'aimed' && r === local) {
        updateAim();
        const t = aim.target;
        if (t) attachHook(r, t.x, t.y, t.d);
        else spawnParticles(r.x + r.w / 2, r.y - 20, '#94a3b8', 4);
        return;
    }
    toggleGrapple(r, false);
}

// ===========================================================================
// TAG RULES (and the Infection / Freeze Tag / Hot Potato variants)
// ===========================================================================
// Whoever is IT tags another runner by touching them. This game only decides tags for the runners it
// simulates: you and the practice bots. Other players' games decide theirs.
//   tag        classic: IT passes to the person you touch
//   infection  the tagger stays IT and the tagged runner becomes IT too; round ends when everyone is IT,
//              then the bots swarm the player for a few seconds
//   freeze     the tagged runner freezes until a free runner touches them; round ends when all are frozen
//   potato     like classic, but IT has a fuse; when it runs out IT is out for the round; last one standing wins
// The variants pick the first IT at random every round.
const touching = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const participants = () => [local, ...G.remotes.values(), ...activeBots()];
const simulated = () => [local, ...activeBots()];
const humans = () => [local, ...G.remotes.values()].filter((p) => !p.out);
const isRemote = (p) => p !== local && !bots.includes(p);
const nameOf = (p) => (p === local ? playerName() : p.label || 'Runner');
/** The lowest-id human makes the shared decisions (who starts as IT). */
const isHost = () => [local, ...G.remotes.values()].sort((a, b) => a.id.localeCompare(b.id))[0] === local; // counts players who are out too

/** Make sure the right humans are IT. Called whenever the roster changes. */
export function reconcileIt() {
    if (!isTag() || G.remotes.size === 0) return;
    const all = humans();
    if (!all.length) return;
    const its = all.filter((p) => p.isIt);
    if (its.length === 0) {
        // Nobody is IT: the lowest id volunteers, so every client agrees.
        all.sort((a, b) => a.id.localeCompare(b.id));
        if (all[0] === local) { local.isIt = true; local.itChangedAt = Date.now();
local.itSince = G.clock; }
    } else if (its.length > 1 && G.mode !== 'infection') {
        // Several IT: the most recently changed one wins. (Infection is supposed to have several.)
        its.sort((a, b) => (b.itChangedAt || 0) - (a.itChangedAt || 0));
        if (its[0] !== local) local.isIt = false;
    }
    bridge.updateHud();
}

function setIt(p) {
    p.isIt = true;
    p.itChangedAt = Date.now();
p.itSince = G.clock;
    if (isRemote(p)) bridge.send({ type: 'start-it', targetId: p.id, room: roomKey() });
}

/** Pick the first IT at random from everyone playing (you, other players, bots). Only the lowest-id human
 *  picks; they tell the others, so everyone agrees on one tagger. */
export function assignRandomIt() {
    for (const p of participants()) p.isIt = false;
    if (!isHost()) return;
    const pool = participants().filter((p) => !p.out);
    setIt(pool[Math.floor(Math.random() * pool.length)]);
    bridge.updateHud();
    bridge.pushState();
}

/** The host picked us to start as IT. */
export function startAsIt() {
    if (!isTag() || local.out) return;
    local.isIt = true;
    local.itChangedAt = Date.now();
local.itSince = G.clock;
    bridge.updateHud();
    bridge.pushState();
}

/** A remote player tagged us. */
export function becomeIt() {
    if (!isTag() || local.isIt || local.out) return;
    local.isIt = true;
    local.itChangedAt = Date.now();
local.itSince = G.clock;
    G.tagFreeze = 0.55;
    local.vy = -240;
    local.grapple.active = false;
    spawnParticles(local.x + 7, local.y + 9, '#fbbf24', 18);
    bridge.updateHud();
    bridge.pushState();
}

/** A remote player froze us (Freeze Tag). */
export function freezeLocal() {
    if (G.mode !== 'freeze' || local.frozen || local.isIt) return;
    local.frozen = true;
    local.frozenAt = G.clock;
    local.vx = 0;
    popText(local.x + local.w / 2, local.y - 10, 'FROZEN!', '#93c5fd', 0.9);
    spawnParticles(local.x + 7, local.y + 9, '#bfdbfe', 16);
    bridge.pushState();
}

/** A teammate thawed us (or the timer did). */
export function thawLocal() {
    if (!local.frozen) return;
    local.frozen = false;
    popText(local.x + local.w / 2, local.y - 10, 'THAWED', '#86efac', 0.8);
    spawnParticles(local.x + 7, local.y + 9, '#86efac', 12);
    bridge.pushState();
}

/** Clear per-round state (frozen, out, banner). Used on room changes and between rounds. */
export function resetRoundState() {
    for (const r of [local, ...bots]) { r.frozen = false; r.out = false; }
    G.round.timer = 0;
    G.round.text = '';
    G.swarm = 0;
    odReset();
}

function startNextRound() {
    resetRoundState();
    for (const rp of G.remotes.values()) { rp.frozen = false; rp.out = false; }
    assignRandomIt();
}

function endRound(text) {
    G.round.text = text;
    G.round.timer = ROUND_PAUSE;
    if (G.mode === 'infection') G.swarm = ROUND_PAUSE + SWARM_EXTRA; // bots rush the player through the next round's opening
    bridge.toast(text);
}

function explode(p) {
    if (p === local) unlockSkin('crispy'); // blown up by the Hot Potato
    p.out = true;
    p.isIt = false;
    popText(p.x + p.w / 2, p.y - 12, 'BOOM!', '#fb923c', 1);
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#fb923c', 30);
    if (p === local) bridge.pushState();
}

/** Round bookkeeping for the variants: fuses, auto-thaw, and end-of-round checks. */
function tickRound(dt) {
    G.clock += dt;
    trackSafeStreak(dt);
    if (G.swarm > 0) G.swarm -= dt;
    const R = G.round;
    if (R.timer > 0) {
        R.timer -= dt;
        if (R.timer <= 0) startNextRound();
        return;
    }
    const all = participants();
    if (G.mode === 'freeze') {
        for (const r of simulated()) if (r.frozen && G.clock - r.frozenAt > FROZEN_AUTO_THAW) { if (r === local) thawLocal(); else r.frozen = false; }
    }
    if (G.mode === 'potato') {
        for (const r of simulated()) if (r.isIt && !r.out && all.length > 1 && G.clock - r.itSince > POTATO_FUSE) explode(r);
    }
    if (all.length < 2 || G.mode === 'tag') return;
    const alive = all.filter((p) => !p.out);
    // Nobody is IT (the IT player blew up or left): the host picks someone new at random.
    if (alive.length > 1 && !alive.some((p) => p.isIt) && isHost()) {
        setIt(alive[Math.floor(Math.random() * alive.length)]);
        bridge.updateHud();
        bridge.pushState();
        return;
    }
    if (G.mode === 'infection' && alive.every((p) => p.isIt)) endRound('Everyone is infected!');
    else if (G.mode === 'freeze') {
        const runners = alive.filter((p) => !p.isIt);
        if (runners.length && runners.every((p) => p.frozen)) endRound('IT froze everyone!');
    } else if (G.mode === 'potato' && alive.length === 1) endRound(`${nameOf(alive[0])} wins!`);
}

/** `a` (simulated here) tags `b`. */
function applyTag(a, b) {
    const dir = a.x < b.x ? -1 : 1; // direction `a` is knocked
    const burstX = (a.x + b.x) / 2 + 7;
    const burstY = (a.y + b.y) / 2 + 9;
    const now = Date.now();
    const bIsBot = bots.includes(b);
    a.tagsScored++;

    if (G.mode === 'freeze') {
        b.frozen = true;
        b.frozenAt = G.clock;
        b.vx = 0;
        if (isRemote(b)) bridge.send({ type: 'frozen', targetId: b.id, room: roomKey() });
        popText(b.x + b.w / 2, b.y - 10, 'FROZEN!', '#93c5fd', 0.9);
        spawnParticles(burstX, burstY, '#bfdbfe', 16);
        G.tagFreeze = 0.3;
    } else if (G.mode === 'infection') {
        b.isIt = true;
        b.itChangedAt = Date.now();
b.itSince = G.clock;
        if (isRemote(b)) bridge.send({ type: 'tagged', targetId: b.id, room: roomKey() });
        if (a === local && addStat('infected') >= STAT_GOAL) unlockSkin('zombie');
        popText(b.x + b.w / 2, b.y - 10, 'INFECTED!', '#a3e635', 0.9);
        spawnParticles(burstX, burstY, '#a3e635', 16);
        G.tagFreeze = 0.3;
    } else if (G.mode === 'tag' && G.botAlwaysIt && bots.includes(a) && b === local) {
        // Practice: the bot stays IT, but freezes briefly so you get a head start and can see you were tagged.
        a.pauseTimer = BOT_PAUSE;
        a.vx = 0;
        a.dashTimer = 0;
        a.grapple.active = false;
        popText(b.x + b.w / 2, b.y - 10, 'TAGGED!', '#f87171', 0.9);
        spawnParticles(burstX, burstY, '#f87171', 18);
        b.vx = -dir * 280;
        b.vy = -220;
        b.grapple.active = false;
        G.tagFreeze = TAG_FREEZE;
    } else { // classic and potato: pass IT on
        a.isIt = false;
        a.itChangedAt = Date.now();
a.itSince = G.clock;
        b.isIt = true;
        b.itChangedAt = Date.now();
b.itSince = G.clock;
        if (isRemote(b)) bridge.send({ type: 'tagged', targetId: b.id, room: roomKey() });
        a.vx = dir * 285;
        a.vy = -220;
        a.grapple.active = false;
        if (b === local || bIsBot) { b.vx = -dir * 285; b.vy = -220; b.grapple.active = false; }
        spawnParticles(burstX, burstY, '#fbbf24', 20);
        G.tagFreeze = TAG_FREEZE;
    }
    bridge.updateHud();
    bridge.pushState();
}

export function runTag(dt) {
    if (!isTag()) return;
    tickRound(dt);
    if (G.tagFreeze > 0) { G.tagFreeze -= dt; return; }
    if (G.round.timer > 0) return;

    for (const a of simulated()) {
        if (a.out || a.frozen || a.pauseTimer > 0) continue;
        for (const b of participants()) {
            if (a === b || b.out || !touching(a, b)) continue;
            // Freeze Tag: a free runner touching a frozen teammate thaws them.
            if (G.mode === 'freeze' && !a.isIt && !b.isIt && b.frozen) {
                b.frozen = false;
                if (a === local && addStat('thawed') >= STAT_GOAL) unlockSkin('medic');
                if (isRemote(b)) bridge.send({ type: 'thaw', targetId: b.id, room: roomKey() });
                popText(b.x + b.w / 2, b.y - 10, 'THAWED', '#86efac', 0.8);
                spawnParticles((a.x + b.x) / 2 + 7, (a.y + b.y) / 2 + 9, '#86efac', 14);
                continue;
            }
            if (a.isIt && !b.isIt && !b.frozen) { applyTag(a, b); return; }
        }
    }
}

// ===========================================================================
// OVERDUE (its own server type: plays on the dashboard page like Tag, with the same bots, but nobody is IT)
// ===========================================================================
// A red "overdue" floor rises from the bottom of the screen after a few seconds. Climb to stay above it.
// Yellow "on time" dots sit on the page; grabbing one pushes the floor back down for everyone. The room is one
// team: the floor catches you when it reaches your feet, the round ends when everyone is caught, and the score
// is how long the team lasted (your best for each difficulty is saved in the browser). More players means fewer
// dots. The bot difficulty (Easy / Normal / Hard) also sets how fast the floor rises; Mixed counts as Normal.
// The host (the lowest id, as in the tag variants) runs the floor and the dots and shares them in its
// snapshots. Everyone else follows the host and tells it when they grab a dot.
export const OVERDUE_GRACE = 4;   // seconds before the floor starts rising
export const OVERDUE_PUSH = 90;   // how far one dot pushes the floor back down
const OD_BEST_KEY = 'scb-overdue-best';
/** How fast the floor rises at each difficulty (Normal is the original speed). */
export const OVERDUE_SPEED = { easy: 0.6, normal: 1, hard: 1.5 };
const DIFF_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
/** The difficulty this game would pick for the next round: the bot level (Mixed counts as Normal). */
const pickedDifficulty = () => (OVERDUE_SPEED[G.botLevel] ? G.botLevel : 'normal');
/** Is the floor still waiting (a difficulty change would apply to this round)? */
export const overdueWaiting = () => OD.t < OVERDUE_GRACE && G.round.timer <= 0;
export const OD = {
    t: 0, level: 0, collected: 0, dots: [], nextId: 1, over: false, endText: '',
    diff: 'normal',                   // this round's difficulty (fixed for the round; the host's choice online)
    bests: loadOverdueBests(),        // your best time at each difficulty
    taken: new Map(),                 // dots we grabbed and told the host about (id -> when), hidden meanwhile
    hostAt: 0,                        // the last host snapshot we followed
    up: { x: 0, y: 0, w: 14, h: 18 }, // where a bot climbs when there is no dot worth going for
};
function loadOverdueBests() {
    const out = { easy: 0, normal: 0, hard: 0 };
    try {
        const raw = localStorage.getItem(OD_BEST_KEY);
        const v = raw && raw.trim().startsWith('{') ? JSON.parse(raw) : { normal: Number(raw) }; // older saves: one number (Normal speed)
        for (const k of Object.keys(out)) { const n = Number(v?.[k]); if (n > 0 && n < 36000) out[k] = n; }
    } catch (e) { /* storage blocked or garbage: start fresh */ }
    return out;
}
/** How fast the floor rises (units a second): nothing during the grace period, then faster the longer it goes. */
const overdueSpeed = (t) => (t < OVERDUE_GRACE ? 0 : Math.min(140, 18 + (t - OVERDUE_GRACE)) * OVERDUE_SPEED[OD.diff]);
/** The y of the floor's surface. It is measured from the bottom of the screen, like shared positions. */
export const overdueTop = () => view.h - OD.level;
/** 6 dots for one player, one fewer for each extra runner (bots count), never fewer than 2. */
const dotCount = () => clamp(7 - participants().length, 2, 6);
function odReset() {
    Object.assign(OD, { t: 0, level: 0, collected: 0, dots: [], over: false, endText: '', diff: pickedDifficulty() });
    OD.taken.clear();
}
/** A new dot: standing on a card, a to-do item or the header, well above the floor, with room above it (not tucked
 *  under another ledge, where nobody can reach it), and away from the other dots. */
function placeDot() {
    const top = overdueTop() - 150;
    const surfaces = [...G.platforms, ...G.solids];
    const spots = surfaces.filter((s) => s.w >= 30 && s.y > 30 && s.y < top);
    const covered = (p, s) => surfaces.some((o) => o !== s && p.x + 14 > o.x && p.x < o.x + o.w && o.y < p.y + 18 && o.y + o.h > p.y - 30);
    let p = null;
    for (let i = 0; i < 24; i++) {
        const s = spots[Math.floor(Math.random() * spots.length)];
        p = s ? { x: s.x + Math.random() * (s.w - 14), y: s.y - 22 } : { x: 40 + Math.random() * (view.w - 100), y: 40 + Math.random() * Math.max(10, top - 60) };
        if ((!s || !covered(p, s)) && OD.dots.every((d) => Math.hypot(d.x - p.x, d.y - p.y) > 110)) break;
    }
    OD.dots.push({ id: OD.nextId++, x: p.x, y: p.y, w: 14, h: 18 }); // a runner-sized box, so "touching" works
}
/** Every frame in Overdue: the floor, the dots, who is caught, and the rounds. */
export function runOverdue(dt) {
    if (!isOverdue()) return;
    G.clock += dt;
    const host = isHost();
    if (!host) followHost();
    const R = G.round;
    if (R.timer > 0) {
        R.timer -= dt;
        if (R.timer <= 0 && host) startOverdueRound();
        return;
    }
    if (host && OD.t < OVERDUE_GRACE) OD.diff = pickedDifficulty(); // a change before the floor moves counts for this round
    OD.t += dt;
    if (!local.out) { noteBest('overdueBest', OD.t); if (OD.t >= OVERDUE_SECONDS) unlockSkin('clock'); } // alive for a minute
    OD.level += overdueSpeed(OD.t) * dt; // the others run this too between the host's snapshots, so it moves smoothly
    if (host) {
        OD.dots = OD.dots.filter((d) => d.y + d.h < overdueTop() - 4); // the floor swallowed these...
        while (OD.dots.length < dotCount()) placeDot();                 // ...new ones appear higher up
    }
    for (const [id, at] of OD.taken) if (G.clock - at > 1.5) OD.taken.delete(id); // the host never heard: show it again
    for (const r of simulated()) {
        if (r.out) continue;
        for (const d of [...OD.dots]) if (!OD.taken.has(d.id) && touching(r, d)) grabDot(d, host);
        if (OD.level > 0 && r.y + r.h > overdueTop() + 6) catchRunner(r);
    }
    // Nobody can be caught during the grace period, which also covers players who have not seen the new round yet.
    if (host && OD.t > OVERDUE_GRACE && participants().every((p) => p.out)) endOverdueRound();
}
function grabDot(d, host) {
    popText(d.x + 7, d.y - 4, 'ON TIME!', '#facc15', 0.8);
    spawnParticles(d.x + 7, d.y + 9, '#facc15', 12);
    if (host) collectDot(d.id);
    else { OD.taken.set(d.id, G.clock); bridge.send({ type: 'od-dot', id: d.id, room: roomKey() }); }
}
function collectDot(id) {
    const i = OD.dots.findIndex((d) => d.id === id);
    if (i < 0) return;
    OD.dots.splice(i, 1);
    OD.level = Math.max(0, OD.level - OVERDUE_PUSH);
    OD.collected++;
    bridge.pushState();
}
/** Another player grabbed a dot. Only the host acts on it. */
export function overdueDotTaken(id) {
    if (!isOverdue() || !isHost() || G.round.timer > 0) return;
    const d = OD.dots.find((x) => x.id === id);
    if (!d) return;
    spawnParticles(d.x + 7, d.y + 9, '#facc15', 12);
    collectDot(id);
}
function catchRunner(r) {
    r.out = true;
    r.grapple.active = false;
    popText(r.x + r.w / 2, r.y - 12, 'OVERDUE!', '#f87171', 1);
    spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#ef4444', 22);
    if (r === local) { flushBest('overdueBest'); bridge.pushState(); }
}
function endOverdueRound() {
    OD.endText = 'Overdue (' + DIFF_LABEL[OD.diff] + ')! The team lasted ' + OD.t.toFixed(1) + 's and was on time ' + OD.collected + 'x';
    G.round.timer = ROUND_PAUSE;
    roundOver();
    bridge.pushState();
}
/** The round ended (here, or on the host): banner, and your best time. */
function roundOver() {
    OD.over = true;
    flushBest('overdueBest');
    G.round.text = OD.endText;
    if (OD.t > OD.bests[OD.diff]) {
        OD.bests[OD.diff] = +OD.t.toFixed(2);
        G.round.text += ', a new best!';
        try { localStorage.setItem(OD_BEST_KEY, JSON.stringify(OD.bests)); } catch (e) { /* storage blocked */ }
    }
    bridge.toast(G.round.text);
}
function startOverdueRound() {
    resetRoundState(); // everyone here is back in, and the floor and dots start over
    for (const rp of G.remotes.values()) rp.out = false;
    bridge.respawn(); // back to the top of the screen (you and the bots), not where the floor caught you
}
/** What the host shares about the round, in its state snapshots. null for everyone else. */
export function overdueSnapshot() {
    if (!isOverdue() || !isHost()) return null;
    return {
        t: +OD.t.toFixed(2), lv: +OD.level.toFixed(1), c: OD.collected, d: OD.diff, end: +Math.max(0, G.round.timer).toFixed(2), txt: OD.endText,
        dots: OD.dots.map((d) => [d.id, +(d.x / view.w).toFixed(4), +(view.h - d.y).toFixed(1)]),
    };
}
/** Not the host: use the host's floor, dots and round state (checked first, it comes from the network). */
function followHost() {
    const h = [local, ...G.remotes.values()].sort((a, b) => a.id.localeCompare(b.id))[0];
    const s = h && h.od;
    if (!s || typeof s !== 'object' || h.odAt === OD.hostAt) return;
    OD.hostAt = h.odAt;
    const num = (v, hi) => clamp(Number(v) || 0, 0, hi);
    const ending = num(s.end, ROUND_PAUSE) > 0;
    if (!ending && OD.over) { resetRoundState(); bridge.respawn(); } // the host started a new round
    OD.t = num(s.t, 36000);
    OD.level = num(s.lv, 5000);
    OD.collected = Math.floor(num(s.c, 1e6));
    if (OVERDUE_SPEED[s.d]) OD.diff = s.d; // the host's difficulty
    G.round.timer = num(s.end, ROUND_PAUSE);
    if (ending && !OD.over) { OD.endText = String(s.txt || 'Overdue!').slice(0, 120); roundOver(); }
    OD.dots = (Array.isArray(s.dots) ? s.dots : []).slice(0, 12).filter((d) => Array.isArray(d) && Number.isFinite(d[0]))
        .map(([id, nx, by]) => ({ id, x: num(nx, 1) * view.w, y: view.h - num(by, view.h), w: 14, h: 18 }));
    for (const id of OD.taken.keys()) if (!OD.dots.some((d) => d.id === id)) OD.taken.delete(id); // the host has it
    OD.nextId = Math.max(OD.nextId, ...OD.dots.map((d) => d.id + 1)); // in case we become the host
}
/** Bots: go for a dot that is safely above the floor, preferring ones that are not far below them. When the floor
 *  gets close, go for the highest dot, or just climb. */
function overdueGoal(b) {
    const feet = b.y + b.h;
    const danger = feet > overdueTop() - 170;
    const dots = OD.dots.filter((d) => !OD.taken.has(d.id) && d.y + d.h < overdueTop() - 110); // never dive at the floor
    const cost = (d) => Math.hypot(d.x - b.x, d.y - b.y) + Math.max(0, d.y - b.y) * 1.5; // going down costs extra
    let pick = !dots.length ? null : danger ? dots.reduce((a, d) => (d.y < a.y ? d : a)) : dots.reduce((a, d) => (cost(d) < cost(a) ? d : a));
    if (!pick || (danger && pick.y + pick.h > feet - 20)) {
        OD.up.x = clamp(b.x + (b.x < view.w / 2 ? 200 : -200), 20, view.w - 40);
        OD.up.y = Math.max(0, b.y - 200);
        pick = OD.up;
    }
    return { who: pick, chase: true };
}
function overdueDraw() {
    if (OD.level > 0) { // the floor
        const top = overdueTop();
        ctx.save();
        const wave = performance.now() * 0.004;
        ctx.fillStyle = 'rgba(220, 38, 38, 0.34)';
        ctx.beginPath();
        ctx.moveTo(0, view.h);
        for (let x = 0; x <= view.w; x += 20) ctx.lineTo(x, top + Math.sin(x * 0.03 + wave) * 4);
        ctx.lineTo(view.w, view.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 202, 202, 0.9)';
        ctx.font = '900 12px Lato, sans-serif';
        ctx.textAlign = 'center';
        for (let x = 120; x < view.w; x += 320) ctx.fillText('OVERDUE', x, Math.min(view.h - 6, top + 22));
        ctx.restore();
    }
    ctx.save();
    for (const d of OD.dots) { // the "on time" dots
        if (OD.taken.has(d.id)) continue;
        const x = d.x + 7;
        const y = d.y + 9 + Math.sin(performance.now() * 0.005 + d.id) * 2;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.beginPath();
        ctx.arc(x, y, 9 + Math.sin(performance.now() * 0.008 + d.id), 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
    const R = G.round;
    if (R.timer > 0) { hudPill(R.text + '   Next round in ' + Math.ceil(R.timer), 0, '#fde68a'); return; }
    const risingIn = Math.ceil(OVERDUE_GRACE - OD.t);
    const diff = DIFF_LABEL[OD.diff];
    hudPill(risingIn > 0 ? 'Overdue (' + diff + ') rising in ' + risingIn + '... climb!' : 'OVERDUE (' + diff + ')   ' + OD.t.toFixed(1) + 's   on time ' + OD.collected + '   best ' + OD.bests[OD.diff].toFixed(1) + 's', 0, '#fecaca');
    if (local.out) hudPill('Caught! The round ends when your whole team is caught', 1, '#fca5a5');
    else if (OD.t < 12) hudPill('Grab the yellow dots to push the floor back down', 1, '#fde68a');
}
// ===========================================================================
// PRACTICE BOTS
// ===========================================================================
// Each bot has a level (Easy, Normal, Hard, see AI_LEVELS): slower to react, slower on its feet, and less
// willing to hook and dash on the lower levels. A bot chases when IT and runs away when not. It never
// reels up past its target and lets go of the hook when you are below it, so it cannot get stuck on the ceiling.
// In Freeze Tag free bots also rescue frozen teammates; after an Infection round they swarm the player.

const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearestOf = (from, list) => (list.length ? list.reduce((best, p) => (dist2(from, p) < dist2(from, best) ? p : best)) : null);

/** Who this bot is going after (chase) or running from (flee). */
function botGoal(b) {
    if (isOverdue()) return overdueGoal(b);
    const others = participants().filter((p) => p !== b && !p.out);
    if (G.mode === 'infection' && G.swarm > 0) return { who: local, chase: true };
    if (b.isIt) return { who: nearestOf(b, others.filter((p) => !p.isIt && !p.frozen)) || local, chase: true };
    const danger = nearestOf(b, others.filter((p) => p.isIt));
    if (G.mode === 'freeze') {
        const frozenMates = others.filter((p) => p.frozen && !p.isIt);
        if (frozenMates.length && (!danger || dist2(b, danger) > 220)) return { who: nearestOf(b, frozenMates), chase: true };
    }
    return { who: danger || local, chase: false };
}

/** Step every active bot. */
export function stepBots(dt) {
    for (const b of activeBots()) stepOneBot(b, dt);
}

function stepOneBot(b, dt) {
    if (b.pauseTimer > 0) { // frozen in place after tagging you (Always IT practice)
        b.pauseTimer -= dt;
        b.vx *= Math.pow(0.001, dt);
        stepRunner(b, dt, NO_INPUT);
        return;
    }
    if (b.frozen || b.out) { stepRunner(b, dt, NO_INPUT); return; }
    const goal = botGoal(b);
    const ai = AI_LEVELS[b.level] || AI_LEVELS.normal;
    // Bots only "see" where the target was a moment ago; slower levels see older positions.
    b.seenTimer -= dt;
    if (b.seenTimer <= 0 || b.seenWho !== goal.who) {
        b.seen = { x: goal.who.x, y: goal.who.y, w: goal.who.w, h: goal.who.h };
        b.seenWho = goal.who;
        b.seenTimer = ai.reaction;
    }
    stepRunner(b, dt, botInput(b, b.seen, dt, goal.chase));
}

export function botInput(bot, target, dt, chase = bot.isIt) {
    const ai = AI_LEVELS[bot.level] || AI_LEVELS.normal;
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    const hunting = chase;
    const targetBelow = hunting && dy > 40;

    const toward = Math.abs(dx) < 10 ? bot.facing : Math.sign(dx); // no jitter when directly above/below
    const wantDir = hunting ? toward : -(Math.sign(dx) || 1);
    let left = wantDir < 0;
    let right = wantDir > 0;
    let up = false;
    let down = false;

    // Standing on a solid card with you below: walk to the nearest edge and step off (S cannot drop through a card).
    if (targetBelow && bot.grounded && !bot.grapple.active) {
        const card = G.solids.find((s) => bot.x + bot.w > s.x && bot.x < s.x + s.w && Math.abs(bot.y + bot.h - s.y) < 1);
        if (card && target.x + target.w > card.x - 6 && target.x < card.x + card.w + 6) {
            const toLeft = bot.x - card.x;
            const toRight = card.x + card.w - (bot.x + bot.w);
            left = toLeft <= toRight;
            right = !left;
        }
    }

    // Under a card with the target above it: jumping only bumps its underside, so walk out from under it first.
    if (hunting && dy < -35 && !bot.grapple.active) {
        const roof = G.solids.find((s) => bot.x + bot.w > s.x && bot.x < s.x + s.w && s.y + s.h <= bot.y + 2 && s.y + s.h > bot.y - 160 && target.y < s.y + s.h);
        if (roof) {
            const toLeft = bot.x + bot.w - roof.x;
            const toRight = roof.x + roof.w - bot.x;
            left = toLeft < toRight || (toLeft === toRight && dx < 0);
            right = !left;
        }
    }
    if (!hunting) { // keep away from the screen edges while fleeing
        if (bot.x < 110) { left = false; right = true; }
        if (bot.x > view.w - 130) { right = false; left = true; }
    }

    bot.aiJumpTimer -= dt;
    bot.aiGrappleTimer -= dt;
    bot.aiDashTimer -= dt;

    if (bot.grapple.active) {
        bot.aiHookTime += dt;
        if (targetBelow) {
            bot.grapple.active = false; // you are below: let go (no upward boost) and come back down
            bot.aiGrappleTimer = 1.2;
        } else {
            // Reel up only while there is something higher to reach (or to flee to).
            if (bot.grapple.ay < bot.y - 20 && (!hunting || dy < -40)) up = true;
            if (bot.y <= bot.grapple.ay + 24 || (hunting && dist < 85) || bot.aiHookTime > 1.4) {
                handleJump(bot);
                bot.aiGrappleTimer = 1.1 + Math.random() * 0.8;
            }
        }
    } else {
        bot.aiHookTime = 0;
        if (bot.aiGrappleTimer <= 0) {
            const targetMuchHigher = hunting && dy < -95 && dist < 340;
            const fallingLow = !targetBelow && bot.vy > 210 && bot.y > view.h * 0.58; // recover from a low fall, unless you are below
            const panicEscape = !hunting && dist < 130 && bot.y > 140;
            if ((targetMuchHigher || fallingLow || panicEscape) && Math.random() < ai.grapple) {
                bot.facing = right ? 1 : left ? -1 : bot.facing;
                toggleGrapple(bot, Math.abs(dx) < 55);
                bot.aiGrappleTimer = 1.4 + Math.random() * 0.9;
            } else if (targetMuchHigher || fallingLow || panicEscape) bot.aiGrappleTimer = 0.8;
        }
    }

    if (bot.aiJumpTimer <= 0 && !bot.grapple.active) {
        const wallJump = bot.wallSide !== 0 && !(hunting && dy > -10); // hunting: slide down the wall unless you are above
        if ((hunting && dy < -35) || (!hunting && dist < 150 && bot.grounded) || wallJump) {
            if (Math.random() < ai.jump) handleJump(bot);
            bot.aiJumpTimer = 0.35 + Math.random() * 0.35;
        } else if (targetBelow && bot.grounded) {
            down = true; // drop through a ledge toward you (cards are walked off instead)
            bot.aiJumpTimer = 0.4;
        }
    }
    if (targetBelow && !bot.grounded && !bot.grapple.active && dy > 120 && bot.vy > 0) fastFall(bot);

    if (bot.dashCooldown <= 0 && bot.aiDashTimer <= 0 && !bot.grapple.active) {
        if ((hunting && Math.abs(dy) < 35 && dist > 90 && dist < 210) || (!hunting && dist < 75)) {
            if (Math.random() < ai.dash) triggerDash(bot, wantDir || bot.facing);
            bot.aiDashTimer = 0.8;
        }
    }

    return { left, right, up, down };
}

// ===========================================================================
// DRAWING
// ===========================================================================
export function drawRunner(r, label = null) {
    const { x, y, w, h } = r;
    const cx = x + w / 2;
    if (r.devGlow && isPlatformer() && !r.ghost) { // beat the dev time on this map: a faint, slowly breathing yellow glow
        ctx.save();
        const cy = y + h / 2;
        const rad = 26 + Math.sin(performance.now() * 0.003) * 2;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        g.addColorStop(0, 'rgba(250, 204, 21, 0.30)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.save();
    if (r.pauseTimer > 0 || r.ghost) ctx.globalAlpha = 0.55;
    if (r.phasing) ctx.globalAlpha *= 0.45;                   // phase dashing through cards // bot frozen after a tag, or a race ghost
    if (r.out) ctx.globalAlpha = 0.28;                        // out of the round (Hot Potato, caught in Overdue)
    const sk = SKIN_BY_ID[r.skin] || null;                   // a worn skin: its own colors, and extras drawn on top
    const body = sk?.colors.body || r.bodyColor, hat = sk?.colors.hat || r.hatColor, scarfC = sk?.colors.scarf || r.scarfColor;
    const lift = sk?.top || 0;                               // how far it stands above a normal hat (names and tags go over it)
    const g = sk ? skinGeometry(r, performance.now()) : null;
    if (sk?.alpha) ctx.globalAlpha *= sk.alpha;
    const flip = !!r.gravFlip && isPlatformer(); // gravity flipped: drawn upside down (the name and tags stay the right way up)
    if (flip) { ctx.save(); ctx.translate(0, 2 * (y + h / 2)); ctx.scale(1, -1); }
    sk?.before?.(ctx, g);
    if (r.grounded && !r.sliding) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, y + h, 7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Scarf
    if (!sk?.noScarf) {
        const wave = Math.sin(performance.now() * 0.015 + hashString(String(r.id))) * 2.5;
        ctx.fillStyle = scarfC;
        ctx.beginPath();
        ctx.moveTo(cx, y + (r.sliding ? 3 : 7));
        ctx.lineTo(cx - r.facing * 9, y + (r.sliding ? 2 : 5) + wave);
        ctx.lineTo(cx - r.facing * 7, y + (r.sliding ? 5 : 9) + wave);
        ctx.closePath();
        ctx.fill();
    }

    if (r.sliding) {
        // Low profile: no legs, flattened body
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(x, y + 1, w + 2, h - 1, 4);
        ctx.fill();
        if (!sk?.hideHat) {
            ctx.fillStyle = hat;
            ctx.beginPath();
            ctx.arc(cx + r.facing * 4, y + 2, 4.5, Math.PI, 0);
            ctx.fill();
        }
        if (!sk?.noEye) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(r.facing === 1 ? x + 9 : x + 3, y + 3, 2.3, 2.3);
        }
    } else {
        // Legs
        if (!sk?.noLegs) {
            const swing = r.grounded ? Math.sin(r.walkCycle) * 3.2 : 2.5;
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + 5, y + 13);
            ctx.lineTo(x + 5 - swing, y + h);
            ctx.moveTo(x + 9, y + 13);
            ctx.lineTo(x + 9 + swing, y + h);
            ctx.stroke();
        }
        // Body, cap, eye
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 4, w - 4, 10, 4);
        ctx.fill();
        if (!sk?.hideHat) {
            ctx.fillStyle = hat;
            ctx.beginPath();
            ctx.arc(cx, y + 4.5, 5.2, Math.PI, 0);
            ctx.fill();
        }
        if (!sk?.noEye) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(r.facing === 1 ? x + 8.5 : x + 3, y + 4.2, 2.3, 2.3);
        }
    }
    sk?.draw?.(ctx, g);
    if (r.frozen) { // ice
        ctx.fillStyle = 'rgba(147, 197, 253, 0.6)';
        ctx.fillRect(x - 1, y + 1, w + 2, h);
        ctx.strokeStyle = 'rgba(219, 234, 254, 0.9)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 1, y + 1, w + 2, h);
    }
    if (flip) ctx.restore();
    if (label) {
        ctx.font = '700 8px Lato, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillText(label, cx, y - 3 - lift);
    }
    if (isTag() && r.isIt && !r.out) {
        ctx.shadowColor = 'rgba(245, 158, 11, 0.85)';
        ctx.shadowBlur = 6;
        ctx.font = '900 8px Lato, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = G.mode === 'infection' ? '#84cc16' : '#f59e0b';
        ctx.fillText(G.mode === 'potato' ? 'POTATO' : 'IT!', cx, y - (label ? 13 : 6) + Math.sin(performance.now() * 0.008) * 2 - 3 - lift);
        ctx.shadowBlur = 0;
        if (G.mode === 'potato') { // the fuse burning down
            const left = clamp(1 - (G.clock - r.itSince) / POTATO_FUSE, 0, 1);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
            ctx.fillRect(x - 3, y - (label ? 21 : 14) - lift, w + 6, 3);
            ctx.fillStyle = left > 0.35 ? '#fbbf24' : '#ef4444';
            ctx.fillRect(x - 3, y - (label ? 21 : 14) - lift, (w + 6) * left, 3);
        }
    }
    ctx.restore();
}

/** Draw a runner wearing a skin onto another canvas (the Style menu's pictures). skin '' is the plain runner. state:
 *  { facing, sliding, frozen } to show other poses. */
export function drawSkinPreview(target, skin, w = 44, h = 56, scale = 2.4, state = {}) {
    const saved = ctx;
    ctx = target;
    try {
        const sk = SKIN_BY_ID[skin];
        const p = PALETTES[G.paletteIndex % PALETTES.length];
        target.save();
        target.clearRect(0, 0, w, h);
        const r = makeRunner('preview', { grounded: true, skin: sk ? skin : '', bodyColor: p.body, scarfColor: p.scarf, hatColor: p.hat, facing: state.facing || 1, sliding: !!state.sliding, frozen: !!state.frozen });
        if (r.sliding) r.h = 7;
        const rh = r.sliding ? 7 : 18;
        const up = Math.max(sk?.pad || 0, sk?.top || 0); // room for what stands above the head
        target.setTransform(scale, 0, 0, scale, (w - 14 * scale) / 2, (h - (rh + up + 3) * scale) / 2 + up * scale);
        drawRunner(r);
        target.restore();
    } finally { ctx = saved; }
}
export function drawGrapple(r) {
    if (!r.grapple.active) return;
    const sx = r.x + r.w / 2;
    const sy = r.y + 5;
    const { ax, ay } = r.grapple;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = SKIN_BY_ID[r.skin]?.colors.scarf || r.scarfColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(ax, ay, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
}

/** Small readout pill at the top of the screen. */
function hudPill(text, row = 0, color = '#e2e8f0') {
    ctx.save();
    baseTransform(); // on the screen, not in the level (the camera does not move it)
    ctx.font = '700 12px Lato, sans-serif';
    ctx.textAlign = 'center';
    const wd = ctx.measureText(text).width + 22;
    const y = 10 + row * 26;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(view.w / 2 - wd / 2, y, wd, 21, 10);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, view.w / 2, y + 15);
    ctx.restore();
}

/** Round info for the tag variants. */
export function drawVariantHud() {
    if (isOverdue()) { overdueDraw(); return; }
    if (!isTag() || G.mode === 'tag') return;
    const all = participants();
    const alive = all.filter((p) => !p.out);
    if (G.mode === 'infection') hudPill(`Infected ${alive.filter((p) => p.isIt).length} / ${alive.length}`, 0, '#bef264');
    if (G.mode === 'freeze') {
        const runners = alive.filter((p) => !p.isIt);
        hudPill(`Frozen ${runners.filter((p) => p.frozen).length} / ${runners.length}   (touch a frozen runner to thaw)`, 0, '#bfdbfe');
    }
    if (G.mode === 'potato') {
        const left = Math.max(0, POTATO_FUSE - (G.clock - local.itSince));
        hudPill(local.isIt && !local.out ? `FUSE ${left.toFixed(1)}s: pass it on!` : `${alive.length} left`, 0, local.isIt ? '#fdba74' : '#e2e8f0');
        if (local.out) hudPill('You are out this round', 1, '#fca5a5');
    }
    if (G.round.timer > 0) hudPill(`${G.round.text}  Next round in ${Math.ceil(G.round.timer)}`, 1, '#fde68a');
}

// ===========================================================================
// DEV TOOLS (only reachable with developer mode on)
// ===========================================================================
/** Apply the dev switches to the local runner. */
export function applyDevFlags() {
    local.fly = DEV && G.dev.fly;
    local.infJumps = DEV && G.dev.infJumps;
}

/** Click-to-teleport: screen pixels in, design space out. */
export function teleportLocal(clientX, clientY) {
    const p = toDesign(clientX, clientY);
    local.x = clamp(p.x - local.w / 2, 0, view.w - local.w);
    local.y = clamp(p.y - local.h / 2, 0, view.h - local.h);
    local.vx = local.vy = 0;
    local.grapple.active = false;
}

export function drawDebug() {
    if (!DEV) return;
    const d = G.dev;
    ctx.save();
    if (d.hitboxes) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        G.solids.forEach((s) => ctx.strokeRect(s.x, s.y, s.w, s.h));
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
        G.platforms.forEach((p) => { ctx.strokeStyle = p.spring ? 'rgba(74, 222, 128, 0.95)' : 'rgba(34, 211, 238, 0.9)'; ctx.strokeRect(p.x, p.y, p.w, p.h); });
        ctx.strokeStyle = 'rgba(74, 222, 128, 1)';
        for (const r of [local, ...G.remotes.values(), ...activeBots()]) ctx.strokeRect(r.x, r.y, r.w, r.h);
        if (local.grapple.active) {
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
            ctx.beginPath();
            ctx.arc(local.grapple.ax, local.grapple.ay, local.grapple.length, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    if (d.stats) {
        const lines = [
            `${G.fps.toFixed(0)} fps   ${G.mode}/${G.room}   players ${1 + G.remotes.size}`,
            `pos ${local.x.toFixed(0)}, ${local.y.toFixed(0)}   vel ${local.vx.toFixed(0)}, ${local.vy.toFixed(0)}`,
            `grounded ${local.grounded}  wall ${local.wallSide}  jumps ${local.jumpsLeft}  dash ${pfOn() && PF.dashMode === 'charges' ? 'charge ' + local.dashCharges : 'cd ' + Math.max(0, local.dashCooldown).toFixed(2)}`,
            `world ${view.w.toFixed(0)}x${view.h.toFixed(0)}  scale ${view.s.toFixed(2)}  solids ${G.solids.length}  ledges ${G.platforms.length}`,
        ];
        ctx.font = '600 10px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'left';
        const wd = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(view.w - wd - 8, 8, wd, lines.length * 14 + 8);
        ctx.fillStyle = '#e2e8f0';
        lines.forEach((l, i) => ctx.fillText(l, view.w - wd - 2, 23 + i * 14));
    }
    ctx.restore();
}

// ===========================================================================
// LEVELS & THE LEVEL EDITOR (Platformer)
// ===========================================================================
// The Platformer plays on its own level instead of the page. A level is a plain JSON file (see README):
//   cards   solid boxes        ledges  one-way platforms      springs  bouncy pads
//   flags   checkpoints, in order (the last one finishes the race)       pickups  coins: they refill your dashes
//   boosts  speed boost zones you pass through: they bring you up to their speed (power) their way (dir, in degrees)
//   drains  dash drains: not solid; while you are inside one, all your dashes are gone
//   flags   type: none (checkpoint, in order), "any" (finish: any one of them, after the checkpoints), "trigger"
//           (touch it and every object with the same key appears). Objects with a key are hidden until then.
//   spawn   where you start (the point your feet stand on)
// Every level is LEVEL_W x LEVEL_H design units, (0, 0) is the top-left corner and the floor is y = LEVEL_H.
// Anything that comes from outside (a file, a link, another player) goes through sanitizeLevel first.

const MAX_OBJECTS = 200;
const DIMS = ['both', 'a', 'b'];
const LEVEL_KEY = 'scb-level';

/** The starting map. This is the same as maps/basic.json and is used if the maps folder cannot be read. */
export function defaultLevel() {
    return {
        name: 'Basic',
        spawn: { x: 310, y: 500 },
        cards: [
            { x: 300, y: 500, w: 160, h: 120, dim: 'both' },
            { x: 470, y: 500, w: 160, h: 120, dim: 'both' },
            { x: 640, y: 500, w: 160, h: 120, dim: 'both' },
            { x: 810, y: 500, w: 160, h: 120, dim: 'both' },
        ],
        ledges: [],
        springs: [],
        boosts: [],
        drains: [],
        portals: [],
        flags: [{ x: 960, y: 500 }],
        pickups: [],
        texts: [],
        moves: [],
    };
}

const finite = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(clamp(n, lo, hi) * 10) / 10 : fallback;
};

function cleanRect(o, minW, minH, fixedH, isCard = false) {
    if (!o || typeof o !== 'object') return null;
    const w = finite(o.w, minW, LEVEL_W, NaN);
    const h = fixedH ?? finite(o.h, minH, LEVEL_H, NaN);
    const x = finite(o.x, 0, LEVEL_W - w, NaN);
    const y = finite(o.y, 0, LEVEL_H - h, NaN);
    if (![w, h, x, y].every(Number.isFinite)) return null;
    const rect = { x, y, w, h, dim: DIMS.includes(o.dim) ? o.dim : 'both' };
    if (isCard && o.noWallJump === true) rect.noWallJump = true; // these two are only written when they are on
    if (isCard && o.noGrapple === true) rect.noGrapple = true;
    if (isCard && o.grav === true) rect.grav = true; // a gravity block (only written when it is one)
    else if (isCard && o.gravBack === true) rect.gravBack = true; // or a gravity restore block (never both)
    if (isCard && PHASE_EXITS.includes(o.phaseExit)) rect.phaseExit = o.phaseExit; // phase into it: out this side (not written = nearest)
    const key = cleanKey(o.key);
    if (key) rect.key = key; // hidden until a trigger flag with this key is touched
    return rect;
}
/** A card's phase exit: phasing into it (flipping dimension, or it appearing on you) always pushes you out of this side, even
 *  straight through the whole card. Cards without one push you out the usual way. */
export const PHASE_EXITS = ['left', 'right', 'up', 'down'];
/** Trigger keys: whole numbers 1 to KEY_MAX (0 or anything else = no key). */
export const KEY_MAX = 99;
const cleanKey = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= KEY_MAX ? n : 0; };
/** A flag: a checkpoint (no type), a finish flag ("any") or a trigger flag ("trigger", with a key). */
function cleanFlag(o) {
    const p = cleanPoint(o);
    if (!p) return null;
    if (o.type === 'any') p.type = 'any';
    else if (o.type === 'trigger') { p.type = 'trigger'; p.key = cleanKey(o.key) || 1; }
    return p;
}

/** Speed boosts: 8 directions (degrees, 0 = right, 90 = up), power in speed units. */
export const BOOST_DIRS = [0, 45, 90, 135, 180, 225, 270, 315];
export const BOOST_POWER = { min: 100, max: 2000, def: 700 };
const BOOST_MAX_SPEED = 2400; // a safety cap on total speed after a push (no tunnelling through cards)
function cleanBoost(o) {
    const rect = cleanRect(o, 16, 16);
    if (!rect) return null;
    const dir = Number(o.dir);
    rect.dir = BOOST_DIRS.includes(dir) ? dir : 0;
    rect.power = finite(o.power, BOOST_POWER.min, BOOST_POWER.max, BOOST_POWER.def);
    return rect;
}
/** A portal: a zone with a link number (1 to 99); two with the same number are the two ends. */
function cleanPortal(o) {
    const rect = cleanRect(o, 16, 16);
    if (!rect) return null;
    const n = Math.round(Number(o.link));
    rect.link = Number.isFinite(n) ? clamp(n, 1, KEY_MAX) : 1;
    return rect;
}
/** A line of text on the map (decoration and hints). */
function cleanText(o) {
    if (!o || typeof o !== 'object') return null;
    const x = finite(o.x, 0, LEVEL_W, NaN);
    const y = finite(o.y, 0, LEVEL_H, NaN);
    const text = String(o.text ?? '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 80);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !text) return null;
    return { x, y, text, size: finite(o.size, 8, 96, 20) };
}

export const COIN_R = 6, COIN_R_MIN = 4, COIN_R_MAX = 60; // a coin's radius (6 unless the map says otherwise)
/** A coin: a point, and a radius only when it is not the usual one (so older maps keep their best times). */
function cleanPickup(o) {
    const p = cleanPoint(o);
    if (!p) return null;
    const r = Math.round(Number(o.r));
    if (Number.isFinite(r) && r !== COIN_R) p.r = clamp(r, COIN_R_MIN, COIN_R_MAX);
    return p;
}
function cleanPoint(o) {
    if (!o || typeof o !== 'object') return null;
    const x = finite(o.x, 0, LEVEL_W, NaN);
    const y = finite(o.y, 0, LEVEL_H, NaN);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

const cleanList = (list, fn) => (Array.isArray(list) ? list.slice(0, MAX_OBJECTS).map(fn).filter(Boolean) : []);

/** Turn anything into a safe level, or null if it is not a level at all. Builds a fresh object, so nothing
 *  from the input (extra keys, huge lists, odd types) survives. */
export function sanitizeLevel(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (!['spawn', 'cards', 'ledges', 'springs', 'boosts', 'drains', 'portals', 'flags', 'pickups', 'texts'].some((k) => k in raw)) return null; // not a level at all
    const name = String(raw.name ?? 'Untitled').replace(/[^\w .\-]/g, '').trim().slice(0, 40) || 'Untitled';
    return {
        name,
        spawn: cleanPoint(raw.spawn) || { x: 100, y: LEVEL_H },
        cards: cleanList(raw.cards, (o) => cleanRect(o, 8, 8, undefined, true)),
        ledges: cleanList(raw.ledges, (o) => cleanRect(o, 8, 4, 12)),
        springs: cleanList(raw.springs, (o) => cleanRect(o, 16, 4, 14)),
        boosts: cleanList(raw.boosts, cleanBoost),
        drains: cleanList(raw.drains, (o) => cleanRect(o, 8, 8)),
        portals: cleanList(raw.portals, cleanPortal),
        flags: cleanList(raw.flags, cleanFlag),
        pickups: cleanList(raw.pickups, cleanPickup),
        texts: cleanList(raw.texts, cleanText),
        moves: Array.isArray(raw.moves) ? MOVE_IDS.filter((m) => raw.moves.includes(m)) : [], // moves only this map has
    };
}

function loadSavedLevel() {
    try {
        const raw = localStorage.getItem(LEVEL_KEY);
        return raw ? sanitizeLevel(JSON.parse(raw)) : null;
    } catch (e) { return null; }
}

/** The level being played or edited. */
export const LEVEL = { data: defaultLevel() };

const MAP_INDEX = new Map(); // layout key -> place in MAPS.list (so a key from another player finds its level)
/** The built-in maps in play order (read from maps/1-index.json). index is -1 while you are on your own map. */
export const MAPS = { list: [{ name: LEVEL.data.name, level: defaultLevel(), world: 0 }], worlds: [{ name: 'Maps', start: 0, count: 1 }], index: 0, loaded: false }; // loaded: the list came from the maps folder

// --- best times -------------------------------------------------------------
// Every map (told apart by its layout, not its name) keeps your best time and the ghost of that run in the
// browser. Change anything about a map's layout and it is a different map with no time yet. Names and text
// are decoration and do not count.
const RECORDS_KEY = 'scb-records';
const RECORD_KEY = /^[a-z0-9]{1,10}\.\d{1,6}$/; // a layout key (defined before RECORDS: loadRecords needs it straight away)
const EXTRA_RECORDS = 80; // times kept for maps that are not in a world (your own maps, old layouts): the newest ones
const RECORDS = loadRecords();
syncRecord(); // load this map's best time and ghost

function saveLevelLocal() {
    try { localStorage.setItem(LEVEL_KEY, levelToJson()); } catch (e) {}
}

/** The readable file format: one object per line, so it is easy to read and to edit by hand. */
export function levelToJson(L = LEVEL.data) {
    const rows = (a) => (a.length ? `[\n${a.map((o) => '    ' + JSON.stringify(o)).join(',\n')}\n  ]` : '[]');
    return `{
  "format": "super-class-bros-level",
  "version": 1,
  "name": ${JSON.stringify(L.name)},
  "size": [${LEVEL_W}, ${LEVEL_H}],
  "spawn": ${JSON.stringify(L.spawn)},
${L.moves.length ? `  "moves": ${JSON.stringify(L.moves)},\n` : ''}  "cards": ${rows(L.cards)},
  "ledges": ${rows(L.ledges)},
  "springs": ${rows(L.springs)},
  "boosts": ${rows(L.boosts)},
  "drains": ${rows(L.drains)},
  "portals": ${rows(L.portals)},
  "flags": ${rows(L.flags)},
  "pickups": ${rows(L.pickups)},
  "texts": ${rows(L.texts)}
}
`;
}

/** Use a level (already sanitized). index is its place in the built-in maps, or -1 for your own map.
 *  Every map starts in dimension A. */
function setLevel(data, index = -1) {
    LEVEL.data = data;
    MAPS.index = index;
    PF.dim = 0;
    PF.race.doneKey = ''; // a new level: not finished yet (the Party waits on this)
    local.gravFlip = false;
    local.portalLock = 0;
    setSel([]);
    EDIT.drag = null;
    EDIT.box = null;
    levelChanged(false);
}

/** Load a level from untrusted data (a file, a link, another player). Returns true if it was usable.
 *  It becomes "your map". */
export function applyLevel(raw) {
    const data = sanitizeLevel(raw);
    if (!data) return false;
    setLevel(data);
    saveLevelLocal();
    return true;
}

export function clearLevel() {
    setLevel({ name: 'Untitled', spawn: { x: 100, y: LEVEL_H }, cards: [], ledges: [], springs: [], boosts: [], drains: [], portals: [], flags: [], pickups: [], texts: [], moves: [] });
    saveLevelLocal();
}

/** The editor's Moves boxes: which of MOVE_IDS this map turns on. It becomes your own map, like any other change. */
export function setLevelMoves(list) {
    LEVEL.data.moves = MOVE_IDS.filter((m) => list.includes(m));
    levelChanged();
}
export function setLevelName(name) {
    LEVEL.data.name = String(name).replace(/[^\w .\-]/g, '').trim().slice(0, 40) || 'Untitled';
    MAPS.index = -1;
    saveLevelLocal();
    bridge.mapChanged();
}

/** Anything about the map that matters for a race. A best time only makes sense on exactly this layout. */
function levelSignature(L = LEVEL.data) {
    const parts = [L.spawn, L.cards, L.ledges, L.springs, L.flags, L.pickups]; // not the name or the texts
    if (L.boosts.length) parts.push(L.boosts); // only when there are any, so maps without boosts keep their best times
    if (L.drains.length) parts.push({ drains: L.drains });
    if (L.portals.length) parts.push({ portals: L.portals }); // only when there are any, so older maps keep their best times
    if (L.moves.length) parts.push({ moves: L.moves }); // a map with extra moves is raced separately // only when there are any, so older maps keep their best times
    return JSON.stringify(parts);
}

/** A short code for a map's layout, used to find its best time. */
/** level object -> its key (cleared by levelChanged; not used while editing, where maps change in place). It is made on first use:
 *  mapKey already runs while this file is still loading, before the editor exists. */
var keyCache = null; // (var, not let: mapKey runs before this line does)
function editingNow() { try { return EDIT.on; } catch (e) { return false; } }
export function mapKey(L = LEVEL.data) {
    const use = !editingNow();
    if (use && keyCache?.has(L)) return keyCache.get(L);
    const s = levelSignature(L);
    const key = hashString(s).toString(36) + '.' + s.length;
    if (use) (keyCache || (keyCache = new WeakMap())).set(L, key);
    return key;
}

/** One saved record, checked: anything from storage or from an account goes through this. null if it is not usable. */
function cleanRecord(key, rec) {
    if (!RECORD_KEY.test(key) || !rec || typeof rec !== 'object') return null;
    const best = Number(rec.best);
    if (!(best > 0 && best < 3600)) return null;
    const ghost = Array.isArray(rec.ghost)
        ? rec.ghost.slice(0, 3000).filter((g) => Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1])).map((g) => [g[0], g[1], g[2] === -1 ? -1 : 1])
        : [];
    return { best, ghost, at: Number(rec.at) || 0, s: rec.s === 1 ? 1 : 0 }; // s: the ghost starts at GO
}
function loadRecords() {
    const out = {};
    try {
        const raw = JSON.parse(localStorage.getItem(RECORDS_KEY) || '{}');
        for (const [key, rec] of Object.entries(raw).slice(0, 500)) { // anything odd in storage is ignored
            const r = cleanRecord(key, rec);
            if (r) out[key] = r;
        }
    } catch (e) { // no storage, or it could not be read: start empty, but keep a copy so the next save does not lose it
        console.warn('Could not read the saved times', e);
        try { const raw = localStorage.getItem(RECORDS_KEY); if (raw) localStorage.setItem(`${RECORDS_KEY}-backup`, raw); } catch (e2) { /* storage blocked */ }
    }
    return out;
}
// --- accounts: the app (cloud.js) copies records to and from an account; the faster time always wins ----------
/** A copy of every saved record: { key: { best, ghost, at, s } }. */
export const getRecords = () => JSON.parse(JSON.stringify(RECORDS));
export const hasRecords = () => Object.keys(RECORDS).length > 0;
/** Merge records from an account: [{ key, best, ghost, at, s }]. A faster time replaces the one saved here. Returns
 *  the keys whose time here is faster than the account's (or missing there), so they can be sent up. */
export function mergeRecords(list) {
    const remote = new Map();
    for (const item of (Array.isArray(list) ? list : []).slice(0, 200)) {
        const r = cleanRecord(String(item?.key || ''), item);
        if (r) remote.set(item.key, r);
    }
    let changed = false;
    for (const [key, r] of remote) if (!RECORDS[key] || r.best < RECORDS[key].best) { RECORDS[key] = r; changed = true; }
    const push = Object.keys(RECORDS).filter((k) => !remote.has(k) || RECORDS[k].best < remote.get(k).best);
    if (changed) { saveRecords(); syncRecord(); bridge.mapChanged(); checkProgressUnlocks(); }
    return { changed, push };
}
/** Remove every saved time from this browser (the account keeps its own copy). */
export function clearRecords() {
    for (const k of Object.keys(RECORDS)) delete RECORDS[k];
    saveRecords();
    syncRecord();
    bridge.mapChanged();
}

function saveRecords() {
    if (MAPS.loaded) { // (before the worlds have loaded it is not known which maps are in them, so nothing is dropped)
        const keep = new Set(MAPS.list.map((m) => mapKey(m.level))); // times for maps in a world are never dropped
        const extra = Object.keys(RECORDS).filter((k) => !keep.has(k)); // maps from the editor and old layouts pile up: keep the newest
        extra.sort((a, b) => RECORDS[b].at - RECORDS[a].at).slice(EXTRA_RECORDS).forEach((k) => delete RECORDS[k]);
    }
    try { localStorage.setItem(RECORDS_KEY, JSON.stringify(RECORDS)); } catch (e) { /* storage full or blocked */ }
}

/** Load the best time and ghost that belong to the map on screen. */
function syncRecord() {
    const R = PF.race;
    const rec = RECORDS[mapKey()];
    R.sig = levelSignature();
    R.best = rec ? rec.best : null;
    R.ghost = rec ? rec.ghost : [];
    R.ghostStart = !rec || rec.s === 1; // older ghosts begin 0.1 s in; their start point is worked out when drawn
    R.rec = [];
}

/** Best time on a map (a level object), or null. */
export const bestTimeOf = (L) => RECORDS[mapKey(L)]?.best ?? null;

/** The campaign: your best time on each built-in map, and their total once every map has one. */
export function campaign() {
    const rows = MAPS.list.map((m) => ({ name: m.name, best: bestTimeOf(m.level) }));
    const done = rows.filter((r) => r.best !== null).length;
    return { rows, done, total: rows.length, sum: rows.length && done === rows.length ? rows.reduce((s, r) => s + r.best, 0) : null };
}

// ===========================================================================
// SKINS AND UNLOCKS
// ===========================================================================
// Skins (skins.js) are earned. Which ones you have, and the counters behind some of them, are saved in this browser
// and, with an account, follow you: unlocks are added together and counters keep the larger value.
//   grad     every level finished              gold    Gold time or better on every level that has a dev ghost
//   ghost    faster than the dev time on every level that has a dev ghost
//   ninja    30 s un-tagged against hard bots, no other players        clock    alive for a minute in Overdue
//   crispy   blown up by the Hot Potato        medic   10 runners unfrozen       zombie   10 runners infected
//   builder  a map saved from the level editor
const UNLOCKS_KEY = 'scb-unlocks';
const STATS_KEY = 'scb-stats';
const STAT_NAMES = ['thawed', 'infected', 'safeBest', 'overdueBest'];
export const SAFE_SECONDS = 30;
export const COMET_SPEED = 1000;  // Comet: a rope slingshot at least this fast
export const PANCAKE_STACKS = 4;  // Short Stack: this many slide stacks in a row (the top slide speed)
export const OVERDUE_SECONDS = 60;
export const STAT_GOAL = 10;
function loadUnlocks() {
    const out = {};
    try { for (const [id, at] of Object.entries(JSON.parse(localStorage.getItem(UNLOCKS_KEY) || '{}'))) if (SKIN_BY_ID[id]) out[id] = Number(at) || 1; } catch (e) { /* none yet */ }
    return out;
}
function loadStats() {
    const out = Object.fromEntries(STAT_NAMES.map((k) => [k, 0]));
    try { const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}'); for (const k of STAT_NAMES) { const v = Number(raw[k]); if (v > 0 && v < 1e6) out[k] = v; } } catch (e) { /* none yet */ }
    return out;
}
const UNLOCKED = loadUnlocks(); // skin id -> when it was earned
const STATS = loadStats();
const saveUnlocks = () => { try { localStorage.setItem(UNLOCKS_KEY, JSON.stringify(UNLOCKED)); } catch (e) { /* storage blocked */ } };
const saveStats = () => { try { localStorage.setItem(STATS_KEY, JSON.stringify(STATS)); } catch (e) { /* storage blocked */ } };
export const ownsSkin = (id) => id in UNLOCKED;
// Skins granted to your account by the developer (the grants collection in the database, which only the project owner
// can write). They are held in memory only, read after signing in, and let you wear a skin without earning it.
const GRANTED = new Set();
/** What you may wear: a skin granted to your account, or one you have earned. Developer mode can also try every
 *  skin that is not secret (a secret skin, see skins.js, is only ever worn by whoever has it). */
export const canWearSkin = (id) => {
    const s = SKIN_BY_ID[id];
    return !!s && (GRANTED.has(id) || ownsSkin(id) || (DEV && !s.secret));
};
/** The account's grants (a list of skin ids), or [] after signing out. A worn skin you no longer have is taken off. */
export function setGrants(list) {
    GRANTED.clear();
    for (const id of Array.isArray(list) ? list : []) if (SKIN_BY_ID[id]) GRANTED.add(id);
    if (G.skin && !canWearSkin(G.skin)) setSkin('');
    bridge.grantsChanged();
}
export const validSkin = (id) => (SKIN_BY_ID[id] ? id : '');
/** Wear a skin ('' = none). Returns false if it is not yours yet. */
export function setSkin(id) {
    if (id && !canWearSkin(id)) return false;
    G.skin = id || '';
    local.skin = G.skin;
    return true;
}
/** Earn a skin: a message, and the account is told. */
export function unlockSkin(id) {
    if (!SKIN_BY_ID[id] || id in UNLOCKED) return false;
    UNLOCKED[id] = Date.now();
    saveUnlocks();
    popText(local.x + local.w / 2, local.y - 26, 'NEW SKIN!', '#fbbf24', 1.8);
    spawnParticles(local.x + local.w / 2, local.y + local.h / 2, '#fbbf24', 24);
    bridge.unlocked(id);
    bridge.progressChanged();
    return true;
}
function addStat(name) {
    STATS[name] = (STATS[name] || 0) + 1;
    saveStats();
    bridge.progressChanged();
    return STATS[name];
}
const dirtyBest = {};
const savedFloor = {};
/** A best that grows every frame (a streak, a round): kept in memory, saved about once a second, sent to the account when it ends. */
function noteBest(name, v) {
    if (!(v > STATS[name])) return;
    STATS[name] = v;
    dirtyBest[name] = true;
    if (Math.floor(v) > (savedFloor[name] || 0)) { savedFloor[name] = Math.floor(v); saveStats(); }
}
function flushBest(name) {
    if (!dirtyBest[name]) return;
    dirtyBest[name] = false;
    saveStats();
    bridge.progressChanged();
}
/** Staying un-tagged ("not IT") against hard bots with nobody else in the room: the Shadow Ninja streak. */
function trackSafeStreak(dt) {
    const bs = activeBots();
    const ok = G.remotes.size === 0 && bs.length > 0 && bs.every((b) => b.level === 'hard')
        && !local.isIt && !local.frozen && !local.out && G.round.timer <= 0;
    if (!ok) { if (G.safeFor > 0) { G.safeFor = 0; flushBest('safeBest'); } return; }
    G.safeFor += dt;
    noteBest('safeBest', G.safeFor);
    if (G.safeFor >= SAFE_SECONDS) unlockSkin('ninja');
}
/** How many levels with a dev ghost you have Gold (or better) and the dev time on. */
function medalTally() {
    let withGhost = 0, golds = 0, devs = 0;
    for (const m of MAPS.list) {
        const mi = medalInfo(m.level);
        if (!mi) continue;
        withGhost++;
        if (mi.medal && (mi.medal.id === 'gold' || mi.medal.id === 'dev')) golds++;
        if (mi.beatDev) devs++;
    }
    return { withGhost, golds, devs };
}
/** The three skins that come from your times: the campaign, every Gold time, every dev time. */
export function checkProgressUnlocks() {
    if (!MAPS.loaded) return; // the level list is still the single built-in map
    const c = campaign();
    if (c.total && c.done === c.total) unlockSkin('grad');
    const t = medalTally();
    if (t.withGhost && t.golds === t.withGhost) unlockSkin('gold');
    if (t.withGhost && t.devs === t.withGhost) unlockSkin('ghost');
    for (const w of MAPS.worlds) { const id = WORLD_SKINS[w.name]; if (id && w.count && worldDone(w) === w.count) unlockSkin(id); }
    const hard = MAPS.list.map((m) => mapKey(m.level)).filter((k) => TARGETS.has(k)); // the secret one: beat every time in best_times.json
    if (hard.length && hard.every((k) => RECORDS[k]?.best < TARGETS.get(k))) unlockSkin('devil');
}
/** The skin for finishing every map of a world (a world is matched by its title). */
const WORLD_SKINS = { Bot: 'bolt', Warp: 'rift', Grapple: 'spider', Community: 'pal' };
const worldDone = (w) => MAPS.list.slice(w.start, w.start + w.count).filter((m) => bestTimeOf(m.level) !== null).length;
// The times to beat for the secret skin: dev-ghosts/best_times.json (a file from Export times). Only maps whose layout is
// still the one in the file count, so a map you change stops being part of the challenge until the file is exported again.
const TARGETS = new Map(); // layout key -> the time to beat
export function setTargetTimes(raw) {
    TARGETS.clear();
    if (raw?.format === 'super-class-bros-times' && Array.isArray(raw.records)) {
        for (const r of raw.records.slice(0, 300)) { const t = Number(r?.best); if (RECORD_KEY.test(String(r?.key)) && t > 0 && t < 3600) TARGETS.set(r.key, t); }
    }
    checkProgressUnlocks();
}
/** The Save file button in the level editor: a map with something to stand on and a flag counts as made. */
export function mapMade() {
    if (LEVEL.data.cards.length && LEVEL.data.flags.length) unlockSkin('builder');
}
/** Where you are on a skin, for the Style menu. */
export function skinProgress(id) {
    const f = (v, goal) => `${Math.min(Math.floor(v), goal)} / ${goal}`;
    if (id === 'grad') { const c = campaign(); return `${c.done} / ${c.total} levels`; }
    if (id === 'gold' || id === 'ghost') { const t = medalTally(); return `${id === 'gold' ? t.golds : t.devs} / ${t.withGhost} levels`; }
    const w = MAPS.worlds.find((x) => WORLD_SKINS[x.name] === id);
    if (w) return `${worldDone(w)} / ${w.count} maps`;
    if (id === 'ninja') return `best ${f(STATS.safeBest, SAFE_SECONDS)} s`;
    if (id === 'clock') return `best ${f(STATS.overdueBest, OVERDUE_SECONDS)} s`;
    if (id === 'medic') return f(STATS.thawed, STAT_GOAL);
    if (id === 'zombie') return f(STATS.infected, STAT_GOAL);
    return '';
}
// --- accounts: unlocks are added together, counters keep the larger value ---------------------------------------
export function getProgress() { return { unlocks: Object.keys(UNLOCKED), stats: { ...STATS } }; }
export const hasLocalProgress = () => Object.keys(UNLOCKED).length > 0 || STAT_NAMES.some((k) => STATS[k] > 0);
/** Merge progress from an account. Returns { changed: this device learned something, localAhead: this device knows more }. */
export function mergeProgress(remote) {
    let changed = false, localAhead = false;
    const ids = new Set((Array.isArray(remote?.unlocks) ? remote.unlocks : []).filter((id) => SKIN_BY_ID[id]));
    for (const id of ids) if (!(id in UNLOCKED)) { UNLOCKED[id] = Date.now(); changed = true; }
    for (const id of Object.keys(UNLOCKED)) if (!ids.has(id)) localAhead = true;
    const rs = remote && typeof remote.stats === 'object' && remote.stats ? remote.stats : {};
    for (const k of STAT_NAMES) {
        const rv = Number(rs[k]) > 0 && Number(rs[k]) < 1e6 ? Number(rs[k]) : 0;
        if (rv > STATS[k]) { STATS[k] = rv; changed = true; } else if (STATS[k] > rv) localAhead = true;
    }
    if (changed) { saveUnlocks(); saveStats(); bridge.mapChanged(); }
    return { changed, localAhead };
}
/** Everything saved here that belongs to an account: times, ghosts, skins and counters (and the skin being worn). */
export const hasLocalData = () => hasRecords() || hasLocalProgress();
export function clearLocalData() {
    clearRecords();
    for (const k of Object.keys(UNLOCKED)) delete UNLOCKED[k];
    for (const k of STAT_NAMES) STATS[k] = 0;
    saveUnlocks();
    saveStats();
    setSkin('');
    bridge.mapChanged();
}
// --- dev ghosts and medals --------------------------------------------------
// The dev's best runs live in the dev-ghosts folder (listed in dev-ghosts/1-index.json), one file per map, matched to a
// map by its layout key. A map with a dev ghost has medals: Bronze, Silver and Gold times a little slower than the dev
// time, and Dev for beating it. Players only see the next medal to aim for. The Dev ghost (and the dev time) show
// once they have Gold, so the dev's times never put anyone off, and go away again once they beat the dev time. Beating the dev time gives you a faint yellow glow on
// that map. In developer mode the Dev ghost always shows, and (with the switch on) beating it downloads the new file.
export const MEDALS = [ // best first; mul: how much slower than the dev time
    { id: 'dev', label: 'Dev', icon: '★', mul: 1 },
    { id: 'gold', label: 'Gold', icon: '🥇', mul: 1.15 },
    { id: 'silver', label: 'Silver', icon: '🥈', mul: 1.35 },
    { id: 'bronze', label: 'Bronze', icon: '🥉', mul: 1.7 },
];
const DEV_GHOSTS = new Map(); // layout key -> { map, time, frames, start }
const DEV_AUTOSAVE_KEY = 'scb-dev-ghost-autosave';
export const DEV_GHOST_OPTS = { autoSave: (() => { try { return localStorage.getItem(DEV_AUTOSAVE_KEY) === '1'; } catch (e) { return false; } })() };
export function setDevGhostAutoSave(on) {
    DEV_GHOST_OPTS.autoSave = !!on;
    try { localStorage.setItem(DEV_AUTOSAVE_KEY, on ? '1' : ''); } catch (e) { /* storage blocked */ }
}
/** A ghost file (from the dev-ghosts folder), checked like everything else that is loaded. */
function cleanDevGhost(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const key = String(raw.key || '');
    const time = Number(raw.time);
    if (!/^[a-z0-9]{1,10}\.\d{1,6}$/.test(key) || !(time > 0 && time < 3600)) return null;
    const frames = (Array.isArray(raw.frames) ? raw.frames : []).slice(0, 3000)
        .filter((g) => Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1])).map((g) => [g[0], g[1], g[2] === -1 ? -1 : 1]);
    if (!frames.length) return null;
    const medals = {}; // optional hand-set medal times (seconds) instead of the automatic ones
    for (const id of MEDAL_IDS) { const v = Number(raw[id]); if (v > 0 && v < 3600) medals[id] = Math.round(v * 1000) / 1000; }
    return { key, time, frames, start: raw.start === true, medals, map: String(raw.map || '').replace(/[^\w .\-]/g, '').slice(0, 40) };
}
const MEDAL_IDS = ['gold', 'silver', 'bronze'];
/** A dev ghost as a file (the format the dev-ghosts folder uses). */
const ghostFile = (g) => ({ format: 'super-class-bros-ghost', version: 2, map: g.map, key: g.key, time: +g.time.toFixed(3), ...g.medals, start: g.start, frames: g.frames });
/** The app loads the dev-ghosts folder and hands the files over. */
export function setDevGhosts(raws) {
    DEV_GHOSTS.clear();
    for (const raw of Array.isArray(raws) ? raws : []) {
        const g = cleanDevGhost(raw);
        if (g && !(DEV_GHOSTS.get(g.key)?.time < g.time)) DEV_GHOSTS.set(g.key, g); // two files for one layout: the faster wins
    }
    bridge.mapChanged();
    checkProgressUnlocks();
}
/** Layout keys of the maps in worlds with "devTimes": false in maps/worlds.json (see setBuiltinMaps). */
const NO_DEV_TIMES = new Set();
export const devGhostOf = (L = LEVEL.data) => { const k = mapKey(L); return NO_DEV_TIMES.has(k) ? null : DEV_GHOSTS.get(k) || null; };
/** Medal times are rounded up to the tenth of a second (the dev time is not). */
export const ceilTenth = (t) => Math.ceil(t * 10 - 1e-6) / 10;
/** A medal's time: the dev time for Dev; a hand-set time from the ghost file if it has one; otherwise MEDALS'
 *  multiplier, of the dev time, or (when Gold is set by hand) of the Gold time, so Silver and Bronze stay slower. */
function medalTime(g, m) {
    if (m.id === 'dev') return g.time;
    if (g.medals?.[m.id]) return ceilTenth(g.medals[m.id]);
    const gold = g.medals?.gold;
    const base = gold ? gold / MEDALS.find((x) => x.id === 'gold').mul : g.time;
    return ceilTenth(base * m.mul);
}
const hasMedal = (best, g, m) => best !== null && (m.id === 'dev' ? best < g.time : best <= medalTime(g, m));
/** Medals on a map: the one you have, the next one to aim for, and whether you may see the Dev ghost. */
export function medalInfo(L = LEVEL.data, best = bestTimeOf(L)) {
    const g = devGhostOf(L);
    if (!g) return null;
    const i = MEDALS.findIndex((m) => hasMedal(best, g, m));
    const medal = i >= 0 ? MEDALS[i] : null;
    const nextM = i === 0 ? null : MEDALS[i < 0 ? MEDALS.length - 1 : i - 1];
    return {
        dev: g.time, medal, beatDev: medal?.id === 'dev',
        next: nextM ? { ...nextM, time: medalTime(g, nextM) } : null,
        times: Object.fromEntries(MEDALS.map((m) => [m.id, medalTime(g, m)])),
        seeDev: DEV || i === 1, // only while you have Gold and have not beaten the dev yet (always in developer mode)
    };
}
/** Where you stand when GO shows: the spawn point, after falling for the countdown. For older ghosts that start
 *  0.1 s into the run. Worked out once per layout. */
let startCache = { sig: '', pt: null };
function ghostStartPoint() {
    const sig = levelSignature();
    if (startCache.sig === sig) return startCache.pt;
    const p = levelSpawn();
    const probe = makeRunner('probe', { x: p.x, y: p.y });
    const dim = PF.dim;
    if (dim !== 0) { PF.dim = 0; scanWorld(); }
    for (let i = 0; i < COUNTDOWN * 60; i++) stepRunner(probe, 1 / 60, NO_INPUT);
    if (dim !== 0) { PF.dim = dim; scanWorld(); }
    startCache = { sig, pt: [+probe.x.toFixed(1), +probe.y.toFixed(1), 1] };
    return startCache.pt;
}
/** A ghost's frames with the start point first (sample i is at i x 0.1 s). */
const withStart = (frames, hasStart) => (hasStart || !frames.length ? frames : [ghostStartPoint(), ...frames]);
function ghostPos(frames, t) {
    const k = Math.max(0, t / 0.1);
    const a = frames[Math.min(frames.length - 1, Math.floor(k))];
    const b = frames[Math.min(frames.length - 1, Math.floor(k) + 1)];
    const f = k - Math.floor(k);
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, facing: a[2] };
}
/** Developer mode with the switch on: a run faster than the dev ghost (or the first run on a map without one) becomes
 *  the new dev ghost. The file is downloaded (put it in the dev-ghosts folder, replacing the old one). */
function maybeSaveDevGhost(time, frames) {
    if (!DEV || !DEV_GHOST_OPTS.autoSave || NO_DEV_TIMES.has(mapKey())) return ''; // (not in a world without dev times)
    const old = devGhostOf();
    if (old && !(time < old.time)) return '';
    const data = { format: 'super-class-bros-ghost', version: 2, map: LEVEL.data.name, key: mapKey(), time: +time.toFixed(3), ...(old?.medals || {}), start: true, frames: frames.slice(0, 3000) }; // keeps hand-set medal times
    DEV_GHOSTS.set(data.key, cleanDevGhost(data)); // use it straight away
    const name = `ghost-${LEVEL.data.name}.json`;
    bridge.saveGhost(data, name);
    return `   New dev ghost: ${name} downloaded (put it in dev-ghosts)`;
}
// --- developer console commands (scb.run(), scb.medals(), scb.setMedal()) ---------------------------------
const roundT = (t) => +t.toFixed(3);
/** Download a run on this level as a ghost file, whatever its time: 'best' (your best, the default) or 'last' (the
 *  last run you finished). The file is in the dev ghost format, so it can be used as one. */
export function exportRun(which = 'best') {
    const R = PF.race;
    const run = which === 'last' ? R.lastRun : R.best !== null ? { time: R.best, frames: withStart(R.ghost, R.ghostStart) } : null;
    if (!run || !run.frames?.length) return `No ${which === 'last' ? 'finished run' : 'best time'} on this level yet.`;
    const data = { format: 'super-class-bros-ghost', version: 2, map: LEVEL.data.name, key: mapKey(), time: roundT(run.time), start: true, frames: run.frames.slice(0, 3000) };
    const name = `run-${LEVEL.data.name}-${fmtTime(run.time).replace(':', 'm')}.json`;
    bridge.saveGhost(data, name);
    return `${name} downloaded (${fmtTime(run.time)}, ${data.frames.length} frames)`;
}
/** This level's dev time and medal times (and which ones are hand-set). */
export function medalTimes() {
    const g = devGhostOf();
    if (!g) return 'This level has no dev ghost yet, so no medals.';
    const mi = medalInfo();
    const list = MEDALS.map((m) => `${m.icon} ${m.label} ${fmtTime(mi.times[m.id])}${m.id === 'dev' ? '' : g.medals[m.id] ? ' (set by hand)' : ' (automatic)'}`).join('   ');
    const t = MEDALS.map((m) => mi.times[m.id]); // should get slower: dev, gold, silver, bronze
    const bad = t.some((v, i) => i > 0 && v < t[i - 1]);
    return bad ? `${list}\nWarning: these are out of order (each medal should be slower than the one above it). Set the others too.` : list;
}
/** Set a medal time on this level's dev ghost: setMedal('gold') uses your best time here, setMedal('gold', 1.4) sets
 *  1.4 s, setMedal('gold', null) goes back to the automatic time. Rounded up to the tenth. Downloads the updated
 *  ghost-<map>.json. */
export function setMedal(id, seconds) {
    if (!MEDAL_IDS.includes(id)) return `Use 'gold', 'silver' or 'bronze'.`;
    const g = devGhostOf();
    if (!g) return 'This level has no dev ghost yet: record one first (Auto-save in the Developer box).';
    const t = seconds === undefined ? PF.race.best : seconds;
    if (t === null) delete g.medals[id];
    else if (!(Number(t) > 0 && Number(t) < 3600)) return seconds === undefined ? 'No best time on this level yet.' : 'That is not a time in seconds.';
    else g.medals[id] = ceilTenth(Number(t)); // medal times are whole tenths, rounded up
    const name = `ghost-${LEVEL.data.name}.json`;
    bridge.saveGhost(ghostFile(g), name);
    bridge.mapChanged();
    return `${medalTimes()}\n${name} downloaded: put it in dev-ghosts, replacing the old one.`;
}
/** Forget the best time and ghost of a map (the one on screen unless told otherwise). */
export function resetRecord(L = LEVEL.data) {
    const key = mapKey(L);
    const had = !!RECORDS[key];
    delete RECORDS[key];
    saveRecords();
    if (had) bridge.recordChanged(key, null);
    if (key === mapKey()) { PF.race.best = null; PF.race.ghost = []; PF.race.rec = []; }
    bridge.mapChanged();
    return had;
}

// --- ghost display, and exporting / importing times -------------------------------------------------------
const GHOST_SHOW_KEY = 'scb-ghost-show';
/** Which race ghosts are drawn: the Dev ghost, and the ghost of your best run (this only hides them; nothing is deleted). */
export const GHOST_SHOW = { dev: true, best: true, rivals: true };
try { Object.assign(GHOST_SHOW, Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(GHOST_SHOW_KEY) || '{}')).filter(([k, v]) => k in GHOST_SHOW && typeof v === 'boolean'))); } catch (e) { /* default: both shown */ }
export function setGhostShown(which, on) {
    if (!(which in GHOST_SHOW)) return;
    GHOST_SHOW[which] = !!on;
    try { localStorage.setItem(GHOST_SHOW_KEY, JSON.stringify(GHOST_SHOW)); } catch (e) { /* storage blocked */ }
}
/** Every best time and ghost as one downloadable file. Returns a message. */
export function exportTimes() {
    const names = new Map(MAPS.list.map((m) => [mapKey(m.level), m.name]));
    const records = Object.entries(RECORDS).map(([key, r]) => ({ key, map: names.get(key) || '', best: +r.best.toFixed(3), at: r.at, s: r.s, ghost: r.ghost }));
    if (!records.length) return 'No best times to export yet.';
    const player = String(G.name || '').replace(/[^\w .\-]/g, '').trim().slice(0, 14); // whose runs these are, for whoever races them
    bridge.saveGhost({ format: 'super-class-bros-times', version: 1, player, records }, `super-class-bros-times${player ? '-' + player.replace(/ /g, '-') : ''}.json`);
    return `Exported ${records.length} best time${records.length === 1 ? '' : 's'} with their ghosts.`;
}
/** Developer mode: load a times file (from Export times) or a single ghost file (a dev ghost or a run from scb.run()).
 *  Each becomes your best on its level if it is faster than what you have. Returns a message. */
export function importTimes(raw) {
    if (!DEV) return 'Importing is only in developer mode for now.';
    let list = [];
    if (raw?.format === 'super-class-bros-times' && Array.isArray(raw.records)) list = raw.records.slice(0, 200);
    else if (raw && typeof raw === 'object' && raw.key && Array.isArray(raw.frames)) list = [{ key: raw.key, best: raw.time, ghost: raw.frames, s: raw.start === true ? 1 : 0, at: Date.now() }];
    else return 'That is not a times file or a ghost file.';
    const keys = list.map((r) => String(r?.key || '')).filter((k) => RECORD_KEY.test(k));
    const before = new Map(keys.map((k) => [k, RECORDS[k]?.best ?? null]));
    mergeRecords(list);
    let used = 0;
    for (const k of keys) if (RECORDS[k] && RECORDS[k].best !== before.get(k)) { used++; bridge.recordChanged(k, RECORDS[k]); } // an account stores it too
    return used ? `Imported ${used} time${used === 1 ? '' : 's'} (the faster time is kept when you already had one).` : 'Nothing imported: no usable time in it, or you already have faster ones.';
}
// --- rival ghosts ---------------------------------------------------------------------------------------------------
// Anyone can import a times file (from Export times) or a single ghost file and race those runs as rival ghosts. They
// never touch your own times, ghosts, medals or skins. Up to MAX_RIVALS are kept in this browser, each under a name
// (the player in the file, or the file name).
const RIVALS_KEY = 'scb-rivals';
const MAX_RIVALS = 5;
const RIVAL_COLORS = [['#0d9488', '#5eead4', '#115e59'], ['#db2777', '#f9a8d4', '#9d174d'], ['#ea580c', '#fdba74', '#9a3412'], ['#4f46e5', '#a5b4fc', '#3730a3'], ['#65a30d', '#bef264', '#3f6212']];
const cleanName = (v) => String(v || '').replace(/[^\w .\-]/g, '').trim().slice(0, 14);
/** A rival's runs, checked: { layout key: { time, frames, start } }. */
function cleanRivalMaps(list) {
    const maps = {};
    for (const item of (Array.isArray(list) ? list : []).slice(0, 200)) {
        const key = String(item?.key || '');
        const r = cleanRecord(key, item);
        if (r && r.ghost.length) maps[key] = { time: r.best, frames: r.ghost, start: r.s === 1 };
    }
    return maps;
}
export const RIVALS = (() => {
    try { return (JSON.parse(localStorage.getItem(RIVALS_KEY) || '[]') || []).slice(0, MAX_RIVALS).map((r) => ({ name: cleanName(r?.name) || 'Rival', maps: cleanRivalMaps(Object.entries(r?.maps || {}).map(([key, m]) => ({ key, best: m?.time, ghost: m?.frames, s: m?.start ? 1 : 0 }))) })).filter((r) => Object.keys(r.maps).length); } catch (e) { return []; }
})();
function saveRivals() {
    try { localStorage.setItem(RIVALS_KEY, JSON.stringify(RIVALS)); return true; } catch (e) { return false; } // too big for this browser's storage
}
/** Load a times file or a ghost file as a rival. name: what to call them if the file does not say. Returns a message. */
export function importRival(raw, name = '') {
    let list = [];
    if (raw?.format === 'super-class-bros-times' && Array.isArray(raw.records)) list = raw.records;
    else if (raw && typeof raw === 'object' && raw.key && Array.isArray(raw.frames)) list = [{ key: raw.key, best: raw.time, ghost: raw.frames, s: raw.start === true ? 1 : 0 }];
    else return 'That is not a times file or a ghost file.';
    const maps = cleanRivalMaps(list);
    const n = Object.keys(maps).length;
    if (!n) return 'No usable runs in it.';
    const who = cleanName(raw.player) || cleanName(name) || 'Rival';
    const old = RIVALS.findIndex((r) => r.name === who);
    if (old >= 0) RIVALS.splice(old, 1); // the same rival again: their newer file replaces the old one
    RIVALS.push({ name: who, maps });
    while (RIVALS.length > MAX_RIVALS) RIVALS.shift();
    const kept = saveRivals();
    rivalRunners.length = 0;
    bridge.mapChanged();
    const levels = MAPS.list.filter((m) => maps[mapKey(m.level)]).length;
    return `Racing ${who}: ${n} run${n === 1 ? '' : 's'}, on ${levels} of your levels${kept ? '' : ' (too big to keep after a reload)'}.`;
}
export function removeRival(i) {
    if (!RIVALS[i]) return;
    RIVALS.splice(i, 1);
    saveRivals();
    rivalRunners.length = 0;
    bridge.mapChanged();
}
/** The rivals' times on a map: [{ name, time }], fastest first. */
export const rivalTimes = (L = LEVEL.data) => { const k = mapKey(L); return RIVALS.filter((r) => r.maps[k]).map((r) => ({ name: r.name, time: r.maps[k].time })).sort((a, b) => a.time - b.time); };
const rivalRunners = [];
function drawRivals(t) {
    if (!GHOST_SHOW.rivals) return;
    const k = mapKey();
    RIVALS.forEach((rv, i) => {
        const m = rv.maps[k];
        if (!m) return;
        if (!rivalRunners[i]) { const c = RIVAL_COLORS[i % RIVAL_COLORS.length]; rivalRunners[i] = makeRunner(`rival-${i}`, { ghost: true, bodyColor: c[0], scarfColor: c[1], hatColor: c[2] }); }
        Object.assign(rivalRunners[i], ghostPos(withStart(m.frames, m.start), t));
        drawRunner(rivalRunners[i], `${rv.name} ${fmtTime(m.time)}`);
    });
}
/** 4.32s, or 1:05.32 */
export function fmtTime(s) {
    return s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}` : `${s.toFixed(2)}s`;
}

/** The map changed: rebuild the collision world and load that map's best time and ghost. */
function levelChanged(edited = true) {
    keyCache?.delete(LEVEL.data); // the layout may have changed
    if (levelArt) levelArt.sig = ''; // and its picture
    scanWorld();
    if (edited) { // you changed a map: it is now your own copy, and it is remembered by the browser
        MAPS.index = -1;
        saveLevelLocal();
    }
    if (levelSignature() !== PF.race.sig) syncRecord(); // a different layout: a different best time
    bridge.mapChanged();
}

// --- the built-in maps -----------------------------------------------------
function loadMap(i) { setLevel(sanitizeLevel(MAPS.list[i].level), i); }

/** Replace the built-in maps with the ones read from the maps folder (raw JSON, checked here). Takes the worlds in order,
 *  [{ name, maps: [raw level, ...] }, ...] (a plain list of levels counts as one world). The levels play in that order. */
export function setBuiltinMaps(input) {
    const worlds = Array.isArray(input) && input.some((w) => Array.isArray(w?.maps)) ? input : [{ name: 'Maps', maps: input }];
    const list = [], info = [];
    for (const w of worlds.slice(0, 12)) {
        const start = list.length;
        for (const raw of (Array.isArray(w?.maps) ? w.maps : []).slice(0, 50)) {
            const level = list.length < 100 && sanitizeLevel(raw);
            if (level) list.push({ name: level.name, level, world: info.length });
        }
        info.push({ name: String(w?.name || 'Maps').replace(/[^\w .\-]/g, '').trim().slice(0, 30) || 'Maps', start, count: list.length - start, devTimes: w?.devTimes !== false });
    }
    if (!list.length) return false;
    const showingBuiltin = MAPS.index >= 0;
    MAPS.list = list;
    MAPS.worlds = info;
    MAP_INDEX.clear();
    list.forEach((m, i) => { const k = mapKey(m.level); if (!MAP_INDEX.has(k)) MAP_INDEX.set(k, i); });
    NO_DEV_TIMES.clear(); // maps in a world without dev times: no Dev ghost, no medals, and no new dev ghost is saved for them
    for (const m of list) if (!info[m.world].devTimes) NO_DEV_TIMES.add(mapKey(m.level));
    if (showingBuiltin && !EDIT.on) { // show the file's version of the map you are on
        loadMap(Math.min(MAPS.index, list.length - 1));
        if (G.active && isPlatformer()) bridge.respawn();
    } else bridge.mapChanged();
    MAPS.loaded = true;
    checkProgressUnlocks();
    return true;
}

/** The place in the built-in maps of the level with this layout key, or -1 (a map of someone's own). */
export const mapIndexOf = (key) => (MAP_INDEX.has(key) ? MAP_INDEX.get(key) : -1);
/** "Bot - Slide Rule" for a layout key, 'a map of their own' for one that is not built in, '' for none. */
export function levelLabelOf(key) {
    if (!key) return '';
    const i = mapIndexOf(key);
    return i < 0 ? 'a map of their own' : `${MAPS.worlds[MAPS.list[i].world]?.name || 'Maps'} · ${MAPS.list[i].name}`;
}
/** Party: hold = '' (normal), 'follow' (you stay with another player, so you do not move on by yourself) or 'wait'
 *  (you have finished and wait for the player you are with). note is shown while you are finished. */
export function setPartyHold(hold, note = '') {
    PF.advanceHold = hold === 'follow' || hold === 'wait' ? hold : '';
    PF.partyNote = note || '';
}
/** Go to built-in map number i (wraps around). Returns its name. */
export function selectMap(i) {
    const n = MAPS.list.length;
    const index = ((i % n) + n) % n;
    loadMap(index);
    if (G.active && isPlatformer()) bridge.respawn(); // start at the new map's spawn
    return MAPS.list[index].name;
}

export const nextMap = (step = 1) => selectMap((MAPS.index < 0 ? 0 : MAPS.index) + step);

/** Back to the first built-in map (the editor's "First map" button). */
export function resetLevel() { loadMap(0); }

/** Is there a map of your own saved in this browser? */
export const hasSavedMap = () => !!loadSavedLevel();

/** Go back to the map you last edited or loaded. */
export function useSavedMap() {
    const saved = loadSavedLevel();
    if (!saved) return false;
    setLevel(saved);
    if (G.active && isPlatformer()) bridge.respawn();
    return true;
}

/** "Tutorial 2/16: Jump" or "Your map: Name" */
export function mapLabel() {
    const w = MAPS.worlds[MAPS.list[MAPS.index]?.world];
    return MAPS.index >= 0 && w ? `${w.name} ${MAPS.index - w.start + 1}/${w.count}: ${LEVEL.data.name}` : `Your map: ${LEVEL.data.name}`;
}

/** Top-left of the runner when it spawns. */
export function levelSpawn() {
    const s = LEVEL.data.spawn;
    return { x: s.x - local.w / 2, y: s.y - STAND_H };
}

/** Level objects as collision boxes. Only the active dimension is solid (all of them while editing). */
function buildLevelWorld() {
    const L = LEVEL.data;
    const useDim = PF.dimensions && !EDIT.on;
    const cur = PF.dim ? 'b' : 'a';
    const show = (o) => (EDIT.on || !o.key || PF.triggered.has(o.key)) && (!useDim || o.dim === 'both' || o.dim === cur);
    const box = (o, extra = {}) => ({ x: o.x, y: o.y, w: o.w, h: o.h, ...extra });
    G.solids = L.cards.filter(show).map((o) => box(o, { noWallJump: !!o.noWallJump, noGrapple: !!o.noGrapple, grav: !!o.grav, gravBack: !!o.gravBack, phaseExit: o.phaseExit || null }));
    PF.hasGrav = G.solids.some((s) => s.grav || s.gravBack);
    PF.mirror = null;
    PF.phaseExits = G.solids.some((s) => s.phaseExit);
    G.platforms = [...L.ledges.filter(show).map((o) => box(o)), ...L.springs.filter(show).map((o) => box(o, { spring: true }))];
    PF.pickups = L.pickups.map((p, id) => ({ id, x: p.x, y: p.y, r: p.r || COIN_R }));
    PF.boosts = L.boosts.map((o, id) => ({ ...o, id })).filter(show);
    PF.drains = L.drains.filter(show).map((o) => box(o));
    PF.portals = L.portals.filter(show).map((o, id) => box(o, { id, link: o.link }));
}

// --- editor model ----------------------------------------------------------
// The app draws the toolbar and forwards the pointer and keys; everything about what a click does is here.
// Selection: sels is everything selected, sel is the last one picked. Select tool: click to pick, shift-click
// to add or remove, drag on empty space to box-select, drag a selected thing to move the whole selection.
export const EDIT = {
    on: false, tool: 'select', snap: 10, dim: 'both',
    sel: null, sels: [], drag: null, box: null,
    boostDir: 0, boostPower: BOOST_POWER.def, // what the next boost gets (the last ones you picked)
    portalLink: 1,                            // what the next portal gets
    coinR: COIN_R,                            // what the next coin gets
    flagType: 'order', flagKey: 1,            // what the next flag gets
    clip: null, pasteCount: 0, hover: { x: 0, y: 0 }, hoverSet: false,
};

const TOOL_KIND = { card: 'cards', nwcard: 'cards', ledge: 'ledges', spring: 'springs', boost: 'boosts', drain: 'drains', gravcard: 'cards', gravback: 'cards', portal: 'portals', flag: 'flags', pickup: 'pickups' };
const RECT_SPEC = {
    cards: { minW: 16, minH: 16, defW: 160, defH: 120 },
    ledges: { minW: 16, fixedH: 12, defW: 120 },
    springs: { minW: 24, fixedH: 14, defW: 80 },
    boosts: { minW: 16, minH: 16, defW: 60, defH: 60 },
    drains: { minW: 8, minH: 8, defW: 60, defH: 60 },
    portals: { minW: 16, minH: 16, defW: 40, defH: 80 },
};
const LISTS = ['cards', 'ledges', 'springs', 'boosts', 'drains', 'portals', 'flags', 'pickups', 'texts'];
const isRectKind = (k) => k in RECT_SPEC;
const snapv = (v) => (EDIT.snap ? Math.round(v / EDIT.snap) * EDIT.snap : Math.round(v));
const same = (a, b) => a.kind === b.kind && a.index === b.index;
const getItem = (ref) => (ref.kind === 'spawn' ? LEVEL.data.spawn : LEVEL.data[ref.kind]?.[ref.index]);

function setSel(list) {
    EDIT.sels = list;
    EDIT.sel = list.length ? list[list.length - 1] : null;
}

export function setEditing(on) {
    EDIT.on = !!on;
    EDIT.drag = null;
    EDIT.box = null;
    if (!on) setSel([]);
    keyCache?.delete(LEVEL.data); // whatever was edited: work the key and the picture out again
    if (levelArt) levelArt.sig = '';
    scanWorld(); // everything is solid while editing, the dimension filter returns afterwards
}

export function setEditorTool(tool) {
    EDIT.tool = tool;
    EDIT.drag = null;
    EDIT.box = null;
}

/** The one selected object (for the number boxes): { kind, index, item }. Null if nothing or several are selected. */
export function selectedItem() {
    if (EDIT.sels.length !== 1) return null;
    const ref = EDIT.sels[0];
    const item = getItem(ref);
    return item ? { ...ref, item } : null;
}

/** Everything that is selected: [{ kind, index, item }]. */
export function selectedItems() {
    return EDIT.sels.map((ref) => ({ ...ref, item: getItem(ref) })).filter((s) => s.item);
}

/** The area an object occupies (for picking and for drawing the selection). */
function boundsOf(kind, o) {
    if (kind === 'spawn') return { x: o.x - 8, y: o.y - STAND_H, w: 16, h: STAND_H };
    if (kind === 'pickups') { const rr = Math.max(9, (o.r || COIN_R) + 3); return { x: o.x - rr, y: o.y - rr, w: rr * 2, h: rr * 2 }; }
    if (kind === 'flags') return { x: o.x - 12, y: o.y - 34, w: 30, h: 34 };
    if (kind === 'texts') return { x: o.x, y: o.y - o.size, w: Math.max(16, o.text.length * o.size * 0.56), h: o.size * 1.3 };
    return { x: o.x, y: o.y, w: o.w, h: o.h };
}

const inside = (b, x, y, pad = 0) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
const intersects = (a, b) => a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;

/** What is under this point? Thin things (springs, ledges) win over cards; the corner of a box is a resize handle. */
function hitTest(x, y) {
    const L = LEVEL.data;
    if (inside(boundsOf('spawn', L.spawn), x, y, 2)) return { kind: 'spawn' };
    for (const kind of ['texts', 'flags', 'pickups']) {
        for (let i = L[kind].length - 1; i >= 0; i--) if (inside(boundsOf(kind, L[kind][i]), x, y, 2)) return { kind, index: i };
    }
    for (const kind of ['springs', 'ledges', 'boosts', 'drains', 'portals', 'cards']) {
        for (let i = L[kind].length - 1; i >= 0; i--) {
            const o = L[kind][i];
            if (!inside(boundsOf(kind, o), x, y, kind === 'cards' ? 0 : 3)) continue;
            const handle = x >= o.x + o.w - 10 && y >= o.y + o.h - 10 && o.w >= 24;
            return { kind, index: i, handle };
        }
    }
    return null;
}

/** Keep an object inside the level. */
function fit(kind, o) {
    if (isRectKind(kind)) {
        o.w = clamp(o.w, RECT_SPEC[kind].minW, LEVEL_W);
        o.h = RECT_SPEC[kind].fixedH ?? clamp(o.h, RECT_SPEC[kind].minH, LEVEL_H);
        o.x = clamp(o.x, 0, LEVEL_W - o.w);
        o.y = clamp(o.y, 0, LEVEL_H - o.h);
    } else if (kind === 'spawn') {
        o.x = clamp(o.x, 8, LEVEL_W - 8);
        o.y = clamp(o.y, STAND_H, LEVEL_H);
    } else {
        o.x = clamp(o.x, 0, LEVEL_W);
        o.y = clamp(o.y, 0, LEVEL_H);
        if (kind === 'texts') o.size = clamp(Number(o.size) || 20, 8, 96);
    }
}

/** The box a group of objects covers (points count as a single spot). */
function groupExtent(entries) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const { kind, o } of entries) {
        const w = isRectKind(kind) ? o.w : 0;
        const h = isRectKind(kind) ? o.h : 0;
        minX = Math.min(minX, o.x);
        minY = Math.min(minY, o.y);
        maxX = Math.max(maxX, o.x + w);
        maxY = Math.max(maxY, o.y + h);
    }
    return { minX, minY, maxX, maxY };
}

/** Move objects from their starting positions by (dx, dy), keeping the whole group inside the level.
 *  Returns the shift that was actually used. */
function shiftGroup(refs, origs, dx, dy) {
    const ex = groupExtent(refs.map((r, i) => ({ kind: r.kind, o: origs[i] })));
    const sx = clamp(dx, -ex.minX, LEVEL_W - ex.maxX);
    const sy = clamp(dy, -ex.minY, LEVEL_H - ex.maxY);
    refs.forEach((r, i) => {
        const it = getItem(r);
        it.x = origs[i].x + sx;
        it.y = origs[i].y + sy;
        fit(r.kind, it);
    });
    return { dx: sx, dy: sy };
}

function removeItem({ kind, index }) {
    if (kind === 'spawn') return;
    LEVEL.data[kind].splice(index, 1);
    setSel([]);
}

/** Select everything the box touches (plus anything that was already selected with shift). */
function selectInBox(base) {
    const b = EDIT.box;
    const area = { x: Math.min(b.x1, b.x2), y: Math.min(b.y1, b.y2), w: Math.abs(b.x2 - b.x1), h: Math.abs(b.y2 - b.y1) };
    const L = LEVEL.data;
    const found = [];
    if (intersects(boundsOf('spawn', L.spawn), area)) found.push({ kind: 'spawn' });
    for (const kind of LISTS) L[kind].forEach((o, index) => { if (intersects(boundsOf(kind, o), area)) found.push({ kind, index }); });
    const merged = [...base];
    for (const f of found) if (!merged.some((s) => same(s, f))) merged.push(f);
    setSel(merged);
}

/** Pointer events in design units. type: 'down' | 'move' | 'up'. additive (shift / ctrl held) adds to the selection. */
export function editorPointer(type, rawX, rawY, additive = false) {
    if (!EDIT.on) return;
    const x = clamp(rawX, 0, LEVEL_W);
    const y = clamp(rawY, 0, LEVEL_H);
    EDIT.hover = { x, y };
    EDIT.hoverSet = true;
    const L = LEVEL.data;

    if (type === 'down') {
        const tool = EDIT.tool;
        if (tool === 'select') {
            const one = selectedItem();
            if (one && one.kind === 'pickups' && !additive) { // the handle on the right edge of a selected coin: drag it to resize
                const rr = one.item.r || COIN_R;
                if (Math.abs(x - (one.item.x + rr)) <= 7 && Math.abs(y - one.item.y) <= 7) { EDIT.drag = { mode: 'coin', changed: false }; return; }
            }
            const hit = hitTest(x, y);
            if (hit) {
                const ref = { kind: hit.kind, index: hit.index };
                const picked = EDIT.sels.some((s) => same(s, ref));
                if (additive && picked) { setSel(EDIT.sels.filter((s) => !same(s, ref))); EDIT.drag = null; return; }
                if (additive) setSel([...EDIT.sels, ref]);
                else if (!picked) setSel([ref]);
                const resize = hit.handle && EDIT.sels.length === 1 && hit.kind !== 'spawn';
                // A plain click (no drag) on one thing of a group picks just that thing; dragging moves the whole group.
                const collapse = picked && EDIT.sels.length > 1 ? ref : null;
                EDIT.drag = { mode: resize ? 'resize' : 'move', sx: x, sy: y, origs: EDIT.sels.map((s) => ({ ...getItem(s) })), changed: false, collapse };
            } else { // empty space: draw a selection box
                const base = additive ? [...EDIT.sels] : [];
                setSel(base);
                EDIT.drag = { mode: 'box', base };
                EDIT.box = { x1: x, y1: y, x2: x, y2: y };
            }
        } else if (tool === 'erase') {
            const hit = hitTest(x, y);
            if (hit && hit.kind !== 'spawn') { removeItem(hit); levelChanged(); }
        } else if (tool === 'spawn') {
            L.spawn = { x: snapv(x), y: snapv(y) };
            fit('spawn', L.spawn);
            setSel([{ kind: 'spawn' }]);
            EDIT.drag = { mode: 'move', sx: x, sy: y, origs: [{ ...L.spawn }], changed: true };
        } else if (tool === 'text') {
            if (L.texts.length >= MAX_OBJECTS) return;
            const p = { x: snapv(x), y: snapv(y), text: 'Text', size: 20 };
            fit('texts', p);
            L.texts.push(p);
            setSel([{ kind: 'texts', index: L.texts.length - 1 }]);
            EDIT.drag = { mode: 'move', sx: x, sy: y, origs: [{ ...p }], changed: true };
        } else if (tool === 'flag' || tool === 'pickup') {
            const kind = TOOL_KIND[tool];
            if (L[kind].length >= MAX_OBJECTS) return;
            const p = { x: snapv(x), y: snapv(y) };
            if (kind === 'flags' && EDIT.flagType !== 'order') { p.type = EDIT.flagType; if (p.type === 'trigger') p.key = EDIT.flagKey; }
            if (kind === 'pickups' && EDIT.coinR !== COIN_R) p.r = EDIT.coinR;
            fit(kind, p);
            L[kind].push(p);
            setSel([{ kind, index: L[kind].length - 1 }]);
            EDIT.drag = { mode: 'move', sx: x, sy: y, origs: [{ ...p }], changed: true };
        } else if (TOOL_KIND[tool]) { // card, ledge, spring: drag out a box
            const kind = TOOL_KIND[tool];
            if (L[kind].length >= MAX_OBJECTS) return;
            const o = { x: snapv(x), y: snapv(y), w: 0, h: RECT_SPEC[kind].fixedH ?? 0, dim: EDIT.dim };
            if (tool === 'nwcard') o.noWallJump = true;
            if (tool === 'gravcard') o.grav = true;
            if (tool === 'gravback') o.gravBack = true;
            if (kind === 'portals') o.link = EDIT.portalLink;
            if (kind === 'boosts') { o.dir = EDIT.boostDir; o.power = EDIT.boostPower; }
            L[kind].push(o);
            if (kind === 'portals') { // the second portal of a pair is placed: the next one starts a new pair
                const used = (n) => L.portals.filter((q) => q.link === n).length;
                if (used(o.link) >= 2) { let n = 1; while (n < KEY_MAX && used(n) >= 2) n++; EDIT.portalLink = n; }
            }
            setSel([{ kind, index: L[kind].length - 1 }]);
            EDIT.drag = { mode: 'create', sx: o.x, sy: o.y, changed: true };
        }
        return;
    }

    const d = EDIT.drag;
    if (!d) return;

    if (type === 'move') {
        if (d.mode === 'box') {
            EDIT.box.x2 = x;
            EDIT.box.y2 = y;
            selectInBox(d.base);
        } else if (d.mode === 'move') {
            const first = d.origs[0];
            const used = shiftGroup(EDIT.sels, d.origs, snapv(first.x + (x - d.sx)) - first.x, snapv(first.y + (y - d.sy)) - first.y);
            if (used.dx || used.dy) d.changed = true;
        } else {
            const sel = selectedItem();
            if (!sel) return;
            const { kind, item } = sel;
            if (d.mode === 'create') {
                const spec = RECT_SPEC[kind];
                const x2 = snapv(x);
                const y2 = snapv(y);
                item.x = Math.min(d.sx, x2);
                item.w = Math.abs(x2 - d.sx);
                if (!spec.fixedH) { item.y = Math.min(d.sy, y2); item.h = Math.abs(y2 - d.sy); }
            } else if (d.mode === 'coin') {
                const rr = clamp(Math.round(Math.abs(x - item.x)), COIN_R_MIN, COIN_R_MAX);
                if (rr === COIN_R) delete item.r; else item.r = rr;
                EDIT.coinR = rr;
                d.changed = true;
            } else if (d.mode === 'resize') {
                const o = d.origs[0];
                item.w = snapv(o.w + (x - d.sx));
                if (!RECT_SPEC[kind].fixedH) item.h = snapv(o.h + (y - d.sy));
                fit(kind, item);
                if (item.w !== o.w || item.h !== o.h) d.changed = true;
            }
        }
    } else if (type === 'up') {
        EDIT.drag = null;
        if (d.mode === 'box') { EDIT.box = null; return; }
        if (d.collapse && !d.changed) setSel([d.collapse]);
        if (d.mode === 'create') { // a plain click makes a default-sized box
            const sel = selectedItem();
            if (sel) {
                const spec = RECT_SPEC[sel.kind];
                if (sel.item.w < 10 && (spec.fixedH || sel.item.h < 10)) { sel.item.w = spec.defW; sel.item.h = spec.fixedH ?? spec.defH; }
                fit(sel.kind, sel.item);
            }
        }
        if (d.changed) levelChanged(); // only a real change makes it "your map" and resets the ghost
    }
}

/** Delete key / button: remove everything selected (the start point stays). */
export function editorDelete() {
    const refs = EDIT.sels.filter((s) => s.kind !== 'spawn');
    if (!refs.length) return false;
    const byKind = {};
    for (const r of refs) (byKind[r.kind] = byKind[r.kind] || []).push(r.index);
    for (const [kind, indexes] of Object.entries(byKind)) {
        for (const i of indexes.sort((a, b) => b - a)) LEVEL.data[kind].splice(i, 1); // from the end, so the numbers stay valid
    }
    setSel([]);
    levelChanged();
    return true;
}

/** Ctrl+C: remember what is selected (not the start point). Returns how many things. */
export function editorCopy() {
    const items = selectedItems().filter((s) => s.kind !== 'spawn');
    if (!items.length) return 0;
    EDIT.clip = items.map((s) => ({ kind: s.kind, item: JSON.parse(JSON.stringify(s.item)) }));
    EDIT.pasteCount = 0;
    return items.length;
}

/** Ctrl+X: copy, then delete. */
export function editorCut() {
    const n = editorCopy();
    if (n) editorDelete();
    return n;
}

/** Ctrl+V: put the copied things down and select them. With a position, the group's top-left corner goes
 *  there; without one, each paste lands a little further along so copies do not hide each other. */
export function editorPaste(atX = null, atY = null) {
    const clip = EDIT.clip;
    if (!clip || !clip.length) return 0;
    const ex = groupExtent(clip.map((c) => ({ kind: c.kind, o: c.item })));
    EDIT.pasteCount++;
    const step = Math.max(EDIT.snap || 0, 10);
    const tx = atX === null ? ex.minX + step * EDIT.pasteCount : snapv(atX);
    const ty = atY === null ? ex.minY + step * EDIT.pasteCount : snapv(atY);
    const dx = clamp(tx - ex.minX, -ex.minX, LEVEL_W - ex.maxX);
    const dy = clamp(ty - ex.minY, -ex.minY, LEVEL_H - ex.maxY);
    const made = [];
    for (const c of clip) {
        if (LEVEL.data[c.kind].length >= MAX_OBJECTS) continue;
        const item = JSON.parse(JSON.stringify(c.item));
        item.x += dx;
        item.y += dy;
        fit(c.kind, item);
        LEVEL.data[c.kind].push(item);
        made.push({ kind: c.kind, index: LEVEL.data[c.kind].length - 1 });
    }
    if (!made.length) return 0;
    setSel(made);
    levelChanged();
    return made.length;
}

/** Ctrl+D: copy and paste in one go, a little to the side. */
export function editorDuplicate() {
    return editorCopy() ? editorPaste(null, null) : 0;
}

/** Ctrl+A: select everything. */
export function editorSelectAll() {
    const refs = [{ kind: 'spawn' }];
    for (const kind of LISTS) LEVEL.data[kind].forEach((_, index) => refs.push({ kind, index }));
    setSel(refs);
    return refs.length;
}

export function editorSelectNone() { setSel([]); }

/** Arrow keys: move the selection by one snap step (one unit if snap is off). */
export function editorNudge(sx, sy) {
    const items = selectedItems();
    if (!items.length) return false;
    const step = EDIT.snap || 1;
    const used = shiftGroup(EDIT.sels, items.map((s) => ({ ...s.item })), sx * step, sy * step);
    if (used.dx || used.dy) levelChanged();
    return true;
}

/** Number boxes, the text box and the pickers. Position, size and text apply to one selected thing; the
 *  dimension and "no wall jump" apply to everything selected. */
export function updateSelected(patch) {
    const items = selectedItems();
    if (!items.length) return false;
    if (patch.dim && DIMS.includes(patch.dim)) for (const s of items) if (isRectKind(s.kind)) s.item.dim = patch.dim;
    if ('phaseExit' in patch) for (const s of items) if (s.kind === 'cards') { if (PHASE_EXITS.includes(patch.phaseExit)) s.item.phaseExit = patch.phaseExit; else delete s.item.phaseExit; }
    for (const flag of ['noWallJump', 'noGrapple', 'grav', 'gravBack']) { // card switches: stored only when on
        if (typeof patch[flag] !== 'boolean') continue;
        for (const s of items) {
            if (s.kind !== 'cards') continue;
            if (patch[flag]) { s.item[flag] = true; if (flag === 'grav') delete s.item.gravBack; if (flag === 'gravBack') delete s.item.grav; } // a flip block or a restore block, not both
            else delete s.item[flag];
        }
    }
    const flagsSel = items.filter((s) => s.kind === 'flags');
    if ('flagType' in patch && ['order', 'any', 'trigger'].includes(patch.flagType)) {
        EDIT.flagType = patch.flagType;
        for (const { item } of flagsSel) {
            delete item.type; delete item.key;
            if (patch.flagType !== 'order') item.type = patch.flagType;
            if (patch.flagType === 'trigger') item.key = EDIT.flagKey;
        }
    }
    if ('flagKey' in patch) {
        EDIT.flagKey = cleanKey(Math.round(Number(patch.flagKey))) || 1;
        for (const { item } of flagsSel) if (item.type === 'trigger') item.key = EDIT.flagKey;
    }
    if ('key' in patch) { // objects: appear when a trigger flag with this key is touched (0 = always there)
        const key = cleanKey(Math.round(Number(patch.key)));
        for (const s of items) if (isRectKind(s.kind)) { if (key) s.item.key = key; else delete s.item.key; }
    }
    if ('r' in patch && Number.isFinite(Number(patch.r))) { // coins: their size
        EDIT.coinR = clamp(Math.round(Number(patch.r)), COIN_R_MIN, COIN_R_MAX);
        for (const s of items) if (s.kind === 'pickups') { if (EDIT.coinR === COIN_R) delete s.item.r; else s.item.r = EDIT.coinR; }
    }
    if ('link' in patch && Number.isFinite(Number(patch.link))) { // portals: which pair they belong to
        EDIT.portalLink = clamp(Math.round(Number(patch.link)), 1, KEY_MAX);
        for (const s of items) if (s.kind === 'portals') s.item.link = EDIT.portalLink;
    }
    const boostsSel = items.filter((s) => s.kind === 'boosts');
    if ('dir' in patch && BOOST_DIRS.includes(Number(patch.dir))) {
        EDIT.boostDir = Number(patch.dir);
        for (const s of boostsSel) s.item.dir = EDIT.boostDir;
    }
    if ('power' in patch && Number.isFinite(Number(patch.power))) {
        EDIT.boostPower = clamp(Math.round(Number(patch.power)), BOOST_POWER.min, BOOST_POWER.max);
        for (const s of boostsSel) s.item.power = EDIT.boostPower;
    }
    const one = selectedItem();
    if (one) {
        const { kind, item } = one;
        if (kind === 'texts') {
            if ('text' in patch) item.text = String(patch.text).replace(/[\x00-\x1f\x7f]/g, '').slice(0, 80);
            if ('size' in patch && Number.isFinite(Number(patch.size))) item.size = Number(patch.size);
        }
        for (const k of ['x', 'y', 'w', 'h']) {
            if (k in patch && Number.isFinite(Number(patch[k])) && (isRectKind(kind) || k === 'x' || k === 'y')) item[k] = Number(patch[k]);
        }
        fit(kind, item);
    }
    levelChanged();
    return true;
}

// --- drawing ---------------------------------------------------------------
// Everything is told apart by a pattern or a shape and by how light it is, not only by colour (colour-blind friendly):
//   a plain card strip is sage; dimension A is light blue with "/" stripes; dimension B is dark violet with "\" stripes;
//   no wall jump is orange with vertical bars; no grapple is yellow with dots; both fade from orange into yellow with both.
const STRIP_COLORS = { both: ['#b4cfb8', '#7c9d82'], a: ['#7dd3fc', '#0ea5e9'], b: ['#8b5cf6', '#4c1d95'] };
const DIM_BORDER = { both: '#c7cdd1', a: '#0369a1', b: '#4c1d95' };
/** Paint the top strip of a card (or a ledge): a smooth gradient with its pattern on top. */
function paintStrip(x, y, w, h, dim, nwj, ng, plain = null) {
    if (w <= 0 || h <= 0) return;
    const ga = ctx.globalAlpha;
    const special = nwj || ng;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    let base;
    if (special) {
        base = ctx.createLinearGradient(x, 0, x + w, 0);
        base.addColorStop(0, nwj ? '#fb923c' : '#fde047');
        base.addColorStop(1, ng ? '#facc15' : '#ea580c');
    } else {
        base = ctx.createLinearGradient(0, y, 0, y + h);
        const [top, bottom] = plain || STRIP_COLORS[dim] || STRIP_COLORS.both;
        base.addColorStop(0, top);
        base.addColorStop(1, bottom);
    }
    ctx.fillStyle = base;
    ctx.fillRect(x, y, w, h);
    if (special) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
        const share = (px) => (nwj && ng ? (px - x) / w : null); // both: bars fade out and dots fade in, left to right
        if (nwj) for (let px = x + 4; px < x + w; px += 8) { const t = share(px); ctx.globalAlpha = ga * (t === null ? 1 : 1 - t); ctx.fillRect(px, y, 3, h); }
        if (ng) {
            for (let py = y + 4, row = 0; py < y + h + 4; py += 8, row++) {
                for (let px = x + 4 + (row % 2) * 4; px < x + w; px += 8) {
                    const t = share(px);
                    ctx.globalAlpha = ga * (t === null ? 1 : t);
                    ctx.beginPath(); ctx.arc(px, py, 1.9, 0, Math.PI * 2); ctx.fill();
                }
            }
        }
        ctx.globalAlpha = ga;
    } else if (dim === 'a' || dim === 'b') {
        ctx.lineWidth = 3;
        ctx.strokeStyle = dim === 'a' ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.5)';
        for (let px = x - h; px < x + w; px += 9) {
            ctx.beginPath();
            if (dim === 'a') { ctx.moveTo(px, y + h); ctx.lineTo(px + h, y); } else { ctx.moveTo(px, y); ctx.lineTo(px + h, y + h); }
            ctx.stroke();
        }
    }
    const sheen = ctx.createLinearGradient(0, y, 0, y + h); // light on top, fading down: a smooth strip, not a flat band
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
}
const TAU2 = Math.PI * 2;
/** Flag colours by state, as [light, dark] for the gradient. Checkpoints: red before the race, yellow for the next one,
 *  grey for later ones, green once done. Finish flags: purple. Trigger flags: blue, green once used. */
const FLAG_COLORS = {
    check: { idle: ['#fca5a5', '#dc2626'], next: ['#fef08a', '#eab308'], later: ['#e2e8f0', '#94a3b8'], done: ['#86efac', '#16a34a'] },
    finish: { idle: ['#d8b4fe', '#9333ea'], next: ['#e9d5ff', '#a855f7'], later: ['#f3e8ff', '#d8b4fe'] },
    trigger: { idle: ['#93c5fd', '#2563eb'], done: ['#86efac', '#16a34a'] },
};
/** A flag: a pennant (checkpoint or finish, the finish with a star) or a small square banner (trigger, with its key). Filled
 *  with a gradient and a soft light on top like the cards, with a thin dark outline. */
function drawFlag(f, kind, state, label, pulse) {
    const top = f.y - 34;
    ctx.save();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, top);
    ctx.stroke();
    const shape = () => {
        ctx.beginPath();
        if (kind === 'trigger') ctx.rect(f.x, top, 18, 13); // a square banner
        else { ctx.moveTo(f.x, top); ctx.lineTo(f.x + 20, top + 7); ctx.lineTo(f.x, top + 14); ctx.closePath(); }
    };
    const [light, dark] = (FLAG_COLORS[kind][state] || FLAG_COLORS[kind].idle);
    const g = ctx.createLinearGradient(f.x, top, f.x + 14, top + 14);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    if (state === 'next') { ctx.globalAlpha = 0.7 + 0.3 * pulse; ctx.shadowColor = dark; ctx.shadowBlur = 8 * pulse; } // the next one pulses
    shape();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.clip();
    const sheen = ctx.createLinearGradient(0, top, 0, top + 14);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(f.x, top, 22, 14);
    ctx.restore();
    shape();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (label) {
        ctx.font = '800 9px Lato, sans-serif';
        ctx.textAlign = 'center';
        const lx = f.x + (kind === 'trigger' ? 9 : 6), ly = top + 10;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = kind === 'trigger' ? 'rgba(15, 23, 42, 0.75)' : 'rgba(255, 255, 255, 0.85)'; // a halo, so it reads on the gradient
        ctx.strokeText(label, lx, ly);
        ctx.fillStyle = kind === 'trigger' ? '#ffffff' : '#0f172a';
        ctx.fillText(label, lx, ly);
    }
    ctx.restore();
}

function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** A speed boost: an orange see-through box with chevrons sliding the way it pushes. */
function drawBoost(b, faded) {
    ctx.save();
    ctx.globalAlpha = faded ? 0.25 : 1;
    rrect(b.x, b.y, b.w, b.h, 6);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.setLineDash(faded ? [5, 4] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.clip();
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const reach = Math.hypot(b.w, b.h) / 2 + 12;
    const gap = 18;
    const shift = ((performance.now() / 1000) * (40 + b.power * 0.08)) % gap; // faster chevrons for stronger boosts
    ctx.translate(cx, cy);
    ctx.rotate((-b.dir * Math.PI) / 180);
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let x = -reach + shift; x < reach; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x - 5, -7);
        ctx.lineTo(x + 2, 0);
        ctx.lineTo(x - 5, 7);
        ctx.stroke();
    }
    ctx.restore();
    if (EDIT.on && b.w >= 30 && b.h >= 22) { // its power, so you can tell boosts apart while editing
        ctx.save();
        ctx.font = '800 10px Lato, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9a3412';
        ctx.fillText(String(b.power), b.x + b.w / 2, b.y + b.h - 5);
        ctx.restore();
    }
}
/** hex colour + alpha -> rgba() */
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
/** A gravity block. Flip: deep violet, magenta chevrons sliding UP, solid border. Restore: deep teal-blue, cyan chevrons sliding
 *  DOWN, dashed border. They differ in direction and in outline as well as colour, and never look like a (green) card. */
function drawGravCard(c) {
    const back = !!c.gravBack;
    const t = performance.now() * 0.001;
    const [top, bottom] = back ? ['#0e7490', '#082f49'] : ['#5b21b6', '#1e1b4b'];
    rrect(c.x, c.y, c.w, c.h, 5);
    const body = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
    body.addColorStop(0, top);
    body.addColorStop(1, bottom);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = back ? 'rgba(165, 243, 252, 0.85)' : 'rgba(240, 171, 252, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const gap = 24, off = (t * 28) % gap;
    for (let x = c.x + 15; x < c.x + c.w - 4; x += 30) {
        if (back) for (let y = c.y - gap + off; y < c.y + c.h + gap; y += gap) { ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x, y + 4); ctx.lineTo(x + 7, y - 3); ctx.stroke(); }
        else for (let y = c.y + c.h + gap - off; y > c.y - gap; y -= gap) { ctx.beginPath(); ctx.moveTo(x - 7, y + 3); ctx.lineTo(x, y - 4); ctx.lineTo(x + 7, y + 3); ctx.stroke(); }
    }
    const fade = Math.min(14, c.h / 3); // the chevrons fade in and out at the edges: smooth, not cut off
    const edgeTop = ctx.createLinearGradient(0, c.y, 0, c.y + fade);
    edgeTop.addColorStop(0, top); edgeTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = edgeTop; ctx.fillRect(c.x, c.y, c.w, fade);
    const edgeBottom = ctx.createLinearGradient(0, c.y + c.h - fade, 0, c.y + c.h);
    edgeBottom.addColorStop(0, 'rgba(0, 0, 0, 0)'); edgeBottom.addColorStop(1, bottom);
    ctx.fillStyle = edgeBottom; ctx.fillRect(c.x, c.y + c.h - fade, c.w, fade);
    ctx.restore();
    rrect(c.x, c.y, c.w, c.h, 5);
    ctx.save();
    ctx.shadowColor = back ? '#22d3ee' : '#d946ef';
    ctx.shadowBlur = 9;
    ctx.strokeStyle = back ? '#67e8f9' : '#e879f9';
    ctx.lineWidth = 2.4;
    ctx.setLineDash(back ? [7, 4] : []);
    ctx.stroke();
    ctx.restore();
}
/** A portal: a glowing ring with a slow swirl, in the colour of its link number (both ends match). */
function drawPortal(p, faded) {
    const col = portalColor(p.link);
    const t = performance.now() * 0.001;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, rx = p.w / 2, ry = p.h / 2;
    ctx.save();
    ctx.globalAlpha = faded ? 0.25 : 1;
    ctx.translate(cx, cy);
    ctx.scale(rx, ry); // draw on a unit circle, stretched to the box
    const lw = 2.4 / Math.min(rx, ry);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, hexA(col, 0.04));
    glow.addColorStop(0.65, hexA(col, 0.26));
    glow.addColorStop(1, hexA(col, 0.6));
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, 0.94, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha *= 0.85;
    for (let k = 0; k < 3; k++) { // swirl arms
        const a0 = t * (k % 2 ? -1.5 : 1.2) + (k * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.arc(0, 0, 0.7 - k * 0.17, a0, a0 + 1.9); ctx.stroke();
    }
    ctx.restore();
    { // a shape in the middle (circle, triangle, square, diamond, plus, cross by link number): pairs match by shape as well as colour
        const q = Math.max(4, Math.min(9, Math.min(p.w, p.h) * 0.2));
        const shape = (p.link - 1) % 6;
        ctx.save();
        ctx.globalAlpha = faded ? 0.3 : 1;
        ctx.translate(cx, cy);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (shape === 0) ctx.arc(0, 0, q, 0, Math.PI * 2);
        else if (shape === 1) { ctx.moveTo(0, -q); ctx.lineTo(q, q * 0.8); ctx.lineTo(-q, q * 0.8); ctx.closePath(); }
        else if (shape === 2) ctx.rect(-q * 0.85, -q * 0.85, q * 1.7, q * 1.7);
        else if (shape === 3) { ctx.moveTo(0, -q * 1.2); ctx.lineTo(q * 1.1, 0); ctx.lineTo(0, q * 1.2); ctx.lineTo(-q * 1.1, 0); ctx.closePath(); }
        else if (shape === 4) { ctx.moveTo(-q, 0); ctx.lineTo(q, 0); ctx.moveTo(0, -q); ctx.lineTo(0, q); }
        else { ctx.moveTo(-q, -q); ctx.lineTo(q, q); ctx.moveTo(q, -q); ctx.lineTo(-q, q); }
        const line = shape >= 4;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = line ? 5 : 2.5;
        ctx.stroke();
        if (line) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke(); } else { ctx.fillStyle = '#ffffff'; ctx.fill(); }
        ctx.restore();
    }
    if (EDIT.on) { // the link number, so pairs can be told apart
        ctx.save();
        ctx.globalAlpha = faded ? 0.4 : 1;
        ctx.font = '800 11px Lato, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(String(p.link), cx, cy + Math.min(p.h / 2 - 3, 20));
        ctx.restore();
    }
}
/** A dash drain: a purple zone with crossed-out dash arrows. Inside it you have no dashes. */
function drawDrain(d, faded) {
    ctx.save();
    ctx.globalAlpha = faded ? 0.25 : 1;
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 3]);
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.rect(d.x, d.y, d.w, d.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(126, 34, 206, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const pulse = EDIT.on ? 0 : Math.sin(performance.now() * 0.004) * 1.5;
    for (let y = d.y + 20; y < d.y + d.h; y += 32) {
        for (let x = d.x + 20 + ((y - d.y) % 64 ? 16 : 0); x < d.x + d.w; x += 32) { // a dash arrow with a slash through it
            ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 5, y); ctx.moveTo(x + 1, y - 4); ctx.lineTo(x + 5, y); ctx.lineTo(x + 1, y + 4); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x - 6 - pulse, y + 7); ctx.lineTo(x + 6 + pulse, y - 7); ctx.stroke();
        }
    }
    ctx.restore();
}
/** The small blue key number on an object that a trigger flag makes appear. */
function keyBadge(x, y, key) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '800 9px Lato, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(key), x, y + 3);
    ctx.restore();
}
var levelArt = levelArt || { canvas: null, sig: '' }; // (var: levelChanged can run before this line does)
/** Draw the level (under the runners). The still parts come from a cached picture (see drawStill); the moving ones are drawn live. */
export function drawLevel() {
    const L = LEVEL.data;
    const useDim = PF.dimensions && !EDIT.on;
    const cur = PF.dim ? 'b' : 'a';
    const faded = (o) => (useDim && o.dim !== 'both' && o.dim !== cur) || (!EDIT.on && !!o.key && !PF.triggered.has(o.key));
    const dpr = window.devicePixelRatio || 1;
    const res = Math.min(3, dpr * view.s * Math.max(1, CAM.zoom)); // pixels per level unit: sharp at the camera's zoom too (capped: memory)
    const sig = EDIT.on ? '' : `${res}|${PF.dim}|${PF.dimensions}|${[...PF.triggered].join(',')}`;
    if (EDIT.on) drawStill(L, faded); // the editor changes things all the time: drawn live
    else {
        if (levelArt.sig !== sig || !levelArt.canvas) {
            const c = levelArt.canvas || (levelArt.canvas = document.createElement('canvas'));
            c.width = Math.ceil(LEVEL_W * res);
            c.height = Math.ceil(LEVEL_H * res);
            const main = ctx;
            ctx = c.getContext('2d');
            try { ctx.setTransform(res, 0, 0, res, 0, 0); drawStill(L, faded); } finally { ctx = main; }
            levelArt.sig = sig;
        }
        ctx.drawImage(levelArt.canvas, 0, 0, LEVEL_W, LEVEL_H);
    }
    drawMoving(L, faded);
}
/** The parts of the level that do not move. */
function drawStill(L, faded) {
    ctx.save();
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, LEVEL_W, LEVEL_H);
    if (EDIT.on) { // grid
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= LEVEL_W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, LEVEL_H); }
        for (let y = 0; y <= LEVEL_H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(LEVEL_W, y); }
        ctx.stroke();
    }

    ctx.textAlign = 'left'; // text on the map (under everything else)
    for (const tx of L.texts) {
        ctx.font = `700 ${tx.size}px Lato, sans-serif`;
        ctx.fillStyle = '#475569';
        ctx.fillText(tx.text, tx.x, tx.y);
    }

    for (const c of L.cards) {
        ctx.globalAlpha = faded(c) ? 0.25 : 1;
        ctx.setLineDash(faded(c) ? [5, 4] : []);
        if (c.grav || c.gravBack) continue; // gravity blocks move: drawn live (drawMoving)
        rrect(c.x, c.y, c.w, c.h, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        // Cards that take a move away, and the dimension cards, are told apart by pattern and brightness as well as colour (see paintStrip).
        const nwj = !!c.noWallJump, ng = !!c.noGrapple, special = nwj || ng;
        const stripH = Math.min(26, c.h * 0.4), sx = c.x + 1, sw = c.w - 2;
        if (special) { // a faint wash over the whole card, and an edge that fades from one colour into the other
            ctx.fillStyle = nwj && ng ? 'rgba(251, 146, 60, 0.09)' : nwj ? 'rgba(251, 146, 60, 0.09)' : 'rgba(250, 204, 21, 0.12)';
            ctx.fill();
            const edge = ctx.createLinearGradient(c.x, 0, c.x + c.w, 0);
            edge.addColorStop(0, nwj ? '#c2410c' : '#a16207');
            edge.addColorStop(1, ng ? '#a16207' : '#c2410c');
            ctx.strokeStyle = edge;
        } else ctx.strokeStyle = DIM_BORDER[c.dim] || DIM_BORDER.both;
        ctx.lineWidth = special ? 2.5 : c.dim === 'both' ? 1.5 : 2;
        ctx.stroke();
        paintStrip(sx, c.y + 1, sw, stripH, c.dim, nwj, ng);
        if (special && c.dim !== 'both') paintStrip(sx, c.y + 1 + stripH, sw, Math.max(0, Math.min(5, c.h - stripH - 3)), c.dim, false, false); // its dimension, in a band under the strip
        if (c.phaseExit) { // phase exit: an arrow the way you come out
            ctx.save();
            ctx.globalAlpha *= 0.55;
            ctx.fillStyle = '#4f46e5';
            ctx.font = `900 ${Math.max(12, Math.min(34, Math.min(c.w, c.h) * 0.5))}px Lato, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText({ left: '←', right: '→', up: '↑', down: '↓' }[c.phaseExit], c.x + c.w / 2, c.y + c.h / 2 + (c.h > 60 ? 8 : 0));
            ctx.restore();
        }
        ctx.fillStyle = '#e2e8f0';
        for (let ly = c.y + Math.min(26, c.h * 0.4) + 10; ly < c.y + c.h - 8; ly += 12) ctx.fillRect(c.x + 8, ly, Math.max(0, (c.w - 16) * (0.5 + 0.4 * Math.abs(Math.sin(ly)))), 4);
    }
    ctx.setLineDash([]);

    for (const l of L.ledges) {
        ctx.globalAlpha = faded(l) ? 0.25 : 1;
        paintStrip(l.x, l.y, l.w, l.h, l.dim, false, false, l.dim === 'both' ? ['#cbd5e1', '#64748b'] : null);
        rrect(l.x, l.y, l.w, l.h, 3);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }
    for (const s of L.springs) {
        ctx.globalAlpha = faded(s) ? 0.25 : 1;
        rrect(s.x, s.y, s.w, s.h, 4);
        const pad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        pad.addColorStop(0, '#fde68a');
        pad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = pad;
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let x = s.x + 6, up = true; x < s.x + s.w - 4; x += 8, up = !up) ctx.lineTo(x, s.y + (up ? 3 : s.h - 3));
        ctx.stroke();
    }
    ctx.restore();
}
/** The parts of the level that move (boosts, drains, portals, gravity blocks, coins, flags), drawn every frame. */
function drawMoving(L, faded) {
    ctx.save();
    if (!EDIT.on) {
        ctx.font = '700 12px Lato, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        onScreen(() => ctx.fillText(mapLabel(), 14, 24));
    }
    for (const c of L.cards) if (c.grav || c.gravBack) { ctx.globalAlpha = faded(c) ? 0.25 : 1; ctx.setLineDash(faded(c) ? [5, 4] : []); drawGravCard(c); }
    ctx.setLineDash([]);
    for (const b of L.boosts) drawBoost(b, faded(b));
    for (const d of L.drains) drawDrain(d, faded(d));
    for (const p of L.portals) drawPortal(p, faded(p));
    ctx.globalAlpha = 1;
    // Key badges: objects that appear when a trigger flag is touched (while editing, and while still hidden)
    for (const kind of ['cards', 'ledges', 'springs', 'boosts', 'drains', 'portals']) {
        for (const o of L[kind]) if (o.key && (EDIT.on || !PF.triggered.has(o.key))) keyBadge(o.x + 8, o.y + 8, o.key);
    }
    { // coins: grabbing one refills your dashes; it comes back after a moment. Any size.
        L.pickups.forEach((p, i) => {
            if (!EDIT.on && PF.coinsTaken.has(i)) return;
            const rad = p.r || COIN_R;
            const cy = p.y + (EDIT.on ? 0 : Math.sin(performance.now() * 0.005 + i) * 2);
            const g = ctx.createRadialGradient(p.x - rad * 0.3, cy - rad * 0.3, rad * 0.1, p.x, cy, rad);
            g.addColorStop(0, '#fef9c3');
            g.addColorStop(1, '#eab308');
            ctx.fillStyle = g;
            ctx.strokeStyle = '#713f12';
            ctx.lineWidth = Math.max(1.6, rad * 0.14);
            ctx.beginPath();
            ctx.arc(p.x, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (rad >= 9) { // a ring inside the bigger ones
                ctx.strokeStyle = 'rgba(113, 63, 18, 0.5)';
                ctx.lineWidth = Math.max(1.2, rad * 0.08);
                ctx.beginPath();
                ctx.arc(p.x, cy, rad * 0.58, 0, Math.PI * 2);
                ctx.stroke();
            }
        });
    }
    const order = orderFlags(L);
    const pulse = 0.7 + Math.sin(performance.now() * 0.008) * 0.3;
    L.flags.forEach((f) => { // checkpoints (in order), finish flags (any one, with a star) and trigger flags (with their key)
        const R = PF.race;
        const racing = PF.game === 'race' && !EDIT.on;
        const i = order.indexOf(f);
        let kind = 'check', state = 'idle', label = '';
        if (f.type === 'trigger') { kind = 'trigger'; label = String(f.key); state = racing && PF.triggered.has(f.key) ? 'done' : 'idle'; }
        else if (f.type === 'any') { kind = 'finish'; label = '★'; state = !racing ? 'idle' : R.next >= order.length ? 'next' : 'later'; }
        else { state = !racing ? 'idle' : i < R.next ? 'done' : i === R.next ? 'next' : 'later'; if (order.length > 1) label = String(i + 1); }
        drawFlag(f, kind, state, label, pulse);
    });
    if (EDIT.on) { // where you start
        const b = boundsOf('spawn', L.spawn);
        ctx.strokeStyle = '#2563eb';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
        ctx.font = '800 9px Lato, sans-serif';
        ctx.fillStyle = '#2563eb';
        ctx.textAlign = 'center';
        ctx.fillText('START', L.spawn.x, b.y - 4);
    }

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, LEVEL_W, LEVEL_H);
    ctx.restore();
}

/** Editor overlay (after the runners): selection, handles, the selection box and the cursor position. */
export function drawEditor() {
    if (!EDIT.on) return;
    ctx.save();
    const items = selectedItems();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    for (const s of items) {
        const bb = boundsOf(s.kind, s.item);
        ctx.strokeRect(bb.x - 2, bb.y - 2, bb.w + 4, bb.h + 4);
    }
    ctx.setLineDash([]);
    if (items.length === 1 && items[0].kind === 'pickups') { // a coin's resize handle
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(items[0].item.x + (items[0].item.r || COIN_R) - 4, items[0].item.y - 4, 9, 9);
    }
    if (items.length === 1 && isRectKind(items[0].kind)) { // the resize handle
        const bb = boundsOf(items[0].kind, items[0].item);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(bb.x + bb.w - 7, bb.y + bb.h - 7, 9, 9);
    }
    if (EDIT.box) { // box select
        const x = Math.min(EDIT.box.x1, EDIT.box.x2);
        const y = Math.min(EDIT.box.y1, EDIT.box.y2);
        const w = Math.abs(EDIT.box.x2 - EDIT.box.x1);
        const h = Math.abs(EDIT.box.y2 - EDIT.box.y1);
        ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
        ctx.fillRect(x, y, w, h);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);
    }
    ctx.font = '600 10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.fillText(`${Math.round(EDIT.hover.x)}, ${Math.round(EDIT.hover.y)}`, Math.min(EDIT.hover.x + 12, LEVEL_W - 70), Math.max(EDIT.hover.y - 8, 12));
    ctx.restore();
    hudPill(`LEVEL EDITOR: ${LEVEL.data.name}${items.length > 1 ? `   ${items.length} selected` : ''}   (the game is paused)`, 0, '#bfdbfe');
}

// ===========================================================================
// PLATFORMER
// ===========================================================================
// Runs in the "platformer" server type. No tagging or bots here. You race to the flags and your best time on each
// map is saved. The level and its editor are in the section above. Aimed grapple and dash charges
// (PF.grappleMode, PF.dashMode) are still in the code but are not offered in the menus.

export const COUNTDOWN = 2; // seconds of 2, 1, GO before a level starts
/** Key names the app fills in for the on-screen tips (the keys can be changed in the Keys menu). */
export const HINT = { flip: 'Enter' };

/** True while the 2, 1, GO countdown is running: you cannot move yet and the clock has not started. */
export const inCountdown = () => isPlatformer() && PF.countdown > 0 && !EDIT.on;

/** Does this map have anything that only exists in one dimension? Flipping only does something if it does. */
export const levelHasDims = (L = LEVEL.data) => [...L.cards, ...L.ledges, ...L.springs, ...L.boosts, ...L.drains, ...L.portals].some((o) => o.dim !== 'both');

/** Grind switch: loop the level you are on instead of moving on after finishing it (remembered by the browser). */
export function setGrind(on) {
    PF.grind = !!on;
    if (!on) setPractice(false); // practice is part of Grind
    try { localStorage.setItem('scb-grind', on ? '1' : ''); } catch (e) { /* storage blocked */ }
}
// --- practice checkpoint (with Grind on) ---------------------------------------------------------------------------
// Click to save a checkpoint: everything about your runner (place, speed, facing, dashes, hook, slide...), the clock, the
// flags done, the dimension, the trigger flags hit and the coins taken. Restarting (or finishing, with Grind) puts you
// back there with the clock where it was. One checkpoint at a time; right-click clears it. While practice is on, and for
// the rest of a run it was on in, finishing saves nothing: no best time, ghost, medal or dev ghost.
export const PRACTICE = { on: false, cp: null };
const NOT_SAVED = new Set(['id', 'label', 'bodyColor', 'scarfColor', 'hatColor', 'skin', 'isIt', 'itChangedAt', 'itSince', 'tagsScored', 'ghost', 'devGlow', 'fly', 'infJumps', 'frozen', 'out']); // who you are, not where
export function setPractice(on) {
    PRACTICE.on = !!on && PF.grind;
    PRACTICE.cp = null;
    if (PRACTICE.on) PF.race.practiced = true; // the run you are on no longer counts
    bridge.mapChanged();
}
/** Save the checkpoint here (replacing the old one). False when it cannot be set right now. */
export function setCheckpoint() {
    const R = PF.race;
    if (!PRACTICE.on || !pfOn() || EDIT.on || inCountdown() || R.done || PF.game !== 'race') return false;
    const runner = {};
    for (const [k, v] of Object.entries(local)) if (!NOT_SAVED.has(k)) runner[k] = v;
    PRACTICE.cp = structuredClone({ key: mapKey(), runner, dim: PF.dim, triggered: [...PF.triggered], coins: [...PF.coinsTaken], race: { t: R.t, next: R.next, recT: R.recT, rec: R.rec } });
    popText(local.x + local.w / 2, local.y - 14, 'Checkpoint', '#c4b5fd', 0.8);
    spawnParticles(local.x + local.w / 2, local.y + local.h / 2, '#a78bfa', 12);
    return true;
}
export function clearCheckpoint() {
    const had = !!PRACTICE.cp;
    PRACTICE.cp = null;
    return had;
}
/** After a restart: put everything back as it was at the checkpoint (only on the map it was set on). */
export function restoreCheckpoint() {
    const cp = PRACTICE.cp;
    if (!PRACTICE.on || !cp || !pfOn() || cp.key !== mapKey()) return false;
    const c = structuredClone(cp);
    Object.assign(local, c.runner);
    PF.dim = c.dim;
    PF.triggered = new Set(c.triggered);
    PF.coinsTaken = new Map(c.coins);
    Object.assign(PF.race, c.race, { done: false, doneAt: 0, practiced: true });
    PF.countdown = 0; // straight back in, no 2, 1, GO
    scanWorld();
    return true;
}
function drawCheckpoint() {
    const cp = PRACTICE.cp;
    if (!PRACTICE.on || !cp || cp.key !== mapKey()) return;
    const x = cp.runner.x + cp.runner.w / 2, y = cp.runner.y + cp.runner.h / 2;
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(performance.now() * 0.005);
    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(cp.runner.x - 2, cp.runner.y - 2, cp.runner.w + 4, cp.runner.h + 4);
    ctx.setLineDash([]);
    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 5, y - 13); ctx.lineTo(x, y - 8); ctx.lineTo(x - 5, y - 13); ctx.closePath(); ctx.fill();
    ctx.restore();
}
/** Start the level over. The app calls this on respawn and whenever a map starts. */
export function labRestart() {
    PF.countdown = isPlatformer() ? COUNTDOWN : 0;
    const R = PF.race;
    Object.assign(R, { next: 0, t: 0, done: false, doneAt: 0, rec: [], recT: 0, practiced: false, dashed: false });
    local.gravFlip = false; // gravity is the right way up at the start, and no portal is holding you
    local.portalLock = 0;
    CAM.snap = true; // the camera starts on you, no pan across the level
    local.dashCharges = 1;
    refillDashes(local);
    PF.dim = 0; // every attempt starts in dimension A, with no trigger flags hit and every coin back
    PF.triggered.clear();
    PF.coinsTaken.clear();
    if (isPlatformer()) scanWorld();
}
/** Checkpoints (no type, in order) and finish flags ("any": reach one of them, after the checkpoints). */
const orderFlags = (L = LEVEL.data) => L.flags.filter((f) => !f.type);
const finishFlags = (L = LEVEL.data) => L.flags.filter((f) => f.type === 'any');
const flagBox = (f) => ({ x: f.x - 14, y: f.y - 44, w: 30, h: 44 });
export const COIN_RESPAWN = 2.5; // seconds before a grabbed coin comes back
/** Flags and coins you touch: any flag refills your dashes, a trigger flag makes its objects appear, and a coin
 *  refills your dashes (only taken when you are missing some). */
function touchItems(dt) {
    const r = local;
    for (const [id, t] of PF.coinsTaken) { if (t <= dt) PF.coinsTaken.delete(id); else PF.coinsTaken.set(id, t - dt); }
    if (r.airDashes < DASH_LIMIT) {
        for (const p of PF.pickups) {
            if (PF.coinsTaken.has(p.id) || !touching(r, { x: p.x - p.r - 1, y: p.y - p.r - 1, w: 2 * p.r + 2, h: 2 * p.r + 2 })) continue;
            PF.coinsTaken.set(p.id, COIN_RESPAWN);
            refillDashes(r);
            spawnParticles(p.x, p.y, '#facc15', 10);
            break;
        }
    }
    for (const f of LEVEL.data.flags) {
        if (!touching(r, flagBox(f))) continue;
        refillDashes(r);
        if (f.type === 'trigger' && !PF.triggered.has(f.key)) {
            PF.triggered.add(f.key);
            scanWorld();
            popText(f.x, f.y - 46, 'Unlocked!', '#60a5fa', 0.9);
            spawnParticles(f.x, f.y - 24, '#60a5fa', 14);
        }
    }
}

/** Flip key: flip to the other dimension. */
export function flipDimension() {
    if (!pfOn() || !PF.dimensions || !levelHasDims() || inCountdown()) return; // nothing to flip on a map without dimensions
    PF.dim ^= 1;
    scanWorld();
    spawnParticles(local.x + local.w / 2, local.y + local.h / 2, PF.dim ? '#a78bfa' : '#60a5fa', 24);
    popText(local.x + local.w / 2, local.y - 14, `Dimension ${PF.dim ? 'B' : 'A'}`, PF.dim ? '#c4b5fd' : '#93c5fd', 1);
}

// --- Race: run through the level's flags in order, race your ghost ------------
function raceUpdate(dt) {
    const R = PF.race;
    const order = orderFlags();
    const anys = finishFlags();
    R.flags = order;
    if (R.done) {
        if (PF.advanceHold === 'wait') { R.doneAt = 1; return; } // finished: stay here until the player you are with has finished too
        if ((R.doneAt -= dt) <= 0) {
            if (PF.nextMap && !PF.grind && !PF.advanceHold && MAPS.index >= 0 && MAPS.list.length > 1) bridge.toast(`Next map: ${nextMap(1)}`); // starts it too
            else bridge.respawn(); // respawn calls labRestart
        }
        return;
    }
    const sample = () => [+local.x.toFixed(1), +local.y.toFixed(1), local.facing];
    if (!R.rec.length) R.rec.push(sample()); // where the run starts (sample i is at i x 0.1 s)
    R.t += dt;
    if ((R.recT += dt) >= 0.1) { R.recT -= 0.1; R.rec.push([+local.x.toFixed(1), +local.y.toFixed(1), local.facing]); }

    if (R.next < order.length) { // the next checkpoint, in order
        const f = order[R.next];
        if (!touching(local, flagBox(f))) return;
        R.next++;
        const finished = R.next === order.length && !anys.length; // the last checkpoint finishes, unless there are finish flags
        popText(f.x, f.y - 46, finished && order.length === 1 ? `${R.t.toFixed(2)}s` : `${R.next}/${order.length}  ${R.t.toFixed(1)}s`, '#4ade80', 0.9);
        spawnParticles(f.x, f.y - 24, '#4ade80', 12);
        if (!finished) return;
    } else { // every checkpoint done: any one finish flag wins
        const f = anys.find((a) => touching(local, flagBox(a)));
        if (!f) return;
        popText(f.x, f.y - 46, `${R.t.toFixed(2)}s`, '#c084fc', 0.9);
        spawnParticles(f.x, f.y - 24, '#c084fc', 14);
    }
    R.done = true;
    R.doneAt = 3;
    R.doneKey = mapKey(); // finished this layout (kept until the level changes; the Party sees it)
    bridge.levelFinished();
    if (PRACTICE.on || R.practiced) { // a practice run: nothing is saved
        R.doneAt = 1;
        bridge.toast(`Practice run: ${fmtTime(R.t)} (not saved)`);
        return;
    }
    if (R.rec.length < 3000) R.rec.push([+local.x.toFixed(1), +local.y.toFixed(1), local.facing]); // where it ended
    R.lastRun = { time: R.t, frames: R.rec.slice(0, 3000) }; // for scb.run('last')
    const before = medalInfo()?.medal || null;
    const first = R.best === null; // your first finish of this level
    const isBest = R.best === null || R.t < R.best;
    if (isBest) { // keep it: the best time and the ghost of this run are saved in the browser
        R.best = R.t;
        R.ghost = R.rec.slice(0, 3000);
        R.ghostStart = true;
        RECORDS[mapKey()] = { best: R.best, ghost: R.ghost, at: Date.now(), s: 1 };
        saveRecords();
        bridge.recordChanged(mapKey(), RECORDS[mapKey()]); // an account stores it too
        checkProgressUnlocks();
        bridge.mapChanged();
    }
    const after = medalInfo();
    const runMedal = medalInfo(LEVEL.data, R.t)?.medal; // the medal this run's own time is worth
    if (runMedal && (runMedal.id === 'gold' || runMedal.id === 'dev')) {
        if (first) unlockSkin('prodigy');
        if (!R.dashed) unlockSkin('anchor');
    }
    const gained = after?.medal && after.medal !== before ? (after.beatDev ? '   ★ You beat the dev time!' : `   ${after.medal.icon} ${after.medal.label} medal!`) : '';
    const saved = maybeSaveDevGhost(R.t, R.rec);
    const c = MAPS.index >= 0 ? campaign() : null;
    bridge.toast(`Finish! ${fmtTime(R.t)}${isBest ? ', a new best!' : ` (best ${fmtTime(R.best)})`}${gained}${saved}${c ? `   Campaign ${c.done}/${c.total}${c.sum !== null ? `: ${fmtTime(c.sum)} total` : ''}` : ''}`);
}

function raceDraw() {
    const R = PF.race;
    // Ghosts: the Dev ghost (gold, once you have Gold) and your best run. Both stand at the start during the countdown.
    const mi = medalInfo();
    const dg = devGhostOf();
    drawCheckpoint();
    if (PF.partyNote && R.done) hudPill(PF.partyNote, 3, '#99f6e4');
    if (PRACTICE.on) hudPill(PRACTICE.cp ? 'PRACTICE: restarts go to the checkpoint · click to move it · right-click clears · nothing is saved' : 'PRACTICE: click to set a checkpoint here · nothing is saved', 2, '#c4b5fd');
    if (dg && mi?.seeDev && !R.done && GHOST_SHOW.dev) {
        if (!R.devRunner) R.devRunner = makeRunner('dev-ghost', { ghost: true, skin: 'devil', bodyColor: '#eab308', scarfColor: '#fde047', hatColor: '#a16207' });
        Object.assign(R.devRunner, ghostPos(withStart(dg.frames, dg.start), R.t));
        drawRunner(R.devRunner, 'Dev');
    }
    if (!R.done) drawRivals(R.t);
    if (R.ghost.length && !R.done && GHOST_SHOW.best) {
        if (!R.ghostRunner) R.ghostRunner = makeRunner('ghost', { ghost: true, bodyColor: '#94a3b8', scarfColor: '#cbd5e1', hatColor: '#64748b' });
        Object.assign(R.ghostRunner, ghostPos(withStart(R.ghost, R.ghostStart), R.t));
        drawRunner(R.ghostRunner, 'Best');
    }
    const order = orderFlags();
    const anys = finishFlags();
    if (!order.length && !anys.length) { hudPill(DEV ? 'This level has no flag. Add one in the level editor.' : 'This level has no flag.', 0, '#fde68a'); return; }
    let flags = order.length > 1 || (order.length && anys.length) ? `   ${Math.min(R.next, order.length)}/${order.length} flags` : '';
    if (anys.length && R.next >= order.length) flags += anys.length > 1 ? '   reach any ★ flag' : '   reach the ★ flag';
    // Medals: what you have, then the next one to aim for (the dev time only once you have Gold)
    let medals = '';
    if (mi) {
        if (mi.medal) medals += `   ${mi.medal.icon}${mi.beatDev ? ' Dev beaten' : ''}`;
        if (mi.next && (mi.next.id !== 'dev' || mi.seeDev)) medals += `   next ${mi.next.icon} ${fmtTime(mi.next.time)}`;
        if (DEV && !mi.next) medals += `   dev ${fmtTime(mi.dev)}`;
    } else if (DEV) medals = '   no dev ghost yet';
    hudPill(R.done ? `Finished in ${fmtTime(R.t)}${R.best !== null ? `   best ${fmtTime(R.best)}` : ''}${medals}` : `${fmtTime(R.t)}${flags}${R.best !== null ? `   best ${fmtTime(R.best)}` : ''}${medals}`, 0, '#bbf7d0');
}

// --- follow camera (Platformer) ----------------------------------------------------------------------------------
// An option: zoom in (CAMERA_ZOOMS) and follow your runner, looking a little ahead the way you are moving. It never
// shows past the edges of the level. Off in the level editor. The messages at the top and the countdown stay put.
export const CAMERA_ZOOMS = [1, 1.5, 2];
const CAM_KEY = 'scb-camera';
export const CAM = { zoom: (() => { try { const z = Number(localStorage.getItem(CAM_KEY)); return CAMERA_ZOOMS.includes(z) ? z : 1; } catch (e) { return 1; } })(), z: 1, x: LEVEL_W / 2, y: LEVEL_H / 2, snap: true };
export function setCameraZoom(z) {
    CAM.zoom = CAMERA_ZOOMS.includes(Number(z)) ? Number(z) : 1;
    try { localStorage.setItem(CAM_KEY, String(CAM.zoom)); } catch (e) { /* storage blocked */ }
}
const CAM_FOLLOW = 7;     // how quickly it catches up (higher = tighter)
const CAM_LOOK = 0.18;    // seconds of your speed it looks ahead
function updateCamera(dt) {
    const want = pfOn() && !EDIT.on ? CAM.zoom : 1;
    CAM.z = CAM.snap ? want : CAM.z + (want - CAM.z) * Math.min(1, dt * 5);
    if (Math.abs(CAM.z - want) < 0.003) CAM.z = want;
    const hw = LEVEL_W / (2 * CAM.z), hh = LEVEL_H / (2 * CAM.z);
    const tx = local.x + local.w / 2 + clamp(local.vx * CAM_LOOK, -hw * 0.45, hw * 0.45);
    const ty = local.y + local.h / 2 + clamp(local.vy * CAM_LOOK * 0.5, -hh * 0.35, hh * 0.35);
    const k = CAM.snap ? 1 : Math.min(1, dt * CAM_FOLLOW);
    CAM.x = clamp(CAM.x + (tx - CAM.x) * k, hw, LEVEL_W - hw);
    CAM.y = clamp(CAM.y + (ty - CAM.y) * k, hh, LEVEL_H - hh);
    CAM.snap = false;
}
const baseTransform = () => { const dpr = window.devicePixelRatio || 1, k = dpr * view.s; ctx.setTransform(k, 0, 0, k, view.ox * dpr, view.oy * dpr); };
/** Point the canvas through the camera, clipped to the level (so nothing spills into the bars around it). */
function applyCamera() {
    const dpr = window.devicePixelRatio || 1, k = dpr * view.s, z = CAM.z;
    ctx.save();
    camSaved = true;
    baseTransform();
    ctx.beginPath();
    ctx.rect(0, 0, LEVEL_W, LEVEL_H);
    ctx.clip();
    ctx.setTransform(k * z, 0, 0, k * z, view.ox * dpr + k * (LEVEL_W / 2 - z * CAM.x), view.oy * dpr + k * (LEVEL_H / 2 - z * CAM.y));
}
/** Draw something that stays on the screen (a message, the countdown) whatever the camera does. */
function onScreen(draw) {
    ctx.save();
    baseTransform();
    try { draw(); } finally { ctx.restore(); }
}
/** Runs every frame in Platformer mode, before drawing. */
export function platformerUpdate(dt) {
    if (pfOn()) { updateCamera(dt); applyCamera(); }
    local.devGlow = pfOn() && !!medalInfo()?.beatDev; // beat the dev time on this map: a faint yellow glow
    if (!pfOn() || EDIT.on) return;
    if (PF.countdown > 0) { // 2, 1, GO: no clock and no moving until it ends
        PF.countdown -= dt;
        if (PF.countdown <= 0) {
            PF.countdown = 0;
            popText(local.x + local.w / 2, local.y - 14, 'GO!', '#4ade80', 0.9);
            spawnParticles(local.x + local.w / 2, local.y + local.h, '#4ade80', 14);
        }
        return;
    }
    if (PF.grappleMode === 'aimed') updateAim();
    if (!PF.race.done) touchItems(dt);
    if (PF.game === 'race') raceUpdate(dt);
}

/** The big 2, 1 in the middle of the level. */
function drawCountdown() {
    if (PF.countdown <= 0) return;
    const n = Math.ceil(PF.countdown);
    const into = 1 - (PF.countdown - (n - 1)); // 0 at the start of each number, 1 at the end (it grows and fades)
    ctx.save();
    baseTransform(); // in the middle of the screen, whatever the camera does
    ctx.textAlign = 'center';
    ctx.font = `900 ${150 + into * 24}px Lato, sans-serif`;
    ctx.fillStyle = `rgba(15, 23, 42, ${0.62 - into * 0.32})`;
    ctx.fillText(String(n), view.w / 2, view.h / 2 + 30);
    ctx.font = '800 22px Lato, sans-serif';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillText(mapLabel(), view.w / 2, view.h / 2 + 70);
    ctx.restore();
}

/** Runs every frame in Platformer mode, after the runners are drawn. */
export function platformerDraw() {
    if (!pfOn()) return;
    PF.race.flags = orderFlags();
    if (PF.dimensions && PF.dim && levelHasDims()) {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
        ctx.fillRect(0, 0, view.w, view.h);
    }
    if (EDIT.on) { drawEditor(); return; }
    if (PF.game === 'race') raceDraw();
    drawCountdown();

    // Aimed grapple: dots on every hookable point, a ring on the one E will fire at
    if (PF.grappleMode === 'aimed' && !local.grapple.active) {
        ctx.save();
        for (const c of PF.aim.cands) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
            ctx.beginPath();
            ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
        const t = PF.aim.target;
        if (t) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(local.x + local.w / 2, local.y + 4);
            ctx.lineTo(t.x, t.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(t.x, t.y, 8 + Math.sin(performance.now() * 0.01) * 1.5, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Dashes left (after leaving the ground): pips above your head once you have used one
    if (PF.dashMode !== 'charges' && local.airDashes < DASH_LIMIT) {
        ctx.save();
        for (let i = 0; i < DASH_LIMIT; i++) {
            ctx.fillStyle = i < local.airDashes ? '#ffffff' : 'rgba(148, 163, 184, 0.35)';
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(local.x + local.w / 2 + (i - (DASH_LIMIT - 1) / 2) * 7, local.y - 8, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }
    // Dash charge pip above your head
    if (PF.dashMode === 'charges') {
        ctx.fillStyle = local.dashCharges > 0 ? '#ffffff' : 'rgba(148, 163, 184, 0.35)';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(local.x + local.w / 2, local.y - 8, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    const tips = [];
    if (PF.dimensions && levelHasDims()) tips.push(`Dimension ${PF.dim ? 'B' : 'A'} (${HINT.flip} flips)`);
    if (PF.grappleMode === 'aimed') tips.push('E hooks the ringed point, R picks the next');
    if (local.gravFlip) tips.push('Gravity flipped: a blue arrow block or any normal block puts it back');
    if (tips.length) hudPill(tips.join('   ·   '), PF.game === 'sandbox' ? 0 : 1, '#c4b5fd');
}
