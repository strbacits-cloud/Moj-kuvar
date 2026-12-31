document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // 1. HTML ELEMENTI
    // ==========================================

    const homePage = document.getElementById("homePage");
    const recipeEditor = document.getElementById("recipeEditor");
    const recipeDetails = document.createElement("section");

    const addRecipeButton = document.getElementById("addRecipe");
    const cancelButton = document.getElementById("cancelRecipe");
    const recipeForm = document.getElementById("recipeForm");

    const editorTitle = recipeEditor.querySelector(".editor-header h2");
    const editorFavoriteToggle = document.getElementById("editorFavoriteToggle");
    const editorRatingScale = document.getElementById("editorRatingScale");
    const editorMainIngredientsContainer = document.getElementById("editorMainIngredients");
    const editorCustomTagsContainer = document.getElementById("editorCustomTags");

    const ingredientsTextInput = document.getElementById("recipeIngredientsText");
    const formatIngredientsButton = document.getElementById("formatIngredients");
    const openNamirniceButton = document.getElementById("openNamirnice");
    const unknownIngModal = document.getElementById("unknownIngModal");
    const unknownIngList = document.getElementById("unknownIngList");
    const unknownIngApply = document.getElementById("unknownIngApply");
    const namirniceModal = document.getElementById("namirniceModal");
    const namirniceTextInput = document.getElementById("namirniceText");
    const namirniceSaveButton = document.getElementById("namirniceSave");

    const photoInput = document.getElementById("recipePhotos");
    const photoPreview = document.getElementById("photoPreview");

    const recipeList = document.getElementById("recipeList");
    const emptyMessage = document.getElementById("emptyMessage");
    const searchInput = document.getElementById("searchInput");
    const sortSelect = document.getElementById("sortSelect");
    const recipeCountSummary = document.getElementById("recipeCountSummary");
    const resultsSummary = document.getElementById("resultsSummary");
    const favoritesFilterButton = document.getElementById("toggleFavorites");
    const themeToggleButton = document.getElementById("themeToggle");

    const tagFiltersContainer = document.getElementById("tagFilters");
    const categoryFiltersContainer = document.getElementById("categoryFilters");
    const ingredientFiltersContainer = document.getElementById("ingredientFilters");
    const clearFiltersButton = document.getElementById("clearFilters");

    // Mobilni panel sa filterima
    const openFiltersButton = document.getElementById("openFilters");
    const closeFiltersButton = document.getElementById("closeFilters");
    const filterBackdrop = document.getElementById("filterBackdrop");
    const filterPanel = document.getElementById("filterPanel");

    const exportBackupButton = document.getElementById("exportBackup");
    const importBackupButton = document.getElementById("importBackup");
    const importBackupFileInput = document.getElementById("importBackupFile");

    const recipeName = document.getElementById("recipeName");
    const recipeCategory = document.getElementById("recipeCategory");
    const recipeDescription = document.getElementById("recipeDescription");
    const recipeServings = document.getElementById("recipeServings");
    const recipeTime = document.getElementById("recipeTime");
    const recipePreparation = document.getElementById("recipePreparation");
    const recipeSource = document.getElementById("recipeSource");
    const recipeSourceNote = document.getElementById("recipeSourceNote");
    const recipeVideoLink = document.getElementById("recipeVideoLink");
    const recipeVideoFile = document.getElementById("recipeVideoFile");
    const videoPreview = document.getElementById("videoPreview");
    const recipeNotes = document.getElementById("recipeNotes");

    // Gost režim (?gost=1): samo gledanje. Dugmad za izmenu se skrivaju.
    const guestMode = typeof isGuestMode === "function" && isGuestMode();
    if (guestMode) document.body.classList.add("guest-mode");

    // ==========================================
    // 4c. OMILJENO
    // ==========================================
    // Polje "favorite" menja samo vlasnik (puna dozvola).
    // Gost vidi zvezdicu, ali ne može da je klikne.

    function isRecipeFavorite(recipe) {
        return Boolean(recipe?.favorite);
    }

    // ==========================================
    // 2. PROVERA HTML ELEMENATA
    // ==========================================

    const requiredElements = [
        homePage,
        recipeEditor,
        addRecipeButton,
        cancelButton,
        recipeForm,
        editorTitle,
        editorFavoriteToggle,
        editorRatingScale,
        editorMainIngredientsContainer,
        editorCustomTagsContainer,
        ingredientsTextInput,
        formatIngredientsButton,
        openNamirniceButton,
        unknownIngModal,
        unknownIngList,
        unknownIngApply,
        namirniceModal,
        namirniceTextInput,
        namirniceSaveButton,
        photoInput,
        photoPreview,
        recipeList,
        emptyMessage,
        tagFiltersContainer,
        categoryFiltersContainer,
        ingredientFiltersContainer,
        recipeName,
        recipeCategory,
        recipeDescription,
        recipeServings,
        recipeTime,
        recipePreparation,
        recipeSource,
        recipeSourceNote,
        recipeVideoLink,
        recipeVideoFile,
        videoPreview,
        recipeNotes
    ];

    // ==========================================
    // 2b. PORUKE I POTVRDA (umesto alert i confirm)
    // ==========================================

    const toastStack = document.createElement("div");
    toastStack.className = "toast-stack";
    toastStack.setAttribute("aria-live", "polite");
    document.body.appendChild(toastStack);

    function showToast(message, type = "info") {
        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toastStack.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add("is-visible"));
        setTimeout(() => {
            toast.classList.remove("is-visible");
            setTimeout(() => toast.remove(), 220);
        }, type === "error" ? 5000 : 3000);
    }

    const confirmModal = document.createElement("div");
    confirmModal.className = "confirm-modal";
    confirmModal.hidden = true;
    confirmModal.innerHTML = `
        <div class="confirm-backdrop"></div>
        <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirmMessage">
            <p class="confirm-message" id="confirmMessage"></p>
            <div class="confirm-actions">
                <button type="button" class="confirm-cancel">Otkaži</button>
                <button type="button" class="confirm-ok delete-recipe-button">Obriši</button>
            </div>
        </div>
    `;
    document.body.appendChild(confirmModal);

    const confirmMessageEl = confirmModal.querySelector(".confirm-message");
    const confirmOkBtn = confirmModal.querySelector(".confirm-ok");
    const confirmCancelBtn = confirmModal.querySelector(".confirm-cancel");
    const confirmBackdrop = confirmModal.querySelector(".confirm-backdrop");

    let confirmResolver = null;

    function showConfirm(message, okText = "Obriši") {
        confirmMessageEl.textContent = message;
        confirmOkBtn.textContent = okText;
        confirmModal.hidden = false;
        document.body.style.overflow = "hidden";
        confirmCancelBtn.focus();
        return new Promise(resolve => {
            confirmResolver = resolve;
        });
    }

    function closeConfirm(result) {
        confirmModal.hidden = true;
        document.body.style.overflow = "";
        if (confirmResolver) {
            const resolve = confirmResolver;
            confirmResolver = null;
            resolve(result);
        }
    }

    confirmOkBtn.addEventListener("click", () => closeConfirm(true));
    confirmCancelBtn.addEventListener("click", () => closeConfirm(false));
    confirmBackdrop.addEventListener("click", () => closeConfirm(false));

    if (requiredElements.some(element => !element)) {
        console.error("Nedostaje jedan ili više HTML elemenata.");
        showToast("Greška: Proveri HTML strukturu aplikacije.", "error");
        return;
    }

    // ==========================================
    // 3. METAPODACI (OZNAKE, KATEGORIJE, NAMIRNICE)
    // ==========================================

    const META_STORAGE_KEY = "mojKuvarMeta_v1";

    const DEFAULT_META = {
        tags: ["Spremano", "Posno"],
        categories: [
            "Glavna jela",
            "Testenine",
            "Supe i čorbe",
            "Deserti",
            "Sosovi",
            "Roštilj",
            "Peciva",
            "Salate",
            "Doručak / sendviči",
            "Zimnica / turšija",
            "Pića / osveženje",
            "Ostalo"
        ],
        ingredients: [
            "Svinjetina",
            "Junetina",
            "Teletina",
            "Piletina",
            "Riba",
            "Krompir",
            "Testenina",
            "Povrće",
            "Sir",
            "Mahunarke"
        ]
    };

    function normalizeMeta(parsed) {
        if (!parsed || typeof parsed !== "object") return structuredClone(DEFAULT_META);
        return {
            tags: Array.isArray(parsed.tags) ? parsed.tags : [...DEFAULT_META.tags],
            categories: Array.isArray(parsed.categories) ? parsed.categories : [...DEFAULT_META.categories],
            ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [...DEFAULT_META.ingredients]
        };
    }

    function readMetaFromBrowser() {
        try {
            const raw = localStorage.getItem(META_STORAGE_KEY);
            if (!raw) return null;
            return normalizeMeta(JSON.parse(raw));
        } catch {
            return null;
        }
    }

    let metaState = readMetaFromBrowser() || structuredClone(DEFAULT_META);

    function storeMetaInBrowser() {
        localStorage.setItem(META_STORAGE_KEY, JSON.stringify(metaState));
    }

    function saveMeta() {
        storeMetaInBrowser();

        // Iste oznake, kategorije i namirnice idu i na Drive, da ih vidi i gost.
        if (!guestMode) {
            saveMetaToStore(metaState).catch(error => {
                console.error("Oznake nisu sačuvane na Drive-u:", error);
                showToast("Oznake nisu sačuvane na Drive-u. Osveži stranu (Ctrl + F5).", "error");
            });
        }
    }

    // ==========================================
    // 4. STANJE APLIKACIJE
    // ==========================================

    let selectedPhotos = [];
    let mainPhotoIndex = 0;

    let editingRecipeId = null;
    let editingCreatedAt = null;
    let editingFavorite = false;
    let editingRating = null;
    let existingVideoFile = null;
    let videoRemoved = false;

    let selectedCategories = new Set();
    let selectedIngredientFilters = new Set();
    let selectedTagFilters = new Set();
    let onlyFavorites = false;
    let searchQuery = "";
    let sortMode = "newest";

    let cachedRecipes = [];

    const cardObjectUrls = new Set();
    const detailObjectUrls = new Set();
    const previewObjectUrls = new Set();
    const videoObjectUrls = new Set();

    function createManagedURL(blob, collection) {
        const url = URL.createObjectURL(blob);
        collection.add(url);
        return url;
    }

    function revokeURLs(collection) {
        collection.forEach(url => URL.revokeObjectURL(url));
        collection.clear();
    }

    // ==========================================
    // 4b. MODAL ZA UREĐIVANJE METAPODATAKA
    // ==========================================

    const metaModal = document.createElement("div");
    metaModal.className = "meta-modal";
    metaModal.hidden = true;
    metaModal.innerHTML = `
        <div class="meta-modal-backdrop"></div>
        <div class="meta-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="metaModalTitle">
            <div class="meta-modal-top">
                <h3 id="metaModalTitle">Uredi</h3>
                <button type="button" class="gallery-close-btn meta-close-btn" aria-label="Zatvori">✕</button>
            </div>
            <div class="meta-add-row">
                <input type="text" id="metaNewInput" placeholder="Dodaj novu stavku...">
                <button type="button" id="metaAddBtn">+ Dodaj</button>
            </div>
            <div class="meta-list" id="metaList"></div>
            <div class="meta-modal-footer">
                <button type="button" id="metaCancelBtn" class="meta-cancel-btn">Otkaži</button>
                <button type="button" id="metaDoneBtn">Gotovo</button>
            </div>
        </div>
    `;
    document.body.appendChild(metaModal);

    const metaModalTitle = metaModal.querySelector("#metaModalTitle");
    const metaNewInput = metaModal.querySelector("#metaNewInput");
    const metaAddBtn = metaModal.querySelector("#metaAddBtn");
    const metaListEl = metaModal.querySelector("#metaList");
    const metaCancelBtn = metaModal.querySelector("#metaCancelBtn");
    const metaDoneBtn = metaModal.querySelector("#metaDoneBtn");
    const metaCloseBtn = metaModal.querySelector(".meta-close-btn");
    const metaBackdrop = metaModal.querySelector(".meta-modal-backdrop");

    let activeMetaKey = null;
    let draftMetaItems = [];
    let pendingRenames = [];

    const META_LABELS = {
        tags: "Oznake",
        categories: "Kategorije",
        ingredients: "Glavne namirnice"
    };

    async function applyRenamesInRecipes(key, renames) {
        if (!renames.length) return;
        const recipes = await getAllRecipes();
        for (const recipe of recipes) {
            let changed = false;
            const updated = { ...recipe };

            for (const { oldName, newName } of renames) {
                if (oldName === newName) continue;

                if (key === "categories" && updated.category === oldName) {
                    updated.category = newName;
                    changed = true;
                }
                if (key === "ingredients" && Array.isArray(updated.mainIngredients)) {
                    const nextMains = updated.mainIngredients.map(item =>
                        item === oldName ? newName : item
                    );
                    if (JSON.stringify(nextMains) !== JSON.stringify(updated.mainIngredients)) {
                        updated.mainIngredients = nextMains;
                        changed = true;
                    }
                }
                if (key === "tags") {
                    const tags = Array.isArray(updated.tags) ? [...updated.tags] : [];
                    if (oldName === "Spremano" && updated.prepared && !tags.includes(newName)) {
                        tags.push(newName);
                        changed = true;
                    }
                    if (oldName === "Posno" && updated.lenten && !tags.includes(newName)) {
                        tags.push(newName);
                        changed = true;
                    }
                    if (tags.includes(oldName)) {
                        updated.tags = tags.map(t => (t === oldName ? newName : t));
                        changed = true;
                    }
                }
            }

            if (changed) {
                await updateRecipe(updated);
            }
        }
    }

    function renderMetaModalList() {
        metaListEl.innerHTML = "";

        draftMetaItems.forEach((item, index) => {
            const row = document.createElement("div");
            row.className = "meta-item-row";

            const sortGroup = document.createElement("div");
            sortGroup.className = "meta-sort-group";

            const upBtn = document.createElement("button");
            upBtn.type = "button";
            upBtn.className = "meta-move-btn";
            upBtn.textContent = "▲";
            upBtn.title = "Pomeri gore";
            upBtn.setAttribute("aria-label", `Pomeri ${item} gore`);
            upBtn.disabled = index === 0;
            upBtn.addEventListener("click", () => {
                if (index === 0) return;
                [draftMetaItems[index - 1], draftMetaItems[index]] = [
                    draftMetaItems[index],
                    draftMetaItems[index - 1]
                ];
                renderMetaModalList();
            });

            const downBtn = document.createElement("button");
            downBtn.type = "button";
            downBtn.className = "meta-move-btn";
            downBtn.textContent = "▼";
            downBtn.title = "Pomeri dole";
            downBtn.setAttribute("aria-label", `Pomeri ${item} dole`);
            downBtn.disabled = index === draftMetaItems.length - 1;
            downBtn.addEventListener("click", () => {
                if (index === draftMetaItems.length - 1) return;
                [draftMetaItems[index], draftMetaItems[index + 1]] = [
                    draftMetaItems[index + 1],
                    draftMetaItems[index]
                ];
                renderMetaModalList();
            });

            sortGroup.appendChild(upBtn);
            sortGroup.appendChild(downBtn);

            const input = document.createElement("input");
            input.type = "text";
            input.className = "meta-item-input";
            input.value = item;

            const saveBtn = document.createElement("button");
            saveBtn.type = "button";
            saveBtn.className = "meta-item-btn";
            saveBtn.textContent = "Sačuvaj";
            saveBtn.addEventListener("click", () => {
                const trimmed = input.value.trim();
                if (!trimmed) return;
                const oldVal = draftMetaItems[index];
                if (trimmed === oldVal) return;
                if (
                    draftMetaItems.some(
                        (v, i) => i !== index && v.toLowerCase() === trimmed.toLowerCase()
                    )
                ) {
                    showToast("Ova stavka već postoji.", "error");
                    return;
                }
                draftMetaItems[index] = trimmed;
                pendingRenames.push({ oldName: oldVal, newName: trimmed });
                renderMetaModalList();
            });

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "meta-item-btn delete-recipe-button";
            delBtn.textContent = "Obriši";
            delBtn.addEventListener("click", async () => {
                if (!(await showConfirm(`Obrisati "${item}"?`))) return;
                draftMetaItems.splice(index, 1);
                renderMetaModalList();
            });

            row.appendChild(sortGroup);
            row.appendChild(input);
            row.appendChild(saveBtn);
            row.appendChild(delBtn);
            metaListEl.appendChild(row);
        });
    }

    function openMetaModal(key) {
        activeMetaKey = key;
        draftMetaItems = [...(metaState[key] || [])];
        pendingRenames = [];
        metaModalTitle.textContent = `Uredi: ${META_LABELS[key] || key}`;
        metaNewInput.value = "";
        renderMetaModalList();
        metaModal.hidden = false;
        metaNewInput.focus();
    }

    function cancelMetaModal() {
        metaModal.hidden = true;
        activeMetaKey = null;
        draftMetaItems = [];
        pendingRenames = [];
    }

    async function commitMetaModal() {
        if (!activeMetaKey) return;
        const key = activeMetaKey;
        const oldSet = new Set(metaState[key] || []);
        const newSet = new Set(draftMetaItems);

        metaState[key] = [...draftMetaItems];
        saveMeta();

        await applyRenamesInRecipes(key, pendingRenames);

        oldSet.forEach(removed => {
            if (!newSet.has(removed)) {
                if (key === "categories") selectedCategories.delete(removed);
                if (key === "ingredients") selectedIngredientFilters.delete(removed);
                if (key === "tags") selectedTagFilters.delete(removed);
            }
        });

        metaModal.hidden = true;
        activeMetaKey = null;
        draftMetaItems = [];
        pendingRenames = [];

        rebuildFilterAndEditorLists();
        await renderRecipes({ refreshDb: true });
    }

    metaAddBtn.addEventListener("click", () => {
        if (!activeMetaKey) return;
        const val = metaNewInput.value.trim();
        if (!val) return;
        if (draftMetaItems.some(v => v.toLowerCase() === val.toLowerCase())) {
            showToast("Ova stavka već postoji.", "error");
            return;
        }
        draftMetaItems.push(val);
        metaNewInput.value = "";
        renderMetaModalList();
    });

    metaNewInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            metaAddBtn.click();
        }
    });

    metaDoneBtn.addEventListener("click", commitMetaModal);
    metaCancelBtn.addEventListener("click", cancelMetaModal);
    metaCloseBtn.addEventListener("click", cancelMetaModal);
    metaBackdrop.addEventListener("click", cancelMetaModal);

    document.querySelectorAll(".edit-meta-btn").forEach(btn => {
        btn.addEventListener("click", () => openMetaModal(btn.dataset.meta));
    });

    // ==========================================
    // 4c. SKLAPANJE KATEGORIJA I NAMIRNICA
    // ==========================================

    const COLLAPSE_STORAGE_KEY = "mojKuvarFilterCollapse_v1";

    function loadCollapseState() {
        try {
            const parsed = JSON.parse(localStorage.getItem(COLLAPSE_STORAGE_KEY) || "{}");
            return {
                categoryFilters: Boolean(parsed.categoryFilters),
                ingredientFilters: Boolean(parsed.ingredientFilters)
            };
        } catch {
            return { categoryFilters: false, ingredientFilters: false };
        }
    }

    const collapseState = loadCollapseState();

    document.querySelectorAll(".collapse-group-btn").forEach(btn => {
        const targetId = btn.dataset.target;
        const panel = document.getElementById(targetId);
        const arrow = btn.querySelector(".collapse-arrow");
        if (!panel) return;

        const applyState = isOpen => {
            panel.hidden = !isOpen;
            btn.setAttribute("aria-expanded", String(isOpen));
            if (arrow) arrow.textContent = isOpen ? "▾" : "▸";
        };

        applyState(Boolean(collapseState[targetId]));

        btn.addEventListener("click", () => {
            const nextOpen = panel.hidden;
            collapseState[targetId] = nextOpen;
            localStorage.setItem(COLLAPSE_STORAGE_KEY, JSON.stringify(collapseState));
            applyState(nextOpen);
        });
    });

    // ==========================================
    // 4d. LIGHTBOX GALERIJA
    // ==========================================

    const galleryModal = document.createElement("div");
    galleryModal.className = "gallery-modal";
    galleryModal.hidden = true;
    galleryModal.innerHTML = `
        <div class="gallery-modal-backdrop"></div>
        <div class="gallery-modal-dialog" role="dialog" aria-modal="true" aria-label="Galerija fotografija">
            <div class="gallery-modal-top">
                <span class="gallery-counter">1 / 1</span>
                <button type="button" class="gallery-close-btn" aria-label="Zatvori galeriju">✕</button>
            </div>
            <div class="gallery-stage">
                <button type="button" class="gallery-nav-btn gallery-prev-btn" aria-label="Prethodna slika">‹</button>
                <img class="gallery-modal-image" alt="Fotografija iz galerije">
                <button type="button" class="gallery-nav-btn gallery-next-btn" aria-label="Sledeća slika">›</button>
            </div>
            <div class="gallery-thumbs"></div>
        </div>
    `;
    document.body.appendChild(galleryModal);

    const galleryCounter = galleryModal.querySelector(".gallery-counter");
    const galleryCloseBtn = galleryModal.querySelector(".gallery-close-btn");
    const galleryPrevBtn = galleryModal.querySelector(".gallery-prev-btn");
    const galleryNextBtn = galleryModal.querySelector(".gallery-next-btn");
    const galleryModalImage = galleryModal.querySelector(".gallery-modal-image");
    const galleryThumbs = galleryModal.querySelector(".gallery-thumbs");
    const galleryBackdrop = galleryModal.querySelector(".gallery-modal-backdrop");

    let galleryPhotos = [];
    let galleryIndex = 0;

    function renderGalleryModal() {
        if (!galleryPhotos.length) return;
        const current = galleryPhotos[galleryIndex];
        setProgressiveImageSrc(galleryModalImage, current.url);
        galleryModalImage.alt = current.alt;
        galleryCounter.textContent = `${galleryIndex + 1} / ${galleryPhotos.length}`;

        galleryThumbs.innerHTML = "";
        galleryPhotos.forEach((item, idx) => {
            const thumb = document.createElement("img");
            setCardImageSrc(thumb, item.url);
            thumb.alt = item.alt;
            thumb.className = `gallery-thumb ${idx === galleryIndex ? "is-active" : ""}`;
            thumb.addEventListener("click", () => {
                galleryIndex = idx;
                renderGalleryModal();
            });
            galleryThumbs.appendChild(thumb);
        });
    }

    function openGalleryModal(photos, startIndex = 0) {
        galleryPhotos = photos;
        galleryIndex = Math.max(0, Math.min(startIndex, photos.length - 1));
        renderGalleryModal();
        galleryModal.hidden = false;
        document.body.style.overflow = "hidden";
    }

    function closeGalleryModal() {
        galleryModal.hidden = true;
        galleryModalImage.src = "";
        document.body.style.overflow = "";
    }

    galleryCloseBtn.addEventListener("click", closeGalleryModal);
    galleryBackdrop.addEventListener("click", closeGalleryModal);
    galleryPrevBtn.addEventListener("click", () => {
        if (!galleryPhotos.length) return;
        galleryIndex = (galleryIndex - 1 + galleryPhotos.length) % galleryPhotos.length;
        renderGalleryModal();
    });
    galleryNextBtn.addEventListener("click", () => {
        if (!galleryPhotos.length) return;
        galleryIndex = (galleryIndex + 1) % galleryPhotos.length;
        renderGalleryModal();
    });

    document.addEventListener("keydown", event => {
        if (!confirmModal.hidden && event.key === "Escape") {
            closeConfirm(false);
            return;
        }
        if (!metaModal.hidden && event.key === "Escape") {
            cancelMetaModal();
            return;
        }
        if (galleryModal.hidden) return;
        if (event.key === "Escape") closeGalleryModal();
        if (event.key === "ArrowLeft") galleryPrevBtn.click();
        if (event.key === "ArrowRight") galleryNextBtn.click();
    });

    // ==========================================
    // 5. POMOĆNE FUNKCIJE
    // ==========================================

    // Vraća adresu slike ili videa iz zapisa. Novi zapisi imaju polje "url",
    // a stari bekap je koristio druga imena polja, pa proveravamo i njih.
    function mediaRef(media) {
        if (!media) return "";
        if (typeof media === "string") return media;
        return media.url || media.dataUrl || media.fileId || media.src || media.id || "";
    }

    // Sređuje recept iz starog bekapa u oblik koji sajt koristi.
    function normalizeImportedRecipe(item) {
        const recipe = { ...item };

        if (Array.isArray(recipe.photos)) {
            recipe.photos = recipe.photos.map(photo => ({
                name: typeof photo === "object" && photo ? photo.name || "" : "",
                type: typeof photo === "object" && photo ? photo.type || "" : "",
                url: mediaRef(photo)
            }));
        }

        const videoFile = recipe.video?.file;
        if (videoFile) {
            recipe.video = {
                ...recipe.video,
                file: {
                    name: typeof videoFile === "object" ? videoFile.name || "" : "",
                    type: typeof videoFile === "object" ? videoFile.type || "" : "",
                    url: mediaRef(videoFile)
                }
            };
        }

        return recipe;
    }

    function createTextElement(tag, text, className = "") {
        const element = document.createElement(tag);
        element.textContent = text ?? "";
        if (className) element.className = className;
        return element;
    }

    function formatRatingStars(rating) {
        if (rating == null) return "Nije ocenjeno";
        const clamped = Math.max(0, Math.min(10, Number(rating)));
        return "★".repeat(clamped) + "☆".repeat(10 - clamped);
    }

    function getRecipeTags(recipe) {
        const tags = new Set(Array.isArray(recipe.tags) ? recipe.tags : []);
        if (recipe.prepared) tags.add("Spremano");
        if (recipe.lenten) tags.add("Posno");
        return Array.from(tags);
    }

    function showPage(page) {
        homePage.hidden = page !== "home";
        recipeEditor.hidden = page !== "editor";
        recipeDetails.hidden = page !== "details";
        window.scrollTo(0, 0);
    }

    // ==========================================
    // 5b. ISTORIJA PREGLEDAČA (dugme Nazad)
    // ==========================================

    function pushHistory(state) {
        history.pushState(state, "");
    }

    function replaceHistory(state) {
        history.replaceState(state, "");
    }

    window.addEventListener("popstate", event => {
        const state = event.state || { page: "home" };

        if (state.page === "details" && state.recipeId != null) {
            const recipe = cachedRecipes.find(item => item.id === state.recipeId);
            if (recipe) {
                showRecipeDetails(recipe);
                return;
            }
        }

        if (state.page === "editor") {
            if (state.recipeId != null) {
                const recipe = cachedRecipes.find(item => item.id === state.recipeId);
                if (recipe) {
                    openRecipeForEditing(recipe);
                    return;
                }
            }
            startNewRecipe();
            return;
        }

        renderRecipes({ refreshDb: true }).then(() => showPage("home"));
    });

    // Prazni redovi se čuvaju (jedan prazan red = granica grupe), samo se skraćuju na jedan i brišu na krajevima.
    function getIngredientsLines(recipe) {
        if (typeof recipe.ingredientsText === "string" && recipe.ingredientsText.trim()) {
            const lines = [];
            recipe.ingredientsText.split(/\r?\n/).forEach(raw => {
                const line = raw.trim();
                if (!line) {
                    if (lines.length && lines[lines.length - 1] !== "") lines.push("");
                    return;
                }
                lines.push(line);
            });
            while (lines.length && lines[lines.length - 1] === "") lines.pop();
            return lines;
        }
        if (Array.isArray(recipe.ingredients)) {
            return recipe.ingredients
                .map(ing => {
                    if (typeof ing === "string") return ing.trim();
                    const qty = ing.quantity != null && ing.quantity !== "" ? `${ing.quantity} ` : "";
                    return `${ing.name || ""} – ${qty}${ing.unit || ""}`.trim();
                })
                .filter(Boolean);
        }
        return [];
    }

    // ==========================================
    // 10b. UREĐIVANJE SASTOJAKA (spisak namirnica + grupacije)
    // ==========================================

    const INGREDIENT_UNITS = new Set([
        "g", "gr", "gram", "grama",
        "kg", "kilogram", "kilograma",
        "ml", "dl", "l", "lit", "litar", "litra", "litre", "litara",
        "kom", "komad", "komada",
        "kašika", "kašike", "kašiku",
        "kašičica", "kašičice", "kašičicu",
        "čen", "čena", "glavica", "glavice", "glavicu",
        "šolja", "šolje", "šolju", "šoljica", "šoljice", "šoljicu",
        "kesica", "kesice", "kesicu",
        "pakovanje", "paketa", "paket", "paketić",
        "konzerva", "konzerve", "konzervu",
        "list", "lista", "listova", "prstohvat", "prstohvata",
        "veza", "veze", "vezica", "vezice", "vezicu", "grančica", "grančice",
        "kocka", "kocke", "kockicu",
        "kriška", "kriške", "kriški",
        "čaša", "čaše", "čašu", "čašica", "čašice",
        "flašica", "flašice", "vrećica", "vrećice",
        "kapljica", "kapljice", "žlica", "žlice"
    ]);

    const FREE_QUANTITY_WORDS = [
        "po ukusu", "po želji", "prema ukusu", "po potrebi",
        "koliko treba", "malo", "dosta", "dovoljno", "nešto"
    ];

    const INGREDIENT_NUMBER = "\\d+(?:[.,]\\d+)?(?:\\/\\d+)?(?:[-–]\\d+(?:[.,]\\d+)?)?";

    // Početni spisak namirnica (koristi se dok na Drive-u nema sačuvanog spiska).
    const DEFAULT_NAMIRNICE = [
        { name: "Brašno", units: ["g", "kašika", "šolja"] },
        { name: "Jaje", units: ["kom"] },
        { name: "Mleko", units: ["ml", "dl", "l"] },
        { name: "Voda", units: ["ml", "dl", "l", "čaša"] },
        { name: "So", units: ["g", "kašičica", "prstohvat"] },
        { name: "Šećer", units: ["g", "kašika", "kesica"] },
        { name: "Ulje", units: ["ml", "dl", "kašika"] },
        { name: "Maslac", units: ["g", "kašika"] },
        { name: "Margarin", units: ["g", "kašika"] },
        { name: "Kvasac", units: ["g", "kesica"] },
        { name: "Prah za pecivo", units: ["g", "kesica"] },
        { name: "Soda bikarbona", units: ["g", "kašičica"] },
        { name: "Vanilin šećer", units: ["kom", "kesica"] },
        { name: "Cimet", units: ["kašičica", "prstohvat"] },
        { name: "Crni luk", units: ["kom", "kg", "g"] },
        { name: "Beli luk", units: ["čen", "kom", "veza"] },
        { name: "Šargarepa", units: ["kom", "kg", "g"] },
        { name: "Krompir", units: ["kg", "g", "kom"] },
        { name: "Paradajz", units: ["kom", "kg", "g"] },
        { name: "Paprika", units: ["kom", "kašičica", "g"] },
        { name: "Aleva paprika", units: ["kašičica", "g"] },
        { name: "Biber", units: ["g", "kašičica", "prstohvat"] },
        { name: "Jabuka", units: ["kom", "kg"] },
        { name: "Banana", units: ["kom", "kg"] },
        { name: "Limun", units: ["kom", "kašika"] },
        { name: "Pomorandža", units: ["kom", "kg"] },
        { name: "Piletina", units: ["kg", "g"] },
        { name: "Svinjetina", units: ["kg", "g"] },
        { name: "Junetina", units: ["kg", "g"] },
        { name: "Mleveno meso", units: ["kg", "g"] },
        { name: "Slanina", units: ["g", "kg", "kriška"] },
        { name: "Šunka", units: ["g", "kriška"] },
        { name: "Sir", units: ["g", "kg", "kriška"] },
        { name: "Pavlaka", units: ["ml", "dl", "kašika", "kesica"] },
        { name: "Jogurt", units: ["ml", "dl", "čaša"] },
        { name: "Kiselo mleko", units: ["ml", "dl", "čaša"] },
        { name: "Testenina", units: ["g", "pakovanje"] },
        { name: "Pirinač", units: ["g", "šolja"] },
        { name: "Griz", units: ["g", "kašika"] },
        { name: "Ovsene pahuljice", units: ["g", "kašika", "šolja"] },
        { name: "Med", units: ["g", "kašika"] },
        { name: "Kakao", units: ["g", "kašika"] },
        { name: "Čokolada", units: ["g", "kocka"] },
        { name: "Senf", units: ["kašičica", "kašika"] },
        { name: "Kečap", units: ["ml", "kašika"] },
        { name: "Sirće", units: ["ml", "dl", "kašika"] },
        { name: "Majonez", units: ["g", "kašika"] },
        { name: "Peršun", units: ["veza", "kašika", "grančica"] },
        { name: "Bosiljak", units: ["kašičica", "list"] },
        { name: "Lovorov list", units: ["list", "kom"] },
        { name: "Ruzmarin", units: ["grančica", "kašičica"] },
        { name: "Origano", units: ["kašičica", "prstohvat"] },
        { name: "Vegeta", units: ["kašičica", "g"] },
        { name: "Đumbir", units: ["g", "kašičica"] },
        { name: "Kikiriki puter", units: ["g", "kašika"] }
    ];

    function capitalizeFirst(text) {
        const trimmed = String(text || "").trim();
        return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : "";
    }

    let unitCanonicalMap = null;

    // Vraća zvanični zapis jedinice iz spiska ("kasika" -> "kašika", "G" -> "g").
    function unitCanonical(word) {
        if (!unitCanonicalMap) {
            unitCanonicalMap = new Map();
            INGREDIENT_UNITS.forEach(unit => {
                const key = stripDiacriticsLower(unit);
                if (!unitCanonicalMap.has(key)) unitCanonicalMap.set(key, unit);
            });
        }
        return unitCanonicalMap.get(stripDiacriticsLower(word)) || "";
    }

    function normalizeUnitWord(word) {
        const clean = String(word || "").trim().toLowerCase().replace(/\.+$/, "");
        if (!clean) return "";
        if (clean === "gr") return "g";
        return unitCanonical(clean) || clean;
    }

    function isIngredientUnit(word) {
        return INGREDIENT_UNITS.has(normalizeUnitWord(word));
    }

    // Vraća broj i eventualnu jedinicu spojenu s brojem ("400g" -> 400, g).
    function parseIngredientNumber(token) {
        const pure = new RegExp("^" + INGREDIENT_NUMBER + "$");
        if (pure.test(token)) return { number: token, attachedUnit: null };
        const attached = new RegExp("^(" + INGREDIENT_NUMBER + ")([A-Za-zŠĐČĆŽšđčćž.]+)$");
        const match = token.match(attached);
        if (match) return { number: match[1], attachedUnit: match[2] };
        return null;
    }

    // Mala slova bez kvačica: "Šećer" -> "secer".
    function stripDiacriticsLower(text) {
        return String(text || "").toLowerCase()
            .replace(/š/g, "s")
            .replace(/đ/g, "d")
            .replace(/[čć]/g, "c")
            .replace(/ž/g, "z");
    }

    // Koren reči bez nastavka: "brašno"/"brašna" -> "brasn", "jaje"/"jaja" -> "jaj".
    function wordStem(word) {
        let stem = stripDiacriticsLower(word).replace(/[^a-z0-9]/g, "");
        while (stem.length > 3 && /[aeiou]$/.test(stem)) stem = stem.slice(0, -1);
        return stem;
    }

    function wordsMatch(lineWord, nameWord) {
        const a = wordStem(lineWord);
        const b = wordStem(nameWord);
        if (!a || !b) return false;
        if (a === b) return true;
        // Kratki nastavci: "crni" -> "crn" se poklapa sa "crnog" (crn + og).
        if (Math.min(a.length, b.length) < 3) return false;
        // Pomično "a": "pirinč" i "pirinač" daju isti koren bez "a" ("prnc").
        const aNoA = a.replace(/a/g, "");
        if (aNoA.length >= 4 && aNoA === b.replace(/a/g, "")) return true;
        const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
        return longer.startsWith(shorter) && longer.length - shorter.length <= 2;
    }

    function parseNamirniceText(text) {
        const list = [];
        String(text || "").split(/\r?\n/).forEach(line => {
            const raw = line.trim();
            if (!raw) return;
            const colon = raw.indexOf(":");
            const name = (colon === -1 ? raw : raw.slice(0, colon)).trim();
            if (!name) return;
            const units = (colon === -1 ? "" : raw.slice(colon + 1))
                .split(/[,;]/)
                .map(unit => normalizeUnitWord(unit.trim()))
                .filter(Boolean);
            list.push({ name, units });
        });
        return list;
    }

    function formatNamirniceText(list) {
        return (list || [])
            .map(item => (item.units && item.units.length ? `${item.name}: ${item.units.join(", ")}` : item.name))
            .join("\n");
    }

    function namirniceList() {
        const stored = typeof getNamirnice === "function" ? getNamirnice() : [];
        if (stored.length) return stored.map(item => ({ name: item.name, units: [...(item.units || [])] }));
        return DEFAULT_NAMIRNICE.map(item => ({ name: item.name, units: [...item.units] }));
    }

    function namirnicaFirstUnit(item) {
        const unit = item && Array.isArray(item.units) && item.units[0] ? normalizeUnitWord(item.units[0]) : "";
        return unit || "kom";
    }

    // Traži namirnicu iz spiska u redu; prednost ima duži naziv.
    function findNamirnicaMatch(words, list) {
        let best = null;
        list.forEach(item => {
            const nameWords = String(item.name || "").split(/\s+/).filter(Boolean);
            if (!nameWords.length) return;
            for (let i = 0; i + nameWords.length <= words.length; i++) {
                let ok = true;
                for (let j = 0; j < nameWords.length; j++) {
                    if (!wordsMatch(words[i + j], nameWords[j])) { ok = false; break; }
                }
                if (ok && (!best || nameWords.length > best.length)) {
                    best = { item, start: i, length: nameWords.length };
                }
            }
        });
        return best;
    }

    // Traži broj i jedinicu u rečima. Vraća null ako je broj spojen s nepoznatom reči ("2x").
    function parseQuantityFromWords(words, defaultUnit) {
        let numberIndex = -1;
        let parsedNumber = null;
        for (let i = 0; i < words.length; i++) {
            const parsed = parseIngredientNumber(words[i]);
            if (parsed) {
                numberIndex = i;
                parsedNumber = parsed;
                break;
            }
        }
        if (numberIndex === -1) return { number: null, unit: "", explicit: false, rest: words.slice(), quantityText: "" };

        let unit = defaultUnit;
        let unitIndex = -1;
        let explicit = false;
        if (parsedNumber.attachedUnit) {
            if (!isIngredientUnit(parsedNumber.attachedUnit)) return null;
            unit = normalizeUnitWord(parsedNumber.attachedUnit);
            explicit = true;
        } else if (words[numberIndex + 1] && isIngredientUnit(words[numberIndex + 1])) {
            unit = normalizeUnitWord(words[numberIndex + 1]);
            unitIndex = numberIndex + 1;
            explicit = true;
        }

        const rest = words.filter((_, index) => index !== numberIndex && index !== unitIndex);
        return { number: parsedNumber.number, unit, explicit, rest, quantityText: `${parsedNumber.number} ${unit}` };
    }

    function findFreeQuantity(words) {
        const joined = stripDiacriticsLower(words.join(" "));
        return FREE_QUANTITY_WORDS.find(word => joined === word || joined.startsWith(word + " ")) || "";
    }

    function isFreeQuantityExact(words) {
        const joined = stripDiacriticsLower(words.join(" "));
        return FREE_QUANTITY_WORDS.includes(joined);
    }

    // Izvlači zagrade iz reda: "1 šargarepa (rendana)" -> tekst "1 šargarepa", napomena "(rendana)".
    function splitParentheticals(text) {
        const notes = [];
        const rest = String(text || "").replace(/\(([^()]*)\)/g, (_, inner) => {
            const note = inner.trim();
            if (note) notes.push(`(${note})`);
            return " ";
        });
        return { text: rest.replace(/\s+/g, " ").trim(), note: notes.join(" ") };
    }

    // Reči reda bez crta koje razdvajaju naziv i količinu.
    function lineWords(text) {
        return String(text || "").split(/\s+/).filter(word => word && !/^[-–—]+$/.test(word));
    }

    // Vraća { type: "text", text } | { type: "unknown", raw, name, note, quantity } | { type: "empty" }.
    // isFirstAfterEmpty označava prvi red posle praznog reda (kandidat za naslov grupe).
    function formatIngredientLine(rawLine, list, isFirstAfterEmpty) {
        const line = String(rawLine || "").replace(/\u00a0/g, " ").trim();
        if (!line) return { type: "empty" };

        let clean = line.replace(/^[-–—•*·]+\s*/, "").replace(/^\d+[.)]\s+/, "").trim();
        if (!clean) return { type: "empty" };
        const rawText = clean;

        // "Opciono:" na početku ili "- Opciono" na kraju reda -> opcija se pamti i piše na kraju.
        let optional = false;
        const optPrefix = clean.match(/^(opciono|opcionalno)\s*:?\s+/i);
        if (optPrefix) {
            optional = true;
            clean = clean.slice(optPrefix[0].length).trim();
        }
        const optSuffix = clean.match(/\s[-–—]\s*(opciono|opcionalno)\s*$/i);
        if (optSuffix) {
            optional = true;
            clean = clean.slice(0, optSuffix.index).trim();
        }
        if (!clean) return { type: "empty" };
        const finish = text => (optional ? `${text} - Opciono` : text);

        const { text: coreText, note } = splitParentheticals(clean);
        const words = lineWords(coreText);
        const match = findNamirnicaMatch(words, list);

        if (match) {
            const name = capitalizeFirst(match.item.name);
            const restWords = words.filter((_, i) => i < match.start || i >= match.start + match.length);
            if (!restWords.length) return { type: "text", text: finish(note ? `${name} ${note}` : name) };

            const qty = parseQuantityFromWords(restWords, namirnicaFirstUnit(match.item));
            if (qty && qty.number !== null) {
                const parts = [name];
                if (note) parts.push(note);
                if (qty.rest.length) parts.push(qty.rest.join(" ").toLowerCase());
                return { type: "text", text: finish(`${parts.join(" ")} - ${qty.quantityText}`) };
            }
            const freeBefore = words.slice(0, match.start).some(word => FREE_QUANTITY_WORDS.includes(stripDiacriticsLower(word)));
            // Količina ispred naziva: "malo ruzmarina" -> "Ruzmarin - malo".
            if (qty && qty.number === null && freeBefore && qty.rest.length) {
                return { type: "text", text: finish(`${name} ${note ? note + " " : ""}- ${qty.rest.join(" ").toLowerCase()}`) };
            }
            if (qty && qty.number === null && isFreeQuantityExact(qty.rest)) {
                const freeText = qty.rest.join(" ").toLowerCase();
                const sep = freeText.indexOf(" ") === -1 ? " - " : " ";
                return { type: "text", text: finish(`${name}${note ? " " + note : ""}${sep}${freeText}`) };
            }
            if (qty && qty.number === null && qty.rest.length && findFreeQuantity(qty.rest)) {
                return { type: "text", text: finish(`${name} ${note ? note + " " : ""}- ${qty.rest.join(" ").toLowerCase()}`) };
            }
            // Ostalo (npr. "so i biber po ukusu") ostaje kako je.
            return { type: "text", text: finish(capitalizeFirst(clean)) };
        }

        const hasNumber = words.some(word => parseIngredientNumber(word));

        // Naslov grupacije: prvi red posle praznog reda, bez broja.
        if (isFirstAfterEmpty && !hasNumber) {
            return { type: "text", text: finish(capitalizeFirst(clean)) };
        }

        if (findFreeQuantity(words)) {
            return { type: "text", text: finish(capitalizeFirst(clean)) };
        }

        // Nepoznata namirnica: naziv bez broja, jedinice i zagrada.
        const qty = parseQuantityFromWords(words, "kom");
        let nameWords = words.slice();
        if (qty && qty.number !== null) nameWords = qty.rest;
        const unknownName = capitalizeFirst(nameWords.join(" ") || coreText || clean);
        const quantity = qty && qty.number !== null ? { number: qty.number, unit: qty.unit, explicit: qty.explicit } : null;
        return { type: "unknown", raw: rawText, name: unknownName, note, quantity, optional };
    }

    function formatUnknownRow(entry, item) {
        const name = capitalizeFirst(item.name);
        const parts = [name];
        if (entry.note) parts.push(entry.note);
        let text;
        if (entry.quantity && entry.quantity.number !== null) {
            const unit = entry.quantity.explicit ? entry.quantity.unit : namirnicaFirstUnit(item);
            text = `${parts.join(" ")} - ${entry.quantity.number} ${unit}`;
        } else {
            text = parts.join(" ");
        }
        return entry.optional ? `${text} - Opciono` : text;
    }

    let pendingUnknownEntries = null;

    // Slične namirnice iz spiska za nepoznat naziv (npr. "Lovora" -> "Lovorov list").
    function similarNamirnice(query, list) {
        const clean = String(query || "").trim();
        if (!clean) return [];
        const key = stripDiacriticsLower(clean);
        const words = clean.split(/\s+/).filter(Boolean);
        return (list || []).filter(item => {
            const name = stripDiacriticsLower(item.name);
            if (!name) return false;
            if (name.includes(key) || key.includes(name)) return true;
            const nameWords = String(item.name || "").split(/\s+/).filter(Boolean);
            return words.some(word => nameWords.some(nameWord => wordsMatch(word, nameWord)));
        });
    }

    // Azbučni red srpske latinice: a, b, c, č, ć, d, đ, e, f, g, h, i, j, k, l, m, n, o, p, r, s, š, t, u, v, z, ž.
    const AZBUKA = "abcčćdđefghijklmnoprstuvzž";

    function azbukaKey(name) {
        return Array.from(String(name || "").toLowerCase()).map(char => {
            const index = AZBUKA.indexOf(char);
            return index === -1 ? `~${char}` : String(index).padStart(2, "0");
        }).join("");
    }

    function azbucno(a, b) {
        const keyA = azbukaKey(a.name);
        const keyB = azbukaKey(b.name);
        if (keyA !== keyB) return keyA < keyB ? -1 : 1;
        return String(a.name || "").localeCompare(String(b.name || ""), "sr");
    }

    function openUnknownDialog(entries) {
        pendingUnknownEntries = entries;
        unknownIngList.innerHTML = "";
        const list = namirniceList();

        entries.forEach(entry => {
            if (entry.type !== "unknown") return;

            const row = document.createElement("div");
            row.className = "unknown-ing-row is-kept";
            row.dataset.state = "keep";

            const nameInput = document.createElement("input");
            nameInput.type = "text";
            nameInput.className = "unknown-ing-name";
            nameInput.value = entry.name;
            nameInput.setAttribute("aria-label", `Naziv namirnice za red: ${entry.raw}`);

            // Combo box: kucanjem se filtrira spisak namirnica (azbučni red).
            const combo = document.createElement("div");
            combo.className = "unknown-ing-combo";

            const comboInput = document.createElement("input");
            comboInput.type = "text";
            comboInput.className = "unknown-ing-combo-input";
            comboInput.placeholder = "Izaberi ili kucaj…";
            comboInput.autocomplete = "off";
            comboInput.setAttribute("role", "combobox");
            comboInput.setAttribute("aria-expanded", "false");
            comboInput.setAttribute("aria-label", `Pretraži ili izaberi postojeću namirnicu iz spiska za ${entry.name}`);

            const comboList = document.createElement("div");
            comboList.className = "unknown-ing-combo-list";
            comboList.setAttribute("role", "listbox");
            comboList.hidden = true;

            combo.append(comboInput, comboList);

            const input = document.createElement("input");
            input.type = "text";
            input.className = "unknown-ing-units";
            input.placeholder = "npr. g, kom";
            input.setAttribute("aria-label", `Jedinice mere za ${entry.name}`);

            const addBtn = document.createElement("button");
            addBtn.type = "button";
            addBtn.className = "unknown-ing-btn";
            addBtn.textContent = "Dodaj u spisak";

            const keepBtn = document.createElement("button");
            keepBtn.type = "button";
            keepBtn.className = "unknown-ing-btn is-active";
            keepBtn.textContent = "Ostavi kako je";

            const closeCombo = () => {
                combo.classList.remove("is-open");
                comboList.hidden = true;
                comboInput.setAttribute("aria-expanded", "false");
            };

            const setState = state => {
                const add = state === "add";
                row.dataset.state = state;
                row.classList.toggle("is-kept", !add);
                addBtn.classList.toggle("is-active", add);
                keepBtn.classList.toggle("is-active", !add);
                input.disabled = !add;
                nameInput.disabled = !add;
                comboInput.disabled = !add;
                if (!add) closeCombo();
            };

            const pickItem = item => {
                entry.pickedName = item.name;
                comboInput.value = item.name;
                nameInput.value = item.name;
                if (!input.value.trim()) {
                    input.placeholder = (item.units || []).join(", ") || "npr. g, kom";
                }
                setState("add");
                closeCombo();
            };

            // Lista: bez teksta grupe „Slični“ + „Svi sastojci“; sa tekstom samo oni koji sadrže taj tekst.
            const fillCombo = typed => {
                const text = String(typed || "").trim();
                const key = stripDiacriticsLower(text);
                const sorted = list.slice().sort(azbucno);
                let groups;

                if (key) {
                    groups = [{
                        label: "Sastojci",
                        items: sorted.filter(item => stripDiacriticsLower(item.name).includes(key))
                    }];
                } else {
                    const similar = similarNamirnice(nameInput.value || entry.name, list).slice().sort(azbucno);
                    const similarNames = new Set(similar.map(item => item.name));
                    groups = [
                        { label: "Slični", items: similar },
                        { label: "Svi sastojci", items: sorted.filter(item => !similarNames.has(item.name)) }
                    ];
                }

                comboList.innerHTML = "";
                let count = 0;

                groups.forEach(group => {
                    if (!group.items.length) return;
                    const title = document.createElement("div");
                    title.className = "unknown-ing-combo-group";
                    title.textContent = group.label;
                    comboList.appendChild(title);

                    group.items.forEach(item => {
                        const option = document.createElement("button");
                        option.type = "button";
                        option.className = "unknown-ing-combo-item";
                        option.textContent = item.name;
                        option.addEventListener("pointerdown", event => {
                            event.preventDefault();
                            pickItem(item);
                        });
                        option.addEventListener("keydown", event => {
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                pickItem(item);
                            }
                        });
                        comboList.appendChild(option);
                        count++;
                    });
                });

                if (!count) {
                    const empty = document.createElement("div");
                    empty.className = "unknown-ing-combo-empty";
                    empty.textContent = "Nema sastojka u spisku.";
                    comboList.appendChild(empty);
                }
            };

            const openCombo = () => {
                if (comboInput.disabled) return;
                const typed = comboInput.value === entry.pickedName ? "" : comboInput.value;
                fillCombo(typed);
                combo.classList.add("is-open");
                comboList.hidden = false;
                comboInput.setAttribute("aria-expanded", "true");
            };

            entry.pickedName = null;

            comboInput.addEventListener("focus", openCombo);
            comboInput.addEventListener("click", openCombo);
            comboInput.addEventListener("input", () => {
                entry.pickedName = null;
                openCombo();
            });
            comboInput.addEventListener("blur", closeCombo);
            comboInput.addEventListener("keydown", event => {
                if (event.key === "Escape" && !comboList.hidden) {
                    event.stopPropagation();
                    closeCombo();
                }
            });

            nameInput.addEventListener("input", () => {
                entry.pickedName = null;
                if (!comboList.hidden && !comboInput.value.trim()) fillCombo("");
            });

            addBtn.addEventListener("click", () => setState("add"));
            keepBtn.addEventListener("click", () => setState("keep"));

            const actions = document.createElement("div");
            actions.className = "unknown-ing-actions";
            actions.append(addBtn, keepBtn);

            input.disabled = true;
            nameInput.disabled = true;
            comboInput.disabled = true;

            row.append(nameInput, combo, input, actions);
            entry.nameInput = nameInput;
            entry.input = input;
            entry.select = comboInput;
            entry.row = row;
            unknownIngList.appendChild(row);
        });

        unknownIngModal.hidden = false;
        document.body.style.overflow = "hidden";
        const firstInput = unknownIngList.querySelector("input");
        if (firstInput) firstInput.focus();
    }

    function closeUnknownDialog() {
        unknownIngModal.hidden = true;
        document.body.style.overflow = "";
        pendingUnknownEntries = null;
    }

    function formatIngredientsInEditor() {
        if (guestMode) return;

        const raw = ingredientsTextInput.value;
        if (!raw.trim()) return;

        const list = namirniceList();
        const entries = [];
        let prevEmpty = true;

        raw.split(/\r?\n/).forEach(rawLine => {
            const result = formatIngredientLine(rawLine, list, prevEmpty);
            if (result.type === "empty") {
                if (entries.length && entries[entries.length - 1].type !== "empty") {
                    entries.push({ type: "empty" });
                }
                prevEmpty = true;
                return;
            }
            entries.push(result);
            prevEmpty = false;
        });

        while (entries.length && entries[entries.length - 1].type === "empty") entries.pop();
        if (!entries.length) return;

        if (entries.some(entry => entry.type === "unknown")) {
            openUnknownDialog(entries);
            return;
        }

        ingredientsTextInput.value = entries.map(entry => (entry.type === "empty" ? "" : entry.text)).join("\n");
        showToast("Sastojci su uređeni.", "success");
    }

    openNamirniceButton.addEventListener("click", () => {
        if (guestMode) return;
        namirniceTextInput.value = formatNamirniceText(namirniceList());
        namirniceModal.hidden = false;
        document.body.style.overflow = "hidden";
        namirniceTextInput.focus();
    });

    function closeNamirniceDialog() {
        namirniceModal.hidden = true;
        document.body.style.overflow = "";
    }

    formatIngredientsButton.addEventListener("click", formatIngredientsInEditor);

    namirniceSaveButton.addEventListener("click", async () => {
        if (guestMode) return;
        const list = parseNamirniceText(namirniceTextInput.value);
        namirniceSaveButton.disabled = true;

        try {
            await saveNamirnice(list);
            closeNamirniceDialog();
            showToast("Spisak namirnica je sačuvan.", "success");
        } catch (error) {
            console.error("Spisak namirnica nije sačuvan:", error);
            showToast(error.message || "Spisak namirnica nije sačuvan.", "error");
        } finally {
            namirniceSaveButton.disabled = false;
        }
    });

    unknownIngApply.addEventListener("click", async () => {
        if (!pendingUnknownEntries) {
            closeUnknownDialog();
            return;
        }

        const list = namirniceList();
        const added = [];
        const lines = [];

        pendingUnknownEntries.forEach(entry => {
            if (entry.type === "empty") {
                lines.push("");
                return;
            }
            if (entry.type === "text") {
                lines.push(entry.text);
                return;
            }

            const state = entry.row ? entry.row.dataset.state : "keep";
            if (state !== "add") {
                lines.push(entry.raw);
                return;
            }

            const typedName = entry.nameInput ? entry.nameInput.value.trim() : "";
            const name = capitalizeFirst(typedName || entry.name);
            const units = String(entry.input ? entry.input.value : "")
                .split(/[,;]/)
                .map(unit => normalizeUnitWord(unit))
                .filter(Boolean);

            const existing = list.find(item => stripDiacriticsLower(item.name) === stripDiacriticsLower(name));
            let item = existing;
            if (existing) {
                units.forEach(unit => {
                    if (!existing.units.includes(unit)) existing.units.push(unit);
                });
            } else {
                item = { name, units };
                list.push(item);
            }
            if (!added.some(x => x.name.toLowerCase() === item.name.toLowerCase())) added.push(item);

            lines.push(formatUnknownRow(entry, item));
        });

        while (lines.length && lines[lines.length - 1] === "") lines.pop();
        ingredientsTextInput.value = lines.join("\n");

        try {
            if (added.length) await saveNamirnice(list);
        } catch (error) {
            console.error("Spisak namirnica nije sačuvan:", error);
            showToast("Spisak namirnica nije sačuvan na Drive-u. Osveži stranu (Ctrl + F5).", "error");
        }

        closeUnknownDialog();
        showToast("Sastojci su uređeni.", "success");
    });

    unknownIngModal.addEventListener("click", event => {
        if (event.target.closest("[data-unknown-cancel]")) closeUnknownDialog();
    });

    namirniceModal.addEventListener("click", event => {
        if (event.target.closest("[data-namirnice-cancel]")) closeNamirniceDialog();
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (!namirniceModal.hidden) closeNamirniceDialog();
        if (!unknownIngModal.hidden) closeUnknownDialog();
    });

    function createFilterOption(labelText, count, checked, onChange, id = "") {
        const label = document.createElement("label");
        label.className = "category-option";

        const left = document.createElement("span");
        left.className = "category-option-left";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        if (id) cb.id = id;
        cb.checked = checked;
        cb.addEventListener("change", () => onChange(cb.checked));

        left.appendChild(cb);
        left.appendChild(createTextElement("span", labelText, "category-option-label"));

        label.appendChild(left);
        label.appendChild(createTextElement("span", String(count), "category-option-count"));
        return { label, cb };
    }

    function rebuildFilterAndEditorLists(recipes = cachedRecipes) {
        const favCount = recipes.filter(r => isRecipeFavorite(r)).length;
        const tagCounts = new Map();
        const catCounts = new Map();
        const ingCounts = new Map();

        recipes.forEach(r => {
            getRecipeTags(r).forEach(t => tagCounts.set(t, (tagCounts.get(t) || 0) + 1));
            if (r.category) catCounts.set(r.category, (catCounts.get(r.category) || 0) + 1);
            (r.mainIngredients || []).forEach(i => ingCounts.set(i, (ingCounts.get(i) || 0) + 1));
        });

        tagFiltersContainer.innerHTML = "";
        const favOpt = createFilterOption("★ Omiljeno", favCount, onlyFavorites, checked => {
            onlyFavorites = checked;
            renderRecipes();
        }, "filterFavorite");
        tagFiltersContainer.appendChild(favOpt.label);

        metaState.tags.forEach(tag => {
            const opt = createFilterOption(tag, tagCounts.get(tag) || 0, selectedTagFilters.has(tag), checked => {
                if (checked) selectedTagFilters.add(tag);
                else selectedTagFilters.delete(tag);
                renderRecipes();
            });
            opt.cb.value = tag;
            tagFiltersContainer.appendChild(opt.label);
        });

        const prevEditorTags = new Set(
            Array.from(editorCustomTagsContainer.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value)
        );
        editorCustomTagsContainer.innerHTML = "";
        metaState.tags.forEach(tag => {
            const label = document.createElement("label");
            label.className = "inline-check";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.value = tag;
            cb.checked = prevEditorTags.has(tag);
            label.appendChild(cb);
            label.appendChild(createTextElement("span", tag));
            editorCustomTagsContainer.appendChild(label);
        });

        categoryFiltersContainer.innerHTML = "";
        metaState.categories.forEach(cat => {
            const opt = createFilterOption(cat, catCounts.get(cat) || 0, selectedCategories.has(cat), checked => {
                if (checked) selectedCategories.add(cat);
                else selectedCategories.delete(cat);
                renderRecipes();
            });
            opt.cb.value = cat;
            categoryFiltersContainer.appendChild(opt.label);
        });

        const prevCategory = recipeCategory.value;
        recipeCategory.innerHTML = '<option value="">Izaberi kategoriju</option>';
        metaState.categories.forEach(cat => {
            const opt = document.createElement("option");
            opt.value = cat;
            opt.textContent = cat;
            recipeCategory.appendChild(opt);
        });
        if (prevCategory && metaState.categories.includes(prevCategory)) {
            recipeCategory.value = prevCategory;
        }

        ingredientFiltersContainer.innerHTML = "";
        metaState.ingredients.forEach(ing => {
            const opt = createFilterOption(ing, ingCounts.get(ing) || 0, selectedIngredientFilters.has(ing), checked => {
                if (checked) selectedIngredientFilters.add(ing);
                else selectedIngredientFilters.delete(ing);
                renderRecipes();
            });
            opt.cb.value = ing;
            ingredientFiltersContainer.appendChild(opt.label);
        });

        const prevEditorMains = new Set(
            Array.from(editorMainIngredientsContainer.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value)
        );
        editorMainIngredientsContainer.innerHTML = "";
        metaState.ingredients.forEach(ing => {
            const label = document.createElement("label");
            label.className = "chip-option";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.value = ing;
            cb.checked = prevEditorMains.has(ing);
            label.appendChild(cb);
            label.appendChild(createTextElement("span", ing));
            editorMainIngredientsContainer.appendChild(label);
        });
    }

    function syncFavoriteToggleUI() {
        editorFavoriteToggle.classList.toggle("is-active", editingFavorite);
        editorFavoriteToggle.setAttribute("aria-pressed", String(editingFavorite));
        editorFavoriteToggle.textContent = editingFavorite ? "★ Omiljeno" : "☆ Omiljeno";
    }

    function renderRatingScale() {
        editorRatingScale.innerHTML = "";
        for (let value = 1; value <= 10; value++) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "rating-btn";
            btn.textContent = String(value);
            btn.setAttribute("aria-pressed", String(editingRating === value));
            if (editingRating === value) btn.classList.add("is-active");
            btn.addEventListener("click", () => {
                editingRating = editingRating === value ? null : value;
                renderRatingScale();
            });
            editorRatingScale.appendChild(btn);
        }
    }

    editorFavoriteToggle.addEventListener("click", () => {
        editingFavorite = !editingFavorite;
        syncFavoriteToggleUI();
    });

    // ==========================================
    // 6. INICIJALIZACIJA INDEXEDDB
    // ==========================================

    try {
        await waitForGoogleSignIn();
        // Spisak sličica ide u pozadini, uporedo sa čitanjem recepata.
        ensureMediaIndex().catch(error => {
            console.error("Spisak sličica nije učitan:", error);
        });
        await openDatabase();
        console.log("MojKuvarDB: Podaci su učitani sa Google Drive-a.");

        // Oznake, kategorije i namirnice uzimamo iz kuvar.json, da gost vidi isto što i vlasnik.
        const sharedMeta = getStoreMeta();
        if (sharedMeta) {
            metaState = normalizeMeta(sharedMeta);
            storeMetaInBrowser();
        } else if (!guestMode) {
            // Prvi put: stavke koje su već u pregledaču šalju se na Drive.
            saveMetaToStore(metaState).catch(error => {
                console.error("Oznake nisu poslate na Drive:", error);
            });
        }

    } catch (error) {
        console.error("Greška pri otvaranju baze:", error);
        showToast(error.message || "Google Drive nije dostupan.", "error");
        return;
    }

    // ==========================================
    // 7. PRIKAZ RECEPATA NA POČETNOJ STRANI
    // ==========================================

    function sortRecipesList(list) {
        const copy = [...list];
        switch (sortMode) {
            case "rating-desc":
                return copy.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
            case "rating-asc":
                return copy.sort((a, b) => (a.rating ?? 999) - (b.rating ?? 999));
            case "time-asc":
                return copy.sort((a, b) => (a.preparationTime ?? 999999) - (b.preparationTime ?? 999999));
            case "name-asc":
                return copy.sort((a, b) => (a.name || "").localeCompare(b.name || "", "sr"));
            case "newest":
            default:
                return copy.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        }
    }

    async function renderRecipes({ refreshDb = false } = {}) {
        try {
            if (refreshDb || cachedRecipes.length === 0) {
                cachedRecipes = await getAllRecipes();
            }

            const recipes = cachedRecipes;
            rebuildFilterAndEditorLists(recipes);
            syncFavoriteFilterButton();

            if (recipeCountSummary) {
                recipeCountSummary.textContent = `${recipes.length} ${recipes.length === 1 ? "recept" : "recepata"}`;
            }

            revokeURLs(cardObjectUrls);
            recipeList.innerHTML = "";
            const query = searchQuery.trim().toLowerCase();

            const filteredRecipes = recipes.filter(recipe => {
                if (onlyFavorites && !isRecipeFavorite(recipe)) return false;

                const recipeTags = new Set(getRecipeTags(recipe));
                if (selectedTagFilters.size > 0) {
                    if (!Array.from(selectedTagFilters).some(t => recipeTags.has(t))) return false;
                }
                if (selectedCategories.size > 0 && !selectedCategories.has(recipe.category)) return false;
                if (selectedIngredientFilters.size > 0) {
                    const mains = new Set(recipe.mainIngredients || []);
                    if (!Array.from(selectedIngredientFilters).some(item => mains.has(item))) return false;
                }
                if (query) {
                    const lines = getIngredientsLines(recipe).join(" ").toLowerCase();
                    const mains = (recipe.mainIngredients || []).join(" ").toLowerCase();
                    const ok =
                        (recipe.name || "").toLowerCase().includes(query) ||
                        (recipe.description || "").toLowerCase().includes(query) ||
                        lines.includes(query) ||
                        mains.includes(query);
                    if (!ok) return false;
                }
                return true;
            });

            const sortedRecipes = sortRecipesList(filteredRecipes);

            if (resultsSummary) {
                resultsSummary.textContent = `Prikazano: ${sortedRecipes.length} od ${recipes.length}`;
            }

            emptyMessage.hidden = sortedRecipes.length > 0;
            emptyMessage.textContent =
                recipes.length === 0
                    ? "Još uvek nema sačuvanih recepata."
                    : "Nema recepata za izabrani filter.";

            sortedRecipes.forEach(recipe => {
                const card = document.createElement("article");
                card.className = "recipe-card";
                card.tabIndex = 0;
                card.setAttribute("role", "button");
                card.setAttribute("aria-label", `Otvori recept: ${recipe.name}`);

                const mainIndex = recipe.mainPhotoIndex ?? 0;
                const photo = recipe.photos?.[mainIndex];
                if (mediaRef(photo)) {
                    const image = document.createElement("img");
                    setCardImageSrc(image, mediaRef(photo));
                    image.alt = recipe.name || "Fotografija recepta";
                    image.className = "recipe-card-image";
                    card.appendChild(image);
                }

                const topRow = document.createElement("div");
                topRow.className = "recipe-card-top";
                topRow.appendChild(createTextElement("h3", recipe.name));

                if (!guestMode) {
                    const favBtn = document.createElement("button");
                    favBtn.type = "button";
                    favBtn.className = `favorite-star-btn ${recipe.favorite ? "is-active" : ""}`;
                    favBtn.textContent = recipe.favorite ? "★" : "☆";
                    favBtn.setAttribute("aria-pressed", String(Boolean(recipe.favorite)));
                    favBtn.setAttribute("aria-label", "Omiljeno");
                    favBtn.addEventListener("click", async event => {
                        event.stopPropagation();
                        await updateRecipe({ ...recipe, favorite: !recipe.favorite });
                        await renderRecipes({ refreshDb: true });
                    });
                    topRow.appendChild(favBtn);
                } else if (recipe.favorite) {
                    // Gost vidi da je recept omiljen, ali ne menja ništa.
                    topRow.appendChild(createTextElement("span", "★", "favorite-star-static"));
                }
                card.appendChild(topRow);

                const metaParts = [];
                if (recipe.category) metaParts.push(recipe.category);
                if (recipe.preparationTime) metaParts.push(`⏱ ${recipe.preparationTime} min`);
                if (recipe.servings) metaParts.push(`🍽 ${recipe.servings}`);
                card.appendChild(
                    createTextElement("p", metaParts.join(" · ") || "Bez kategorije", "recipe-card-meta")
                );

                const badges = document.createElement("div");
                badges.className = "recipe-badges";
                if (recipe.rating != null) {
                    badges.appendChild(createTextElement("span", `★ ${recipe.rating}/10`, "badge badge-rating"));
                }
                getRecipeTags(recipe).slice(0, 2).forEach(tag => {
                    badges.appendChild(createTextElement("span", tag, "badge"));
                });
                if (badges.children.length > 0) card.appendChild(badges);

                card.addEventListener("click", () => {
                    pushHistory({ page: "details", recipeId: recipe.id });
                    showRecipeDetails(recipe);
                });
                card.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        pushHistory({ page: "details", recipeId: recipe.id });
                        showRecipeDetails(recipe);
                    }
                });

                recipeList.appendChild(card);
            });
        } catch (error) {
            console.error("Greška pri učitavanju recepata:", error);
            showToast("Nije moguće učitati recepte.", "error");
        }
    }

    // ==========================================
    // 7b. TAMNA TEMA
    // ==========================================

    const THEME_STORAGE_KEY = "mojKuvarTheme_v1";
    let currentTheme = localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";

    function applyTheme(theme) {
        const dark = theme === "dark";
        document.documentElement.classList.toggle("dark", dark);
        if (!themeToggleButton) return;
        themeToggleButton.textContent = dark ? "☀️" : "🌙";
        themeToggleButton.setAttribute("aria-pressed", String(dark));
        themeToggleButton.setAttribute(
            "aria-label",
            dark ? "Uključi svetlu temu" : "Uključi tamnu temu"
        );
    }

    applyTheme(currentTheme);

    themeToggleButton?.addEventListener("click", () => {
        currentTheme = currentTheme === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
        applyTheme(currentTheme);
    });

    // ==========================================
    // 7c. DELJENJE RECEPTA (Viber, WhatsApp, ...)
    // ==========================================

    const shareModal = document.createElement("div");
    shareModal.className = "share-modal";
    shareModal.hidden = true;
    shareModal.innerHTML = `
        <div class="share-backdrop"></div>
        <div class="share-dialog" role="dialog" aria-modal="true" aria-labelledby="shareDialogTitle">
            <div class="share-top">
                <h3 id="shareDialogTitle">Pošalji recept</h3>
                <button type="button" class="gallery-close-btn share-close" aria-label="Zatvori">✕</button>
            </div>
            <div class="share-list">
                <button type="button" class="share-item" data-share="system"><span>📱</span>Podeli preko telefona</button>
                <a class="share-item" data-share="whatsapp" target="_blank" rel="noopener noreferrer"><span>🟢</span>WhatsApp</a>
                <a class="share-item" data-share="viber"><span>🟣</span>Viber</a>
                <a class="share-item" data-share="facebook" target="_blank" rel="noopener noreferrer"><span>🔵</span>Facebook</a>
                <a class="share-item" data-share="telegram" target="_blank" rel="noopener noreferrer"><span>✈️</span>Telegram</a>
                <a class="share-item" data-share="email"><span>✉️</span>E-pošta</a>
                <a class="share-item" data-share="sms"><span>💬</span>SMS poruka</a>
                <button type="button" class="share-item" data-share="copy"><span>🔗</span>Kopiraj link</button>
            </div>
        </div>
    `;
    document.body.appendChild(shareModal);

    let shareText = "";
    let shareUrl = "";

    function getShareUrl() {
        const guestPart = new URLSearchParams(location.search).get("gost") ? "?gost=1" : "";
        return `${location.origin}${location.pathname}${guestPart}`;
    }

    function closeShareMenu() {
        shareModal.hidden = true;
        document.body.style.overflow = "";
    }

    function openShareMenu(recipe) {
        const name = recipe.name || "Recept";
        shareUrl = getShareUrl();
        shareText = `${name} – iz mog kuvara\n${shareUrl}`;

        const encodedText = encodeURIComponent(shareText);
        const encodedUrl = encodeURIComponent(shareUrl);
        const encodedName = encodeURIComponent(name);
        const links = {
            whatsapp: `https://wa.me/?text=${encodedText}`,
            viber: `viber://forward?text=${encodedText}`,
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
            telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedName}`,
            email: `mailto:?subject=${encodedName}&body=${encodedText}`,
            sms: `sms:?&body=${encodedText}`
        };

        shareModal.querySelectorAll("[data-share]").forEach(element => {
            const key = element.dataset.share;
            if (links[key]) element.href = links[key];
        });

        shareModal.hidden = false;
        document.body.style.overflow = "hidden";
        shareModal.querySelector(".share-close").focus();
    }

    async function copyShareLink() {
        try {
            await navigator.clipboard.writeText(shareText);
            showToast("Tekst i link su kopirani.", "success");
        } catch {
            showToast("Kopiranje nije uspelo.", "error");
        }
    }

    shareModal.addEventListener("click", async event => {
        const target = event.target.closest("[data-share]");
        if (!target) {
            if (event.target.classList.contains("share-backdrop")) closeShareMenu();
            return;
        }

        const key = target.dataset.share;

        if (key === "copy") {
            event.preventDefault();
            await copyShareLink();
            closeShareMenu();
            return;
        }

        if (key === "system") {
            event.preventDefault();
            if (navigator.share) {
                try {
                    await navigator.share({ title: "Moj kuvar", text: shareText, url: shareUrl });
                } catch {
                    // Korisnik je otkazao deljenje.
                }
            } else {
                await copyShareLink();
            }
            closeShareMenu();
            return;
        }

        setTimeout(closeShareMenu, 300);
    });

    shareModal.querySelector(".share-close").addEventListener("click", closeShareMenu);

    // ==========================================
    // 7d. REŽIM KUVANJA (korak po korak)
    // ==========================================

    const cookingModal = document.createElement("div");
    cookingModal.className = "cooking-modal";
    cookingModal.hidden = true;
    cookingModal.innerHTML = `
        <div class="cooking-dialog" role="dialog" aria-modal="true" aria-label="Režim kuvanja">
            <div class="cooking-top">
                <span class="cooking-counter" id="cookingCounter"></span>
                <button type="button" class="cooking-close" id="cookingClose" aria-label="Zatvori režim kuvanja">✕</button>
            </div>
            <p class="cooking-step-text" id="cookingStepText"></p>
            <div class="cooking-actions">
                <button type="button" id="cookingPrev">← Nazad</button>
                <button type="button" id="cookingNext">Dalje →</button>
            </div>
        </div>
    `;
    document.body.appendChild(cookingModal);

    let cookingSteps = [];
    let cookingIndex = 0;
    let cookingWakeLock = null;

    function splitSteps(text) {
        return String(text || "")
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean);
    }

    function renderCookingStep() {
        const total = cookingSteps.length;
        cookingModal.querySelector("#cookingCounter").textContent = `Korak ${cookingIndex + 1} od ${total}`;
        cookingModal.querySelector("#cookingStepText").textContent = cookingSteps[cookingIndex] || "";
        cookingModal.querySelector("#cookingPrev").disabled = cookingIndex === 0;
        cookingModal.querySelector("#cookingNext").textContent =
            cookingIndex === total - 1 ? "Završi ✓" : "Dalje →";
    }

    async function openCookingMode(recipe) {
        cookingSteps = splitSteps(recipe.preparation);
        if (cookingSteps.length === 0) {
            showToast("Postupak pripreme nije unet.", "error");
            return;
        }
        cookingIndex = 0;
        renderCookingStep();
        cookingModal.hidden = false;
        document.body.style.overflow = "hidden";
        try {
            if ("wakeLock" in navigator) cookingWakeLock = await navigator.wakeLock.request("screen");
        } catch {
            // Ekran se može ugasiti; nije greška.
        }
    }

    function closeCookingMode() {
        cookingModal.hidden = true;
        document.body.style.overflow = "";
        if (cookingWakeLock) {
            cookingWakeLock.release().catch(() => {});
            cookingWakeLock = null;
        }
    }

    cookingModal.querySelector("#cookingPrev").addEventListener("click", () => {
        if (cookingIndex > 0) {
            cookingIndex--;
            renderCookingStep();
        }
    });

    cookingModal.querySelector("#cookingNext").addEventListener("click", () => {
        if (cookingIndex < cookingSteps.length - 1) {
            cookingIndex++;
            renderCookingStep();
            return;
        }
        closeCookingMode();
    });

    cookingModal.querySelector("#cookingClose").addEventListener("click", closeCookingMode);

    document.addEventListener("keydown", event => {
        if (cookingModal.hidden) return;
        if (event.key === "Escape") closeCookingMode();
        if (event.key === "ArrowRight") cookingModal.querySelector("#cookingNext").click();
        if (event.key === "ArrowLeft") cookingModal.querySelector("#cookingPrev").click();
    });

    // ==========================================
    // 8. DETALJAN PRIKAZ RECEPTA
    // ==========================================

    recipeDetails.id = "recipeDetails";
    recipeDetails.hidden = true;
    recipeEditor.after(recipeDetails);

    function showRecipeDetails(recipe) {
        revokeURLs(detailObjectUrls);
        recipeDetails.innerHTML = "";
        showPage("details");

        const actions = document.createElement("div");
        actions.className = "details-actions";

        const backButton = document.createElement("button");
        backButton.type = "button";
        backButton.textContent = "← Nazad na recepte";
        backButton.addEventListener("click", () => {
            history.back();
        });
        actions.appendChild(backButton);

        const printButton = document.createElement("button");
        printButton.type = "button";
        printButton.className = "print-button";
        printButton.textContent = "🖨 Štampaj";
        printButton.addEventListener("click", () => window.print());
        actions.appendChild(printButton);

        const shareButton = document.createElement("button");
        shareButton.type = "button";
        shareButton.className = "share-button";
        shareButton.textContent = "📤 Pošalji";
        shareButton.addEventListener("click", () => openShareMenu(recipe));
        actions.appendChild(shareButton);

        if (splitSteps(recipe.preparation).length > 0) {
            const cookButton = document.createElement("button");
            cookButton.type = "button";
            cookButton.className = "cook-button";
            cookButton.textContent = "👩‍🍳 Kuvaj";
            cookButton.addEventListener("click", () => openCookingMode(recipe));
            actions.appendChild(cookButton);
        }

        if (!guestMode) {
            const favButton = document.createElement("button");
            favButton.type = "button";
            favButton.className = `favorite-toggle ${recipe.favorite ? "is-active" : ""}`;
            favButton.textContent = recipe.favorite ? "★ Omiljeno" : "☆ Omiljeno";
            favButton.addEventListener("click", async () => {
                const updated = { ...recipe, favorite: !recipe.favorite, updatedAt: new Date().toISOString() };
                await updateRecipe(updated);
                cachedRecipes = await getAllRecipes();
                showRecipeDetails(updated);
            });
            actions.appendChild(favButton);

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Izmeni recept";
            editButton.addEventListener("click", () => {
                pushHistory({ page: "editor", recipeId: recipe.id });
                openRecipeForEditing(recipe);
            });
            actions.appendChild(editButton);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Obriši recept";
            deleteButton.className = "delete-recipe-button";
            deleteButton.addEventListener("click", async () => {
                const confirmed = await showConfirm(
                    `Da li sigurno želiš da obrišeš recept "${recipe.name}"?`
                );
                if (!confirmed) return;
                await deleteRecipe(recipe.id);
                revokeURLs(detailObjectUrls);
                await renderRecipes({ refreshDb: true });
                replaceHistory({ page: "home" });
                showPage("home");
                showToast("Recept je obrisan zajedno sa slikama i videom.", "info");
            });
            actions.appendChild(deleteButton);
        }

        recipeDetails.appendChild(actions);

        const recipeTags = getRecipeTags(recipe);

        const headerBox = document.createElement("div");
        headerBox.className = "details-header";
        headerBox.appendChild(createTextElement("h2", recipe.name));

        const statsRow = document.createElement("div");
        statsRow.className = "details-stats";

        const addStat = (value, label) => {
            const stat = document.createElement("div");
            stat.className = "detail-stat";
            stat.appendChild(createTextElement("span", value, "detail-stat-value"));
            stat.appendChild(createTextElement("span", label, "detail-stat-label"));
            statsRow.appendChild(stat);
        };

        if (recipe.preparationTime) addStat(`${recipe.preparationTime} min`, "vreme pripreme");
        if (recipe.servings) addStat(String(recipe.servings), "porcija");
        addStat(recipe.rating != null ? `${recipe.rating}/10` : "–", "ocena");
        headerBox.appendChild(statsRow);

        const meta = document.createElement("div");
        meta.className = "details-tags";
        meta.appendChild(createTextElement("span", recipe.category || "Bez kategorije", "badge"));
        recipeTags.forEach(tag => meta.appendChild(createTextElement("span", tag, "badge")));
        headerBox.appendChild(meta);

        recipeDetails.appendChild(headerBox);

        const validPhotos = (recipe.photos || []).filter(p => mediaRef(p));
        if (validPhotos.length > 0) {
            const rawMainIndex = recipe.mainPhotoIndex ?? 0;
            const mainPhoto = mediaRef(recipe.photos?.[rawMainIndex]) ? recipe.photos[rawMainIndex] : validPhotos[0];
            const galleryItems = validPhotos.map((p, idx) => ({
                url: mediaRef(p),
                alt: p.name || `${recipe.name} – slika ${idx + 1}`
            }));
            const mainUrl = mediaRef(mainPhoto);
            const startIdx = Math.max(0, validPhotos.indexOf(mainPhoto));

            const image = document.createElement("img");
            setProgressiveImageSrc(image, mainUrl);
            image.alt = recipe.name || "Fotografija recepta";
            image.className = "recipe-detail-main-image";
            image.addEventListener("click", () => openGalleryModal(galleryItems, startIdx));
            recipeDetails.appendChild(image);

            if (galleryItems.length > 1) {
                const galleryLink = document.createElement("button");
                galleryLink.type = "button";
                galleryLink.className = "gallery-link-btn";
                galleryLink.textContent = `Pogledaj galeriju (${galleryItems.length})`;
                galleryLink.addEventListener("click", () => openGalleryModal(galleryItems, startIdx));
                recipeDetails.appendChild(galleryLink);
            }
        }

        if (recipe.description) {
            recipeDetails.appendChild(createTextElement("h3", "O receptu"));
            recipeDetails.appendChild(createTextElement("p", recipe.description));
        }

        const bodyGrid = document.createElement("div");
        bodyGrid.className = "details-body-grid";

        const ingredientsCol = document.createElement("aside");
        ingredientsCol.className = "details-ingredients-col";
        ingredientsCol.appendChild(createTextElement("h3", "Sastojci"));

        const lines = getIngredientsLines(recipe);
        if (lines.length > 0) {
            const ul = document.createElement("ul");
            ul.className = "details-ingredients-list";
            lines.forEach(line => {
                if (line === "") {
                    // Prazan red je granica grupe sastojaka i prikazuje se kao razmak.
                    const gap = document.createElement("li");
                    gap.className = "ingredient-group-gap";
                    gap.setAttribute("aria-hidden", "true");
                    ul.appendChild(gap);
                    return;
                }
                ul.appendChild(createTextElement("li", line));
            });
            ingredientsCol.appendChild(ul);
        } else {
            ingredientsCol.appendChild(createTextElement("p", "Sastojci nisu uneti."));
        }

        if (recipe.mainIngredients?.length) {
            ingredientsCol.appendChild(
                createTextElement("p", `Glavne namirnice: ${recipe.mainIngredients.join(", ")}`, "details-mains-note")
            );
        }

        const mainCol = document.createElement("div");
        mainCol.className = "details-main-col";

        mainCol.appendChild(createTextElement("h3", "Postupak pripreme"));
        mainCol.appendChild(createTextElement("p", recipe.preparation || "Postupak nije unet.", "recipe-preparation"));

        if (recipe.video?.url || recipe.video?.file) {
            mainCol.appendChild(createTextElement("h3", "Video zapis"));
            if (recipe.video.url) {
                const videoLink = document.createElement("a");
                videoLink.href = recipe.video.url;
                videoLink.textContent = "Otvori video";
                videoLink.target = "_blank";
                videoLink.rel = "noopener noreferrer";
                mainCol.appendChild(videoLink);
            }
            if (recipe.video?.file && mediaRef(recipe.video.file)) {
                const video = document.createElement("video");
                setMediaSrc(video, mediaRef(recipe.video.file));
                video.controls = true;
                video.preload = "metadata";
                video.className = "recipe-detail-video";
                mainCol.appendChild(video);
            }
        }

        if (recipe.source?.url || recipe.source?.author) {
            mainCol.appendChild(createTextElement("h3", "Izvor recepta"));
            if (recipe.source.author) mainCol.appendChild(createTextElement("p", recipe.source.author));
            if (recipe.source.url) {
                const sourceLink = document.createElement("a");
                sourceLink.href = recipe.source.url;
                sourceLink.textContent = "Otvori izvor";
                sourceLink.target = "_blank";
                sourceLink.rel = "noopener noreferrer";
                mainCol.appendChild(sourceLink);
            }
        }

        if (recipe.notes) {
            mainCol.appendChild(createTextElement("h3", "Lične napomene"));
            mainCol.appendChild(createTextElement("p", recipe.notes, "recipe-notes"));
        }

        bodyGrid.appendChild(ingredientsCol);
        bodyGrid.appendChild(mainCol);
        recipeDetails.appendChild(bodyGrid);
    }

    // ==========================================
    // 9. FOTOGRAFIJE I VIDEO PREVIEW
    // ==========================================

    photoInput.addEventListener("change", async () => {
        const files = Array.from(photoInput.files).filter(file => file.type.startsWith("image/"));
        photoInput.value = "";

        for (const file of files) {
            try {
                const uploaded = await uploadMedia(file);
                selectedPhotos.push({ name: uploaded.name, type: uploaded.type, url: uploaded.url });
                renderPhotos();
            } catch (error) {
                console.error("Greška pri slanju fotografije:", error);
                showToast(`Fotografija "${file.name}" nije sačuvana.`, "error");
            }
        }
    });

    function renderPhotos() {
        revokeURLs(previewObjectUrls);
        photoPreview.innerHTML = "";

        selectedPhotos.forEach((photo, index) => {
            const container = document.createElement("div");
            container.className = "photo-item";

            const image = document.createElement("img");
            setMediaSrc(image, mediaRef(photo));
            image.alt = photo.name || "Fotografija recepta";

            const mainButton = document.createElement("button");
            mainButton.type = "button";
            mainButton.textContent = index === mainPhotoIndex ? "★ Glavna fotografija" : "Izaberi kao glavnu";
            mainButton.addEventListener("click", () => {
                mainPhotoIndex = index;
                renderPhotos();
            });

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "Ukloni";
            removeButton.addEventListener("click", () => {
                selectedPhotos.splice(index, 1);
                if (selectedPhotos.length === 0) mainPhotoIndex = 0;
                else if (index === mainPhotoIndex) mainPhotoIndex = 0;
                else if (index < mainPhotoIndex) mainPhotoIndex--;
                renderPhotos();
            });

            container.appendChild(image);
            container.appendChild(mainButton);
            container.appendChild(removeButton);
            photoPreview.appendChild(container);
        });
    }

    function renderVideoPreview() {
        videoPreview.innerHTML = "";

        const activeFile = videoRemoved ? null : existingVideoFile;
        if (!activeFile) return;

        const box = document.createElement("div");
        box.className = "video-preview";

        const label = document.createElement("p");
        label.className = "video-preview-name";
        label.textContent = `Sačuvani video: ${activeFile.name || "video"}`;

        const video = document.createElement("video");
        setMediaSrc(video, activeFile.url);
        video.controls = true;
        video.preload = "metadata";
        video.className = "video-preview-player";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "delete-recipe-button";
        removeButton.textContent = "Ukloni video";
        removeButton.addEventListener("click", () => {
            recipeVideoFile.value = "";
            existingVideoFile = null;
            videoRemoved = true;
            renderVideoPreview();
        });

        box.appendChild(label);
        box.appendChild(video);
        box.appendChild(removeButton);
        videoPreview.appendChild(box);
    }

    recipeVideoFile.addEventListener("change", async () => {
        const file = recipeVideoFile.files?.[0] || null;
        recipeVideoFile.value = "";
        if (!file) return;

        showToast("Video se šalje. Sačekaj malo.", "info");

        try {
            const uploaded = await uploadMedia(file);
            existingVideoFile = { name: uploaded.name, type: uploaded.type, url: uploaded.url };
            videoRemoved = false;
            renderVideoPreview();
            showToast("Video je sačuvan.", "success");
        } catch (error) {
            console.error("Greška pri slanju videa:", error);
            showToast("Video nije sačuvan.", "error");
        }
    });

    // ==========================================
    // 10. RESET FORME
    // ==========================================

    function resetRecipeForm() {
        recipeForm.reset();
        selectedPhotos = [];
        mainPhotoIndex = 0;
        editingRecipeId = null;
        editingCreatedAt = null;
        editingFavorite = false;
        editingRating = null;
        existingVideoFile = null;
        videoRemoved = false;

        editorMainIngredientsContainer.querySelectorAll("input[type='checkbox']").forEach(box => {
            box.checked = false;
        });
        editorCustomTagsContainer.querySelectorAll("input[type='checkbox']").forEach(box => {
            box.checked = false;
        });

        syncFavoriteToggleUI();
        renderRatingScale();

        revokeURLs(previewObjectUrls);
        revokeURLs(videoObjectUrls);
        photoPreview.innerHTML = "";
        videoPreview.innerHTML = "";
    }

    // ==========================================
    // 11. DODAVANJE I IZMENA RECEPTA
    // ==========================================

    function startNewRecipe() {
        resetRecipeForm();
        showPage("editor");
        editorTitle.textContent = "Novi recept";
    }

    addRecipeButton.addEventListener("click", () => {
        pushHistory({ page: "editor" });
        startNewRecipe();
    });

    function openRecipeForEditing(recipe) {
        resetRecipeForm();

        editingRecipeId = recipe.id;
        editingCreatedAt = recipe.createdAt;
        editingFavorite = Boolean(recipe.favorite);
        editingRating = recipe.rating ?? null;

        recipeName.value = recipe.name || "";
        if (recipe.category && !metaState.categories.includes(recipe.category)) {
            metaState.categories.push(recipe.category);
            saveMeta();
            rebuildFilterAndEditorLists();
        }
        recipeCategory.value = recipe.category || "";
        recipeDescription.value = recipe.description || "";
        recipeServings.value = recipe.servings ?? "";
        recipeTime.value = recipe.preparationTime ?? "";

        const recipeTags = new Set(getRecipeTags(recipe));
        editorCustomTagsContainer.querySelectorAll("input[type='checkbox']").forEach(box => {
            box.checked = recipeTags.has(box.value);
        });

        const mains = new Set(recipe.mainIngredients || []);
        editorMainIngredientsContainer.querySelectorAll("input[type='checkbox']").forEach(box => {
            box.checked = mains.has(box.value);
        });

        ingredientsTextInput.value = getIngredientsLines(recipe).join("\n");
        recipePreparation.value = recipe.preparation || "";
        recipeSource.value = recipe.source?.url || "";
        recipeSourceNote.value = recipe.source?.author || "";
        recipeVideoLink.value = recipe.video?.url || "";
        existingVideoFile = recipe.video?.file || null;
        videoRemoved = false;
        recipeNotes.value = recipe.notes || "";

        selectedPhotos = (recipe.photos || []).map(photo => ({
            name: typeof photo === "string" ? "" : photo.name,
            type: typeof photo === "string" ? "" : photo.type,
            url: mediaRef(photo)
        }));
        mainPhotoIndex = recipe.mainPhotoIndex ?? 0;
        if (mainPhotoIndex < 0 || mainPhotoIndex >= selectedPhotos.length) mainPhotoIndex = 0;

        syncFavoriteToggleUI();
        renderRatingScale();
        renderPhotos();
        renderVideoPreview();

        recipeDetails.hidden = true;
        showPage("editor");
        editorTitle.textContent = "Izmena recepta";
    }

    cancelButton.addEventListener("click", async () => {
        resetRecipeForm();
        editorTitle.textContent = "Novi recept";
        if (history.state?.page === "editor") {
            history.back();
            return;
        }
        await renderRecipes({ refreshDb: true });
        replaceHistory({ page: "home" });
        showPage("home");
    });

    // ==========================================
    // 12. ČUVANJE I IZMENA RECEPTA
    // ==========================================

    let isSavingRecipe = false;

    recipeForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (isSavingRecipe) return;
        isSavingRecipe = true;

        const saveButton = recipeForm.querySelector("button[type='submit']");
        const saveButtonLabel = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = "Čuvam...";

        const now = new Date().toISOString();
        const finalVideoFile = videoRemoved ? null : existingVideoFile;

        const mainIngredients = Array.from(
            editorMainIngredientsContainer.querySelectorAll("input[type='checkbox']:checked")
        ).map(box => box.value);
        const tags = Array.from(
            editorCustomTagsContainer.querySelectorAll("input[type='checkbox']:checked")
        ).map(box => box.value);

        const recipe = {
            name: recipeName.value.trim(),
            category: recipeCategory.value,
            description: recipeDescription.value.trim(),
            servings: recipeServings.value === "" ? null : Number(recipeServings.value),
            preparationTime: recipeTime.value === "" ? null : Number(recipeTime.value),
            tags,
            prepared: tags.includes("Spremano"),
            lenten: tags.includes("Posno"),
            rating: editingRating,
            mainIngredients,
            ingredientsText: ingredientsTextInput.value.trim(),
            preparation: recipePreparation.value.trim(),
            source: {
                url: recipeSource.value.trim(),
                author: recipeSourceNote.value.trim()
            },
            photos: selectedPhotos,
            mainPhotoIndex: selectedPhotos.length > 0 ? mainPhotoIndex : null,
            video: {
                url: recipeVideoLink.value.trim(),
                file: finalVideoFile
            },
            notes: recipeNotes.value.trim(),
            favorite: editingFavorite,
            createdAt: editingCreatedAt || now,
            updatedAt: now
        };

        if (editingRecipeId !== null) recipe.id = editingRecipeId;

        const wasEditing = editingRecipeId !== null;
        const savedRecipeId = editingRecipeId;

        try {
            if (wasEditing) {
                await updateRecipe(recipe);
                showToast("Recept je uspešno izmenjen.", "success");
            } else {
                await saveRecipe(recipe);
                showToast("Recept je uspešno sačuvan.", "success");
            }

            resetRecipeForm();
            editorTitle.textContent = "Novi recept";
            await renderRecipes({ refreshDb: true });

            if (wasEditing) {
                // Posle izmene se otvara pregled recepta, ne početna strana.
                const saved = cachedRecipes.find(item => item.id === savedRecipeId);
                if (saved) {
                    replaceHistory({ page: "details", recipeId: saved.id });
                    showRecipeDetails(saved);
                    return;
                }
            }

            replaceHistory({ page: "home" });
            showPage("home");
        } catch (error) {
            console.error("Greška pri čuvanju recepta:", error);
            showToast(error.message || "Došlo je do greške prilikom čuvanja recepta.", "error");
        } finally {
            isSavingRecipe = false;
            saveButton.disabled = false;
            saveButton.textContent = saveButtonLabel;
        }
    });

    // ==========================================
    // 13. FILTERI, SORTIRANJE I PRETRAGA
    // ==========================================

    const setFiltersOpen = (open) => {
        if (!filterPanel) return;
        document.body.classList.toggle("filters-open", open);
        if (filterBackdrop) filterBackdrop.hidden = !open;
        openFiltersButton?.setAttribute("aria-expanded", open ? "true" : "false");
    };

    openFiltersButton?.addEventListener("click", () => setFiltersOpen(true));
    closeFiltersButton?.addEventListener("click", () => setFiltersOpen(false));
    filterBackdrop?.addEventListener("click", () => setFiltersOpen(false));
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") setFiltersOpen(false);
    });

    clearFiltersButton?.addEventListener("click", () => {
        selectedCategories.clear();
        selectedIngredientFilters.clear();
        selectedTagFilters.clear();
        onlyFavorites = false;
        searchQuery = "";
        if (searchInput) searchInput.value = "";
        document.querySelectorAll(".categories input[type='checkbox']").forEach(cb => {
            cb.checked = false;
        });
        renderRecipes();
    });

    function syncFavoriteFilterButton() {
        if (!favoritesFilterButton) return;
        favoritesFilterButton.classList.toggle("is-active", onlyFavorites);
        favoritesFilterButton.setAttribute("aria-pressed", String(onlyFavorites));
        favoritesFilterButton.textContent = onlyFavorites ? "★ Omiljeno" : "☆ Omiljeno";
    }

    favoritesFilterButton?.addEventListener("click", () => {
        onlyFavorites = !onlyFavorites;
        syncFavoriteFilterButton();
        renderRecipes();
    });

    searchInput?.addEventListener("input", event => {
        searchQuery = event.target.value;
        renderRecipes();
    });

    sortSelect?.addEventListener("change", event => {
        sortMode = event.target.value;
        renderRecipes();
    });

    // ==========================================
    // 13b. IZVOZ I UVOZ JSON BEKAPA
    // ==========================================

    exportBackupButton?.addEventListener("click", async () => {
        try {
            const recipes = await getAllRecipes();

            const payload = {
                app: "Moj kuvar",
                version: 2,
                exportedAt: new Date().toISOString(),
                meta: metaState,
                recipes
            };

            const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: "application/json;charset=utf-8"
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            const dateStamp = new Date().toISOString().slice(0, 10);
            a.href = url;
            a.download = `moj-kuvar-backup-${dateStamp}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            showToast("Bekap je izvezen. Mediji ostaju na Google Drive-u.", "success");
        } catch (error) {
            console.error("Greška pri izvozu bekapa:", error);
            showToast("Nije moguće izvesti bekap.", "error");
        }
    });

    // Stari bekap je slike i video čuvao u samom JSON fajlu (base64).
    // Pri uvozu ih prebacujemo na Drive i u zapisu ostavljamo samo ID fajla.
    async function moveInlineMediaToDrive(value) {
        if (Array.isArray(value)) {
            const list = [];
            for (const item of value) list.push(await moveInlineMediaToDrive(item));
            return list;
        }

        if (value && typeof value === "object") {
            const copy = {};
            for (const [key, item] of Object.entries(value)) {
                copy[key] = await moveInlineMediaToDrive(item);
            }
            return copy;
        }

        if (typeof value !== "string" || !value.startsWith("data:")) return value;

        const blob = await (await fetch(value)).blob();
        const mime = blob.type || "application/octet-stream";
        const extension = (mime.split("/")[1] || "bin").split(";")[0].replace("jpeg", "jpg");
        const fileName = `uvoz-${Date.now()}-${Math.random().toString(16).slice(2, 8)}.${extension}`;
        const uploaded = await uploadMedia(new File([blob], fileName, { type: mime }));
        return uploaded.url;
    }

    importBackupButton?.addEventListener("click", () => {
        if (!importBackupFileInput) return;
        importBackupFileInput.value = "";
        importBackupFileInput.click();
    });

    importBackupFileInput?.addEventListener("change", async event => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const parsed = JSON.parse(await file.text());
            const incomingRecipes = Array.isArray(parsed?.recipes)
                ? parsed.recipes
                : Array.isArray(parsed)
                    ? parsed
                    : null;

            if (!incomingRecipes) {
                showToast("Fajl nije ispravan bekap aplikacije Moj kuvar.", "error");
                return;
            }

            if (parsed.meta && typeof parsed.meta === "object") {
                metaState = {
                    tags: Array.isArray(parsed.meta.tags) ? parsed.meta.tags : metaState.tags,
                    categories: Array.isArray(parsed.meta.categories) ? parsed.meta.categories : metaState.categories,
                    ingredients: Array.isArray(parsed.meta.ingredients) ? parsed.meta.ingredients : metaState.ingredients
                };
                saveMeta();
            }

            const existingRecipes = await getAllRecipes();
            const existingIds = new Set(existingRecipes.map(recipe => recipe.id));
            // Isti recept se prepoznaje po nazivu i vremenu nastanka, da uvoz
            // istog fajla dvaput ne pravi duple recepte i duple slike.
            const existingKeys = new Set(
                existingRecipes.map(recipe => `${recipe.name || ""}|${recipe.createdAt || ""}`)
            );

            let importedCount = 0;
            let skippedCount = 0;

            for (const item of incomingRecipes) {
                const recipeToSave = normalizeImportedRecipe(
                    await moveInlineMediaToDrive({ ...item })
                );
                const key = `${recipeToSave.name || ""}|${recipeToSave.createdAt || ""}`;

                if (recipeToSave.id != null && existingIds.has(recipeToSave.id)) {
                    await updateRecipe(recipeToSave);
                    existingKeys.add(key);
                } else if (existingKeys.has(key)) {
                    skippedCount++;
                    continue;
                } else {
                    delete recipeToSave.id;
                    await saveRecipe(recipeToSave);
                    existingKeys.add(key);
                }
                importedCount++;
            }

            rebuildFilterAndEditorLists();
            await renderRecipes({ refreshDb: true });
            showToast(
                skippedCount
                    ? `Uvezeno recepata: ${importedCount}. Preskočeno (već postoji): ${skippedCount}.`
                    : `Uvezeno recepata: ${importedCount}.`,
                "success"
            );
        } catch (error) {
            console.error("Greška pri uvozu bekapa:", error);
            showToast("Nije moguće uvesti bekap fajl.", "error");
        }
    });

    // Čišćenje medija za vlasnika ide u pozadini, posle prvog prikaza,
    // da se recepti vide odmah i kad Drive radi sporo.
    async function runMediaMaintenance() {
        // Starije slike stoje u kuvar.json kao base64. Prebacujemo ih na Drive,
        // da brisanje recepta može da obriše i njegove fajlove.
        let changed = false;
        try {
            const migration = await migrateInlineMedia();
            if (migration.moved) {
                changed = true;
                showToast(`Slike i video su premešteni na Drive: ${migration.moved}.`, "success");
            }
            if (migration.failed) {
                showToast(`Nije premešteno fajlova: ${migration.failed}.`, "error");
            }
        } catch (error) {
            console.error("Premeštanje slika na Drive nije uspelo:", error);
            showToast("Slike nisu premeštene na Drive.", "error");
        }

        // Slike i video koji su ručno obrisani na Drive-u uklanjaju se iz recepata.
        try {
            const removedRefs = await pruneMissingMedia();
            if (removedRefs) {
                changed = true;
                showToast(`Uklonjeno slika i videa kojih nema na Drive-u: ${removedRefs}.`, "info");
            }
        } catch (error) {
            console.error("Provera slika na Drive-u nije uspela:", error);
        }

        if (changed) {
            await renderRecipes({ refreshDb: true });
        }
    }

    // ==========================================
    // 14. POČETNO UČITAVANJE
    // ==========================================

    syncFavoriteToggleUI();
    syncFavoriteFilterButton();
    renderRatingScale();
    await renderRecipes({ refreshDb: true });
    replaceHistory({ page: "home" });
    showPage("home");
    console.log("Moj kuvar je uspešno pokrenut.");

    // Gost ne menja podatke, pa preskačemo premeštanje i proveru.
    if (!guestMode) {
        runMediaMaintenance();
    }

});