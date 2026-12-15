// SKINS: special looks that are earned, not picked from the color list. Each one is about the size of a normal
// runner (14 x 18, plus a few units of hat on top) and looks clearly different. The runner is still drawn by
// drawRunner in engine.js: a skin gives it colors, can hide the usual hat, eye and legs, and draws its extras on top.
//
// A skin is { id, name, how, colors (body, hat, scarf), top, alpha, hideHat, noEye, noLegs, noScarf, before(c, g), draw(c, g) }
//   how    what you do to earn it (shown in the Style menu)
//   top    how many units it stands above the usual hat (so names and tags are lifted over it)
//   secret   true: not listed in the Style menu (and no hint of how to get it) until you have it, so nobody feels they are missing out
//   pad    extra room the Style menu's picture leaves above it (for things like smoke that drift higher)
//   g      where the runner is: x, y, w, h, cx, f (facing, 1 or -1), sliding, t (time, ms),
//          hx, hy (the middle of the head: the dome sits above hy), and eyeX, eyeY (where the usual eye goes)
// Everything is drawn with small shapes, so adding a skin means adding one object to SKINS below.

const TAU = Math.PI * 2;
const bodyPath = (c, g) => {
    c.beginPath();
    if (g.sliding) c.roundRect(g.x, g.y + 1, g.w + 2, g.h - 1, 4);
    else c.roundRect(g.x + 2, g.y + 4, g.w - 4, 10, 4);
};
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

export const SKINS = [
    {
        id: 'grad', name: 'Graduate', how: 'Finish every level (the campaign)',
        colors: { body: '#1e3a8a', hat: '#1e40af', scarf: '#fbbf24' }, top: 2,
        draw(c, g) {
            const { hx, hy, f, t, cx, y } = g;
            if (!g.sliding) { // white collar and a gold tie on the gown
                c.fillStyle = '#f8fafc';
                c.beginPath(); c.moveTo(cx - 2.8, y + 4.2); c.lineTo(cx, y + 8); c.lineTo(cx + 2.8, y + 4.2); c.closePath(); c.fill();
                c.fillStyle = '#fbbf24';
                c.fillRect(cx - 0.6, y + 8, 1.2, 4.6);
            }
            c.fillStyle = '#0f172a'; // the mortarboard: a flat square seen from a little above
            c.beginPath(); c.moveTo(hx - 8, hy - 4.2); c.lineTo(hx, hy - 6.9); c.lineTo(hx + 8, hy - 4.2); c.lineTo(hx, hy - 2.2); c.closePath(); c.fill();
            c.fillStyle = '#334155';
            c.beginPath(); c.moveTo(hx - 8, hy - 4.2); c.lineTo(hx, hy - 2.2); c.lineTo(hx + 8, hy - 4.2); c.lineTo(hx, hy - 3.7); c.closePath(); c.fill();
            const sway = Math.sin(t * 0.006) * 0.9; // the tassel swings
            c.strokeStyle = '#fbbf24'; c.lineWidth = 1;
            c.beginPath(); c.moveTo(hx, hy - 4.5); c.lineTo(hx + f * 6, hy - 4.2); c.lineTo(hx + f * 6.4 + sway, hy - 0.6); c.stroke();
            c.fillStyle = '#fbbf24'; c.fillRect(hx + f * 6.4 + sway - 0.9, hy - 1, 1.8, 2.4);
        },
    },
    {
        id: 'gold', name: 'Gold Medalist', how: 'Beat the Gold time on every level',
        colors: { body: '#fbbf24', hat: '#d97706', scarf: '#fff7ed' },
        draw(c, g) {
            const { hx, hy, x, y, cx, t } = g;
            c.strokeStyle = '#92400e'; c.lineWidth = 0.9; // a darker gold outline
            bodyPath(c, g); c.stroke();
            c.beginPath(); c.arc(hx, hy, 5.2, Math.PI, 0); c.stroke();
            c.fillStyle = '#fffbeb'; // a star on the cap
            c.beginPath();
            for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 0.9 : 2.1; c.lineTo(hx + Math.cos(a) * rr, hy - 2.6 + Math.sin(a) * rr); }
            c.closePath(); c.fill();
            if (!g.sliding) { // a medal on a red ribbon
                c.strokeStyle = '#dc2626'; c.lineWidth = 1.4;
                c.beginPath(); c.moveTo(cx - 3, y + 4.4); c.lineTo(cx, y + 9); c.moveTo(cx + 3, y + 4.4); c.lineTo(cx, y + 9); c.stroke();
                c.fillStyle = '#fffbeb'; c.strokeStyle = '#92400e'; c.lineWidth = 0.8;
                c.beginPath(); c.arc(cx, y + 10.8, 2.7, 0, TAU); c.fill(); c.stroke();
                c.fillStyle = '#f59e0b'; dot(c, cx, y + 10.8, 1.2);
            }
            c.save(); // a shine that sweeps across the body
            bodyPath(c, g); c.clip();
            const p = ((t * 0.0013) % 2.6) - 0.6;
            c.fillStyle = 'rgba(255, 255, 255, 0.6)';
            c.beginPath(); c.moveTo(x + p * 18 - 3, y + 2); c.lineTo(x + p * 18, y + 2); c.lineTo(x + p * 18 - 7, y + 16); c.lineTo(x + p * 18 - 10, y + 16); c.closePath(); c.fill();
            c.restore();
            if (Math.sin(t * 0.004) > 0.8) { // a little sparkle now and then
                c.fillStyle = '#fffbeb';
                c.fillRect(hx + 3.5, hy - 7, 1.2, 4); c.fillRect(hx + 2, hy - 5.6, 4.2, 1.2);
            }
        },
    },
    {
        id: 'ghost', name: 'Dev Ghost', how: 'Beat the dev time on every level',
        colors: { body: '#fef3c7', hat: '#fde68a', scarf: '#facc15' }, top: 3, alpha: 0.88, noLegs: true, noEye: true,
        before(c, g) { // a soft glow
            const gr = c.createRadialGradient(g.cx, g.y + 9, 1, g.cx, g.y + 9, 12.5);
            gr.addColorStop(0, 'rgba(253, 224, 71, 0.4)'); gr.addColorStop(1, 'rgba(253, 224, 71, 0)');
            c.fillStyle = gr; dot(c, g.cx, g.y + 9, 12.5);
        },
        draw(c, g) {
            const { hx, hy, f, x, y, t } = g;
            if (!g.sliding) { // a wavy ghost tail instead of legs
                const wv = (i) => Math.sin(t * 0.01 + i * 1.7) * 1.2;
                c.fillStyle = '#fef3c7';
                c.beginPath(); c.moveTo(x + 2, y + 12);
                c.lineTo(x + 2, y + 16 + wv(0));
                for (let k = 0; k < 3; k++) c.quadraticCurveTo(x + 2 + (k + 0.5) * (10 / 3), y + 19.6 + wv(k), x + 2 + (k + 1) * (10 / 3), y + 16 + wv(k + 1));
                c.lineTo(x + 12, y + 12); c.closePath(); c.fill();
            }
            c.fillStyle = '#1e293b'; // hollow eyes
            c.beginPath(); c.ellipse(hx - 2 + f * 1.2, hy + 0.9, 1.1, 1.7, 0, 0, TAU); c.fill();
            c.beginPath(); c.ellipse(hx + 2 + f * 1.2, hy + 0.9, 1.1, 1.7, 0, 0, TAU); c.fill();
            c.strokeStyle = '#facc15'; c.lineWidth = 1.3; // a halo
            c.beginPath(); c.ellipse(hx, hy - 7.2, 4.6, 1.5, 0, 0, TAU); c.stroke();
        },
    },
    {
        id: 'ninja', name: 'Shadow Ninja', how: 'Stay un-tagged for 30 s against hard bots (no players)',
        colors: { body: '#0f172a', hat: '#111827', scarf: '#dc2626' }, noEye: true, noScarf: true,
        before(c, g) { // a sword on the back, behind the body
            if (g.sliding) return;
            const back = -g.f;
            c.lineCap = 'round';
            c.strokeStyle = '#cbd5e1'; c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(g.cx + back * 2, g.y + 12); c.lineTo(g.cx + back * 7.4, g.y + 0.6); c.stroke();
            c.strokeStyle = '#fbbf24'; c.lineWidth = 1.6;
            c.beginPath(); c.moveTo(g.cx + back * 5.2, g.y + 4.7); c.lineTo(g.cx + back * 7.8, g.y + 5.9); c.stroke();
        },
        draw(c, g) {
            const { hx, hy, f, x, y, t, sliding } = g;
            const back = -f;
            c.fillStyle = '#dc2626'; // the headband and its two tails, flapping
            c.fillRect(hx - 5.2, hy - 1.7, 10.4, 2.2);
            const fl = Math.sin(t * 0.02) * 1.5;
            c.strokeStyle = '#dc2626'; c.lineWidth = 1.5; c.lineCap = 'round';
            for (let k = 0; k < 2; k++) {
                c.beginPath(); c.moveTo(hx + back * 5, hy - 0.6);
                c.quadraticCurveTo(hx + back * (8.5 + k * 2), hy - 1.6 + fl + k * 1.6, hx + back * (12 + k * 3), hy + 0.4 + fl * 1.5 + k * 2.6);
                c.stroke();
            }
            c.fillStyle = '#f8fafc'; // an eye slit
            const ex = f === 1 ? hx + 0.3 : hx - 4.5;
            c.fillRect(ex, hy - 0.8, 4.2, 1.5);
            c.fillStyle = '#0f172a'; c.fillRect(ex + (f === 1 ? 2.6 : 0.5), hy - 0.7, 1.1, 1.3);
            if (!sliding) {
                c.fillStyle = '#dc2626'; c.fillRect(x + 2, y + 9.6, 10, 1.6); // sash
            }
        },
    },
    {
        id: 'clock', name: 'Alarm Clock', how: 'Last over a minute in Overdue',
        colors: { body: '#e5e7eb', hat: '#dc2626', scarf: '#dc2626' }, top: 2, hideHat: true, noEye: true,
        draw(c, g) {
            const { hx, hy, t } = g;
            c.fillStyle = '#dc2626'; // two bells
            for (const s of [-1, 1]) { c.beginPath(); c.arc(hx + s * 3.8, hy - 4.3, 2.2, Math.PI, 0); c.fill(); }
            c.strokeStyle = '#7f1d1d'; c.lineWidth = 0.9; // the hammer between them
            c.beginPath(); c.moveTo(hx - 3.8, hy - 5.5); c.lineTo(hx, hy - 6.4); c.lineTo(hx + 3.8, hy - 5.5); c.stroke();
            c.fillStyle = '#ffffff'; c.strokeStyle = '#b91c1c'; c.lineWidth = 1.4; // the face
            c.beginPath(); c.arc(hx, hy, 4.7, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = '#475569';
            for (let i = 0; i < 4; i++) dot(c, hx + Math.sin(i * Math.PI / 2) * 3.4, hy - Math.cos(i * Math.PI / 2) * 3.4, 0.5);
            const hand = (a, len, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.sin(a) * len, hy - Math.cos(a) * len); c.stroke(); };
            hand(t * 0.0004, 2.4, 1, '#0f172a');
            hand(t * 0.0048, 3.4, 0.7, '#0f172a');
            hand(t * 0.0126, 3.6, 0.5, '#dc2626'); // the second hand sweeps
        },
    },
    {
        id: 'crispy', name: 'Crispy', how: 'Blow up in Hot Potato',
        colors: { body: '#292524', hat: '#1c1917', scarf: '#9a3412' }, top: 3, pad: 8, noEye: true,
        draw(c, g) {
            const { hx, hy, x, y, f, t } = g;
            c.strokeStyle = '#1c1917'; c.lineWidth = 1; // singed hair standing on end
            for (let k = -2; k <= 2; k++) {
                c.beginPath(); c.moveTo(hx + k * 1.8, hy - 4.6 + Math.abs(k) * 0.5);
                c.quadraticCurveTo(hx + k * 2.8, hy - 8.4, hx + k * 3.4 + Math.sin(t * 0.01 + k) * 0.8, hy - 6.3 + Math.abs(k));
                c.stroke();
            }
            c.fillStyle = '#78716c'; // soot
            c.beginPath(); c.ellipse(hx + f * 1.5, hy + 2.6, 3, 1.4, 0, 0, TAU); c.fill();
            if (!g.sliding) for (let i = 0; i < 3; i++) { // glowing embers on the body
                c.fillStyle = `rgba(251, 146, 60, ${0.35 + 0.55 * Math.abs(Math.sin(t * 0.008 + i * 2))})`;
                c.fillRect(x + 3.2 + i * 3.4, y + 7 + (i % 2) * 3, 1.6, 1.6);
            }
            c.fillStyle = '#fafaf9'; // wide dazed eye
            dot(c, g.eyeX + 1.1, g.eyeY + 1.1, 1.9);
            c.fillStyle = '#1c1917'; dot(c, g.eyeX + 1.1 + f * 0.5, g.eyeY + 1.1, 0.8);
            for (let i = 0; i < 3; i++) { // smoke puffs drifting up
                const ph = (t * 0.0007 + i / 3) % 1;
                c.fillStyle = `rgba(120, 113, 108, ${(1 - ph) * 0.5})`;
                dot(c, hx + Math.sin(ph * 6 + i * 2) * 2.2, hy - 6.6 - ph * 5.4, 1 + ph * 1.8);
            }
        },
    },
    {
        id: 'medic', name: 'Medic', how: 'Unfreeze 10 runners in Freeze Tag',
        colors: { body: '#f8fafc', hat: '#f8fafc', scarf: '#ef4444' }, top: 1, hideHat: true, noEye: true,
        draw(c, g) {
            const { hx, hy, f, cx, y } = g;
            c.strokeStyle = '#94a3b8'; c.lineWidth = 0.8; // an outline so white shows up on a light page
            bodyPath(c, g); c.stroke();
            c.fillStyle = '#f8fafc'; // the nurse cap
            c.beginPath(); c.roundRect(hx - 4.8, hy - 5.7, 9.6, 5, 1.4); c.fill(); c.stroke();
            c.fillStyle = '#ef4444';
            c.fillRect(hx + f * 0.4 - 0.5, hy - 5, 1, 3.4); c.fillRect(hx + f * 0.4 - 1.7, hy - 3.8, 3.4, 1);
            c.fillStyle = '#334155'; c.fillRect(g.eyeX, g.eyeY, 2.3, 2.3);
            if (!g.sliding) { c.fillStyle = '#ef4444'; c.fillRect(cx - 0.9, y + 6.4, 1.8, 6); c.fillRect(cx - 3, y + 8.5, 6, 1.8); } // the red cross
        },
    },
    {
        id: 'zombie', name: 'Zombie', how: 'Infect 10 runners in Infection',
        colors: { body: '#65a30d', hat: '#3f6212', scarf: '#7f1d1d' }, noEye: true,
        draw(c, g) {
            const { hx, hy, x, y, f, cx } = g;
            c.shadowColor = '#ef4444'; c.shadowBlur = 3; // red glowing eye
            c.fillStyle = '#ef4444'; c.fillRect(g.eyeX, g.eyeY, 2.3, 2.3);
            c.shadowBlur = 0;
            c.fillStyle = '#4d7c0f'; // the arm held out in front
            c.fillRect(f === 1 ? x + 11 : x - 4, y + (g.sliding ? 2 : 6.2), 5, 2.2);
            c.fillStyle = '#365314'; c.fillRect(f === 1 ? x + 14.4 : x - 4.4, y + (g.sliding ? 1.6 : 5.8), 1.8, 3);
            if (!g.sliding) {
                c.fillStyle = '#4d7c0f'; // a torn shirt with a ragged edge
                c.beginPath(); c.moveTo(x + 2, y + 9.2); c.lineTo(x + 12, y + 9.2); c.lineTo(x + 12, y + 13.4);
                for (let k = 0; k < 5; k++) c.lineTo(x + 12 - (k + 1) * 2, y + (k % 2 ? 13.4 : 11.4));
                c.closePath(); c.fill();
                c.strokeStyle = '#1a2e05'; c.lineWidth = 0.7; // stitches
                for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(cx - 3 + i * 3 - 0.9, y + 5.6); c.lineTo(cx - 3 + i * 3 + 0.9, y + 7.2); c.moveTo(cx - 3 + i * 3 + 0.9, y + 5.6); c.lineTo(cx - 3 + i * 3 - 0.9, y + 7.2); c.stroke(); }
            }
            c.fillStyle = '#d6d3d1'; c.fillRect(hx - 4.6, hy - 2.4, 5, 1.7); // a bandage on the head
        },
    },
    {
        id: 'builder', name: 'Architect', how: 'Make a map (Save file in the level editor)', secret: true,
        colors: { body: '#f97316', hat: '#facc15', scarf: '#e5e7eb' },
        before(c, g) { // a rolled-up blueprint on the back, behind the body
            if (g.sliding) return;
            c.lineCap = 'butt';
            c.strokeStyle = '#f1f5f9'; c.lineWidth = 3;
            c.beginPath(); c.moveTo(g.cx - g.f * 1.4, g.y + 12.4); c.lineTo(g.cx - g.f * 7.2, g.y + 1.6); c.stroke();
            c.strokeStyle = '#2563eb'; c.lineWidth = 3;
            c.beginPath(); c.moveTo(g.cx - g.f * 3.3, g.y + 8.9); c.lineTo(g.cx - g.f * 4.4, g.y + 6.9); c.stroke();
        },
        draw(c, g) {
            const { hx, hy, x, y, f } = g;
            c.fillStyle = '#eab308'; // hard hat: brim, ridge and a lamp
            c.fillRect(hx - 6.6, hy - 0.8, 13.2, 1.8);
            c.fillRect(hx - 0.9, hy - 5.2, 1.8, 3.4);
            c.fillStyle = '#fffbeb'; dot(c, hx + f * 3.4, hy - 2.6, 1.1);
            c.fillStyle = '#e2e8f0'; // reflective stripes on the vest
            if (g.sliding) c.fillRect(x + 1, y + 2.6, 14, 1.2);
            else { c.fillRect(x + 2, y + 6.6, 10, 1.3); c.fillRect(x + 2, y + 10.2, 10, 1.3); }
        },
    },
    {
        id: 'bolt', name: 'Bolt', how: 'Finish every map in the Bot world',
        colors: { body: '#94a3b8', hat: '#64748b', scarf: '#22d3ee' }, top: 4, hideHat: true, noEye: true,
        draw(c, g) {
            const { hx, hy, f, x, y, cx, t } = g;
            const blink = Math.sin(t * 0.009) > 0;
            c.strokeStyle = '#475569'; c.lineWidth = 0.9; // the antenna and its blinking light
            c.beginPath(); c.moveTo(hx, hy - 4.6); c.lineTo(hx + f * 0.8, hy - 8); c.stroke();
            c.fillStyle = blink ? '#ef4444' : '#7f1d1d'; dot(c, hx + f * 0.8, hy - 8.4, 1.3);
            c.fillStyle = '#cbd5e1'; c.strokeStyle = '#475569'; c.lineWidth = 0.8; // a square head
            c.beginPath(); c.roundRect(hx - 5.4, hy - 4.8, 10.8, 8, 1.6); c.fill(); c.stroke();
            c.fillStyle = '#0f172a'; c.fillRect(hx - 4.1, hy - 2.6, 8.2, 2.8); // the visor, with a scanner light sweeping across it
            c.shadowColor = '#22d3ee'; c.shadowBlur = 3; c.fillStyle = '#67e8f9';
            c.fillRect(hx - 3.6 + (0.5 + 0.5 * Math.sin(t * 0.006)) * 5.2, hy - 2.1, 1.8, 1.8);
            c.shadowBlur = 0;
            if (!g.sliding) { // a chest panel with three lights, and rivets
                c.fillStyle = '#334155'; c.fillRect(cx - 3.2, y + 6.8, 6.4, 4.4);
                for (let i = 0; i < 3; i++) { c.fillStyle = ['#ef4444', '#facc15', '#4ade80'][i]; if (Math.sin(t * 0.005 + i * 2.1) > -0.4) c.fillRect(cx - 2.4 + i * 2, y + 8, 1.2, 1.6); }
                c.fillStyle = '#475569'; dot(c, x + 3.2, y + 5.4, 0.6); dot(c, x + 10.8, y + 5.4, 0.6);
            }
        },
    },
    {
        id: 'rift', name: 'Rift', how: 'Finish every map in the Warp world',
        colors: { body: '#7c3aed', hat: '#4c1d95', scarf: '#22d3ee' }, top: 3, alpha: 0.92,
        before(c, g) { // two colored copies slipping out of step with the runner, like a glitch
            const { hx, hy, t } = g;
            const j = Math.sin(t * 0.013) * 1.3;
            for (const [dx, col] of [[-1.7 + j, 'rgba(34, 211, 238, 0.5)'], [1.7 - j, 'rgba(244, 114, 182, 0.5)']]) {
                c.save(); c.translate(dx, 0); c.fillStyle = col;
                bodyPath(c, g); c.fill();
                c.beginPath(); c.arc(hx, hy, 5.2, Math.PI, 0); c.fill();
                c.restore();
            }
        },
        draw(c, g) {
            const { hx, hy, x, y, t } = g;
            c.strokeStyle = '#67e8f9'; c.lineWidth = 1; // a small spinning portal ring over the head
            c.setLineDash([2.2, 1.8]); c.lineDashOffset = -t * 0.012;
            c.beginPath(); c.ellipse(hx, hy - 7.2, 5, 1.6, 0, 0, TAU); c.stroke();
            c.setLineDash([]);
            if (Math.sin(t * 0.0031) > 0.55) { // now and then a bright slice tears across
                c.fillStyle = 'rgba(255, 255, 255, 0.55)';
                c.fillRect(x - 1.5, y + 1.5 + (Math.floor(t / 70) % 14), g.w + 3, 1.2);
            }
        },
    },
    {
        id: 'spider', name: 'Spider', how: 'Finish every map in the Grapple world',
        colors: { body: '#1f2937', hat: '#111827', scarf: '#ef4444' }, noEye: true,
        before(c, g) { // thin legs out of both sides, behind the body
            if (g.sliding) return;
            const { cx, y, t } = g;
            c.strokeStyle = '#111827'; c.lineWidth = 0.9; c.lineCap = 'round';
            for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
                const wob = Math.sin(t * 0.012 + k * 1.3 + (s > 0 ? 1 : 0)) * 0.9, oy = y + 6.2 + k * 2.2;
                c.beginPath(); c.moveTo(cx + s * 4, oy); c.lineTo(cx + s * (7.6 + k * 0.4), oy - 2.6 + wob); c.lineTo(cx + s * (9 + k * 0.3), oy + 2.2 + wob); c.stroke();
            }
        },
        draw(c, g) {
            const { hx, hy, f, cx, y } = g;
            c.strokeStyle = 'rgba(226, 232, 240, 0.7)'; c.lineWidth = 0.5; // a web on the cap
            for (const a of [-0.9, -0.3, 0.3, 0.9]) { c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.sin(a) * 5, hy - Math.cos(a) * 5); c.stroke(); }
            for (const r of [2.6, 4.2]) { c.beginPath(); c.arc(hx, hy, r, Math.PI * 1.18, Math.PI * 1.82); c.stroke(); }
            c.fillStyle = '#ef4444'; // four red eyes
            dot(c, hx + f * 2.5, hy + 1, 1.1); dot(c, hx + f * 0.1, hy + 1, 1.1); dot(c, hx + f * 1.7, hy - 0.9, 0.6); dot(c, hx - f * 0.7, hy - 0.9, 0.6);
            if (!g.sliding) { // the red hourglass
                c.beginPath(); c.moveTo(cx - 2.2, y + 6.2); c.lineTo(cx + 2.2, y + 6.2); c.lineTo(cx, y + 9.3); c.closePath(); c.fill();
                c.beginPath(); c.moveTo(cx, y + 9.3); c.lineTo(cx + 2.2, y + 12.4); c.lineTo(cx - 2.2, y + 12.4); c.closePath(); c.fill();
            }
        },
    },
    {
        id: 'pal', name: 'Party Pal', how: 'Finish every map in the Community world',
        colors: { body: '#f472b6', hat: '#a855f7', scarf: '#fde047' }, top: 6, hideHat: true,
        draw(c, g) {
            const { hx, hy, f, cx, y, t } = g;
            const tip = hx + f * 0.6;
            c.fillStyle = '#a855f7'; // a party hat with stripes and a pom-pom
            c.beginPath(); c.moveTo(hx - 4.4, hy - 0.6); c.lineTo(tip, hy - 9.4); c.lineTo(hx + 4.4, hy - 0.6); c.closePath(); c.fill();
            c.strokeStyle = '#fde047'; c.lineWidth = 1;
            c.beginPath(); c.moveTo(hx - 3.2, hy - 2.8); c.lineTo(hx + 3.2, hy - 2.8); c.moveTo(hx - 1.9, hy - 5.6); c.lineTo(hx + 1.9, hy - 5.6); c.stroke();
            c.fillStyle = '#fde047'; dot(c, tip, hy - 9.6, 1.4);
            if (!g.sliding) { // a white heart on the chest
                c.fillStyle = '#fff';
                c.beginPath(); c.moveTo(cx, y + 11.6); c.bezierCurveTo(cx - 4, y + 8.4, cx - 1.9, y + 5.6, cx, y + 7.8); c.bezierCurveTo(cx + 1.9, y + 5.6, cx + 4, y + 8.4, cx, y + 11.6); c.fill();
            }
            for (let i = 0; i < 4; i++) { // confetti drifting down
                const ph = (t * 0.0008 + i / 4) % 1;
                c.fillStyle = ['#fde047', '#38bdf8', '#4ade80', '#ffffff'][i];
                c.fillRect(hx + Math.sin(i * 2.7) * 6.8, hy - 9 + ph * 21, 1.4, 1.4);
            }
        },
    },
    {
        id: 'comet', name: 'Comet', how: 'Slingshot off a rope at 1000+ speed (Platformer)',
        colors: { body: '#0ea5e9', hat: '#0369a1', scarf: '#f97316' }, top: 3,
        before(c, g) { // a fiery tail streaming out behind
            const { hx, hy, f, t } = g;
            for (let i = 0; i < 5; i++) {
                const ph = (t * 0.004 + i / 5) % 1, len = 4 + i * 2.4;
                c.fillStyle = `rgba(${i < 2 ? '254, 240, 138' : '249, 115, 22'}, ${0.75 - i * 0.12})`;
                dot(c, hx - f * len, hy - 1 + Math.sin(ph * TAU + i) * 1.1, 2.6 - i * 0.35);
            }
        },
        draw(c, g) {
            const { hx, hy, f, cx, y, t } = g;
            c.fillStyle = '#fef08a'; // a star on the cap, spinning
            c.beginPath();
            for (let i = 0; i < 10; i++) { const a = t * 0.004 + (i * Math.PI) / 5, rr = i % 2 ? 1 : 2.4; c.lineTo(hx + f * 0.5 + Math.cos(a) * rr, hy - 4.6 + Math.sin(a) * rr); }
            c.closePath(); c.fill();
            if (!g.sliding) { c.strokeStyle = '#bae6fd'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - f * 3.5, y + 8); c.lineTo(cx + f * 2.5, y + 8); c.moveTo(cx - f * 3.5, y + 11); c.lineTo(cx + f * 1.5, y + 11); c.stroke(); } // speed lines
        },
    },
    {
        id: 'prodigy', name: 'Prodigy', how: 'Get a Gold time on the first finish of a level',
        colors: { body: '#7c3aed', hat: '#5b21b6', scarf: '#fbbf24' }, top: 4, pad: 7,
        draw(c, g) {
            const { hx, hy, f, cx, y, t } = g;
            c.fillStyle = '#fbbf24'; c.strokeStyle = '#b45309'; c.lineWidth = 0.6; // a little crown
            c.beginPath(); c.moveTo(hx - 4, hy - 4); c.lineTo(hx - 4, hy - 8); c.lineTo(hx - 2, hy - 6); c.lineTo(hx, hy - 9); c.lineTo(hx + 2, hy - 6); c.lineTo(hx + 4, hy - 8); c.lineTo(hx + 4, hy - 4); c.closePath(); c.fill(); c.stroke();
            c.fillStyle = '#ef4444'; dot(c, hx, hy - 5.4, 0.8);
            if (!g.sliding) { c.fillStyle = '#fde68a'; c.beginPath(); c.moveTo(cx, y + 6.5); c.lineTo(cx + 1.6, y + 9.2); c.lineTo(cx, y + 11.9); c.lineTo(cx - 1.6, y + 9.2); c.closePath(); c.fill(); } // a gem on the chest
            if (Math.sin(t * 0.005) > 0.7) { c.fillStyle = '#fffbeb'; c.fillRect(hx + f * 5.5, hy - 9, 1, 3.4); c.fillRect(hx + f * 5.5 - 1.2, hy - 7.8, 3.4, 1); } // a sparkle
        },
    },
    {
        id: 'anchor', name: 'Anchor', how: 'Get a Gold time without dashing once',
        colors: { body: '#1e3a8a', hat: '#f8fafc', scarf: '#dc2626' }, top: 2, hideHat: true,
        draw(c, g) {
            const { hx, hy, f, cx, y } = g;
            c.fillStyle = '#f8fafc'; c.strokeStyle = '#94a3b8'; c.lineWidth = 0.6; // a sailor cap
            c.beginPath(); c.ellipse(hx, hy - 3.2, 5.6, 2.2, 0, Math.PI, 0); c.fill(); c.stroke();
            c.fillRect(hx - 5.4, hy - 3.4, 10.8, 1.6);
            c.fillStyle = '#1e3a8a'; c.fillRect(hx - 5.4, hy - 2.2, 10.8, 0.9);
            if (!g.sliding) { // a white anchor on the chest
                c.strokeStyle = '#f8fafc'; c.lineWidth = 1;
                c.beginPath(); c.moveTo(cx, y + 6); c.lineTo(cx, y + 12); c.moveTo(cx - 1.8, y + 7.4); c.lineTo(cx + 1.8, y + 7.4); c.stroke();
                c.beginPath(); c.arc(cx, y + 9.6, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
            }
        },
    },
    {
        id: 'pancake', name: 'Short Stack', how: 'Chain 4 slide stacks in a row (top slide speed)',
        colors: { body: '#d97706', hat: '#b45309', scarf: '#78350f' }, top: 6, pad: 7, hideHat: true,
        draw(c, g) {
            const { hx, hy, t } = g;
            for (let i = 0; i < 3; i++) { // three pancakes on the head
                const py = hy - 1.6 - i * 2.4;
                c.fillStyle = '#f59e0b'; c.beginPath(); c.ellipse(hx, py, 5.6 - i * 0.3, 1.5, 0, 0, TAU); c.fill();
                c.fillStyle = '#fcd34d'; c.beginPath(); c.ellipse(hx, py - 0.5, 5.2 - i * 0.3, 0.9, 0, 0, TAU); c.fill();
            }
            c.fillStyle = '#fef3c7'; c.fillRect(hx - 1.4, hy - 8.8, 2.8, 1.6); // butter
            c.fillStyle = '#92400e'; // syrup dripping down the side
            const d = 1 + (Math.sin(t * 0.003) + 1) * 1.1;
            c.beginPath(); c.roundRect(hx + 3.6, hy - 6.4, 1.2, 3 + d, 0.6); c.fill();
        },
    },
    {
        // The Dev Ghost, but a devil. Secret: earned by beating every time in dev-ghosts/best_times.json (see
        // setTargetTimes in engine.js), or granted to an account by the project owner (the grants collection, see
        // firestore.rules). The racing Dev ghost wears it too.
        id: 'devil', name: 'Devil', how: 'Beat the developer\'s best times', secret: true,
        colors: { body: '#b91c1c', hat: '#7f1d1d', scarf: '#f97316' }, top: 4, pad: 8, alpha: 0.92, noLegs: true, noEye: true,
        before(c, g) {
            const { cx, y, f, t, sliding } = g;
            const gr = c.createRadialGradient(cx, y + 9, 1, cx, y + 9, 12.5); // a red glow
            gr.addColorStop(0, 'rgba(239, 68, 68, 0.42)'); gr.addColorStop(1, 'rgba(239, 68, 68, 0)');
            c.fillStyle = gr; dot(c, cx, y + 9, 12.5);
            if (sliding) return;
            const sw = Math.sin(t * 0.008) * 2; // a pointed tail with a spade tip, swishing behind
            const bx = -f, ex = cx + bx * 10.5, ey = y + 8 + sw * 0.6;
            c.strokeStyle = '#7f1d1d'; c.lineWidth = 1.4; c.lineCap = 'round';
            c.beginPath(); c.moveTo(cx + bx * 3, y + 12.5); c.quadraticCurveTo(cx + bx * 10, y + 14.5 + sw, ex, ey); c.stroke();
            c.fillStyle = '#7f1d1d';
            c.beginPath(); c.moveTo(ex, ey - 3); c.lineTo(ex + 2, ey + 0.4); c.lineTo(ex - 2, ey + 0.4); c.closePath(); c.fill();
        },
        draw(c, g) {
            const { hx, hy, f, x, y, t } = g;
            if (!g.sliding) { // the ghost's wavy bottom instead of legs
                const wv = (i) => Math.sin(t * 0.01 + i * 1.7) * 1.2;
                c.fillStyle = '#b91c1c';
                c.beginPath(); c.moveTo(x + 2, y + 12);
                c.lineTo(x + 2, y + 16 + wv(0));
                for (let k = 0; k < 3; k++) c.quadraticCurveTo(x + 2 + (k + 0.5) * (10 / 3), y + 19.6 + wv(k), x + 2 + (k + 1) * (10 / 3), y + 16 + wv(k + 1));
                c.lineTo(x + 12, y + 12); c.closePath(); c.fill();
            }
            c.fillStyle = '#1c0505'; // two curved horns
            for (const s of [-1, 1]) {
                const hxs = (v) => hx + s * v;
                c.beginPath(); c.moveTo(hxs(4.6), hy - 2.8);
                c.quadraticCurveTo(hxs(6.8), hy - 6.4, hxs(4.9), hy - 9.6);
                c.quadraticCurveTo(hxs(2.5), hy - 6.8, hxs(1.5), hy - 4.7);
                c.closePath(); c.fill();
            }
            const ox = f * 1.1; // glowing, angry eyes
            c.shadowColor = '#fbbf24'; c.shadowBlur = 3; c.fillStyle = '#fde047';
            c.beginPath(); c.moveTo(hx - 3.9 + ox, hy - 0.3); c.lineTo(hx - 0.9 + ox, hy + 1.1); c.lineTo(hx - 3.7 + ox, hy + 2); c.closePath(); c.fill();
            c.beginPath(); c.moveTo(hx + 3.9 + ox, hy - 0.3); c.lineTo(hx + 0.9 + ox, hy + 1.1); c.lineTo(hx + 3.7 + ox, hy + 2); c.closePath(); c.fill();
            c.shadowBlur = 0;
            if (!g.sliding) { // a jagged grin
                c.strokeStyle = '#fde68a'; c.lineWidth = 0.8;
                c.beginPath(); c.moveTo(hx - 2.6 + ox, hy + 3.6);
                for (let i = 0; i < 5; i++) c.lineTo(hx - 2.6 + ox + (i + 1) * 1.04, hy + 3.6 + (i % 2 ? 0 : 0.9));
                c.stroke();
            }
            for (let i = 0; i < 3; i++) { // embers rising
                const ph = (t * 0.0009 + i / 3) % 1;
                c.fillStyle = `rgba(251, 146, 60, ${(1 - ph) * 0.9})`;
                dot(c, hx + Math.sin(ph * 7 + i * 2.3) * 5, hy - 2 - ph * 11, 0.9 + (1 - ph) * 0.4);
            }
        },
    },
];
export const SKIN_BY_ID = Object.fromEntries(SKINS.map((s) => [s.id, s]));

/** Where everything of a runner is, for a skin's drawing. */
export function skinGeometry(r, t) {
    const sliding = !!r.sliding;
    const cx = r.x + r.w / 2;
    const f = r.facing === -1 ? -1 : 1;
    return {
        x: r.x, y: r.y, w: r.w, h: r.h, cx, f, sliding, t,
        hx: sliding ? cx + f * 4 : cx, hy: sliding ? r.y + 2 : r.y + 4.5,
        eyeX: sliding ? (f === 1 ? r.x + 9 : r.x + 3) : (f === 1 ? r.x + 8.5 : r.x + 3),
        eyeY: sliding ? r.y + 3 : r.y + 4.2,
    };
}
