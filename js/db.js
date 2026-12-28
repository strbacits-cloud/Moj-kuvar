// Podaci se čuvaju u fajlu data/kuvar.json, a mediji u folderu media/.
// Fajlove upisuje mali server iz server.js.

const API_DATA = "api/data";
const API_MEDIA = "api/media";

let store = { meta: null, recipes: [] };

// Učitavanje podataka sa servera
async function openDatabase() {
    const response = await fetch(API_DATA, { cache: "no-store" });

    if (!response.ok) {
        throw new Error(`Server ne odgovara (${response.status}).`);
    }

    const data = await response.json();

    store = {
        meta: data.meta && typeof data.meta === "object" ? data.meta : null,
        recipes: Array.isArray(data.recipes) ? data.recipes : []
    };

    return store;
}

// Upis svih podataka u data/kuvar.json
async function persistStore() {
    const response = await fetch(API_DATA, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(store)
    });

    if (!response.ok) {
        throw new Error(`Čuvanje nije uspelo (${response.status}).`);
    }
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

// Izmena postojećeg recepta
async function updateRecipe(recipe) {
    const index = store.recipes.findIndex(item => Number(item.id) === Number(recipe.id));

    if (index === -1) {
        throw new Error("Recept ne postoji.");
    }

    store.recipes[index] = { ...recipe };
    await persistStore();
}

// Brisanje recepta
async function deleteRecipe(id) {
    store.recipes = store.recipes.filter(recipe => Number(recipe.id) !== Number(id));
    await persistStore();
    return true;
}

// Slanje slike ili videa u folder media/
async function uploadMedia(file) {
    const response = await fetch(API_MEDIA, {
        method: "POST",
        headers: {
            "Content-Type": file.type || "application/octet-stream",
            "X-File-Name": encodeURIComponent(file.name || "fajl")
        },
        body: file
    });

    if (!response.ok) {
        throw new Error(`Slanje fajla nije uspelo (${response.status}).`);
    }

    return await response.json();
}
