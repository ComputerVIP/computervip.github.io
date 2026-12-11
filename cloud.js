// CLOUD: optional accounts. Google sign-in plus a small Firestore database keep a player's best times, ghosts,
// skins and settings, so they follow them between devices (home and school). Nothing here loads unless firebase-config.js is
// filled in, and even then the Firebase library is only fetched once someone has signed in. The game still saves
// everything in the browser first; the account is a copy, merged so that the faster time always wins.
import { FIREBASE_CONFIG } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const WAS_SIGNED_IN = 'scb-cloud'; // remembered so the next visit restores the session
export const cloudConfigured = (c = FIREBASE_CONFIG) => !!(c && c.apiKey && c.projectId && c.authDomain);

/** What a record looks like in the database. Firestore cannot hold arrays of arrays, so the ghost is a JSON string. */
export const toDoc = (rec) => ({ best: rec.best, g: JSON.stringify(rec.ghost || []), s: rec.s === 1 ? 1 : 0, at: Math.round(rec.at || 0) });
export function fromDoc(key, d) {
    let ghost = [];
    try { const p = JSON.parse(String(d?.g || '[]').slice(0, 200000)); if (Array.isArray(p)) ghost = p; } catch (e) { /* no ghost */ }
    return { key, best: d?.best, ghost, s: d?.s, at: d?.at };
}

/** The real backend: Google sign-in and Firestore, loaded from Google's CDN. Every method works on the signed-in user. */
export async function firebaseBackend(config) {
    const [{ initializeApp }, A, F] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`), import(`${SDK}firebase-firestore.js`)]);
    const app = initializeApp(config);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    const profile = () => F.doc(db, 'users', auth.currentUser.uid);
    const records = () => F.collection(db, 'users', auth.currentUser.uid, 'records');
    const progress = () => F.doc(db, 'users', auth.currentUser.uid, 'progress', 'main'); // unlocked skins and counters
    const provider = () => new A.GoogleAuthProvider();
    return {
        onUser: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || '' } : null)),
        signIn: () => A.signInWithPopup(auth, provider()),
        signOut: () => A.signOut(auth),
        async getSettings() { const s = await F.getDoc(profile()); return s.exists() ? s.data() : null; },
        setSettings: (d) => F.setDoc(profile(), d),
        /** What the project owner gave this account (the grants collection; players can read but not write it):
         *  skins (a list of skin ids) and dev (developer mode, when the document has "dev": 1). */
        async getGrants() {
            const s = await F.getDoc(F.doc(db, 'grants', auth.currentUser.uid));
            const d = (s.exists() && s.data()) || {};
            return { skins: Array.isArray(d.skins) ? d.skins : typeof d.skins === 'string' ? [d.skins] : [], dev: d.dev === 1 || d.dev === true || d.dev === '1' };
        },
        async getProgress() { const s = await F.getDoc(progress()); return s.exists() ? s.data() : null; },
        setProgress: (d) => F.setDoc(progress(), d),
        async getRecord(key) { const s = await F.getDoc(F.doc(records(), key)); return s.exists() ? fromDoc(key, s.data()) : null; },
        async getRecords() { const s = await F.getDocs(records()); return s.docs.map((d) => fromDoc(d.id, d.data())); },
        setRecord: (key, rec) => F.setDoc(F.doc(records(), key), toDoc(rec)),
        deleteRecord: (key) => F.deleteDoc(F.doc(records(), key)),
        /** Delete everything stored for this player, then the sign-in itself (asking for a fresh sign-in if needed). */
        async deleteAll() {
            const s = await F.getDocs(records());
            for (const d of s.docs) await F.deleteDoc(d.ref);
            await F.deleteDoc(progress()).catch(() => {});
            await F.deleteDoc(profile()).catch(() => {});
            try { await A.deleteUser(auth.currentUser); } catch (e) {
                if (e?.code !== 'auth/requires-recent-login') throw e;
                await A.reauthenticateWithPopup(auth.currentUser, provider());
                await A.deleteUser(auth.currentUser);
            }
        },
    };
}

/**
 * The sync logic, kept apart from Firebase so it can be tested with a stand-in backend.
 *   loadBackend()  gives the backend (see firebaseBackend)
 *   adapter        the game's side: getRecords, mergeRecords, getProgress, mergeProgress, hasData, clearData, setGrants, setDev,
 *                  getSettings, applySettings, settingsAt, getOwner, setOwner, confirm, toast
 *   onStatus(status, user, detail)  status is 'signed-out' | 'syncing' | 'synced' | 'error'
 */
export function createCloud({ loadBackend, adapter, onStatus = () => {} }) {
    let backend = null;
    let user = null;
    let timer = 0;
    let progressTimer = 0;
    let queue = Promise.resolve(); // one thing at a time, in order
    const status = (s, detail = '') => onStatus(s, user, detail);
    const run = (fn) => { queue = queue.then(fn).catch((e) => { status('error', String(e?.code || e?.message || e)); }); return queue; };

    async function syncRecords() {
        const remote = await backend.getRecords();
        const { push } = adapter.mergeRecords(remote);
        const mine = adapter.getRecords();
        let failed = 0;
        for (const key of push) { // one at a time: a record the database refuses does not stop the others
            if (!mine[key]) continue;
            try { await backend.setRecord(key, mine[key]); } catch (e) { failed++; console.warn(`Could not save the record ${key} to the account`, e?.code || e); }
        }
        return failed;
    }
    /** Skins and counters: unlocks are added together, counters keep the larger value. */
    async function syncProgress() {
        const { localAhead } = adapter.mergeProgress(await backend.getProgress());
        if (localAhead) await backend.setProgress({ ...adapter.getProgress(), at: Date.now() });
    }
    async function syncSettings() {
        const remote = await backend.getSettings();
        const at = adapter.settingsAt();
        if (remote && Number(remote.at) > at) adapter.applySettings(remote); // the account's settings are newer
        else if (at > 0 && !(remote && Number(remote.at) === at)) await backend.setSettings({ ...adapter.getSettings(), at }); // this device's are newer (or the account has none)
    }
    async function onUser(u) {
        user = u;
        if (!u) { try { localStorage.removeItem(WAS_SIGNED_IN); } catch (e) { /* ignore */ } adapter.setGrants([]); adapter.setDev?.(false); status('signed-out'); return; }
        try { localStorage.setItem(WAS_SIGNED_IN, '1'); } catch (e) { /* ignore */ }
        status('syncing');
        const owner = adapter.getOwner();
        if (owner && owner !== u.uid && adapter.hasData()) { // a different account used this device before
            const add = adapter.confirm('This device has saved times and skins from a different account. Add them to this account?\n\nOK adds them. Cancel removes them from this device.');
            if (!add) adapter.clearData();
        }
        adapter.setOwner(u.uid);
        const failed = await syncRecords();
        await syncProgress(); // before the settings, so a worn skin is already yours
        let grants = { skins: [], dev: false };
        try { const g = await backend.getGrants(); grants = Array.isArray(g) ? { skins: g, dev: false } : { skins: g?.skins || [], dev: !!g?.dev }; } catch (e) { console.warn('Could not read what was granted to this account (is firestore.rules published?)', e?.code || e); }
        adapter.setGrants(grants.skins);
        adapter.setDev?.(grants.dev);
        await syncSettings();
        if (failed) status('error', `${failed} time${failed === 1 ? '' : 's'} could not be saved to the account (is firestore.rules published?)`);
        else status('synced');
    }
    const api = {
        get user() { return user; },
        /** Load the library and watch the sign-in state (this also restores a session from an earlier visit). */
        async start() {
            if (backend) return;
            backend = await loadBackend();
            backend.onUser((u) => run(() => onUser(u)));
        },
        async signIn() {
            try { await api.start(); await backend.signIn(); } catch (e) {
                if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') return; // they changed their mind
                status('error', String(e?.code || e?.message || e));
                adapter.toast(e?.code === 'auth/popup-blocked' ? 'The sign-in window was blocked. Allow pop-ups for this site and try again.' : 'Could not sign in.');
            }
        },
        async signOut() {
            if (!backend) return;
            await queue; // let anything still being sent finish
            const clear = adapter.confirm('Also remove the saved times and skins from this device? They stay in your account, and signing in again brings them back. A good idea on a shared computer.');
            await backend.signOut();
            if (clear) adapter.clearData();
            adapter.setOwner(null);
        },
        /** A record changed here (a new best, or it was forgotten): copy it to the account, unless the account already
         *  has a faster time (another device was quicker): then this device takes that one instead. */
        recordChanged(key, rec) {
            if (!backend || !user) return;
            run(async () => {
                if (!rec) await backend.deleteRecord(key);
                else {
                    const there = await backend.getRecord(key);
                    if (there && there.best <= rec.best) adapter.mergeRecords([there]);
                    else await backend.setRecord(key, rec);
                }
                status('synced');
            });
        },
        /** A skin was earned or a counter moved: merge with the account and send the combined progress soon. */
        progressChanged() {
            if (!backend || !user) return;
            clearTimeout(progressTimer);
            progressTimer = setTimeout(() => run(async () => {
                adapter.mergeProgress(await backend.getProgress());
                await backend.setProgress({ ...adapter.getProgress(), at: Date.now() });
                status('synced');
            }), 1500);
        },
        /** Name, color or keys changed here: copy them soon (a burst of changes is sent once). */
        settingsChanged() {
            if (!backend || !user) return;
            clearTimeout(timer);
            timer = setTimeout(() => run(async () => { await backend.setSettings({ ...adapter.getSettings(), at: adapter.settingsAt() }); status('synced'); }), 1200);
        },
        async deleteAccount() {
            if (!backend || !user) return;
            if (!adapter.confirm('Delete your account and everything stored for it online? The times saved on this device stay.')) return;
            await queue;
            try { await backend.deleteAll(); adapter.setOwner(null); adapter.toast('Your account and its online data were deleted.'); } catch (e) {
                status('error', String(e?.code || e?.message || e));
                adapter.toast('Could not delete the account. Try again.');
            }
        },
    };
    return api;
}
