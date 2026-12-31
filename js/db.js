// Podaci (kuvar.json) i mediji (slike, video) čuvaju se u Google Drive-u,
// u folderu "Moj kuvar". Sajt ne koristi server: pristup ide preko Google prijave.

const GOOGLE_CLIENT_ID = "845322503015-ln6jbgifj678i0hrseace8j73ahpfipu.apps.googleusercontent.com";
// Gost režim: link sa ?gost=1 služi samo za gledanje recepata.
// Gost se prijavi svojim Google nalogom i dobija dozvolu samo za čitanje.
const GUEST_MODE = new URLSearchParams(window.location.search).get("gost") === "1";
const DRIVE_SCOPE = GUEST_MODE
    ? "https://www.googleapis.com/auth/drive.readonly"
    : "https://www.googleapis.com/auth/drive.file";
const DRIVE_FOLDER_NAME = "Moj kuvar";
const DRIVE_DATA_NAME = "kuvar.json";
const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";

let accessToken = null;
let tokenExpiresAt = 0;
let tokenClient = null;
let folderId = null;
let dataFileId = null;
// Vreme poslednje izmene kuvar.json koju je ovaj tab video.
let dataFileModifiedTime = null;

const mediaUrlCache = new Map();
// Spisak fajlova u folderu: ID -> { name, thumbnailLink }.
// Jedan upit daje male sličice za sve kartice, bez skidanja velikih slika.
const mediaIndex = new Map();
let mediaIndexPromise = null;
let store = { meta: null, recipes: [], zacini: null, saveti: null, namirnice: [] };

// ==========================================
// GOOGLE PRIJAVA
// ==========================================

function loadGoogleLibrary() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();

    return new Promise((resolve, reject) => {
        let script = document.querySelector("script[data-google-identity]");

        if (!script) {
            script = document.createElement("script");
            script.src = "https://accounts.google.com/gsi/client";
            script.async = true;
            script.defer = true;
            script.dataset.googleIdentity = "1";
            document.head.appendChild(script);
        }

        script.addEventListener("load", () => resolve());
        script.addEventListener("error", () => reject(new Error("Google biblioteka se ne može učitati.")));
    });
}

// Gost i vlasnik imaju različite dozvole, pa svako ima svoj ključ keša.
const TOKEN_CACHE_KEY = GUEST_MODE ? "mojKuvarTokenGost_v1" : "mojKuvarToken_v1";

function isGuestMode() {
    return GUEST_MODE;
}

// Token traje oko 1 sat. Čuvamo ga u localStorage, da ni novi tab
// ne traži ponovnu prijavu dok je token važeći.
function saveTokenToCache() {
    const payload = JSON.stringify({
        token: accessToken,
        expiresAt: tokenExpiresAt
    });

    try {
        localStorage.setItem(TOKEN_CACHE_KEY, payload);
    } catch (error) {
        try {
            sessionStorage.setItem(TOKEN_CACHE_KEY, payload);
        } catch (error2) {
            // Skladište nije dostupno: prijava će tražiti ponovo.
        }
    }
}

function restoreTokenFromCache() {
    const storages = [];

    try { storages.push(localStorage); } catch (error) { /* nema */ }
    try { storages.push(sessionStorage); } catch (error) { /* nema */ }

    for (const storage of storages) {
        try {
            const raw = storage.getItem(TOKEN_CACHE_KEY);
            if (!raw) continue;

            const saved = JSON.parse(raw);
            if (!saved?.token || !saved?.expiresAt || Date.now() >= saved.expiresAt) continue;

            accessToken = saved.token;
            tokenExpiresAt = saved.expiresAt;
            return true;
        } catch (error) {
            // Neispravan zapis: probaj sledeće skladište.
        }
    }

    return false;
}

function hasValidToken() {
    return Boolean(accessToken) && Date.now() < tokenExpiresAt;
}

async function requestAccessToken(promptMode) {
    await loadGoogleLibrary();

    return new Promise((resolve, reject) => {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: DRIVE_SCOPE,
            prompt: promptMode,
            callback: response => {
                if (response.error || !response.access_token) {
                    reject(new Error(response.error || "Prijava nije uspela."));
                    return;
                }

                accessToken = response.access_token;
                const lifetime = Number(response.expires_in) || 3600;
                tokenExpiresAt = Date.now() + (lifetime - 60) * 1000;
                saveTokenToCache();
                resolve(accessToken);
            },
            error_callback: error => {
                reject(new Error(error?.message || "Prijava je prekinuta."));
            }
        });

        tokenClient.requestAccessToken({ prompt: promptMode });
    });
}

// Tiha prijava: Google je već dobio dozvolu, pa pokušavamo bez prozora.
function trySilentSignIn() {
    return new Promise(resolve => {
        const timer = setTimeout(() => resolve(false), 4000);

        requestAccessToken("")
            .then(() => {
                clearTimeout(timer);
                resolve(true);
            })
            .catch(() => {
                clearTimeout(timer);
                resolve(false);
            });
    });
}

// Prikazuje ekran sa dugmetom za prijavu dok korisnik ne odobri pristup.
async function waitForGoogleSignIn() {
    if (restoreTokenFromCache() && hasValidToken()) return true;

    if (await trySilentSignIn()) return true;

    return new Promise(resolve => {
        const gate = document.createElement("div");
        gate.className = "drive-gate";
        gate.innerHTML = GUEST_MODE
            ? `
            <div class="drive-gate-card">
                <h2>Prijavi se za gledanje</h2>
                <p>Recepti su u deljenom Google Drive-u. Prijavi se svojim Google nalogom da ih vidiš. Ovaj link je samo za gledanje.</p>
                <button type="button" class="drive-gate-button">Prijavi se Google nalogom</button>
                <p class="drive-gate-note" hidden></p>
            </div>
        `
            : `
            <div class="drive-gate-card">
                <h2>Poveži Google Drive</h2>
                <p>Recepti, slike i video čuvaju se u tvom Google Drive-u, u folderu „Moj kuvar".</p>
                <button type="button" class="drive-gate-button">Prijavi se Google nalogom</button>
                <p class="drive-gate-note" hidden></p>
            </div>
        `;
        document.body.appendChild(gate);

        const button = gate.querySelector(".drive-gate-button");
        const note = gate.querySelector(".drive-gate-note");

        button.addEventListener("click", async () => {
            button.disabled = true;
            button.textContent = "Prijavljujem...";
            note.hidden = true;

            try {
                await requestAccessToken("");
                gate.remove();
                resolve(true);
            } catch (error) {
                note.hidden = false;
                note.textContent = `Prijava nije uspela: ${error.message}`;
                button.disabled = false;
                button.textContent = "Prijavi se Google nalogom";
            }
        });
    });
}

// ==========================================
// POMOĆNE FUNKCIJE ZA DRIVE
// ==========================================

async function driveFetch(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        // Bez keša: uvek se čita poslednja verzija sa Drive-a.
        cache: "no-store",
        headers: {
            ...(options.headers || {}),
            Authorization: `Bearer ${accessToken}`
        }
    });

    if (response.status === 401) {
        throw new Error("Google sesija je istekla. Osveži stranu i prijavi se ponovo.");
    }

    return response;
}

async function findDriveFiles(query, fields = "files(id,name,modifiedTime)") {
    const params = new URLSearchParams({
        q: query,
        spaces: "drive",
        fields,
        pageSize: "10",
        // Najnoviji fajl prvi: ako postoji stara kopija, koristi se nova.
        orderBy: "modifiedTime desc"
    });

    const response = await driveFetch(`${DRIVE_FILES_API}?${params}`);

    if (!response.ok) {
        throw new Error(`Pretraga na Drive-u nije uspela (${response.status}).`);
    }

    const data = await response.json();
    return data.files || [];
}

async function findDriveFile(query) {
    return (await findDriveFiles(query))[0] || null;
}

let folderIdPromise = null;

async function ensureFolder() {
    if (folderId) return folderId;

    // Ako dva dela aplikacije traže folder u isto vreme, traži se samo jednom.
    if (!folderIdPromise) {
        folderIdPromise = findOrCreateFolder().finally(() => {
            folderIdPromise = null;
        });
    }

    return folderIdPromise;
}

async function findOrCreateFolder() {
    const existing = await findDriveFile(
        `name = '${DRIVE_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`
    );

    if (existing) {
        folderId = existing.id;
        return folderId;
    }

    if (GUEST_MODE) {
        throw new Error("Folder „Moj kuvar“ nije podeljen sa ovim Google nalogom. Zamoli vlasnika da podeli folder.");
    }

    const response = await driveFetch(DRIVE_FILES_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: FOLDER_MIME })
    });

    if (!response.ok) {
        throw new Error(`Folder na Drive-u nije napravljen (${response.status}).`);
    }

    const created = await response.json();
    folderId = created.id;
    return folderId;
}

function multipartBody(metadata, file) {
    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
    form.append("file", file);
    return form;
}

// ==========================================
// PODACI
// ==========================================

// ID fajla kuvar.json pamtimo u pregledaču. Posle prvog otvaranja
// podaci se čitaju jednim krugom, bez traženja foldera i fajla.
const DATA_FILE_CACHE_KEY = GUEST_MODE ? "mojKuvarDataFileGost_v1" : "mojKuvarDataFile_v1";

function cachedDataFileId() {
    try {
        return localStorage.getItem(DATA_FILE_CACHE_KEY) || "";
    } catch (error) {
        return "";
    }
}

function rememberDataFileId() {
    if (!dataFileId) return;
    try {
        localStorage.setItem(DATA_FILE_CACHE_KEY, dataFileId);
    } catch (error) {
        // Skladište nije dostupno: sledeći put traži fajl ponovo.
    }
}

function forgetDataFileId() {
    try {
        localStorage.removeItem(DATA_FILE_CACHE_KEY);
    } catch (error) {
        // Ništa.
    }
}

function applyStoreData(data) {
    store = {
        meta: data.meta && typeof data.meta === "object" ? data.meta : null,
        recipes: Array.isArray(data.recipes) ? data.recipes : [],
        zacini: normalizeZacini(data.zacini),
        saveti: normalizeZacini(data.saveti),
        namirnice: normalizeNamirnice(data.namirnice)
    };
    return store;
}

// Čita kuvar.json po zapamćenom ID-ju: opis fajla (vreme izmene, folder)
// i sadržaj idu uporedo. Ako nešto ne valja, vraća false i traži se ponovo.
async function loadCachedDataFile(id) {
    try {
        const [metaResponse, contentResponse] = await Promise.all([
            driveFetch(`${DRIVE_FILES_API}/${id}?fields=id,name,modifiedTime,trashed,parents`),
            driveFetch(`${DRIVE_FILES_API}/${id}?alt=media`)
        ]);

        if (!metaResponse.ok || !contentResponse.ok) return false;

        const meta = await metaResponse.json();
        if (!meta || meta.trashed || meta.name !== DRIVE_DATA_NAME) return false;

        const parent = Array.isArray(meta.parents) ? meta.parents[0] : "";
        if (!parent) return false;

        const text = await contentResponse.text();
        const data = text ? JSON.parse(text) : null;
        if (!data || typeof data !== "object") return false;

        folderId = parent;
        dataFileId = id;
        dataFileModifiedTime = meta.modifiedTime || null;
        applyStoreData(data);
        return true;
    } catch (error) {
        return false;
    }
}

async function openDatabase() {
    const cachedId = cachedDataFileId();

    if (cachedId) {
        if (await loadCachedDataFile(cachedId)) return store;
        forgetDataFileId();
    }

    // Folder i fajl kuvar.json tražimo uporedo: jedan krug manje ka Drive-u.
    const folderPromise = ensureFolder();
    const namedPromise = findDriveFiles(
        `name = '${DRIVE_DATA_NAME}' and trashed = false`,
        "files(id,name,modifiedTime,parents)"
    ).catch(() => []);

    const folder = await folderPromise;
    const named = await namedPromise;
    let existing = named.find(file => Array.isArray(file.parents) && file.parents.includes(folder)) || null;

    if (!existing) {
        existing = await findDriveFile(
            `name = '${DRIVE_DATA_NAME}' and '${folder}' in parents and trashed = false`
        );
    }

    if (!existing) {
        dataFileId = null;
        forgetDataFileId();
        store = { meta: null, recipes: [], zacini: null, saveti: null, namirnice: [] };
        return store;
    }

    dataFileId = existing.id;
    dataFileModifiedTime = existing.modifiedTime || null;

    const response = await driveFetch(`${DRIVE_FILES_API}/${dataFileId}?alt=media`);

    if (!response.ok) {
        throw new Error(`Čitanje recepata nije uspelo (${response.status}).`);
    }

    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    rememberDataFileId();
    return applyStoreData(data);
}

async function persistStore() {
    if (GUEST_MODE) {
        throw new Error("Ovaj link je samo za gledanje. Izmene nisu moguće.");
    }

    const content = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });

    if (!dataFileId) {
        const folder = await ensureFolder();
        const response = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,modifiedTime`, {
            method: "POST",
            body: multipartBody({ name: DRIVE_DATA_NAME, parents: [folder] }, content)
        });

        if (!response.ok) {
            throw new Error(`Čuvanje nije uspelo (${response.status}).`);
        }

        const created = await response.json();
        dataFileId = created.id;
        dataFileModifiedTime = created.modifiedTime || null;
        rememberDataFileId();
        return;
    }

    // Zaštita od prepisivanja: ako je drugi tab ili uređaj sačuvao novije podatke,
    // ovaj tab ne sme da prepiše te izmene starom kopijom.
    if (dataFileModifiedTime) {
        const check = await driveFetch(`${DRIVE_FILES_API}/${dataFileId}?fields=modifiedTime`);

        if (check.ok) {
            const remote = await check.json();

            if (remote.modifiedTime && remote.modifiedTime !== dataFileModifiedTime) {
                throw new Error("Recepti su izmenjeni na drugom mestu. Osveži stranu (Ctrl + F5) pa pokušaj ponovo.");
            }
        }
    }

    const response = await driveFetch(`${DRIVE_UPLOAD_API}/${dataFileId}?uploadType=multipart&fields=id,modifiedTime`, {
        method: "PATCH",
        body: multipartBody({ name: DRIVE_DATA_NAME }, content)
    });

    if (!response.ok) {
        throw new Error(`Čuvanje nije uspelo (${response.status}).`);
    }

    const updated = await response.json();
    dataFileModifiedTime = updated.modifiedTime || null;
}

function nextRecipeId() {
    return store.recipes.reduce((max, recipe) => Math.max(max, Number(recipe.id) || 0), 0) + 1;
}

// Čuvanje novog recepta
async function saveRecipe(recipe) {
    const saved = { ...recipe, id: nextRecipeId() };
    store.recipes.push(saved);
    await persistStore();
    return saved.id;
}

// Učitavanje svih recepata
async function getAllRecipes() {
    return store.recipes.map(recipe => recipe);
}

// Učitavanje pojedinačnog recepta
async function getRecipe(id) {
    return store.recipes.find(recipe => Number(recipe.id) === Number(id)) || null;
}

// Oznake, kategorije i namirnice stoje u istom kuvar.json, da ih vide svi.
function getStoreMeta() {
    return store.meta && typeof store.meta === "object" ? store.meta : null;
}

let metaSaveQueue = Promise.resolve();

// Čuvanja idu jedno za drugim, da se ne sudare sa čuvanjem recepta.
function saveMetaToStore(meta) {
    if (GUEST_MODE) {
        return Promise.reject(new Error("Ovaj link je samo za gledanje."));
    }

    store.meta = {
        tags: Array.isArray(meta?.tags) ? [...meta.tags] : [],
        categories: Array.isArray(meta?.categories) ? [...meta.categories] : [],
        ingredients: Array.isArray(meta?.ingredients) ? [...meta.ingredients] : []
    };

    metaSaveQueue = metaSaveQueue.catch(() => {}).then(() => persistStore());
    return metaSaveQueue;
}

// ==========================================
// SPISAK NAMIRNICA (za dugme „Uredi sastojke")
// ==========================================
// Struktura: [ { name: "Brašno", units: ["g", "kašika"] }, ... ]
// U prozoru se unosi kao tekst ("Brašno: g, kašika"), a čuva kao tabela.

function normalizeNamirnice(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const list = [];

    raw.forEach(item => {
        if (!item || typeof item !== "object") return;
        const name = String(item.name || "").trim();
        if (!name) return;
        const key = name.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);

        const units = [];
        const unitSeen = new Set();
        (Array.isArray(item.units) ? item.units : []).forEach(unit => {
            const clean = String(unit || "").trim().toLowerCase();
            if (!clean || unitSeen.has(clean)) return;
            unitSeen.add(clean);
            units.push(clean);
        });

        list.push({ name, units });
    });

    return list;
}

function getNamirnice() {
    return Array.isArray(store.namirnice) ? store.namirnice : [];
}

let namirniceSaveQueue = Promise.resolve();

function saveNamirnice(namirnice) {
    if (GUEST_MODE) {
        return Promise.reject(new Error("Ovaj link je samo za gledanje."));
    }

    store.namirnice = normalizeNamirnice(namirnice);
    namirniceSaveQueue = namirniceSaveQueue.catch(() => {}).then(() => persistStore());
    return namirniceSaveQueue;
}

// ==========================================
// ZAČINI (stablo grupa i unosa, nezavisno od recepata)
// ==========================================
// Struktura:
// { nodes: [ { id, type: "group", title, children: [...] },
//            { id, type: "item", title, lines: ["..."] } ] }

let zaciniIdCounter = 0;

function newZaciniId(prefix) {
    zaciniIdCounter += 1;
    return `${prefix}${Date.now().toString(36)}${zaciniIdCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeZaciniTextColor(value) {
    return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : "#ffffff";
}

function normalizeZaciniOverlay(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 45;
    return Math.min(80, Math.max(0, Math.round(number)));
}

function normalizeZaciniTags(rawTags) {
    if (!Array.isArray(rawTags)) return [];
    const seen = new Set();
    const tags = [];
    rawTags.forEach(rawTag => {
        const tag = String(rawTag || "").trim();
        if (!tag) return;
        const key = tag.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        tags.push(tag);
    });
    return tags;
}

function normalizeZaciniNodes(rawNodes) {
    if (!Array.isArray(rawNodes)) return [];

    return rawNodes
        .filter(node => node && typeof node === "object")
        .map(node => {
            const isGroup = node.type === "group" || Array.isArray(node.children);

            if (isGroup) {
                return {
                    id: typeof node.id === "string" && node.id ? node.id : newZaciniId("g"),
                    type: "group",
                    title: String(node.title || "Bez naziva"),
                    image: typeof node.image === "string" ? node.image : "",
                    textColor: normalizeZaciniTextColor(node.textColor),
                    overlay: normalizeZaciniOverlay(node.overlay),
                    children: normalizeZaciniNodes(node.children)
                };
            }

            let lines = [];
            if (Array.isArray(node.lines)) {
                lines = node.lines.map(line => String(line)).filter(Boolean);
            } else if (typeof node.lines === "string" && node.lines) {
                lines = [node.lines];
            }

            return {
                id: typeof node.id === "string" && node.id ? node.id : newZaciniId("i"),
                type: "item",
                title: String(node.title || "Bez naziva"),
                lines,
                image: typeof node.image === "string" ? node.image : "",
                textColor: normalizeZaciniTextColor(node.textColor),
                overlay: normalizeZaciniOverlay(node.overlay),
                tags: normalizeZaciniTags(node.tags)
            };
        });
}

function normalizeZacini(raw) {
    if (!raw || typeof raw !== "object") return null;
    return { nodes: normalizeZaciniNodes(raw.nodes), tags: normalizeZaciniTags(raw.tags) };
}

function getZacini() {
    return store.zacini;
}

function getSaveti() {
    return store.saveti;
}

const treeSaveQueues = { zacini: Promise.resolve(), saveti: Promise.resolve() };

// Svi ID-jevi slika u stablu (začini ili saveti).
function zaciniImageIds(nodes) {
    const ids = new Set();
    if (!Array.isArray(nodes)) return ids;

    nodes.forEach(node => {
        if (!node) return;
        if (isDriveId(node.image)) ids.add(node.image);
        if (Array.isArray(node.children)) {
            zaciniImageIds(node.children).forEach(id => ids.add(id));
        }
    });

    return ids;
}

// Slike koje više nisu u stablu (zamenjene ili uklonjene) idu u korpu na Drive-u.
// Zove se samo posle uspešnog čuvanja, da stara slika ne nestane ako čuvanje pukne.
async function trashUnusedZaciniImages(beforeTree, afterTree) {
    const kept = zaciniImageIds(afterTree?.nodes);

    for (const fileId of zaciniImageIds(beforeTree?.nodes)) {
        if (kept.has(fileId)) continue;
        try {
            await trashDriveFile(fileId);
        } catch (error) {
            console.error("Stara slika začina nije obrisana:", error);
        }
    }
}

// Čuvanja idu jedno za drugo, da se ne sudare sa čuvanjem recepta.
// Isto važi za začine i za savete (svaki ima svoj red).
function saveTreeData(key, value) {
    if (GUEST_MODE) {
        return Promise.reject(new Error("Ovaj link je samo za gledanje."));
    }

    const previous = store[key];
    const next = normalizeZacini(value) || { nodes: [] };
    store[key] = next;
    treeSaveQueues[key] = treeSaveQueues[key].catch(() => {}).then(async () => {
        await persistStore();
        await trashUnusedZaciniImages(previous, next);
    });
    return treeSaveQueues[key];
}

function saveZacini(zacini) {
    return saveTreeData("zacini", zacini);
}

function saveSaveti(saveti) {
    return saveTreeData("saveti", saveti);
}

// Početni sadržaj neke strane (koristi se samo kad na Drive-u još nema podataka).
async function loadTreeSeed(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    return normalizeZacini(await response.json());
}

function loadZaciniSeed() {
    return loadTreeSeed("data/zacini.json");
}

function loadSavetiSeed() {
    return loadTreeSeed("data/saveti.json");
}

// Izmena postojećeg recepta
async function updateRecipe(recipe) {
    const index = store.recipes.findIndex(item => Number(item.id) === Number(recipe.id));

    if (index === -1) {
        throw new Error("Recept ne postoji.");
    }

    const previous = store.recipes[index];
    store.recipes[index] = { ...recipe };
    await persistStore();

    // Slike i video koje recept više ne koristi (uklonjene u formi ili zamenjene)
    // idu u korpu na Drive-u.
    const keptIds = mediaIdsOfRecipe(recipe);

    for (const fileId of mediaIdsOfRecipe(previous)) {
        if (keptIds.has(fileId)) continue;
        try {
            await trashDriveFile(fileId);
        } catch (error) {
            console.error("Stari medij nije obrisan:", error);
        }
    }
}

// Brisanje recepta. Zajedno sa receptom brišu se i njegove slike i video.
async function deleteRecipe(id) {
    const recipe = store.recipes.find(item => Number(item.id) === Number(id));
    store.recipes = store.recipes.filter(recipe => Number(recipe.id) !== Number(id));
    await persistStore();

    if (recipe) {
        for (const fileId of mediaIdsOfRecipe(recipe)) {
            try {
                await trashDriveFile(fileId);
            } catch (error) {
                console.error("Medij nije obrisan:", error);
            }
        }
    }

    return true;
}

// ==========================================
// MEDIJI
// ==========================================

// Slanje slike ili videa u folder "Moj kuvar" na Drive-u.
// Vraća { url, name, type }, gde je url ID fajla na Drive-u.
async function uploadMedia(file) {
    const folder = await ensureFolder();
    const safeName = (file.name || "fajl").replace(/[\\/:*?"<>|]/g, "_");

    const response = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name`, {
        method: "POST",
        body: multipartBody({ name: safeName, parents: [folder] }, file)
    });

    if (!response.ok) {
        throw new Error(`Slanje fajla nije uspelo (${response.status}).`);
    }

    const created = await response.json();
    return { url: created.id, name: created.name, type: file.type || "" };
}

// ID fajla na Drive-u nije link i nije ugrađeni podatak.
function isDriveId(reference) {
    return typeof reference === "string" && reference.length > 10 &&
        !/^(https?:|blob:|data:|media\/)/.test(reference);
}

// Slika ili video koji stoji u samom kuvar.json (base64), a nije fajl na Drive-u.
function isInlineData(reference) {
    return typeof reference === "string" && reference.startsWith("data:");
}

// Adresa slike ili videa iz zapisa (stari zapisi koriste druga imena polja).
function mediaRefOf(media) {
    if (!media) return "";
    if (typeof media === "string") return media;
    return media.url || media.dataUrl || media.fileId || media.src || media.id || "";
}

// Svi ID-jevi slika i videa koji pripadaju receptu.
function mediaIdsOfRecipe(recipe) {
    const ids = new Set();

    (recipe.photos || []).forEach(photo => {
        const ref = mediaRefOf(photo);
        if (isDriveId(ref)) ids.add(ref);
    });

    const videoRef = mediaRefOf(recipe.video?.file);
    if (isDriveId(videoRef)) ids.add(videoRef);

    return ids;
}

// Koliko slika i videa još stoji u kuvar.json umesto na Drive-u.
function countInlineMedia() {
    let count = 0;

    store.recipes.forEach(recipe => {
        (recipe.photos || []).forEach(photo => {
            if (isInlineData(mediaRefOf(photo))) count++;
        });
        if (isInlineData(mediaRefOf(recipe.video?.file))) count++;
    });

    return count;
}

function dataUrlInfo(dataUrl) {
    const match = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(dataUrl);
    if (!match) return null;

    const mime = match[1] || "application/octet-stream";

    if (!match[2]) {
        return { blob: new Blob([decodeURIComponent(match[3])], { type: mime }), mime };
    }

    const binary = atob(match[3]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    return { blob: new Blob([bytes], { type: mime }), mime };
}

function mediaExtension(mime, fallback) {
    const ext = (mime.split("/")[1] || "").split(";")[0].toLowerCase().replace("jpeg", "jpg");
    return ext || fallback;
}

// Stariji zapisi drže slike i video u samom kuvar.json (base64).
// Prebacujemo ih na Drive i u zapisu ostavljamo samo ID fajla.
// Vraća { moved, failed }.
async function migrateInlineMedia() {
    let moved = 0;
    let failed = 0;

    for (const recipe of store.recipes) {
        if (Array.isArray(recipe.photos)) {
            const photos = [];

            for (const photo of recipe.photos) {
                const ref = mediaRefOf(photo);

                if (!isInlineData(ref)) {
                    // Uklanjamo staru kopiju base64 ako pored nje postoji fajl na Drive-u.
                    if (photo && typeof photo === "object" && photo.dataUrl) {
                        const copy = { ...photo };
                        delete copy.dataUrl;
                        photos.push(copy);
                    } else {
                        photos.push(photo);
                    }
                    continue;
                }

                try {
                    const info = dataUrlInfo(ref);
                    if (!info) throw new Error("Neispravan zapis slike.");

                    const name = (photo && typeof photo === "object" && photo.name) ||
                        `slika-${Date.now()}-${Math.random().toString(16).slice(2, 8)}.${mediaExtension(info.mime, "png")}`;
                    const uploaded = await uploadMedia(new File([info.blob], name, { type: info.mime }));

                    photos.push({ name: uploaded.name, type: uploaded.type, url: uploaded.url });
                    moved++;
                } catch (error) {
                    console.error("Slika nije premeštena na Drive:", error);
                    failed++;
                    photos.push(photo);
                }
            }

            recipe.photos = photos;
        }

        const videoFile = recipe.video?.file;
        const videoRef = mediaRefOf(videoFile);

        if (isInlineData(videoRef)) {
            try {
                const info = dataUrlInfo(videoRef);
                if (!info) throw new Error("Neispravan zapis videa.");

                const name = (videoFile && typeof videoFile === "object" && videoFile.name) ||
                    `video-${Date.now()}-${Math.random().toString(16).slice(2, 8)}.${mediaExtension(info.mime, "mp4")}`;
                const uploaded = await uploadMedia(new File([info.blob], name, { type: info.mime }));

                recipe.video = {
                    ...recipe.video,
                    file: { name: uploaded.name, type: uploaded.type, url: uploaded.url }
                };
                moved++;
            } catch (error) {
                console.error("Video nije premešten na Drive:", error);
                failed++;
            }
        } else if (videoFile && typeof videoFile === "object" && videoFile.dataUrl) {
            const copy = { ...videoFile };
            delete copy.dataUrl;
            recipe.video = { ...recipe.video, file: copy };
        }
    }

    if (moved) await persistStore();

    return { moved, failed };
}

// Fajl odlazi u korpu na Drive-u i može da se vrati.
async function trashDriveFile(id) {
    const response = await driveFetch(`${DRIVE_FILES_API}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trashed: true })
    });

    if (!response.ok && response.status !== 404) {
        throw new Error(`Brisanje fajla nije uspelo (${response.status}).`);
    }

    const cached = mediaUrlCache.get(id);
    if (cached) {
        URL.revokeObjectURL(cached);
        mediaUrlCache.delete(id);
    }

    mediaIndex.delete(id);
}

async function trashDriveFiles(ids) {
    let removed = 0;

    for (const id of ids) {
        try {
            await trashDriveFile(id);
            removed++;
        } catch (error) {
            console.error("Fajl nije obrisan:", error);
        }
    }

    return removed;
}

// Svi fajlovi u folderu "Moj kuvar" (bez kuvar.json).
async function listFolderMediaFiles() {
    // Ako je spisak već učitan za sličice, ne tražimo ga ponovo.
    if (mediaIndex.size > 0) {
        const files = [];
        mediaIndex.forEach(file => {
            if (file.id === dataFileId) return;
            files.push({ id: file.id, name: file.name || "" });
        });
        return files;
    }

    const folder = await ensureFolder();
    const files = [];
    let pageToken = "";

    do {
        const params = new URLSearchParams({
            q: `'${folder}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`,
            fields: "nextPageToken, files(id,name,thumbnailLink)",
            pageSize: "1000"
        });
        if (pageToken) params.set("pageToken", pageToken);

        const response = await driveFetch(`${DRIVE_FILES_API}?${params}`);

        if (!response.ok) {
            throw new Error(`Spisak fajlova nije učitan (${response.status}).`);
        }

        const data = await response.json();

        (data.files || []).forEach(file => {
            mediaIndex.set(file.id, file);
            if (file.id === dataFileId) return;
            files.push(file);
        });

        pageToken = data.nextPageToken || "";
    } while (pageToken);

    return files;
}

// Fajlovi u folderu "Moj kuvar" koje ne koristi nijedan recept
// (na primer duple slike od višestrukog uvoza).
// Poklapanje ide samo po ID-ju fajla, jer isto ime može imati više fajlova.
// Vraća { files, total, usedCount, inlineCount }.
async function getUnusedMediaFiles() {
    const usedIds = new Set();
    const inlineCount = countInlineMedia();

    store.recipes.forEach(recipe => {
        mediaIdsOfRecipe(recipe).forEach(id => usedIds.add(id));
    });

    // Slike začina i saveta su takođe u upotrebi.
    [store.zacini, store.saveti].forEach(tree => {
        zaciniImageIds(tree?.nodes).forEach(id => usedIds.add(id));
    });

    const files = await listFolderMediaFiles();
    const unused = files.filter(file => !usedIds.has(file.id));

    return {
        files: unused,
        total: files.length,
        usedCount: files.length - unused.length,
        inlineCount
    };
}

// Kada se slike obrišu ručno na Drive-u, recepti pokazuju na fajlove kojih više nema.
// Takve slike i video uklanjamo iz zapisa. Vraća broj uklonjenih stavki.
async function pruneMissingMedia() {
    const existing = new Set((await listFolderMediaFiles()).map(file => file.id));
    let removed = 0;
    let changed = false;

    store.recipes.forEach(recipe => {
        if (Array.isArray(recipe.photos)) {
            const photos = recipe.photos.filter(photo => {
                const ref = mediaRefOf(photo);
                if (!isDriveId(ref) || existing.has(ref)) return true;
                removed++;
                changed = true;
                return false;
            });

            if (photos.length !== recipe.photos.length) {
                recipe.photos = photos;

                if (!photos.length) {
                    recipe.mainPhotoIndex = null;
                } else if (!(recipe.mainPhotoIndex < photos.length)) {
                    recipe.mainPhotoIndex = 0;
                }
            }
        }

        const videoRef = mediaRefOf(recipe.video?.file);

        if (isDriveId(videoRef) && !existing.has(videoRef)) {
            recipe.video = { ...recipe.video, file: null };
            removed++;
            changed = true;
        }
    });

    if (changed) await persistStore();

    return removed;
}

// Pretvara ID fajla sa Drive-a u URL koji pregledač može da prikaže.
async function resolveMediaUrl(reference) {
    if (!reference) return "";

    // Stari zapisi i spoljni linkovi ostaju kakvi jesu.
    if (/^(https?:|blob:|data:|media\/)/.test(reference)) return reference;

    if (mediaUrlCache.has(reference)) return mediaUrlCache.get(reference);

    const response = await driveFetch(`${DRIVE_FILES_API}/${reference}?alt=media`);

    if (!response.ok) {
        throw new Error(`Medij nije dostupan (${response.status}).`);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    mediaUrlCache.set(reference, url);
    return url;
}

// Postavlja izvor slike ili videa bez čekanja.
function setMediaSrc(element, reference) {
    element.decoding = "async";

    resolveMediaUrl(reference)
        .then(url => {
            if (url) element.src = url;
        })
        .catch(error => console.error("Medij se ne može prikazati:", error));
}

// ==========================================
// MALE SLIČICE ZA KARTICE
// ==========================================

// Učitava spisak fajlova sa malim sličicama. Jedan upit za ceo folder.
async function loadMediaIndex() {
    const folder = await ensureFolder();
    let pageToken = "";

    do {
        const params = new URLSearchParams({
            q: `'${folder}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`,
            fields: "nextPageToken, files(id,name,thumbnailLink)",
            pageSize: "1000"
        });
        if (pageToken) params.set("pageToken", pageToken);

        const response = await driveFetch(`${DRIVE_FILES_API}?${params}`);

        if (!response.ok) {
            throw new Error(`Spisak sličica nije učitan (${response.status}).`);
        }

        const data = await response.json();
        (data.files || []).forEach(file => mediaIndex.set(file.id, file));

        pageToken = data.nextPageToken || "";
    } while (pageToken);

    return mediaIndex;
}

// Učitava spisak samo jednom. Ako ne uspe, sledeći poziv pokušava ponovo.
function ensureMediaIndex() {
    if (!mediaIndexPromise) {
        mediaIndexPromise = loadMediaIndex().catch(error => {
            console.error("Sličice nisu učitane:", error);
            mediaIndexPromise = null;
            return null;
        });
    }

    return mediaIndexPromise;
}

// Mala slika sa Drive-a (do 480 piksela). Prazno ako sličice nema.
function thumbnailUrlOf(reference) {
    if (!isDriveId(reference)) return "";

    const link = mediaIndex.get(reference)?.thumbnailLink;
    if (!link) return "";

    // Drive daje sličicu oko 220 piksela; tražimo veću, da ne bude mutna.
    return link.replace(/=s\d+(-c)?$/, "=s480").replace(/=w\d+-h\d+$/, "=w480");
}

// Za veliki prikaz: odmah se vidi mala sličica, a cela slika dolazi posle.
function setProgressiveImageSrc(element, reference) {
    if (!reference) return;

    const small = thumbnailUrlOf(reference);
    if (small) element.src = small;

    setMediaSrc(element, reference);
}

// Za kartice: prvo mala sličica, tek ako je nema ide cela slika sa Drive-a.
function setCardImageSrc(element, reference) {
    if (!reference) return;

    element.loading = "lazy";
    element.decoding = "async";

    if (!isDriveId(reference)) {
        setMediaSrc(element, reference);
        return;
    }

    const small = thumbnailUrlOf(reference);
    if (small) {
        element.src = small;
        return;
    }

    ensureMediaIndex().then(() => {
        const url = thumbnailUrlOf(reference);
        if (url) element.src = url;
        else setMediaSrc(element, reference);
    });
}
