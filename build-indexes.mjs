// Rebuilds the list files from what is in the folders, so a new map or ghost only has to be dropped in:
//   maps/worlds.json          every folder in maps/ (the order there is kept; a new folder is added at the end)
//   maps/<world>/1-index.json every level file in that folder (the order there is kept; new files are added at the end)
//   dev-ghosts/1-index.json   every ghost file
// Files and folders whose name starts with _ are left out (drafts). The GitHub workflow runs this before publishing;
// run it yourself with: node build-indexes.mjs
import fs from 'fs';

const SKIP = /^(_|1-index\.json$|index\.json$|best_times\.json$)/;
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fallback; } };
const writeIfChanged = (f, data) => {
    const text = JSON.stringify(data, null, 2) + '\n';
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').replace(/\r/g, '') === text) return;
    fs.writeFileSync(f, text);
    console.log(`updated ${f}`);
};
/** Keep the files already listed (in their order) that still exist, then add the new ones, sorted by name. */
const merge = (listed, found) => [...listed.filter((f) => found.includes(f)), ...found.filter((f) => !listed.includes(f)).sort()];
/** The .json files in a folder that count, each checked to be readable JSON (a broken file is left out, with a warning). */
function jsonFiles(dir) {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !SKIP.test(f) && fs.statSync(`${dir}/${f}`).isFile()).filter((f) => {
        if (readJson(`${dir}/${f}`, null)) return true;
        console.warn(`warning: ${dir}/${f} is not valid JSON, left out`);
        return false;
    });
}
const title = (folder) => folder.split(/[-_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

// Worlds
const folders = fs.readdirSync('maps').filter((d) => !d.startsWith('_') && fs.statSync(`maps/${d}`).isDirectory());
const worlds = (readJson('maps/worlds.json', []) || []).filter((w) => folders.includes(w?.folder));
for (const d of folders.sort()) if (!worlds.some((w) => w.folder === d)) worlds.push({ folder: d, name: title(d) });
writeIfChanged('maps/worlds.json', worlds);
for (const { folder } of worlds) {
    const dir = `maps/${folder}`;
    const listed = readJson(`${dir}/1-index.json`, null) || readJson(`${dir}/index.json`, []) || [];
    writeIfChanged(`${dir}/1-index.json`, merge(Array.isArray(listed) ? listed : [], jsonFiles(dir)));
}
// Dev ghosts
if (fs.existsSync('dev-ghosts')) {
    const listed = readJson('dev-ghosts/1-index.json', []);
    writeIfChanged('dev-ghosts/1-index.json', merge(Array.isArray(listed) ? listed : [], jsonFiles('dev-ghosts')));
}
console.log(`${worlds.length} worlds: ${worlds.map((w) => `${w.name} (${readJson(`maps/${w.folder}/1-index.json`, []).length})`).join(', ')}`);
