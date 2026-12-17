// APP: the page itself. Menus, chat, keyboard, the fake Canvas dashboard, and the start/stop/room lifecycle.
import {
    G, local, bots, view, keys, $, roomKey, palette, playerName, hashString, cleanMode, cleanRoom,
    isTag, isPlatformer, isOverdue, overdueWaiting, activeBots, botCountFor, setBotLevel, MAX_BOTS, DEV, MODES, PALETTES, JUMP_BUFFER_MAX, bridge,
    scanWorld, stepRunner, stepBots, runTag, reconcileIt, becomeIt, startAsIt, assignRandomIt, freezeLocal, thawLocal, resetRoundState,
    drawEffects, spawnParticles, drawRunner, drawGrapple, drawVariantHud,
    runOverdue, overdueDotTaken,
    handleJump, fastFall, toggleGrapple, grappleAction, triggerDash, flipDimension, labRestart, inCountdown, HINT,
    resizeView, beginFrame, clearScreen, applyDevFlags, teleportLocal,
    drawDebug, platformerUpdate, platformerDraw,
    LEVEL, EDIT, toDesign, drawLevel, levelSpawn, levelToJson, applyLevel, resetLevel, clearLevel, setLevelName,
    setEditing, setEditorTool, editorPointer, editorDelete, updateSelected, selectedItem,
    COIN_R, MAPS, mapKey, mapIndexOf, levelLabelOf, setPartyHold, setBuiltinMaps, selectMap, nextMap, useSavedMap, hasSavedMap, resetRecord, campaign, fmtTime, bestTimeOf,
    setDevGhosts, setTargetTimes, medalInfo, DEV_GHOST_OPTS, setDevGhostAutoSave, PF, setGrind, PRACTICE, setPractice, setCheckpoint, clearCheckpoint, restoreCheckpoint, CAM, setCameraZoom, exportRun, medalTimes, setMedal,
    GHOST_SHOW, setGhostShown, exportTimes, importTimes, RIVALS, importRival, removeRival, rivalTimes,
    getRecords, hasRecords, mergeRecords, getProgress, mergeProgress, hasLocalData, clearLocalData,
    setSkin, canWearSkin, ownsSkin, skinProgress, drawSkinPreview, mapMade, setGrants, setDevAccount, flipAction, MOVE_IDS, setLevelMoves,
    selectedItems, editorCopy, editorCut, editorPaste, editorDuplicate, editorSelectAll, editorSelectNone, editorNudge,
} from './engine.js';
import { SKINS, SKIN_BY_ID } from './skins.js';
import { cloudConfigured, createCloud, firebaseBackend, WAS_SIGNED_IN } from './cloud.js';
import { FIREBASE_CONFIG } from './firebase-config.js';
import { hooks, joinRoom, leaveRoom, send, publishPresence, getServers, getPeople, getPerson, applyPayload, pushState, stepRemotes } from './online.js';

// ===========================================================================
// MENUS, CHAT, LOBBY LIST
// ===========================================================================
const el = {
    hud: $('game-hud'), tab: $('hud-tab'), panel: $('hud-panel'),
    p1: $('hud-p1'), dot: $('p1-color-dot'), label: $('p1-label'), it: $('p1-it-tag'), score: $('p1-score'),
    net: $('net-status-dot'),
    lobbyCount: $('lobby-rooms-count'), online: $('player-count-badge'),
    botDot: $('bot-indicator'), botText: $('bot-btn-text'), botRole: $('bot-role-btn'), botLevel: $('bot-level-select'),
    chat: $('chat-panel'), chatRoom: $('chat-room-label'), chatLog: $('chat-messages'), chatInput: $('chat-input'),
    chatUnread: $('chat-unread'), moreUnread: $('more-unread'),
    customizer: $('customizer-popover'), nameInput: $('player-name-input'), swatches: $('color-swatch-grid'),
    party: $('party-popover'), lobby: $('lobby-popover'), lobbyList: $('lobby-list'), keys: $('keys-popover'), keysList: $('keys-list'),
    serverMode: $('server-mode'), serverRoom: $('server-room'), hint: $('controls-hint'), respawn: $('respawn-btn'),
    levels: $('levels-popover'), levelList: $('levels-list'), levelTotal: $('levels-total'),
    backdrop: $('level-backdrop'), toast: $('canvas-toast'), trigger: $('secret-ucas-trigger'), pill: $('discovered-tag-pill'),
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);

// --- toast -----------------------------------------------------------------
let toastTimer = 0;
function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.replace('opacity-0', 'opacity-100');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.replace('opacity-100', 'opacity-0'), 2400);
}

// --- menu visibility -------------------------------------------------------
const isMenuHidden = () => el.hud.classList.contains('menu-collapsed');

function closePopovers() {
    el.customizer.classList.add('hidden');
    el.lobby.classList.add('hidden');
    el.party.classList.add('hidden');
    el.levels.classList.add('hidden');
    el.keys.classList.add('hidden');
    cancelCapture();
    stopSkinAnim();
}

function togglePanel(open = el.panel.classList.contains('hidden')) {
    el.panel.classList.toggle('hidden', !open);
    if (open) closePopovers();
}

/** Hide the whole menu; a small tab stays so it can be brought back. */
function setMenuHidden(hidden) {
    el.hud.classList.toggle('menu-collapsed', hidden);
    el.tab.classList.toggle('hidden', !(hidden && G.active));
    if (hidden) { togglePanel(false); closePopovers(); }
}

/** Show or hide the whole game UI (game start / stop). */
function setGameUi(active) {
    el.hud.classList.toggle('visible-hud', active);
    el.hud.classList.toggle('hidden-hud', !active);
    el.tab.classList.toggle('hidden', !(active && isMenuHidden()));
    el.trigger.classList.toggle('active-game', active);
    if (active) el.pill.classList.remove('hidden');
    else { togglePanel(false); closePopovers(); toggleChat(false); closeEditor(false); }
    setBackdrop();
}

/** The Platformer draws its own level, so the page behind it is covered. */
function setBackdrop() {
    el.backdrop.classList.toggle('hidden', !(G.active && isPlatformer()));
}

/** Open one popover and close the others (and the panel, which they would overlap). */
function togglePopover(which) {
    const all = { lobby: el.lobby, party: el.party, customizer: el.customizer, levels: el.levels, keys: el.keys };
    cancelCapture();
    const target = all[which];
    for (const [name, box] of Object.entries(all)) if (name !== which) box.classList.add('hidden');
    target.classList.toggle('hidden');
    const open = !target.classList.contains('hidden');
    if (open) el.panel.classList.add('hidden');
    return open;
}

// --- chat ------------------------------------------------------------------
const isChatOpen = () => !el.chat.classList.contains('hidden');

function toggleChat(open = !isChatOpen()) {
    if (open && isPlatformer()) open = false; // no chat in the Platformer
    el.chat.classList.toggle('hidden', !open);
    if (open) {
        el.chatUnread.classList.add('hidden');
        el.moreUnread.classList.add('hidden');
        el.chatLog.scrollTop = el.chatLog.scrollHeight;
        el.chatInput.focus();
    } else if (document.activeElement === el.chatInput) {
        el.chatInput.blur();
    }
}

function addChatMessage(msg) {
    const text = esc(msg.text || '').slice(0, 120);
    if (!text) return;
    const line = document.createElement('div');
    line.className = 'rounded-lg bg-slate-800/70 px-2 py-1.5 leading-snug';
    line.innerHTML = `<span class="font-bold text-cyan-300">${esc(msg.senderName || 'Runner')}</span> <span class="text-slate-100">${text}</span>`;
    el.chatLog.appendChild(line);
    while (el.chatLog.children.length > 200) el.chatLog.firstElementChild.remove();
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
    if (!isChatOpen()) { el.chatUnread.classList.remove('hidden'); el.moreUnread.classList.remove('hidden'); }
}

const clearChat = () => { el.chatLog.innerHTML = ''; };

// --- readouts --------------------------------------------------------------
function applyModeUi() {
    el.hud.dataset.mode = G.mode;
    el.serverMode.textContent = MODES[G.mode].label;
    el.serverMode.style.color = MODES[G.mode].color; // each game type has its own color
    el.serverRoom.textContent = G.room + (party.follow ? ` · with ${party.name}` : '');
    el.respawn.textContent = isPlatformer() ? 'Restart' : 'Respawn';
    el.respawn.title = `${el.respawn.textContent} (${keyName(binds.restart[0])})`;
    if (isPlatformer()) toggleChat(false);
    el.chatRoom.textContent = `${MODES[G.mode].label.toUpperCase()} · ${G.room}`;
    setBackdrop();
    if (EDIT.on && !isPlatformer()) closeEditor(false);
}

function applyPaletteUi() {
    el.dot.style.backgroundColor = palette().scarf;
    el.label.textContent = playerName();
}

function updateHud() {
    const it = isTag() && local.isIt;
    el.score.textContent = local.tagsScored;
    el.it.classList.toggle('hidden', !it);
    el.p1.classList.toggle('ring-2', it);
    el.p1.classList.toggle('ring-amber-400', it);
}

function updatePlayerCount() {
    el.online.textContent = `${1 + G.remotes.size} online`;
}

const NET_DOT = { connecting: 'bg-amber-400 animate-pulse', online: 'bg-emerald-400', idle: 'bg-sky-400' };
function setNetStatus(state, title = '') {
    el.net.className = `w-2 h-2 rounded-full ${NET_DOT[state] || NET_DOT.idle}`;
    el.net.title = title;
}

function setBotUi(enabled) {
    el.botDot.className = `w-2 h-2 rounded-full ${enabled ? 'bg-emerald-400' : 'bg-slate-400'}`;
    el.botText.textContent = `Bot: ${enabled ? 'ON' : 'OFF'}`;
    el.botText.className = enabled ? 'text-emerald-300' : 'text-slate-300';
}

function setBotRoleUi() {
    const always = G.botAlwaysIt;
    el.botRole.textContent = always ? 'Bot: Always IT' : 'Bot: Normal';
    el.botRole.title = always
        ? 'Practice: the bot is always IT and you only run. Click for normal tag.'
        : 'Normal tag: IT passes back and forth. Click to make the bot always IT (practice running).';
    el.botRole.className = `tag-only classic-only px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer ${always ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-slate-300'}`;
}

// --- customizer + lobby browser -------------------------------------------
function renderSwatches(onPick) {
    el.swatches.innerHTML = '';
    PALETTES.forEach((pal, i) => {
        const selected = i === G.paletteIndex;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = pal.name;
        btn.className = `w-full h-7 rounded-lg flex items-center justify-center transition cursor-pointer border-2 ${selected ? 'border-white scale-105 shadow-md' : 'border-transparent opacity-80 hover:opacity-100'}`;
        btn.style.backgroundColor = pal.body;
        btn.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${selected ? '#fff' : pal.scarf}"></span>`;
        btn.addEventListener('click', () => onPick(i));
        el.swatches.appendChild(btn);
    });
}

/** A game type's tag: its own color (solid when someone is in it). */
const tagStyle = (mode, on = true) => { const c = MODES[mode].color; return `background:${c}${on ? '33' : '14'};color:${on ? c : c + 'aa'};border:1px solid ${c}${on ? '88' : '33'}`; };
/** The Lobby: every server by name, with a tag for each game type inside it (and how many are in it). Click a tag to join. */
function renderLobbies(servers, onJoin) {
    el.lobbyCount.textContent = servers.length;
    if (el.lobby.classList.contains('hidden')) return;
    el.lobbyList.innerHTML = '';
    for (const sv of servers) {
        const here = sv.room === G.room;
        const names = Object.values(sv.modes).flat().map((p) => esc(p.name)).slice(0, 5).join(', ');
        const row = document.createElement('div');
        row.className = `px-2.5 py-2 rounded-xl border transition ${here ? 'bg-emerald-950/60 border-emerald-500/60' : 'bg-slate-800/80 border-slate-700'}`;
        row.innerHTML = `
            <div class="flex items-center gap-1.5">
                <span class="font-mono font-bold text-emerald-300 text-xs">${esc(sv.room)}</span>
                <span class="px-1.5 rounded-full bg-slate-700 text-[10px] text-slate-200 font-semibold">${sv.total} ${sv.total === 1 ? 'player' : 'players'}</span>
            </div>
            <div class="text-[10px] text-slate-400 truncate mt-0.5">${names || 'Empty, ready to join'}</div>
            <div class="flex flex-wrap gap-1 mt-1.5" data-tags></div>`;
        const tags = row.querySelector('[data-tags]');
        for (const [mode, m] of Object.entries(MODES)) {
            const list = sv.modes[mode];
            const current = here && mode === G.mode;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `px-2 py-0.5 rounded-full text-[10px] font-bold transition ${current ? 'cursor-default ring-2 ring-white/70' : 'cursor-pointer hover:brightness-125'}`;
            b.style.cssText = tagStyle(mode, list.length > 0 || current);
            b.textContent = `${m.label}${list.length ? ' ' + list.length : ''}`;
            b.title = current ? 'You are here' : list.length ? `Join ${m.label} on ${sv.room}: ${list.map((p) => p.name).join(', ')}` : `Join ${m.label} on ${sv.room} (nobody yet)`;
            if (!current) b.addEventListener('click', () => onJoin(mode, sv.room));
            tags.appendChild(b);
        }
        el.lobbyList.appendChild(row);
    }
}
// ===========================================================================
// DEVELOPER TOOLS (only for a developer account, see setDevAccount in engine.js, with ?dev=1 in the link)
// ===========================================================================
const DEV_TOGGLES = [
    ['hitboxes', 'Hitboxes'], ['stats', 'Stats'], ['fly', 'Fly'], ['infJumps', 'Infinite jumps'], ['teleport', 'Click to teleport'],
];
/** Dev panel: how many practice bots there are (the variants default to 2, Tag to 1). */
function buildBotCountUi() {
    const box = $('dev-bots');
    box.innerHTML = '<span class="w-12 shrink-0 text-[10px] text-slate-300">Bots</span>';
    const mk = (text) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.className = 'w-6 h-5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-bold cursor-pointer';
        return b;
    };
    const out = document.createElement('span');
    out.className = 'w-5 text-center font-mono text-amber-200 text-[11px]';
    const minus = mk('-');
    const plus = mk('+');
    const set = (n) => {
        G.botCount = Math.max(0, Math.min(MAX_BOTS, n));
        G.botManual = true; // you chose: keep them even when other players join
        if (G.botCount > 0 && !G.botEnabled) { G.botEnabled = true; setBotUi(true); }
        placeBots();
        applyBotRole();
        out.textContent = botCountFor();
    };
    minus.addEventListener('click', () => set(botCountFor() - 1));
    plus.addEventListener('click', () => set(botCountFor() + 1));
    out.textContent = botCountFor();
    box.append(minus, out, plus);
    refreshBotCountUi = () => { out.textContent = botCountFor(); };
}
let refreshBotCountUi = () => {};

let devUiBuilt = false;
/** Show or hide the developer tools (called on load and whenever developer mode turns on or off). Built the first time. */
function setupDevUi() {
    for (const id of ['dev-panel', 'editor-btn', 'import-times-btn']) $(id).classList.toggle('hidden', !DEV); // the editor and Restore times are developer mode only
    if (!DEV) {
        if (EDIT.on) closeEditor(false);
        $('dev-panel').querySelectorAll('#dev-toggles input, #dev-sliders input[type=range]').forEach((i) => { if (i.type === 'range') { i.value = 1; i.dispatchEvent(new Event('input')); } else i.checked = false; });
        delete window.scb;
        return;
    }
    window.scb = { run: exportRun, medals: medalTimes, setMedal };
    if (devUiBuilt) return;
    devUiBuilt = true;
    buildBotCountUi();
    const toggles = $('dev-toggles');
    for (const [key, label] of DEV_TOGGLES) {
        const row = document.createElement('label');
        row.className = 'flex items-center gap-1 cursor-pointer';
        row.innerHTML = `<input type="checkbox" class="accent-amber-400"> ${label}`;
        row.firstElementChild.addEventListener('change', (e) => { G.dev[key] = e.target.checked; applyDevFlags(); });
        toggles.appendChild(row);
    }
    // Dev ghost: beating the dev time (or a first run on a map without one) downloads the new ghost file.
    const auto = document.createElement('label');
    auto.className = 'flex items-center gap-1 text-[10px] text-slate-200 cursor-pointer';
    auto.title = 'When you beat the dev time on a level (or finish one with no dev ghost), the run is downloaded as ghost-<map>.json. Put it in the dev-ghosts folder, replacing the old one.';
    auto.innerHTML = '<input type="checkbox" class="accent-amber-400"> Auto-save my ghost when I beat the dev time';
    auto.firstElementChild.checked = DEV_GHOST_OPTS.autoSave;
    auto.firstElementChild.addEventListener('change', (e) => setDevGhostAutoSave(e.target.checked));
    toggles.after(auto);
    // Console commands (F12): scb.run(), scb.run('last'), scb.medals(), scb.setMedal('gold'), scb.setMedal('gold', 1.4)
    // Slow motion: the game runs slower, handy for checking a jump or a slide.
    const slow = document.createElement('label');
    slow.className = 'flex items-center gap-1.5 text-[10px] text-slate-300';
    slow.innerHTML = '<span class="w-[74px] shrink-0">Slow motion</span><input type="range" min="0.1" max="1" step="0.05" value="1" class="min-w-0 flex-1 accent-amber-400"><span class="w-9 text-right font-mono text-amber-200">1</span>';
    const slider = slow.querySelector('input');
    const shown = slow.lastElementChild;
    slider.addEventListener('input', () => { G.dev.timeScale = Number(slider.value); shown.textContent = G.dev.timeScale; });
    $('dev-sliders').appendChild(slow);
    // Click anywhere on the page to teleport there (when the switch is on).
    window.addEventListener('click', (e) => {
        if (!G.active || !G.dev.teleport || e.target.closest(UI_SELECTOR)) return;
        teleportLocal(e.clientX, e.clientY);
    });
}

// ===========================================================================
// LEVELS (Platformer): the level list with your best times, and the campaign total
// ===========================================================================
/** The imported rivals, each with a button to remove them. */
function renderRivals() {
    const box = $('rivals-list');
    box.innerHTML = '';
    box.classList.toggle('hidden', !RIVALS.length);
    RIVALS.forEach((r, i) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.title = `Stop racing ${r.name}`;
        chip.className = 'px-2 py-0.5 rounded-full bg-teal-900/60 hover:bg-rose-700 border border-teal-600 text-[10px] font-semibold text-teal-100 cursor-pointer';
        chip.textContent = `${r.name} ×`;
        chip.addEventListener('click', () => { removeRival(i); renderLevels(); });
        box.appendChild(chip);
    });
}
let levelsDrawn = 0;
function renderLevels() {
    if (el.levels.classList.contains('hidden')) return;
    levelsDrawn = performance.now();
    const scroll = el.levelList.scrollTop;
    const c = campaign();
    el.levelList.innerHTML = '';
    // who is on which level, on this server's Platformer (from the lobby pulses)
    const here = new Map();
    let elsewhere = 0, inPf = 0;
    for (const p of getPeople()) {
        if (p.mode !== 'platformer' || p.room !== G.room) continue;
        inPf++;
        const i = p.map ? mapIndexOf(p.map) : -1;
        if (i < 0) { elsewhere++; continue; }
        if (!here.has(i)) here.set(i, []);
        here.get(i).push(p.name + (p.id === G.playerId ? ' (you)' : ''));
    }
    $('levels-who').textContent = inPf ? `${inPf} in the Platformer on ${G.room}${elsewhere ? `, ${elsewhere} on a map of their own` : ''}` : '';
    const addRow = (title, note, noteGood, current, label, onPlay, onReset, who = null) => {
        const row = document.createElement('div');
        row.className = `flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition ${current ? 'bg-emerald-950/60 border-emerald-500/60' : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'}`;
        const info = document.createElement('div');
        info.className = 'min-w-0 flex-1';
        const t1 = document.createElement('div');
        t1.className = 'font-bold text-xs text-slate-100 truncate';
        t1.textContent = title;
        const t2 = document.createElement('div');
        t2.className = `text-[10px] ${noteGood ? 'text-emerald-300' : 'text-slate-500'}`;
        t2.textContent = note;
        info.append(t1, t2);
        row.appendChild(info);
        if (who && who.length) { // the tracker: how many are on this level right now
            const pill = document.createElement('span');
            pill.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold';
            pill.style.cssText = tagStyle('platformer');
            pill.textContent = `${who.length} here`;
            pill.title = who.join(', ');
            row.appendChild(pill);
        }
        if (onReset) {
            const reset = document.createElement('button');
            reset.type = 'button';
            reset.title = 'Forget the best time and ghost for this level';
            reset.className = 'px-1.5 py-1 rounded-lg bg-slate-700 hover:bg-rose-600 text-[10px] text-slate-200 cursor-pointer';
            reset.textContent = '↺';
            reset.addEventListener('click', () => onReset());
            row.appendChild(reset);
        }
        const play = document.createElement('button');
        play.type = 'button';
        play.textContent = current ? 'Playing' : label;
        play.className = current
            ? 'px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-[10px] border border-emerald-500/40 cursor-default'
            : 'px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] transition cursor-pointer';
        if (!current) play.addEventListener('click', () => { onPlay(); closePopovers(); });
        row.appendChild(play);
        el.levelList.appendChild(row);
    };
    const medalNote = (level, best) => {
        const mi = medalInfo(level, best);
        if (!mi) return '';
        let s = mi.medal ? `  ${mi.medal.icon}` : '';
        if (mi.next && (mi.next.id !== 'dev' || mi.seeDev)) s += `  next ${mi.next.icon} ${fmtTime(mi.next.time)}`;
        return s;
    };
    const rivalNote = (level) => { const r = rivalTimes(level)[0]; return r ? `  vs ${r.name} ${fmtTime(r.time)}` : ''; };
    for (const w of MAPS.worlds) { // a heading for each world, then its levels
        const rows = c.rows.slice(w.start, w.start + w.count);
        const head = document.createElement('div');
        head.className = 'flex items-center justify-between pt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400';
        head.innerHTML = '<span></span><span class="font-mono normal-case text-slate-500"></span>';
        head.firstChild.textContent = w.name;
        head.lastChild.textContent = w.count ? `${rows.filter((r) => r.best !== null).length}/${w.count}` : 'no levels yet';
        el.levelList.appendChild(head);
        rows.forEach((row, k) => {
            const i = w.start + k;
            addRow(
                `${k + 1}. ${row.name}`, (row.best !== null ? `Best ${fmtTime(row.best)}` : 'No time yet') + medalNote(MAPS.list[i].level, row.best) + rivalNote(MAPS.list[i].level), row.best !== null, MAPS.index === i, 'Play',
                () => { if (pickOk('pick a level')) selectMap(i); },
                row.best !== null ? () => { if (sure(`Forget your best time for ${row.name}?`)) { resetRecord(MAPS.list[i].level); renderLevels(); } } : null,
                here.get(i) || null,
            );
        });
    }
    if (MAPS.index === -1 || hasSavedMap()) {
        const mineBest = MAPS.index === -1 ? bestTimeOf(LEVEL.data) : null;
        addRow(`Your map: ${MAPS.index === -1 ? LEVEL.data.name : 'saved'}`, mineBest !== null ? `Best ${fmtTime(mineBest)}` : 'Made in the level editor or loaded from a file', mineBest !== null, MAPS.index === -1, 'Play', () => { if (pickOk('pick a level')) useSavedMap(); }, null);
    }
    renderRivals();
    el.levelTotal.textContent = c.sum !== null ? `Campaign total: ${fmtTime(c.sum)}` : `Campaign: ${c.done} of ${c.total} levels finished`;
    el.levelList.scrollTop = scroll;
}

let resetArmedAt = 0;
/** G on a level: asks, then (on the second press) forgets this level's best time and ghost. */
function confirmResetRecord() {
    const now = performance.now();
    if (now - resetArmedAt < 3000) {
        resetArmedAt = 0;
        resetRecord();
        showToast('Best time and ghost reset for this level');
    } else {
        resetArmedAt = now;
        showToast("Press G again to reset this level's best time and ghost");
    }
}

// ===========================================================================
// FAKE CANVAS DASHBOARD
// ===========================================================================
// To-do items, nav and card links. The game map is rebuilt from the page, so tell it when the layout changes.
const layoutChanged = () => document.dispatchEvent(new Event('layout-changed'));
const todoList = $('todo-list');
const initialTodoHTML = todoList.innerHTML;

todoList.addEventListener('click', (e) => {
    if (e.target.classList.contains('dismiss-todo')) {
        const li = e.target.closest('li');
        if (!li) return;
        li.style.cssText = 'opacity:0;transform:translateX(12px);transition:all 0.18s ease';
        setTimeout(() => { li.remove(); layoutChanged(); }, 180);
    } else if (e.target.classList.contains('todo-link')) {
        e.preventDefault();
        showToast(`Opening assignment: ${e.target.textContent}`);
    }
});

$('show-all-todos-btn').addEventListener('click', () => {
    todoList.innerHTML = initialTodoHTML;
    showToast('All To-Do items restored');
    layoutChanged();
});

document.querySelectorAll('.course-link').forEach((link) =>
    link.addEventListener('click', (e) => { e.preventDefault(); showToast(`Loaded course: ${link.textContent.trim()}`); }));

document.querySelectorAll('.card-menu-btn').forEach((btn) =>
    btn.addEventListener('click', (e) => { e.stopPropagation(); showToast('Card color & nickname options'); }));

$('switch-view-btn').addEventListener('click', () => showToast('Card View is active'));

const ACTIVE_NAV = ['bg-[#f4f6f8]', 'border-b-2', 'md:border-b-0', 'md:border-l-[3px]', 'border-canvas-ucasGreen', 'text-canvas-ucasGreen'];
document.querySelectorAll('.nav-item').forEach((item) =>
    item.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove(...ACTIVE_NAV));
        item.classList.add(...ACTIVE_NAV);
        const name = item.dataset.nav;
        $('page-heading').textContent = name;
        if (name !== 'Dashboard') showToast(`${name} drawer opened, click Dashboard to return`);
    }));

// ===========================================================================
// KEYBOARD
// ===========================================================================
// ===========================================================================
// PROFILE AND ACCOUNT
// ===========================================================================
// Your name and color are remembered in this browser. With an account (cloud.js) they, the keys, and your best times
// and ghosts follow you between devices. Settings sync by "last change wins"; times by "the faster time wins".
const PROFILE_KEY = 'scb-profile';
const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 14);
function loadProfile() {
    try {
        const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || {};
        return { name: cleanName(p.name), color: Number.isInteger(p.color) && p.color >= 0 && p.color < PALETTES.length ? p.color : -1, skin: SKIN_BY_ID[p.skin] ? p.skin : '', at: Number(p.at) || 0 };
    } catch (e) { return { name: '', color: -1, skin: '', at: 0 }; }
}
const profile = loadProfile();
if (profile.name) G.name = profile.name;
if (profile.color >= 0) G.paletteIndex = profile.color;
if (profile.skin && !setSkin(profile.skin) && !SKIN_BY_ID[profile.skin]?.secret) profile.skin = ''; // a skin that is not yours (any more) is not worn (a granted one comes back once the account has loaded)
const saveProfile = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* storage blocked */ } };
let cloud = null;
/** Name, color or keys changed on this device: remember when, and tell the account. */
function touchSettings() {
    if (quietSettings) return;
    profile.name = G.name;
    profile.skin = G.skin;
    profile.at = Date.now();
    saveProfile();
    cloud?.settingsChanged();
}
function applySettings(s) { // newer settings from the account
    quietSettings = true;
    try {
        if (typeof s.name === 'string') G.name = cleanName(s.name);
        if (Number.isInteger(s.color) && s.color >= 0 && s.color < PALETTES.length) { G.paletteIndex = s.color; profile.color = s.color; }
        if (typeof s.skin === 'string' && (s.skin === '' || canWearSkin(s.skin))) { setSkin(s.skin); profile.skin = G.skin; }
        if (typeof s.binds === 'string') {
            const b = sanitizeBinds(JSON.parse(s.binds));
            for (const a of ACTIONS) binds[a.id] = b[a.id];
            saveBinds();
        }
    } catch (e) { /* ignore a setting that does not parse */ }
    quietSettings = false;
    profile.name = G.name;
    profile.at = Number(s.at) || Date.now();
    saveProfile();
    refreshIdentity();
    refreshHint();
    renderSkins();
    if (!el.keys.classList.contains('hidden')) renderKeys();
}
const OWNER_KEY = 'scb-owner'; // which account the times saved on this device belong to
const cloudAdapter = {
    getRecords, mergeRecords, getProgress, mergeProgress, hasData: hasLocalData, setGrants, setDev: setDevAccount,
    clearData: () => { clearLocalData(); profile.skin = ''; saveProfile(); renderSkins(); refreshIdentity(); }, // times, skins and counters (and the worn skin)
    getSettings: () => ({ name: G.name, color: profile.color, binds: JSON.stringify(binds), skin: G.skin }),
    applySettings,
    settingsAt: () => profile.at,
    getOwner: () => { try { return localStorage.getItem(OWNER_KEY) || ''; } catch (e) { return ''; } },
    setOwner: (uid) => { try { uid ? localStorage.setItem(OWNER_KEY, uid) : localStorage.removeItem(OWNER_KEY); } catch (e) { /* ignore */ } },
    confirm: (m) => sure(m),
    toast: (m) => showToast(m),
};
function renderAccount(status, user, detail = '') {
    const signedIn = !!user;
    $('account-line').textContent = signedIn ? `Signed in${user.name ? ' as ' + user.name : ''}` : 'Not signed in';
    $('account-status').textContent = !signedIn ? 'Sign in to keep your times on every device'
        : status === 'syncing' ? 'Syncing...' : status === 'error' ? `Could not sync (kept on this device)${detail ? ': ' + detail : ''}` : 'Synced: your times and settings are saved online';
    $('account-sign-in').classList.toggle('hidden', signedIn);
    $('account-out').classList.toggle('hidden', !signedIn);
    $('account-delete').classList.toggle('hidden', !signedIn);
}
function initAccounts() {
    if (!cloudConfigured()) return; // no config: no accounts, the game is as before
    $('account-row').classList.remove('hidden');
    cloud = createCloud({ loadBackend: () => firebaseBackend(FIREBASE_CONFIG), adapter: cloudAdapter, onStatus: renderAccount });
    renderAccount('signed-out', null);
    bridge.recordChanged = (key, rec) => cloud.recordChanged(key, rec);
    bridge.progressChanged = () => cloud.progressChanged();
    let was = false;
    try { was = localStorage.getItem(WAS_SIGNED_IN) === '1'; } catch (e) { /* ignore */ }
    if (was) cloud.start().catch(() => renderAccount('error', null)); // restore the session from an earlier visit
}

//   Every control can be changed in the Keys menu (saved in this browser). Fixed: H hide the menu, [ ] change level,
//   G G reset this level's best time, ` game on/off.
const ACTIONS = [
    { id: 'left', label: 'Move left', def: ['KeyA', 'ArrowLeft'] },
    { id: 'right', label: 'Move right', def: ['KeyD', 'ArrowRight'] },
    { id: 'jump', label: 'Jump', def: ['KeyW', 'ArrowUp', 'Space'] },
    { id: 'down', label: 'Dive, slide, drop', def: ['KeyS', 'ArrowDown'] },
    { id: 'dash', label: 'Dash', def: ['ShiftLeft', 'ShiftRight', 'KeyC', 'KeyM'] },
    { id: 'grapple', label: 'Grapple', def: ['KeyE', 'KeyQ', 'Slash'] },
    { id: 'grappleUp', label: 'Grapple straight up', def: ['KeyF', 'Period'] },
    { id: 'flip', label: 'Flip dimension', def: ['Enter'] },
    { id: 'restart', label: 'Restart', def: ['KeyR'] },
];
const RESERVED = /^(Backquote|KeyH|KeyG|BracketLeft|BracketRight|Escape|F\d{1,2}|Control(Left|Right)|Alt(Left|Right)|Meta(Left|Right)|CapsLock|NumLock|ContextMenu)$/;
const BINDS_KEY = 'scb-keys';
const MAX_KEYS = 4;
const validCode = (c) => typeof c === 'string' && /^[A-Za-z0-9]{1,16}$/.test(c) && !RESERVED.test(c);
/** Keys from storage or from an account, checked: anything odd is ignored (that control keeps its default). */
function sanitizeBinds(raw) {
    const out = Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.def]]));
    if (raw && typeof raw === 'object') {
        for (const a of ACTIONS) {
            const list = Array.isArray(raw[a.id]) ? [...new Set(raw[a.id].filter(validCode))].slice(0, MAX_KEYS) : [];
            if (list.length) out[a.id] = list;
        }
    }
    return out;
}
function loadBinds() {
    try { return sanitizeBinds(JSON.parse(localStorage.getItem(BINDS_KEY) || 'null')); } catch (e) { return sanitizeBinds(null); } // no storage, or garbage: the defaults
}
const binds = loadBinds();
let quietSettings = false; // true while settings arrive from the account (so they are not sent straight back)
const saveBinds = () => { try { localStorage.setItem(BINDS_KEY, JSON.stringify(binds)); } catch (e) { /* storage blocked */ } if (!quietSettings) touchSettings(); };
const held = (id) => binds[id].some((c) => keys[c]);
const actionsOf = (code) => ACTIONS.filter((a) => binds[a.id].includes(code)).map((a) => a.id);
const NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", Minus: '-', Equal: '=', Backslash: '\\', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace' };
const keyName = (code) => NAMES[code] || String(code).replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
/** Give a key to a control. If another control had it, it moves here (unless that was its only key). Returns a message, or ''. */
function bindKey(id, code) {
    const a = ACTIONS.find((x) => x.id === id);
    if (!validCode(code)) return `${keyName(code)} can't be used for a control.`;
    if (binds[id].includes(code)) return '';
    const other = ACTIONS.find((x) => x.id !== id && binds[x.id].includes(code));
    if (other && binds[other.id].length < 2) return `${keyName(code)} is the only key for "${other.label}". Give that another key first.`;
    if (binds[id].length >= MAX_KEYS) return `"${a.label}" already has ${MAX_KEYS} keys. Remove one first.`;
    if (other) binds[other.id] = binds[other.id].filter((c) => c !== code);
    binds[id].push(code);
    saveBinds();
    return other ? `${keyName(code)} moved here from "${other.label}".` : '';
}
function unbindKey(id, code) {
    if (binds[id].length < 2) return 'Each control needs at least one key.';
    binds[id] = binds[id].filter((c) => c !== code);
    saveBinds();
    return '';
}
let capturing = null; // the control that is waiting for its next key
function cancelCapture() { if (capturing) { capturing = null; renderKeys(); } }
function renderKeys() {
    el.keysList.innerHTML = '';
    for (const a of ACTIONS) {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-1.5 py-0.5';
        const name = document.createElement('span');
        name.className = 'w-[108px] shrink-0 text-[11px] text-slate-200';
        name.textContent = a.label;
        const chips = document.createElement('div');
        chips.className = 'flex flex-wrap items-center gap-1 min-w-0';
        for (const code of binds[a.id]) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.title = 'Click to remove this key';
            chip.className = 'px-1.5 py-0.5 rounded bg-slate-700 hover:bg-rose-700 border border-slate-500 font-mono text-[10px] text-slate-100 cursor-pointer';
            chip.textContent = keyName(code);
            chip.addEventListener('click', () => { const m = unbindKey(a.id, code); if (m) showToast(m); renderKeys(); refreshHint(); });
            chips.appendChild(chip);
        }
        const add = document.createElement('button');
        add.type = 'button';
        const waiting = capturing === a.id;
        add.textContent = waiting ? 'Press a key...' : '+';
        add.title = 'Add a key';
        add.className = `px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${waiting ? 'bg-amber-500/30 border-amber-400 text-amber-100 animate-pulse' : 'bg-slate-800 hover:bg-slate-600 border-slate-600 text-slate-300'}`;
        add.addEventListener('click', () => { capturing = waiting ? null : a.id; document.activeElement?.blur?.(); renderKeys(); });
        chips.appendChild(add);
        row.append(name, chips);
        el.keysList.appendChild(row);
    }
}
/** The one-line reminder in the menu, built from the current keys. */
function refreshHint() {
    const k = (id) => `<b class="text-slate-200">${keyName(binds[id][0])}</b>`;
    el.hint.innerHTML = `${k('left')} ${k('right')} move · ${k('jump')} jump · ${k('dash')} dash · ${k('grapple')} hook · ${k('restart')} restart`
        + `<span class="pf-only"> · ${k('flip')} flip dimension · <b class="text-slate-200">[ ]</b> change level</span> · <b class="text-slate-200">H</b> hide menu`;
    el.respawn.title = `${el.respawn.textContent} (${keyName(binds.restart[0])})`;
    HINT.flip = keyName(binds.flip[0]); // the in-game tip
}
const BLOCKED_DEFAULTS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash'];
const UI_SELECTOR = '#credits-modal, #game-hud, #chat-panel, #lobby-popover, #party-popover, #customizer-popover, #keys-popover, #levels-popover, #hud-tab, #editor-panel, #editor-layer';

/** The direction currently held, for the 8-way dash. */
const heldDirection = () => ({
    x: (held('right') ? 1 : 0) - (held('left') ? 1 : 0),
    y: (held('down') ? 1 : 0) - (held('jump') ? 1 : 0),
});

const isTyping = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

window.addEventListener('keydown', (e) => {
    if (capturing) { // the Keys menu is waiting for a key
        e.preventDefault();
        const id = capturing;
        capturing = null;
        if (e.code !== 'Escape') { const m = bindKey(id, e.code); if (m) showToast(m); }
        renderKeys();
        refreshHint();
        return;
    }
    if (isTyping()) return;
    if (creditsOpen()) { if (e.code === 'Escape') toggleCredits(false); return; } // the game waits while the credits are open
    const code = e.code;
    const fresh = !keys[code];
    const acts = actionsOf(code);
    const modifier = e.ctrlKey || e.metaKey || e.altKey;

    if (code === 'Backquote') { e.preventDefault(); toggleGame(); return; }
    if (!G.active) return;
    if (!modifier && (acts.length || BLOCKED_DEFAULTS.includes(code))) e.preventDefault();
    if (code === 'KeyH' && fresh) setMenuHidden(!isMenuHidden());
    if (EDIT.on) { // the level editor owns the keyboard
        editorKey(e);
        return;
    }
    if (modifier) return; // browser shortcuts (Ctrl+R reloads the page) are left alone
    if (acts.length && document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.(); // a focused button would also react to Enter or Space

    if (fresh && isPlatformer()) { // change level, reset this level's best time (press G twice)
        if (code === 'BracketRight' && pickOk('pick a level')) showToast(`Level: ${nextMap(1)}`);
        if (code === 'BracketLeft' && pickOk('pick a level')) showToast(`Level: ${nextMap(-1)}`);
        if (code === 'KeyG') confirmResetRecord();
    }
    if (fresh && acts.includes('restart')) { respawn(); keys[code] = true; return; } // works during the countdown too
    const canAct = !inCountdown(); // nothing moves during the 2, 1, GO countdown
    if (fresh && canAct && !local.frozen) {
        if (acts.includes('jump')) { local.jumpBufferTimer = JUMP_BUFFER_MAX; handleJump(local); }
        if (acts.includes('down')) fastFall(local);
        if (acts.includes('grapple')) grappleAction(local);
        if (acts.includes('grappleUp')) toggleGrapple(local, true);
        if (acts.includes('dash')) triggerDash(local, local.facing, heldDirection());
        if (acts.includes('flip')) flipAction(); // swap dimensions (only does something on maps that have them)
    }
    keys[code] = true;
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    // Releasing jump early cuts the rise for short hops.
    if (binds.jump.includes(e.code) && local.vy < -190 && !local.grapple.active) local.vy *= 0.56;
});

const IDLE = { left: false, right: false, up: false, down: false };
const playerInput = () => ({ left: held('left'), right: held('right'), up: held('jump'), down: held('down') });

// ===========================================================================
// LIFECYCLE, ROOMS, FRAME LOOP
// ===========================================================================
let lastFrame = 0;
let syncTimer = 0;
let pulseTimer = 0;
let partyTimer = 0;
let lastSize = '';

// ===========================================================================
// PARTY: stay with one player
// ===========================================================================
// Follow a player (Party menu) and you go where they go: when they change level (or server, or game type) you are taken
// there too, so they can show you things while you talk and you always know where they are. While you follow, the
// level is theirs to pick: you do not move on by yourself. "Wait for both of us" makes the one you follow stay on a
// level until you have finished it too; without it they move on when they like and you are dragged along. Everything
// travels in the lobby pulses (see online.js): each player says where they are and when they last moved.
const PARTY_WAIT_KEY = 'scb-party-wait';
const party = {
    follow: '', name: '',      // who you follow
    wait: (() => { try { return localStorage.getItem(PARTY_WAIT_KEY) === '1'; } catch (e) { return false; } })(),
    movedAt: 0,                // when you last moved (a level, a server or a game type): followers go when it changes
    seen: 0,                   // the last move of theirs you acted on
    lost: 0,                   // seconds since you last saw them
    noticed: '',               // a level of their own we already told you about
};
const partyExtra = () => ({ map: isPlatformer() ? mapKey() : '', follow: party.follow, wait: party.wait, done: isPlatformer() ? PF.race.doneKey || '' : '', moved: party.movedAt });
const presence = () => publishPresence(playerName(), palette().body, partyExtra());
/** Following someone: a manual change of level or server is not allowed (says so). */
function pickOk(what) {
    if (!party.follow) return true;
    showToast(`You are with ${party.name}. Stop following (Party) to ${what} yourself.`);
    return false;
}
let lastMapKey = '';
/** The level changed (by you, by finishing, or because you were taken along): followers should follow. */
function noteMapMove() {
    const k = isPlatformer() ? mapKey() : '';
    if (k === lastMapKey) return;
    lastMapKey = k;
    if (!G.active) return;
    party.movedAt = Date.now();
    presence();
}
/** Go where they are: their server and game type, then their level. */
function dragTo(lead) {
    if (!lead) return;
    if (lead.mode !== G.mode || lead.room !== G.room) switchRoom(lead.mode, lead.room);
    if (isPlatformer() && lead.map && mapKey() !== lead.map) {
        const i = mapIndexOf(lead.map);
        if (i >= 0) selectMap(i);
        else if (party.noticed !== lead.map) { party.noticed = lead.map; showToast(`${lead.name} is on a map of their own`); }
    }
}
function startFollow(id) {
    const p = getPerson(id);
    if (!p || id === G.playerId) return;
    party.follow = id;
    party.name = p.name;
    party.seen = p.moved;
    party.lost = 0;
    party.noticed = '';
    showToast(`Following ${p.name}`);
    dragTo(p);
    applyModeUi();
    presence();
    renderParty();
}
function stopFollow(message = true) {
    if (!party.follow) return;
    if (message) showToast(`Stopped following ${party.name}`);
    party.follow = '';
    party.name = '';
    setPartyHold('');
    applyModeUi();
    presence();
    renderParty();
}
/** Twice a second while playing: go where the one you follow went, and decide whether finishing moves you on. */
function partyTick() {
    const lead = party.follow ? getPerson(party.follow) : null;
    if (party.follow) {
        if (!lead) { if ((party.lost += 0.5) > 12) { showToast(`${party.name} left. You stopped following.`); stopFollow(false); return; } }
        else {
            party.lost = 0;
            party.name = lead.name;
            if (lead.moved > party.seen) { party.seen = lead.moved; dragTo(lead); }
        }
    }
    let hold = '', note = '';
    const key = isPlatformer() ? mapKey() : '';
    if (party.follow) {
        hold = 'follow'; // you stay with them: no moving on by yourself
        if (party.wait && lead && key && lead.map === key && lead.done !== key) note = `Waiting for ${lead.name} to finish`;
    } else if (key) { // someone follows you and asked to wait: stay on this level until they have finished it too
        const waiting = getPeople().filter((p) => p.follow === G.playerId && p.wait && p.mode === 'platformer' && p.room === G.room && p.map === key && p.done !== key);
        if (waiting.length) { hold = 'wait'; note = `Waiting for ${waiting.map((p) => p.name).join(', ')} to finish`; }
    }
    setPartyHold(hold, note);
}
const joinFromLobby = (mode, room) => { if (!pickOk('change server or game type')) return; switchRoom(mode, room); closePopovers(); };
const refreshLobbyUi = () => {
    renderLobbies(getServers(), joinFromLobby);
    renderParty();
    if (!el.levels.classList.contains('hidden') && performance.now() - levelsDrawn > 1500) renderLevels(); // the who-is-where counts
};
/** The Party menu: the players online (to follow), and the option to wait for each other. */
function renderParty() {
    if (el.party.classList.contains('hidden')) return;
    const box = $('party-list');
    box.innerHTML = '';
    $('party-wait').checked = party.wait;
    const people = getPeople();
    const followers = people.filter((p) => p.follow === G.playerId).map((p) => esc(p.name));
    $('party-status').innerHTML = (party.follow ? `You are with <b>${esc(party.name)}</b>. They lead: you go where they go.` : 'You are not following anyone.')
        + (followers.length ? ` <b>${followers.join(', ')}</b> ${followers.length === 1 ? 'is' : 'are'} with you.` : '');
    $('party-stop').classList.toggle('hidden', !party.follow);
    const others = people.filter((p) => p.id !== G.playerId).sort((a, b) => (b.room === G.room) - (a.room === G.room) || a.name.localeCompare(b.name));
    if (!others.length) { box.innerHTML = '<div class="text-[10px] text-slate-500 px-1">Nobody else is online right now.</div>'; return; }
    for (const p of others) {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700';
        const where = [p.room !== G.room ? p.room : '', p.mode === 'platformer' ? levelLabelOf(p.map) : ''].filter(Boolean).join(' · ');
        row.innerHTML = `<div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5"><span class="font-bold text-slate-100 truncate">${esc(p.name)}</span><span class="px-1.5 rounded-full text-[10px] font-bold" style="${tagStyle(p.mode)}">${MODES[p.mode].label}</span></div>
                <div class="text-[10px] text-slate-400 truncate">${esc(where) || 'no level'}${p.follow === G.playerId ? ' · with you' : ''}</div>
            </div>`;
        const b = document.createElement('button');
        b.type = 'button';
        const mine = party.follow === p.id;
        b.textContent = mine ? 'With them' : 'Follow';
        b.className = mine ? 'px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-[10px] border border-emerald-500/40 cursor-default' : 'px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] transition cursor-pointer';
        if (!mine) b.addEventListener('click', () => startFollow(p.id));
        row.appendChild(b);
        box.appendChild(row);
    }
}

/** Match the game world to the window. Zooming the browser or resizing changes the window size, so
 *  the local runner keeps its place on screen (same fraction across, same height above the floor). */
function syncView() {
    const size = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}:${isPlatformer()}`;
    if (size === lastSize) return;
    lastSize = size;
    const oldW = view.w;
    const feet = view.h - (local.y + local.h);
    resizeView();
    if (G.active && !isPlatformer()) {
        local.x *= view.w / oldW;
        local.y = view.h - feet - local.h;
        local.grapple.active = false;
    }
}

/** The window or the page layout changed (resize, zoom, scroll, to-do list edits): rebuild the map. */
function onLayoutChange() {
    syncView();
    scanWorld();
}

function refreshIdentity() {
    const p = palette();
    Object.assign(local, { id: G.playerId, bodyColor: p.body, scarfColor: p.scarf, hatColor: p.hat, skin: G.skin });
    applyPaletteUi();
    renderSwatches(pickColor);
    pushState();
    if (G.active) presence();
}
function pickColor(i) { G.paletteIndex = i; profile.color = i; touchSettings(); refreshIdentity(); renderSkins(); }
// --- skins (the Style menu) ------------------------------------------------------------------------------
// Each skin is a picture of it on a small canvas that keeps moving while the menu is open. Earned skins can be
// worn; the rest show how to earn them and how far along you are. (Developer mode can try them all.)
let skinCanvases = [];
let skinTimer = 0;
function drawSkinPictures() { for (const { id, canvas, locked } of skinCanvases) drawSkinPreview(canvas.getContext('2d'), id, canvas.width, canvas.height, locked ? 2.2 : 2.4); }
function stopSkinAnim() { clearInterval(skinTimer); skinTimer = 0; }
function renderSkins() {
    const grid = $('skin-grid');
    grid.innerHTML = '';
    skinCanvases = [];
    const worn = G.skin;
    let owned = 0;
    const shown = SKINS.filter((s) => !s.secret || canWearSkin(s.id)); // a secret skin is only listed for whoever has it
    for (const sk of [{ id: '', name: 'Regular', how: 'Your own color' }, ...shown]) {
        const mine = sk.id === '' || ownsSkin(sk.id);
        const wearable = sk.id === '' || canWearSkin(sk.id);
        if (sk.id && mine && !sk.secret) owned++;
        const cell = document.createElement('button');
        cell.type = 'button';
        const selected = worn === sk.id;
        cell.className = `rounded-xl border p-1.5 flex flex-col items-center gap-0.5 text-center transition ${selected ? 'border-amber-400 bg-amber-500/10' : wearable ? 'border-slate-600 hover:border-slate-400 bg-slate-800/60 cursor-pointer' : 'border-slate-700 bg-slate-900/50 cursor-default'}`;
        const canvas = document.createElement('canvas');
        canvas.width = 44; canvas.height = 56;
        canvas.className = wearable ? '' : 'opacity-40';
        skinCanvases.push({ id: sk.id, canvas, locked: !wearable });
        const name = document.createElement('div');
        name.className = 'text-[10px] font-bold text-slate-100 leading-tight';
        name.textContent = sk.name;
        const note = document.createElement('div');
        note.className = `text-[9px] leading-tight ${selected ? 'text-amber-300 font-bold' : wearable ? 'text-slate-400' : 'text-slate-500'}`;
        const prog = sk.id && !mine ? skinProgress(sk.id) : '';
        note.textContent = selected ? 'Wearing' : mine ? 'Tap to wear' : wearable ? 'Dev preview' : `${sk.how}${prog ? ' (' + prog + ')' : ''}`;
        if (!mine && sk.id) cell.title = `Locked: ${sk.how}`;
        cell.append(canvas, name, note);
        if (wearable) cell.addEventListener('click', () => { if (setSkin(sk.id)) { touchSettings(); refreshIdentity(); renderSkins(); } });
        grid.appendChild(cell);
    }
    $('skin-count').textContent = `${owned} of ${SKINS.filter((s) => !s.secret).length} earned`;
    drawSkinPictures();
}
bridge.grantsChanged = () => { // the account's granted skins arrived (or were taken away by signing out)
    if (!G.skin && profile.skin && setSkin(profile.skin)) { /* a granted skin you were wearing is back */ }
    refreshIdentity();
    renderSkins();
};
bridge.devChanged = (on) => { // a developer account signed in (with ?dev=1), or signed out
    setupDevUi();
    if (on && !G.skin && profile.skin) setSkin(profile.skin); // a dev-preview skin you were wearing is back
    refreshIdentity();
    renderSkins();
    showToast(on ? 'Developer mode on' : 'Developer mode off');
};
bridge.unlocked = (id) => {
    showToast(`New skin: ${SKIN_BY_ID[id].name}! Open Style to wear it.`);
    $('style-new').classList.remove('hidden');
    renderSkins();
};

function setBot(enabled, automatic = false) {
    G.botEnabled = enabled;
    if (!automatic) G.botManual = true;
    setBotUi(enabled);
    applyBotRole();
}

/** Decide who is IT when you are playing alone with bots.
 *  Tag: you are IT, or with "Always IT" the bots are and you only run. Variants: a random player starts as IT. */
function applyBotRole() {
    if (isTag() && G.remotes.size === 0) {
        if (G.mode === 'tag') {
            const list = activeBots();
            const chase = G.botAlwaysIt && list.length > 0;
            for (const b of bots) b.isIt = chase && list.includes(b);
            local.isIt = !chase;
            local.itChangedAt = Date.now();
            local.itSince = G.clock;
        } else {
            assignRandomIt();
        }
    }
    setBotRoleUi();
    refreshBotCountUi();
    updateHud();
}

/** Spread the bots across the screen (used on spawn and when the bot count changes). */
function placeBots() {
    bots.forEach((b, i) => {
        Object.assign(b, { x: clampX(view.w * (0.62 + 0.09 * (i % 5)) - (i > 4 ? 120 : 0)), y: 45 + (i % 3) * 30, vx: 0, vy: 0, dashTimer: 0, pauseTimer: 0, seenTimer: 0 });
        b.grapple.active = false;
    });
}
const clampX = (x) => Math.max(30, Math.min(view.w - 60, x));

function respawn() {
    scanWorld();
    if (isPlatformer()) {
        const p = levelSpawn(); // the level's start point
        Object.assign(local, { x: p.x, y: p.y, vx: 0, vy: 0, dashTimer: 0 });
    } else {
        const offset = (hashString(G.playerId) % 5) * 95;
        Object.assign(local, { x: Math.min(180 + offset, view.w - 120), y: 45, vx: 0, vy: 0, dashTimer: 0 });
    }
    local.grapple.active = false;
    placeBots();
    if (local.sliding) { local.sliding = false; local.h = 18; }
    labRestart(); // lab games start over
    if (isPlatformer()) restoreCheckpoint(); // practice: back to the checkpoint instead of the start
    spawnParticles(local.x + 7, local.y + 9, local.bodyColor, 14);
    pushState();
}

/** Fresh state for a new server. */
function resetForMode() {
    G.remotes.clear();
    G.tagFreeze = 0;
    G.botManual = false;
    local.isIt = isTag();
    local.itChangedAt = Date.now();
    local.itSince = G.clock;
    for (const r of bots) r.isIt = false;
    for (const r of [local, ...bots]) r.tagsScored = 0;
    resetRoundState();
    labRestart();
    updatePlayerCount();
    applyBotRole();
}

function switchRoom(mode, room) {
    const nextMode = cleanMode(mode);
    const nextRoom = cleanRoom(room);
    if (nextMode !== G.mode || nextRoom !== G.room) {
        if (G.active) leaveRoom();
        G.mode = nextMode;
        G.room = nextRoom;
        resetForMode();
        clearChat();
        lastSize = '';
        syncView(); // the Platformer has its own fixed-size world
        scanWorld();
        if (G.active) respawn(); // a different map: start at its spawn
        showToast(`Joined ${MODES[nextMode].label} on ${nextRoom}`);
        party.movedAt = Date.now(); // followers go where you go
        lastMapKey = isPlatformer() ? mapKey() : '';
        if (G.active) { joinRoom(); presence(); }
    }
    applyModeUi();
    refreshLobbyUi();
}

function startGame() {
    G.active = true;
    setGameUi(true);
    applyModeUi();
    refreshIdentity();
    syncView();
    respawn();
    joinRoom();
    presence();
    applyBotRole();
    lastFrame = performance.now();
    requestAnimationFrame(frame);
}

function stopGame() {
    G.active = false;
    leaveRoom();
    setGameUi(false);
    clearScreen();
}

const toggleGame = () => (G.active ? stopGame() : startGame());

// --- network messages --------------------------------------------------------
function sendChat(text) {
    if (isPlatformer()) return;
    const clean = String(text).trim().slice(0, 120);
    if (!clean) return;
    const msg = { type: 'chat', room: roomKey(), senderId: G.playerId, senderName: playerName(), text: clean, sentAt: Date.now() };
    addChatMessage(msg);
    send(msg);
}

function handleMessage(msg) {
    const mine = msg.room === roomKey();
    switch (msg.type) {
        case '_connected':
            setNetStatus('online', `Connected (${G.room})`);
            if (G.active) { pushState(); presence(); }
            break;
        case 'state':
            if (!msg.payload || msg.payload.room !== roomKey()) break;
            applyPayload(msg.payload);
            if (G.remotes.size && G.botEnabled && !G.botManual) setBot(false, true); // real players are here, drop the practice bot
            reconcileIt();
            updatePlayerCount();
            updateHud();
            break;
        case 'tagged':
            if (mine && msg.targetId === G.playerId) becomeIt();
            break;
        case 'level': // another player shared their map
            if (mine && isPlatformer() && msg.fromId !== G.playerId) {
                if (EDIT.on) showToast(`${msg.from || 'Someone'} shared a map. Close the editor to receive it.`);
                else if (applyLevel(msg.level)) { showToast(`${msg.from || 'Someone'} shared the map "${LEVEL.data.name}"`); respawn(); }
            }
            break;
        case 'od-dot': // Overdue: someone grabbed a dot (the host pushes the floor down)
            if (mine) overdueDotTaken(Number(msg.id));
            break;
        case 'start-it':
            if (mine && msg.targetId === G.playerId) startAsIt();
            break;
        case 'frozen':
            if (mine && msg.targetId === G.playerId) freezeLocal();
            break;
        case 'thaw':
            if (mine && msg.targetId === G.playerId) thawLocal();
            break;
        case 'chat':
            if (mine && msg.senderId !== G.playerId && !isPlatformer()) addChatMessage(msg);
            break;
        case 'leave':
            if (mine) { G.remotes.delete(msg.id); updatePlayerCount(); updateHud(); }
            break;
    }
}

// --- frame loop -------------------------------------------------------------
function frame(now) {
    if (!G.active) return;
    const raw = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    G.fps = G.fps * 0.9 + (1 / Math.max(raw, 0.001)) * 0.1;
    const dt = raw * (DEV ? G.dev.timeScale : 1); // dev slow-motion only affects the simulation
    if ((partyTimer += raw) >= 0.5) { partyTimer = 0; partyTick(); } // before anything is drawn: it may take you to another level
    beginFrame();
    applyDevFlags();

    const paused = EDIT.on; // the level editor freezes the game
    if (!paused) {
        stepRunner(local, dt, inCountdown() ? IDLE : playerInput());
        stepBots(dt);
    }
    stepRemotes(raw);
    if (!paused) { runTag(dt); runOverdue(dt); }
    if (isPlatformer()) platformerUpdate(dt);
    updateHud();

    if ((syncTimer += raw) >= 0.085) { syncTimer = 0; pushState(); }   // ~12 Hz
    if ((pulseTimer += raw) >= 2.5) { pulseTimer = 0; presence(); }    // lobby heartbeat

    if (isPlatformer()) drawLevel();
    drawEffects(dt);
    for (const rp of G.remotes.values()) { drawGrapple(rp); drawRunner(rp, rp.label); }
    for (const b of activeBots()) if (!b.out) { drawGrapple(b); drawRunner(b, b.label); }
    drawGrapple(local);
    drawRunner(local, G.name.trim() ? playerName() : null);
    if (isPlatformer()) platformerDraw();
    drawVariantHud();
    drawDebug();

    requestAnimationFrame(frame);
}

window.addEventListener('beforeunload', () => { if (G.active) leaveRoom(); });

// ===========================================================================
// LEVEL EDITOR (Platformer, developer mode)
// ===========================================================================
// What a click does is in engine.js (editorPointer). This is the toolbar, saving and loading.
const ED = {
    layer: $('editor-layer'), panel: $('editor-panel'), readout: $('editor-readout'), name: $('editor-name'),
    snap: $('editor-snap'), dim: $('editor-dim'), selLabel: $('editor-sel-label'), file: $('editor-file'),
    x: $('ed-x'), y: $('ed-y'), w: $('ed-w'), h: $('ed-h'),
    textRow: $('ed-text-row'), text: $('ed-text'), size: $('ed-size'), nowjRow: $('ed-nowj-row'), nowj: $('ed-nowj'), nogr: $('ed-nogr'), phaseExit: $('ed-phase-exit'),
    boostRow: $('ed-boost-row'), boostDir: $('ed-boost-dir'), boostPower: $('ed-boost-power'),
    portalRow: $('ed-portal-row'), portalLink: $('ed-portal-link'), grav: $('ed-grav'), gravBack: $('ed-grav-back'),
    coinRow: $('ed-coin-row'), coinR: $('ed-coin-r'),
    flagRow: $('ed-flag-row'), flagType: $('ed-flag-type'), flagKeyWrap: $('ed-flag-key-wrap'), flagKey: $('ed-flag-key'),
    keyRow: $('ed-key-row'), key: $('ed-key'),
};
let placedText = false; // a text was just placed: put the cursor in its box when the click ends
/** Nothing selected: the boost boxes set what the next boost you place gets. */
function setBoostDefaults() {
    EDIT.boostDir = Number(ED.boostDir.value) || 0;
    EDIT.boostPower = Math.max(100, Math.min(2000, Math.round(Number(ED.boostPower.value) || 700)));
}
const sure = (message) => typeof window.confirm !== 'function' || window.confirm(message);

function openEditor() {
    if (!DEV) return; // developer mode only
    if (!G.active || !isPlatformer()) { showToast('Start the game in the Platformer server first (menu, Room box).'); return; }
    togglePanel(false);
    closePopovers();
    setEditing(true);
    ED.layer.classList.remove('hidden');
    ED.panel.classList.remove('hidden');
    refreshEditorUi();
}

/** Leave the editor. With play = true you start the level from its spawn to test it. */
function closeEditor(play = true) {
    if (!EDIT.on) return;
    setEditing(false);
    ED.layer.classList.add('hidden');
    ED.panel.classList.add('hidden');
    if (play && G.active) respawn();
}

/** Show the current tool, selection and level name in the toolbar. */
function refreshEditorUi() {
    document.querySelectorAll('[data-tool]').forEach((b) => {
        const active = b.dataset.tool === EDIT.tool;
        b.classList.toggle('bg-blue-600', active);
        b.classList.toggle('bg-slate-700', !active);
    });
    ED.snap.value = String(EDIT.snap);
    ED.name.value = LEVEL.data.name;
    for (const m of MOVE_IDS) $(`ed-move-${m}`).checked = LEVEL.data.moves.includes(m);
    const sel = selectedItem(); // one selected thing (the number boxes work on it)
    const items = selectedItems();
    ED.selLabel.textContent = items.length > 1 ? `${items.length} things selected` : sel ? (sel.kind === 'spawn' ? 'Start point' : `${sel.kind.replace(/s$/, '')} #${sel.index + 1}`) : 'Nothing selected (pick a tool, then click or drag)';
    for (const k of ['x', 'y', 'w', 'h']) {
        const has = !!sel && k in sel.item;
        ED[k].value = has ? String(Math.round(sel.item[k] * 10) / 10) : '';
        ED[k].disabled = !has;
    }
    const dims = [...new Set(items.filter((s) => s.item.dim).map((s) => s.item.dim))];
    ED.dim.value = dims.length === 1 ? dims[0] : EDIT.dim;
    const isText = !!sel && sel.kind === 'texts';
    ED.textRow.classList.toggle('hidden', !isText);
    if (isText && document.activeElement !== ED.text) ED.text.value = sel.item.text;
    if (isText) ED.size.value = String(sel.item.size);
    const cardItems = items.filter((s) => s.kind === 'cards');
    ED.nowjRow.classList.toggle('hidden', !cardItems.length);
    ED.nowj.checked = cardItems.length > 0 && cardItems.every((s) => s.item.noWallJump);
    ED.nogr.checked = cardItems.length > 0 && cardItems.every((s) => s.item.noGrapple);
    ED.grav.checked = cardItems.length > 0 && cardItems.every((s) => s.item.grav);
    ED.gravBack.checked = cardItems.length > 0 && cardItems.every((s) => s.item.gravBack);
    const exits = [...new Set(cardItems.map((s) => s.item.phaseExit || ''))];
    ED.phaseExit.value = exits.length === 1 ? exits[0] : '';
    // Boosts: shown for selected boosts, and with the Boost tool (the values the next one gets)
    const boostItems = items.filter((s) => s.kind === 'boosts');
    ED.boostRow.classList.toggle('hidden', !boostItems.length && EDIT.tool !== 'boost');
    const b = boostItems.at(-1)?.item;
    ED.boostDir.value = String(b ? b.dir : EDIT.boostDir);
    if (document.activeElement !== ED.boostPower) ED.boostPower.value = String(b ? b.power : EDIT.boostPower);
    // Coins: their size. Shown for selected coins and with the Coin tool (the size the next one gets).
    const coinItems = items.filter((s) => s.kind === 'pickups');
    ED.coinRow.classList.toggle('hidden', !coinItems.length && EDIT.tool !== 'pickup');
    if (document.activeElement !== ED.coinR) ED.coinR.value = String(coinItems.length ? coinItems.at(-1).item.r || COIN_R : EDIT.coinR);
    // Portals: which pair they belong to. Shown for selected portals and with the Portal tool (the number the next one gets).
    const portalItems = items.filter((s) => s.kind === 'portals');
    ED.portalRow.classList.toggle('hidden', !portalItems.length && EDIT.tool !== 'portal');
    if (document.activeElement !== ED.portalLink) ED.portalLink.value = String(portalItems.at(-1)?.item.link ?? EDIT.portalLink);
    // Flags: their type (and key, for trigger flags). Shown for selected flags and with the Flag tool.
    const flagItems = items.filter((s) => s.kind === 'flags');
    ED.flagRow.classList.toggle('hidden', !flagItems.length && EDIT.tool !== 'flag');
    const f = flagItems.at(-1)?.item;
    const type = f ? f.type || 'order' : EDIT.flagType;
    ED.flagType.value = type;
    ED.flagKeyWrap.classList.toggle('hidden', type !== 'trigger');
    if (document.activeElement !== ED.flagKey) ED.flagKey.value = String(f?.key ?? EDIT.flagKey);
    // Objects: the trigger key that makes them appear (empty = always there)
    const rectItems = items.filter((s) => ['cards', 'ledges', 'springs', 'boosts', 'drains', 'portals'].includes(s.kind));
    ED.keyRow.classList.toggle('hidden', !rectItems.length);
    const keys = [...new Set(rectItems.map((s) => s.item.key || 0))];
    if (document.activeElement !== ED.key) ED.key.value = keys.length === 1 && keys[0] ? String(keys[0]) : '';
}

/** Editor keys: Delete, Esc, Ctrl+C / X / V / D / A, and the arrow keys. */
function editorKey(e) {
    const code = e.code;
    const mod = e.ctrlKey || e.metaKey;
    if (code === 'Delete' || code === 'Backspace') { e.preventDefault(); editorDelete(); }
    else if (code === 'Escape') { if (EDIT.sels.length) editorSelectNone(); else closeEditor(true); } // Esc: deselect, then leave
    else if (mod && code === 'KeyC') { e.preventDefault(); const n = editorCopy(); if (n) showToast(`Copied ${n}`); }
    else if (mod && code === 'KeyX') { e.preventDefault(); const n = editorCut(); if (n) showToast(`Cut ${n}`); }
    else if (mod && code === 'KeyV') { // paste where the pointer is
        e.preventDefault();
        const at = EDIT.hoverSet ? EDIT.hover : { x: null, y: null };
        const n = editorPaste(at.x, at.y);
        showToast(n ? `Pasted ${n}` : 'Nothing copied yet');
    }
    else if (mod && code === 'KeyD') { e.preventDefault(); const n = editorDuplicate(); if (n) showToast(`Duplicated ${n}`); }
    else if (mod && code === 'KeyA') { e.preventDefault(); editorSelectAll(); }
    else if (code.startsWith('Arrow')) {
        e.preventDefault();
        editorNudge(code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0, code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0);
    }
    refreshEditorUi();
}

function downloadLevel() {
    const blob = new Blob([levelToJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${LEVEL.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'level'}.json`;
    document.body?.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Saved ${a.download}`);
    mapMade(); // a saved map with a card and a flag earns the Architect skin
}

/** Map and ghost files: always ask the server whether there is a newer copy, so an edited map shows up on a normal reload. */
const FRESH = { cache: 'no-cache' };
// Dropping a file into a folder is enough. On the published site, the list files are rebuilt from the folders before
// publishing (build-indexes.mjs). On your own computer (localhost), the folders are read here instead, through the
// local server's folder listing, so a new map or ghost shows up on the next reload. Names starting with _ are skipped.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const SKIP_FILE = /^(_|1-index\.json$|index\.json$|best_times\.json$)/;
/** localhost only: the .json files and the folders inside a folder, or null when there is no listing. */
async function folderListing(dir) {
    if (!LOCAL) return null;
    try {
        const r = await fetch(`${dir}/`, FRESH);
        if (!r.ok || !/html/.test(r.headers.get('content-type') || '')) return null;
        const links = [...(await r.text()).matchAll(/href="([^"?#]+)"/g)].map((m) => { try { return decodeURIComponent(m[1]); } catch (e) { return ''; } });
        return {
            files: links.filter((f) => /^[\w .\-]+\.json$/.test(f) && !SKIP_FILE.test(f)),
            dirs: links.filter((d) => /^[\w\-]+\/$/.test(d) && !d.startsWith('_')).map((d) => d.slice(0, -1)),
        };
    } catch (e) { return null; }
}
/** The listed names that still exist, in their order, then any new ones, sorted (like build-indexes.mjs). */
const withNew = (listed, found) => (found ? [...listed.filter((f) => found.includes(f)), ...found.filter((f) => !listed.includes(f)).sort()] : listed);
const titleOf = (folder) => folder.split(/[-_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
/** The maps in the maps folder. maps/worlds.json lists the worlds in order ([{ "folder": "tutorial", "name": "Tutorial" }, ...]),
 *  and each world's folder has its own 1-index.json (index.json also works) listing its level files in play order.
 *  Without worlds.json, the maps folder's own 1-index.json is read as a single world (the older layout). */
async function loadBuiltinMaps() {
    const getJson = async (...paths) => {
        for (const path of paths) { const r = await fetch(path, FRESH); if (r.ok) return r.json(); }
        return null;
    };
    const loadList = async (dir, names) => {
        const maps = [];
        for (const file of (Array.isArray(names) ? names : []).slice(0, 50)) {
            if (typeof file !== 'string' || !/^[\w .\-]+\.json$/.test(file)) continue; // plain file names only
            try {
                const r = await fetch(`${dir}/${encodeURIComponent(file)}`, FRESH);
                if (r.ok) maps.push(await r.json());
            } catch (e) { /* skip that file */ }
        }
        return maps;
    };
    try {
        const worlds = [];
        let listed = await getJson('maps/worlds.json').catch(() => null);
        const top = await folderListing('maps');
        if (top?.dirs.length) { // localhost: every world folder, new ones at the end
            const known = Array.isArray(listed) ? listed.filter((w) => top.dirs.includes(w?.folder)) : [];
            listed = [...known, ...top.dirs.filter((d) => !known.some((w) => w.folder === d)).sort().map((d) => ({ folder: d, name: titleOf(d) }))];
        }
        if (Array.isArray(listed)) {
            for (const w of listed.slice(0, 12)) {
                if (typeof w?.folder !== 'string' || !/^[\w\-]+$/.test(w.folder)) continue; // a plain folder name only
                const dir = `maps/${w.folder}`;
                const names = await getJson(`${dir}/1-index.json`, `${dir}/index.json`).catch(() => null);
                worlds.push({ name: String(w.name || w.folder), devTimes: w.devTimes === true, maps: await loadList(dir, withNew(Array.isArray(names) ? names : [], (await folderListing(dir))?.files)) });
            }
        } else {
            const names = await getJson('maps/1-index.json', 'maps/index.json');
            if (names) worlds.push({ name: 'Maps', maps: await loadList('maps', names) });
        }
        setBuiltinMaps(worlds);
    } catch (e) { /* opened as a plain file or offline: the built-in first map stays */ }
}

/** The dev ghosts in the dev-ghosts folder, listed in dev-ghosts/1-index.json (dev-ghosts/index.json also works). */
async function loadDevGhosts() {
    try {
        let res = await fetch('dev-ghosts/1-index.json', FRESH);
        if (!res.ok) res = await fetch('dev-ghosts/index.json', FRESH); // the older name
        const found = (await folderListing('dev-ghosts'))?.files;
        if (!res.ok && !found) return;
        const listed = res.ok ? await res.json() : [];
        const names = withNew(Array.isArray(listed) ? listed : [], found);
        const list = [];
        for (const file of (Array.isArray(names) ? names : []).slice(0, 200)) {
            if (typeof file !== 'string' || !/^[\w .\-]+\.json$/.test(file)) continue; // plain file names only
            try {
                const r = await fetch(`dev-ghosts/${encodeURIComponent(file)}`, FRESH);
                if (r.ok) list.push(await r.json());
            } catch (e) { /* skip that file */ }
        }
        setDevGhosts(list);
    } catch (e) { /* no dev ghosts: no medals */ }
}
/** The times to beat for the secret skin (dev-ghosts/best_times.json, from Export times). Without the file, nothing unlocks it. */
async function loadTargetTimes() {
    try {
        const r = await fetch('dev-ghosts/best_times.json', FRESH);
        if (r.ok) setTargetTimes(await r.json());
    } catch (e) { /* no file: no challenge */ }
}
/** Developer mode: download a new dev ghost file. */
function saveGhostFile(data, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Load a level from text (a file or a link). Everything is checked first. */
function applyLevelText(text) {
    let data = null;
    try { data = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!applyLevel(data)) { showToast('That is not a level file.'); return false; }
    showToast(`Loaded the map "${LEVEL.data.name}"`);
    if (EDIT.on) refreshEditorUi();
    else if (G.active && isPlatformer()) respawn(); // new map: start at its spawn
    return true;
}

async function loadMapFromUrl(url) {
    try {
        const u = new URL(url, location.href);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('bad link');
        const res = await fetch(u.href);
        if (!res.ok) throw new Error(String(res.status));
        const text = await res.text();
        if (text.length > 200000) throw new Error('too big');
        applyLevelText(text);
    } catch (e) { showToast('Could not load the map from the link.'); }
}

// ===========================================================================
// BUTTON WIRING
// ===========================================================================
const on = (id, event, fn) => $(id).addEventListener(event, fn);
const onEnter = (id, fn) => on(id, 'keydown', (e) => {
    e.stopPropagation(); // typing in a box must not move the runner
    if (e.key === 'Enter') { e.preventDefault(); fn(); }
});

// Game on / off
on('secret-ucas-trigger', 'click', (e) => { e.preventDefault(); e.stopPropagation(); toggleGame(); });
on('discovered-tag-pill', 'click', () => { if (!G.active) startGame(); });
on('exit-game-btn', 'click', stopGame);
on('respawn-btn', 'click', respawn);
on('toggle-bot-btn', 'click', () => setBot(!G.botEnabled));
on('bot-role-btn', 'click', () => { G.botAlwaysIt = !G.botAlwaysIt; applyBotRole(); });
on('bot-level-select', 'change', () => {
    setBotLevel(el.botLevel.value);
    el.botLevel.blur();
    if (isOverdue() && G.active) showToast(`Overdue speed: ${el.botLevel.selectedOptions[0]?.textContent || 'Normal'}${overdueWaiting() ? '' : ' from the next round'}`);
});

// Menu + chat visibility
on('hud-more-btn', 'click', () => togglePanel());
on('hide-menu-btn', 'click', () => setMenuHidden(true));
on('hud-tab', 'click', () => setMenuHidden(false));
on('chat-toggle-btn', 'click', () => toggleChat());
on('chat-close-btn', 'click', () => toggleChat(false));
on('chat-form', 'submit', (e) => {
    e.preventDefault();
    sendChat(el.chatInput.value);
    el.chatInput.value = '';
});
on('chat-input', 'keydown', (e) => { if (e.key === 'Escape') toggleChat(false); });

// The lobby: every server, and adding one (a name)
on('toggle-lobby-btn', 'click', () => {
    if (!togglePopover('lobby')) return;
    presence();
    refreshLobbyUi();
});
on('account-sign-in', 'click', () => cloud?.signIn());
on('account-out', 'click', () => cloud?.signOut());
on('account-delete', 'click', () => cloud?.deleteAccount());
// Credits: in the middle of the screen; the close button, Esc or a click outside closes it
const creditsOpen = () => !$('credits-modal').classList.contains('hidden');
function toggleCredits(open = !creditsOpen()) {
    if (open) { closePopovers(); togglePanel(false); }
    $('credits-modal').classList.toggle('hidden', !open);
}
on('credits-btn', 'click', () => toggleCredits(true));
on('close-credits-btn', 'click', () => toggleCredits(false));
on('credits-modal', 'click', (e) => { if (e.target.id === 'credits-modal') toggleCredits(false); });
on('keys-btn', 'click', () => { if (togglePopover('keys')) renderKeys(); });
on('close-keys-btn', 'click', closePopovers);
on('keys-reset-btn', 'click', () => {
    for (const a of ACTIONS) binds[a.id] = [...a.def];
    saveBinds();
    capturing = null;
    renderKeys();
    refreshHint();
    showToast('Keys reset to the defaults');
});
on('close-lobby-btn', 'click', closePopovers);
// Party
on('toggle-party-btn', 'click', () => { if (!togglePopover('party')) return; presence(); renderParty(); });
on('close-party-btn', 'click', closePopovers);
on('party-stop', 'click', () => stopFollow());
on('party-wait', 'change', (e) => {
    party.wait = e.target.checked;
    try { localStorage.setItem(PARTY_WAIT_KEY, party.wait ? '1' : ''); } catch (err) { /* storage blocked */ }
    presence();
    showToast(party.wait ? 'The one you follow now waits for you to finish a level' : 'They move on when they like, and you are taken along');
});
on('editor-btn', 'click', openEditor);
$('grind-check').checked = PF.grind;
on('grind-check', 'change', (e) => { setGrind(e.target.checked); e.target.blur(); showPractice(); showToast(e.target.checked ? 'Grind on: finishing restarts this level' : 'Grind off: finishing moves on to the next level'); });
// Practice (only with Grind on): click the level to set a checkpoint, right-click to clear it; restarts go there
// Follow camera: Off, 1.5x or 2x (remembered by the browser)
$('camera-select').value = String(CAM.zoom);
on('camera-select', 'change', (e) => { setCameraZoom(e.target.value); e.target.blur(); showToast(CAM.zoom > 1 ? `Camera follows you (${CAM.zoom}x)` : 'Camera off: the whole level is shown'); });
const showPractice = () => { $('practice-label').classList.toggle('hidden', !PF.grind); $('practice-check').checked = PRACTICE.on; };
showPractice();
on('practice-check', 'change', (e) => {
    setPractice(e.target.checked);
    e.target.blur();
    showToast(PRACTICE.on ? 'Practice on: click the level to set a checkpoint. Runs are not saved.' : 'Practice off: runs count again from your next restart');
});
const onLevel = (e) => G.active && isPlatformer() && PRACTICE.on && !EDIT.on && !e.target.closest(UI_SELECTOR);
window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !onLevel(e)) return;
    if (!setCheckpoint()) showToast(PF.race.done ? 'Wait for the restart to set a checkpoint' : 'A checkpoint can be set once the level has started');
});
window.addEventListener('contextmenu', (e) => {
    if (!onLevel(e)) return;
    e.preventDefault();
    if (clearCheckpoint()) showToast('Checkpoint cleared: restarts go to the start again');
});
on('levels-btn', 'click', () => { if (togglePopover('levels')) renderLevels(); });
// Ghosts: show or hide each one, export every time, (developer mode) import a times file or ghost file
const ghostButtons = { dev: ['ghost-dev-btn', 'Dev'], best: ['ghost-best-btn', 'Mine'], rivals: ['ghost-rivals-btn', 'Rivals'] };
const showGhostState = () => { for (const [k, [id, name]] of Object.entries(ghostButtons)) { $(id).textContent = `${name}: ${GHOST_SHOW[k] ? 'on' : 'off'}`; $(id).classList.toggle('opacity-60', !GHOST_SHOW[k]); } };
for (const [k, [id]] of Object.entries(ghostButtons)) on(id, 'click', () => { setGhostShown(k, !GHOST_SHOW[k]); showGhostState(); });
showGhostState();
on('export-times-btn', 'click', () => showToast(exportTimes()));
{ // Import rival: anyone, races the file's runs as ghosts. Restore times (developer mode only): the file's times become your own.
    let importAs = 'rival';
    const pick = (as) => { importAs = as; $('import-times-file').click(); };
    on('import-rival-btn', 'click', () => pick('rival'));
    on('import-times-btn', 'click', () => pick('times'));
    on('import-times-file', 'change', async (e) => {
        for (const file of [...e.target.files].slice(0, 20)) {
            try {
                if (file.size > 5e6) throw new Error('too big');
                const raw = JSON.parse(await file.text());
                showToast(importAs === 'times' ? `${file.name}: ${importTimes(raw)}` : importRival(raw, file.name.replace(/\.json$/i, '').replace(/^super-class-bros-times-?/, '')));
            } catch (err) { showToast(`${file.name}: not a usable file.`); }
        }
        e.target.value = '';
        renderLevels();
    });
}
on('close-levels-btn', 'click', closePopovers);
const createRoom = () => {
    const name = $('new-room-input').value.trim();
    if (!name) { showToast('Type a name for the new server'); return; }
    if (!pickOk('change server')) return;
    switchRoom(G.mode, name);
    $('new-room-input').value = '';
    closePopovers();
};
on('create-room-btn', 'click', createRoom);
onEnter('new-room-input', createRoom);

// Level editor
const editorPoint = (e) => toDesign(e.clientX, e.clientY);
on('editor-layer', 'pointerdown', (e) => {
    e.preventDefault();
    ED.layer.setPointerCapture?.(e.pointerId);
    const p = editorPoint(e);
    editorPointer('down', p.x, p.y, e.shiftKey || e.ctrlKey || e.metaKey);
    placedText = EDIT.tool === 'text' && selectedItem()?.kind === 'texts';
    refreshEditorUi();
});
on('editor-layer', 'pointermove', (e) => {
    const p = editorPoint(e);
    editorPointer('move', p.x, p.y);
    ED.readout.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
    if (EDIT.drag) refreshEditorUi();
});
for (const ev of ['pointerup', 'pointercancel']) {
    on('editor-layer', ev, (e) => {
        const p = editorPoint(e);
        editorPointer('up', p.x, p.y);
        refreshEditorUi();
        if (placedText) { placedText = false; ED.text.focus(); ED.text.select?.(); }
    });
}
on('editor-panel', 'click', (e) => {
    const b = e.target.closest?.('[data-tool]');
    if (b) { setEditorTool(b.dataset.tool); refreshEditorUi(); }
});
on('editor-play-btn', 'click', () => closeEditor(true));
on('editor-copy-btn', 'click', () => { const n = editorCopy(); showToast(n ? `Copied ${n}` : 'Select something first'); });
on('editor-paste-btn', 'click', () => { const n = editorPaste(); showToast(n ? `Pasted ${n}` : 'Nothing copied yet'); refreshEditorUi(); });
on('editor-dup-btn', 'click', () => { const n = editorDuplicate(); showToast(n ? `Duplicated ${n}` : 'Select something first'); refreshEditorUi(); });
on('editor-del-btn', 'click', () => { editorDelete(); refreshEditorUi(); });
on('editor-snap', 'change', () => { EDIT.snap = Number(ED.snap.value) || 0; });
on('ed-text', 'input', () => updateSelected({ text: ED.text.value })); // no refresh here, it would move the cursor
on('ed-size', 'change', () => { updateSelected({ size: ED.size.value }); refreshEditorUi(); });
on('ed-nowj', 'change', () => { updateSelected({ noWallJump: ED.nowj.checked }); refreshEditorUi(); });
on('ed-boost-dir', 'change', () => { updateSelected({ dir: ED.boostDir.value }) || setBoostDefaults(); refreshEditorUi(); });
on('ed-boost-power', 'change', () => { updateSelected({ power: ED.boostPower.value }) || setBoostDefaults(); refreshEditorUi(); });
on('ed-flag-type', 'change', () => { EDIT.flagType = ED.flagType.value; updateSelected({ flagType: ED.flagType.value }); refreshEditorUi(); });
on('ed-flag-key', 'change', () => { EDIT.flagKey = Math.max(1, Math.min(99, Math.round(Number(ED.flagKey.value)) || 1)); updateSelected({ flagKey: EDIT.flagKey }); refreshEditorUi(); });
on('ed-key', 'change', () => { updateSelected({ key: ED.key.value || 0 }); refreshEditorUi(); });
on('ed-phase-exit', 'change', () => { updateSelected({ phaseExit: ED.phaseExit.value }); refreshEditorUi(); });
on('ed-nogr', 'change', () => { updateSelected({ noGrapple: ED.nogr.checked }); refreshEditorUi(); });
on('ed-grav', 'change', () => { updateSelected({ grav: ED.grav.checked }); refreshEditorUi(); });
on('ed-grav-back', 'change', () => { updateSelected({ gravBack: ED.gravBack.checked }); refreshEditorUi(); });
on('ed-coin-r', 'change', () => {
    const n = Math.max(4, Math.min(60, Math.round(Number(ED.coinR.value)) || COIN_R));
    updateSelected({ r: n }) || (EDIT.coinR = n); // nothing selected: it is what the next coin gets
    refreshEditorUi();
});
on('ed-portal-link', 'change', () => {
    const n = Math.max(1, Math.min(99, Math.round(Number(ED.portalLink.value)) || 1));
    updateSelected({ link: n }) || (EDIT.portalLink = n); // nothing selected: it is what the next portal gets
    refreshEditorUi();
});
on('editor-dim', 'change', () => { EDIT.dim = ED.dim.value; updateSelected({ dim: ED.dim.value }); refreshEditorUi(); });
for (const k of ['x', 'y', 'w', 'h']) on(`ed-${k}`, 'change', () => { updateSelected({ [k]: ED[k].value }); refreshEditorUi(); });
on('editor-name', 'change', () => { setLevelName(ED.name.value); refreshEditorUi(); });
for (const m of MOVE_IDS) on(`ed-move-${m}`, 'change', () => { setLevelMoves(MOVE_IDS.filter((id) => $(`ed-move-${id}`).checked)); refreshEditorUi(); });
on('editor-save-btn', 'click', downloadLevel);
on('editor-load-btn', 'click', () => ED.file.click());
on('editor-file', 'change', async () => {
    const file = ED.file.files?.[0];
    if (!file) return;
    if (file.size > 200000) showToast('That file is too big to be a level.');
    else { try { applyLevelText(await file.text()); } catch (e) { showToast('That file could not be read.'); } }
    ED.file.value = '';
});
on('editor-share-btn', 'click', () => {
    send({ type: 'level', room: roomKey(), from: playerName(), fromId: G.playerId, level: JSON.parse(levelToJson()) });
    showToast('Map sent to everyone in this room');
});
on('editor-reset-btn', 'click', () => { if (sure('Replace the map with the default one?')) { resetLevel(); refreshEditorUi(); } });
on('editor-clear-btn', 'click', () => { if (sure('Delete everything on this map?')) { clearLevel(); refreshEditorUi(); } });

// Customizer
on('toggle-customizer-btn', 'click', () => {
    if (!togglePopover('customizer')) return;
    $('style-new').classList.add('hidden');
    renderSkins();
    stopSkinAnim();
    skinTimer = setInterval(drawSkinPictures, 110);
    el.nameInput.value = G.name;
    renderSwatches(pickColor);
    el.nameInput.focus();
});
on('close-customizer-btn', 'click', closePopovers);
const saveName = () => {
    G.name = cleanName(el.nameInput.value);
    touchSettings();
    refreshIdentity();
    closePopovers();
    showToast(`Updated runner name: ${playerName()}`);
};
on('save-name-btn', 'click', saveName);
onEnter('player-name-input', saveName);

// Window size, browser zoom, scrolling and page edits all rebuild the map (scrolling changes your map on purpose)
window.addEventListener('resize', () => onLayoutChange());
window.addEventListener('scroll', () => { if (G.active) scanWorld(); }, true);
document.addEventListener('layout-changed', onLayoutChange);
window.addEventListener('load', () => {
    onLayoutChange();
    setupDevUi(); // before applyModeUi so a dev-only mode can be shown in the selector
    refreshIdentity();
    refreshHint();
    renderSkins();
    initAccounts();
    applyModeUi();
    setBotUi(true);
    setBotLevel(G.botLevel);
    setBotRoleUi();
    setNetStatus('idle', 'Cross-device WebSocket & WebRTC ready');
    loadBuiltinMaps().then(loadDevGhosts).then(loadTargetTimes).then(() => {
        const mapLink = new URLSearchParams(location.search).get('map'); // ?map=maps/mine.json loads a level file
        if (mapLink) loadMapFromUrl(mapLink);
    });
});

// Let the engine and the network reach the menus.
bridge.send = send;
bridge.pushState = pushState;
bridge.toast = showToast;
bridge.updateHud = updateHud;
bridge.respawn = respawn;
bridge.mapChanged = () => { noteMapMove(); renderLevels(); };
bridge.levelFinished = () => { if (G.active) presence(); }; // the Party waits on this
bridge.saveGhost = saveGhostFile;
hooks.message = handleMessage;
hooks.status = setNetStatus;
hooks.lobby = refreshLobbyUi;
hooks.toast = showToast;
hooks.count = updatePlayerCount;
