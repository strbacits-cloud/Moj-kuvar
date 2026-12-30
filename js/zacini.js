// Stranica „Začini" i „Saveti": stablo grupa i podgrupa sa unosima.
// Ista forma za obe strane; razlika je samo odakle se čitaju i gde se čuvaju podaci.
// Nezavisna je od recepata: svoja pretraga, svoje grupe, svoj prikaz.
// Podaci stoje u kuvar.json na Google Drive-u (polja „zacini" i „saveti").
// Gost (?gost=1) samo gleda; vlasnik pravi i menja grupe i unose.
// Levo se klikne grupa ili unos; desno je uvek samo jedna kartica.

// window.TREE_KIND = "saveti" za stranu Saveti; inače je „zacini".
const TREE_KIND = window.TREE_KIND === "saveti" ? "saveti" : "zacini";
const TREE_ROOT_LABEL = TREE_KIND === "saveti" ? "Saveti" : "Začini";
const readTree = TREE_KIND === "saveti" ? getSaveti : getZacini;
const writeTree = TREE_KIND === "saveti" ? saveSaveti : saveZacini;
const readTreeSeed = TREE_KIND === "saveti" ? loadSavetiSeed : loadZaciniSeed;

document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // 1. ELEMENTI
    // ==========================================

    const treePanel = document.getElementById("zaciniTreePanel");
    const treeEl = document.getElementById("zaciniTree");
    const mainEl = document.getElementById("zaciniMain");
    const searchInput = document.getElementById("zaciniSearch");
    const summaryEl = document.getElementById("zaciniSummary");
    const addRootGroupBtn = document.getElementById("addRootGroup");
    const openTreeBtn = document.getElementById("openTree");
    const closeTreeBtn = document.getElementById("closeTree");
    const treeBackdrop = document.getElementById("treeBackdrop");
    const themeToggleButton = document.getElementById("themeToggle");

    const nodeModal = document.getElementById("nodeModal");
    const nodeModalTitle = document.getElementById("nodeModalTitle");
    const nodeForm = document.getElementById("nodeForm");
    const nodeTitleInput = document.getElementById("nodeTitleInput");
    const nodeLinesField = document.getElementById("nodeLinesField");
    const nodeLinesInput = document.getElementById("nodeLinesInput");
    const nodeGroupField = document.getElementById("nodeGroupField");
    const nodeGroupSelect = document.getElementById("nodeGroupSelect");
    const nodeImageField = document.getElementById("nodeImageField");
    const nodeImageLabel = nodeModal.querySelector('label[for="nodeImageInput"]');
    const nodeImagePreview = document.getElementById("nodeImagePreview");
    const nodeImageEmpty = document.getElementById("nodeImageEmpty");
    const nodeImageInput = document.getElementById("nodeImageInput");
    const nodeImageRemove = document.getElementById("nodeImageRemove");
    const nodeDeleteBtn = document.getElementById("nodeDeleteBtn");
    const nodeSaveBtn = document.getElementById("nodeSaveBtn");
    const nodeImageLook = document.getElementById("nodeImageLook");
    const nodeTextColorInput = document.getElementById("nodeTextColor");
    const nodeColorSwatches = document.getElementById("nodeColorSwatches");
    const nodeColorCustomBtn = document.getElementById("nodeColorCustomBtn");
    const nodeOverlayInput = document.getElementById("nodeOverlay");
    const nodeOverlayValue = document.getElementById("nodeOverlayValue");
    const nodeTagsField = document.getElementById("nodeTagsField");
    const nodeTagsList = document.getElementById("nodeTagsList");
    const tagsBar = document.getElementById("zaciniTagsBar");
    const tagsList = document.getElementById("zaciniTagsList");
    const editTagsBtn = document.getElementById("editTagsBtn");
    const reorderTreeBtn = document.getElementById("reorderTreeBtn");
    const tagsModal = document.getElementById("tagsModal");
    const tagsModalList = document.getElementById("tagsModalList");
    const tagsForm = document.getElementById("tagsForm");
    const tagInput = document.getElementById("tagInput");
    const layoutEl = document.querySelector(".zacini-layout");

    const guestMode = typeof isGuestMode === "function" && isGuestMode();
    if (guestMode) document.body.classList.add("guest-mode");


    // ==========================================
    // 2. TAMNA TEMA (isti ključ kao kod recepata)
    // ==========================================

    const THEME_STORAGE_KEY = "mojKuvarTheme_v1";
    let currentTheme = localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";

    function applyTheme(theme) {
        const dark = theme === "dark";
        document.documentElement.classList.toggle("dark", dark);
        if (!themeToggleButton) return;
        themeToggleButton.textContent = dark ? "☀️" : "🌙";
        themeToggleButton.setAttribute("aria-pressed", String(dark));
        themeToggleButton.setAttribute("aria-label", dark ? "Uključi svetlu temu" : "Uključi tamnu temu");
    }

    applyTheme(currentTheme);

    themeToggleButton?.addEventListener("click", () => {
        currentTheme = currentTheme === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
        applyTheme(currentTheme);
    });


    // ==========================================
    // 3. PORUKE I POTVRDA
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

    const confirmModal = document.getElementById("confirmModal");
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


    // ==========================================
    // 4. STANJE
    // ==========================================

    let tree = { nodes: [], tags: [] };
    // Izabrana grupa ili unos (jedan čvor).
    let selectedNodeId = null;
    let searchQuery = "";
    // Aktivna oznaka (filter); null znači da filter nije uključen.
    let activeTag = null;
    // Režim uređivanja redosleda u drvetu (gore/dole).
    let reorderMode = false;
    // Koje su grupe otvorene u drvetu (prikazuju podgrupe i unose).
    const expandedGroups = new Set();
    // Telefon: u panelu „Grupe" se vidi samo jedan nivo; ovo je grupa koja je otvorena.
    const mobileQuery = window.matchMedia("(max-width: 800px)");
    let mobileGroupId = null;


    // ==========================================
    // 5. POMOĆNE FUNKCIJE ZA DRVO
    // ==========================================

    function makeId(prefix) {
        return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    }

    function makeGroup(title) {
        return { id: makeId("g"), type: "group", title, image: "", textColor: "#ffffff", overlay: 45, children: [] };
    }

    function makeItem(title, lines = []) {
        return { id: makeId("i"), type: "item", title, lines, image: "", textColor: "#ffffff", overlay: 45, tags: [] };
    }

    // Spisak oznaka (kuhinja) za filter.
    function tagsOfTree() {
        return Array.isArray(tree.tags) ? tree.tags : [];
    }

    // Nađe čvor: { node, list, index, parent, path } (path = grupe iznad njega).
    function locateNode(id, nodes = tree.nodes, parent = null, trail = []) {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (node.id === id) return { node, list: nodes, index: i, parent, path: trail };
            if (node.type === "group") {
                const found = locateNode(id, node.children, node, [...trail, node]);
                if (found) return found;
            }
        }
        return null;
    }

    function countItemsDeep(nodes) {
        let count = 0;
        nodes.forEach(node => {
            if (node.type === "item") count += 1;
            else count += countItemsDeep(node.children);
        });
        return count;
    }

    function countGroupsDeep(nodes) {
        let count = 0;
        nodes.forEach(node => {
            if (node.type === "group") count += 1 + countGroupsDeep(node.children);
        });
        return count;
    }

    // Svi čvorovi sa putanjom (za pretragu).
    function flattenTree(nodes = tree.nodes, parent = null, trail = []) {
        const out = [];
        nodes.forEach(node => {
            out.push({ node, parent, trail });
            if (node.type === "group") {
                out.push(...flattenTree(node.children, node, [...trail, node]));
            }
        });
        return out;
    }

    // Sve grupe sa dubinom (za padajuću listu u formi unosa).
    function listAllGroups(nodes = tree.nodes, depth = 0, out = []) {
        nodes.forEach(node => {
            if (node.type !== "group") return;
            out.push({ node, depth });
            listAllGroups(node.children, depth + 1, out);
        });
        return out;
    }

    function normalizeText(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/đ/g, "d")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }

    function plural(count, one, many) {
        return `${count} ${count === 1 ? one : many}`;
    }

    function el(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text != null) element.textContent = text;
        return element;
    }


    // ==========================================
    // 6. ČUVANJE NA DRIVE
    // ==========================================

    async function persistTree() {
        try {
            await writeTree(tree);
            return true;
        } catch (error) {
            console.error("Čuvanje nije uspelo:", error);
            showToast(error.message || "Čuvanje nije uspelo.", "error");
            return false;
        }
    }


    // ==========================================
    // 7. PRIKAZ: DRVO GRUPA
    // ==========================================

    function renderTree() {
        treeEl.innerHTML = "";

        if (!tree.nodes.length) {
            treeEl.appendChild(el("p", "zt-empty", "Još nema grupa."));
            return;
        }

        // Telefon: spisak grupa jedan po jedan nivo (bez uvlačenja).
        // U režimu redosleda ostaje obično drvo.
        if (mobileQuery.matches && !reorderMode) {
            renderTreeMobile();
            return;
        }

        tree.nodes.forEach(node => treeEl.appendChild(buildTreeBranch(node, null)));
    }

    // Prikaz grupa na telefonu: prvo nivo grana, pa deca izabrane grupe.
    function renderTreeMobile() {
        let current = null;
        if (mobileGroupId) {
            const found = locateNode(mobileGroupId);
            if (found && found.node.type === "group") current = found;
        }
        if (!current) mobileGroupId = null;

        if (current) {
            const nav = el("div", "ztm-nav");
            const backBtn = el("button", "ztm-back", "‹ Nazad");
            backBtn.type = "button";
            backBtn.addEventListener("click", () => {
                const parentGroup = current.path[current.path.length - 1];
                mobileGroupId = parentGroup ? parentGroup.id : null;
                renderTree();
            });
            nav.appendChild(backBtn);
            const trail = [TREE_ROOT_LABEL, ...current.path.map(g => g.title), current.node.title];
            nav.appendChild(el("span", "ztm-path", trail.join(" › ")));
            treeEl.appendChild(nav);
        }

        const nodes = current ? current.node.children : tree.nodes;
        if (!nodes.length) {
            treeEl.appendChild(el("p", "zt-empty", "Ova grupa je prazna."));
            return;
        }

        const list = el("div", "ztm-list");
        nodes.forEach(node => {
            const row = el("button", "ztm-row" + (node.type === "group" ? " is-group" : " is-item")
                + (node.id === selectedNodeId ? " is-selected" : ""));
            row.type = "button";
            row.appendChild(el("span", "ztm-name", node.title));
            if (node.type === "group") {
                if (node.children.length) {
                    row.appendChild(el("span", "ztm-info", String(countItemsDeep(node.children))));
                }
                row.appendChild(el("span", "ztm-arrow", "›"));
            }
            row.addEventListener("click", () => {
                if (node.type === "group") {
                    // Grupa se otvara u panelu i prikazuje se u glavnom delu.
                    mobileGroupId = node.id;
                    selectedNodeId = node.id;
                    if (searchQuery) {
                        searchQuery = "";
                        searchInput.value = "";
                    }
                    activeTag = null;
                    renderAll();
                } else {
                    // Unos se prikazuje i panel se zatvara.
                    selectNode(node.id);
                }
            });
            list.appendChild(row);
        });
        treeEl.appendChild(list);
    }

    function buildTreeBranch(node, parent) {
        const branch = document.createElement("div");
        branch.className = "zt-branch";

        const row = document.createElement("div");
        row.className = "zt-row" + (node.id === selectedNodeId ? " is-selected" : "");
        if (node.type === "item") row.classList.add("zt-row-item");

        if (node.type === "group") {
            const hasChildren = node.children.length > 0;
            const arrow = el("button", "zt-arrow", hasChildren ? (expandedGroups.has(node.id) ? "▾" : "▸") : "");
            arrow.type = "button";
            arrow.disabled = !hasChildren;
            arrow.setAttribute(
                "aria-label",
                expandedGroups.has(node.id) ? "Zatvori grupu" : "Otvori grupu"
            );
            arrow.addEventListener("click", event => {
                event.stopPropagation();
                toggleExpanded(node.id);
            });
            row.appendChild(arrow);
        } else {
            const spacer = el("span", "zt-arrow");
            row.appendChild(spacer);
        }

        const titleBtn = el("button", "zt-title", node.title);
        titleBtn.type = "button";
        titleBtn.title = node.title;

        if (node.type === "group") {
            titleBtn.addEventListener("click", () => selectNode(node.id));
            row.appendChild(titleBtn);

            if (node.children.length) {
                row.appendChild(el("span", "zt-count", String(countItemsDeep(node.children))));
            }
        } else {
            titleBtn.addEventListener("click", () => selectNode(node.id));
            row.appendChild(titleBtn);
        }

        if (reorderMode && !guestMode) {
            const siblings = parent ? parent.children : tree.nodes;
            const index = siblings.indexOf(node);
            const sortGroup = el("div", "zt-sort");
            const upBtn = el("button", "zt-move-btn", "▲");
            upBtn.type = "button";
            upBtn.title = `Pomeri ${node.title} gore`;
            upBtn.setAttribute("aria-label", `Pomeri ${node.title} gore`);
            upBtn.disabled = index === 0;
            upBtn.addEventListener("click", event => {
                event.stopPropagation();
                moveNode(node, parent, -1);
            });
            const downBtn = el("button", "zt-move-btn", "▼");
            downBtn.type = "button";
            downBtn.title = `Pomeri ${node.title} dole`;
            downBtn.setAttribute("aria-label", `Pomeri ${node.title} dole`);
            downBtn.disabled = index === siblings.length - 1;
            downBtn.addEventListener("click", event => {
                event.stopPropagation();
                moveNode(node, parent, 1);
            });
            sortGroup.appendChild(upBtn);
            sortGroup.appendChild(downBtn);
            row.appendChild(sortGroup);
        }

        branch.appendChild(row);

        if (node.type === "group" && expandedGroups.has(node.id) && node.children.length) {
            const childrenBox = el("div", "zt-children");
            node.children.forEach(child => childrenBox.appendChild(buildTreeBranch(child, node)));
            branch.appendChild(childrenBox);
        }

        return branch;
    }

    // Pomera čvor (grupu, podgrupu ili unos) gore/dole među braćom.
    async function moveNode(node, parent, delta) {
        const siblings = parent ? parent.children : tree.nodes;
        const index = siblings.indexOf(node);
        const target = index + delta;
        if (index < 0 || target < 0 || target >= siblings.length) return;
        [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
        renderAll();
        await persistTree();
    }

    function toggleExpanded(id) {
        if (expandedGroups.has(id)) expandedGroups.delete(id);
        else expandedGroups.add(id);
        renderTree();
    }

    function selectNode(id) {
        const found = locateNode(id);
        if (!found) return;

        selectedNodeId = id;
        found.path.forEach(group => expandedGroups.add(group.id));
        if (found.node.type === "group") expandedGroups.add(id);

        if (searchQuery) {
            searchQuery = "";
            searchInput.value = "";
        }
        activeTag = null;

        // Na telefonu se drvo zatvara posle izbora.
        closeTreePanel();

        renderAll();
    }

    // Panel „Grupe" na telefonu: izlazi sa leve strane i zatvara se.
    function openTreePanel() {
        treePanel.classList.add("is-open");
        document.body.classList.add("tree-open");
        if (treeBackdrop) treeBackdrop.hidden = false;
        openTreeBtn.setAttribute("aria-expanded", "true");
    }

    function closeTreePanel() {
        treePanel.classList.remove("is-open");
        document.body.classList.remove("tree-open");
        if (treeBackdrop) treeBackdrop.hidden = true;
        openTreeBtn.setAttribute("aria-expanded", "false");
    }


    // ==========================================
    // 8. PRIKAZ: GLAVNI DEO (jedna kartica)
    // ==========================================

    function renderAll() {
        renderTagsBar();
        renderTree();
        renderMain();
        summaryEl.textContent = plural(countItemsDeep(tree.nodes), "unos", "unosa");
    }

    function buildBreadcrumb(found) {
        const breadcrumb = el("div", "zc-breadcrumb");

        const rootBtn = el("button", null, TREE_ROOT_LABEL);
        rootBtn.type = "button";
        rootBtn.addEventListener("click", () => {
            const firstGroup = tree.nodes.find(n => n.type === "group");
            if (firstGroup) selectNode(firstGroup.id);
        });
        breadcrumb.appendChild(rootBtn);

        found.path.forEach(ancestor => {
            breadcrumb.appendChild(document.createTextNode(" › "));
            const btn = el("button", null, ancestor.title);
            btn.type = "button";
            btn.addEventListener("click", () => selectNode(ancestor.id));
            breadcrumb.appendChild(btn);
        });

        breadcrumb.appendChild(document.createTextNode(" › "));
        breadcrumb.appendChild(el("span", "zc-breadcrumb-current", found.node.title));
        return breadcrumb;
    }

    function renderMain() {
        mainEl.innerHTML = "";

        if (searchQuery.trim()) {
            renderSearchResults();
            return;
        }

        if (activeTag) {
            renderTagResults();
            return;
        }

        const found = selectedNodeId ? locateNode(selectedNodeId) : null;

        if (!found) {
            const box = el("div", "zc-empty");
            box.appendChild(el("strong", null, "Još nema grupa."));
            box.appendChild(document.createTextNode("Napravi prvu granu i onda u njoj podgrupe i unose."));
            mainEl.appendChild(box);
            return;
        }

        mainEl.appendChild(buildBreadcrumb(found));

        if (found.node.type === "group") {
            renderGroupPage(found);
        } else {
            renderItemPage(found);
        }
    }

    // Boja teksta i prekrivka preko pozadinske slike.
    // Prekrivka je tamna kad je tekst svetao, a svetla kad je tekst tamniji.
    function applyImageLook(element, node) {
        const color = /^#[0-9a-fA-F]{6}$/.test(node.textColor || "") ? node.textColor : "#ffffff";
        const overlayNumber = Number(node.overlay);
        const overlay = Number.isFinite(overlayNumber) ? Math.min(80, Math.max(0, overlayNumber)) : 45;
        const hex = color.slice(1);
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        element.style.setProperty("--zc-text-color", color);
        element.style.setProperty("--zc-overlay-color", luminance > 0.55 ? "0, 0, 0" : "255, 255, 255");
        element.style.setProperty("--zc-overlay", String(overlay / 100));
    }

    // Pozadinska slika (grupe ili kartice). Prazan alt jer je ukras.
    function makeBgImage(url) {
        const bg = document.createElement("img");
        bg.className = "zc-bg-img";
        bg.alt = "";
        bg.setAttribute("aria-hidden", "true");
        if (typeof setProgressiveImageSrc === "function") setProgressiveImageSrc(bg, url);
        else bg.src = url;
        return bg;
    }

    function renderGroupPage(found) {
        const group = found.node;

        // Cela grupa je jedna ploča; slika grupe je pozadina ploče.
        const panel = el("div", "zc-panel" + (group.image ? " zc-panel-image" : ""));
        if (group.image) {
            panel.appendChild(makeBgImage(group.image));
            applyImageLook(panel, group);
        }

        const body = el("div", "zc-panel-body");

        const head = el("div", "zc-head");
        const headText = el("div");
        headText.appendChild(el("h2", "zc-title", group.title));

        const directGroups = group.children.filter(child => child.type === "group").length;
        const totalItems = countItemsDeep(group.children);
        headText.appendChild(el("p", "zc-sub", `${plural(directGroups, "podgrupa", "podgrupa")} · ${plural(totalItems, "unos", "unosa")}`));
        head.appendChild(headText);

        if (!guestMode) {
            const actions = el("div", "zc-actions");

            actions.appendChild(makeButton("+ Podgrupa", "Dodaj podgrupu u ovu grupu", "zc-btn is-main", () => {
                openGroupModal({ mode: "create", parent: group });
            }));

            actions.appendChild(makeButton("+ Unos", "Dodaj novi unos u ovu grupu", "zc-btn", () => {
                openItemModal({ mode: "create", groupId: group.id });
            }));

            actions.appendChild(makeButton("✎ Izmeni", "Izmeni grupu i sliku", "zc-btn", () => {
                openGroupModal({ mode: "edit", group });
            }));

            head.appendChild(actions);
        }

        body.appendChild(head);
        panel.appendChild(body);
        mainEl.appendChild(panel);
    }

    function renderItemPage(found) {
        const item = found.node;

        const card = el("article", "zc-card zc-card-single" + (item.image ? " zc-card-image" : ""));
        if (item.image) {
            card.appendChild(makeBgImage(item.image));
            applyImageLook(card, item);
        }

        const body = el("div", "zc-card-body");

        const head = el("div", "zc-card-head");
        head.appendChild(el("h3", null, item.title));

        if (!guestMode) {
            const tools = el("div", "zc-card-tools");
            tools.appendChild(makeButton("✎ Izmeni", "Izmeni unos", "zc-btn", () => {
                openItemModal({ mode: "edit", item });
            }));
            head.appendChild(tools);
        }

        body.appendChild(head);

        if (item.lines.length) {
            const list = el("ul", "zc-lines");
            item.lines.forEach(line => list.appendChild(el("li", null, line)));
            body.appendChild(list);
        } else {
            body.appendChild(el("p", "zc-card-empty", "Nema opisa."));
        }

        card.appendChild(body);
        mainEl.appendChild(card);
    }

    function makeButton(label, title, className, onClick) {
        const btn = el("button", className, label);
        btn.type = "button";
        btn.title = title;
        btn.setAttribute("aria-label", title);
        btn.addEventListener("click", onClick);
        return btn;
    }

    // Rezultati pretrage u svim grupama.
    function renderSearchResults() {
        const query = normalizeText(searchQuery.trim());
        const matches = flattenTree().filter(({ node }) => {
            if (normalizeText(node.title).includes(query)) return true;
            if (node.type === "item" && node.lines.some(line => normalizeText(line).includes(query))) return true;
            return false;
        });

        const head = el("div", "zc-head");
        const headText = el("div");
        headText.appendChild(el("h2", "zc-title", "Rezultati pretrage"));
        headText.appendChild(el("p", "zc-sub", `Nađeno: ${plural(matches.length, "stavka", "stavki")} za „${searchQuery.trim()}“`));
        head.appendChild(headText);

        if (!guestMode) {
            const actions = el("div", "zc-actions");
            actions.appendChild(makeButton("✕ Obriši pretragu", "Vrati se na grupe", "zc-btn", () => {
                searchQuery = "";
                searchInput.value = "";
                renderAll();
            }));
            head.appendChild(actions);
        }
        mainEl.appendChild(head);

        if (!matches.length) {
            mainEl.appendChild(el("p", "zc-empty", "Nema rezultata. Probaj drugu reč."));
            return;
        }

        const grid = el("div", "zc-grid");
        matches.forEach(({ node, trail }) => {
            const pathText = [TREE_ROOT_LABEL, ...trail.map(group => group.title)].join(" › ");

            if (node.type === "group") {
                const card = el("article", "zc-card zc-card-group");
                const openBtn = el("button", "zc-card-open");
                openBtn.type = "button";
                openBtn.appendChild(el("p", "zc-path", pathText));
                const heading = document.createElement("h3");
                heading.appendChild(el("span", "zc-group-arrow", "▸"));
                heading.appendChild(document.createTextNode(node.title));
                openBtn.appendChild(heading);
                openBtn.appendChild(el("p", "zc-card-meta",
                    `${plural(node.children.filter(c => c.type === "group").length, "podgrupa", "podgrupa")} · ${plural(countItemsDeep(node.children), "unos", "unosa")}`));
                openBtn.addEventListener("click", () => selectNode(node.id));
                card.appendChild(openBtn);
                grid.appendChild(card);
            } else {
                const card = el("article", "zc-card zc-result-item");
                card.appendChild(el("p", "zc-path", pathText));
                card.appendChild(el("h3", null, node.title));
                if (node.lines.length) {
                    const list = el("ul", "zc-lines");
                    node.lines.forEach(line => list.appendChild(el("li", null, line)));
                    card.appendChild(list);
                }
                card.addEventListener("click", () => selectNode(node.id));
                grid.appendChild(card);
            }
        });
        mainEl.appendChild(grid);
    }


    // Oznake (kuhinje): filter iznad drveta.
    function renderTagsBar() {
        const tags = tagsOfTree();
        tagsList.innerHTML = "";

        if (!tags.length && guestMode) {
            tagsBar.hidden = true;
        } else {
            tagsBar.hidden = false;
        }

        tags.forEach(tag => {
            const chip = el("button", "zc-tag-chip" + (activeTag === tag ? " is-active" : ""), tag);
            chip.type = "button";
            chip.setAttribute("aria-pressed", String(activeTag === tag));
            chip.addEventListener("click", () => {
                activeTag = activeTag === tag ? null : tag;
                if (searchQuery) {
                    searchQuery = "";
                    searchInput.value = "";
                }
                closeTreePanel();
                renderAll();
            });
            tagsList.appendChild(chip);
        });

        if (!tags.length) {
            tagsList.appendChild(el("span", "zc-tags-empty", "Još nema oznaka."));
        }

        const filtering = !!activeTag;
        layoutEl.classList.toggle("is-tag-filter", filtering);
        openTreeBtn.hidden = filtering;
    }

    // Rezultati filtera: svi začini sa izabranom oznakom, iz svih grupa.
    function renderTagResults() {
        const tag = activeTag;
        const matches = flattenTree().filter(({ node }) =>
            node.type === "item" && Array.isArray(node.tags) && node.tags.includes(tag));

        const head = el("div", "zc-head");
        const headText = el("div");
        headText.appendChild(el("h2", "zc-title", `Oznaka: ${tag}`));
        headText.appendChild(el("p", "zc-sub", `Nađeno: ${plural(matches.length, "stavka", "stavki")}`));
        head.appendChild(headText);

        const actions = el("div", "zc-actions");
        actions.appendChild(makeButton("✕ Prikaži sve grupe", "Isključi filter oznake", "zc-btn", () => {
            activeTag = null;
            renderAll();
        }));
        head.appendChild(actions);
        mainEl.appendChild(head);

        if (!matches.length) {
            mainEl.appendChild(el("p", "zc-empty", "Nema stavki sa ovom oznakom. Otvori stavku i štikliraj oznaku."));
            return;
        }

        const grid = el("div", "zc-grid");
        matches.forEach(({ node, trail }) => {
            const card = el("article", "zc-card zc-result-item");
            card.appendChild(el("p", "zc-path", [TREE_ROOT_LABEL, ...trail.map(group => group.title)].join(" › ")));
            card.appendChild(el("h3", null, node.title));
            if (node.lines.length) {
                const list = el("ul", "zc-lines");
                node.lines.forEach(line => list.appendChild(el("li", null, line)));
                card.appendChild(list);
            }
            card.addEventListener("click", () => selectNode(node.id));
            grid.appendChild(card);
        });
        mainEl.appendChild(grid);
    }

    // Modal za uređivanje spiska oznaka (samo vlasnik).
    function renderTagsModal() {
        const tags = tagsOfTree();
        tagsModalList.innerHTML = "";

        if (!tags.length) {
            tagsModalList.appendChild(el("li", "zm-tag-empty", "Još nema oznaka."));
            return;
        }

        tags.forEach((tag, index) => {
            const li = document.createElement("li");

            const sortGroup = el("div", "zm-tag-sort");
            const upBtn = makeButton("▲", `Pomeri ${tag} gore`, "zm-tag-move-btn", () => moveTag(tag, -1));
            upBtn.disabled = index === 0;
            const downBtn = makeButton("▼", `Pomeri ${tag} dole`, "zm-tag-move-btn", () => moveTag(tag, 1));
            downBtn.disabled = index === tags.length - 1;
            sortGroup.appendChild(upBtn);
            sortGroup.appendChild(downBtn);

            const label = el("span", "zm-tag-name", tag);
            li.appendChild(sortGroup);
            li.appendChild(label);
            li.appendChild(makeButton("Obriši", `Obriši oznaku ${tag}`, "zc-btn zc-btn-danger", async () => {
                const ok = await showConfirm(`Obrisati oznaku „${tag}"? Skinuti će se i sa svih stavki.`, "Obriši oznaku");
                if (ok) removeTag(tag);
            }));
            tagsModalList.appendChild(li);
        });
    }

    // Pomera oznaku gore ili dole (-1 / +1).
    async function moveTag(tag, delta) {
        const tags = tagsOfTree();
        const index = tags.indexOf(tag);
        const target = index + delta;
        if (index < 0 || target < 0 || target >= tags.length) return;
        [tags[index], tags[target]] = [tags[target], tags[index]];
        tree.tags = tags;
        renderTagsModal();
        renderAll();
        await persistTree();
    }

    function openTagsModal() {
        renderTagsModal();
        tagsModal.hidden = false;
        document.body.style.overflow = "hidden";
        tagInput.focus();
    }

    function closeTagsModal() {
        tagsModal.hidden = true;
        document.body.style.overflow = "";
    }

    async function removeTag(tag) {
        tree.tags = tagsOfTree().filter(existing => existing !== tag);
        flattenTree().forEach(({ node }) => {
            if (node.type === "item" && Array.isArray(node.tags)) {
                node.tags = node.tags.filter(existing => existing !== tag);
            }
        });
        if (activeTag === tag) activeTag = null;
        renderTagsModal();
        renderAll();
        await persistTree();
    }

    tagsForm.addEventListener("submit", async event => {
        event.preventDefault();
        const tag = tagInput.value.trim();
        if (!tag) return;
        if (tagsOfTree().some(existing => existing.toLowerCase() === tag.toLowerCase())) {
            showToast("Oznaka već postoji.", "error");
            return;
        }
        tree.tags = [...tagsOfTree(), tag];
        tagInput.value = "";
        renderTagsModal();
        renderAll();
        await persistTree();
        tagInput.focus();
    });

    // ==========================================
    // 9. BRISANJE (samo vlasnik, iz modala)
    // ==========================================

    async function deleteGroup(group) {
        const found = locateNode(group.id);
        if (!found) return;

        const items = countItemsDeep(group.children);
        const groups = countGroupsDeep(group.children);
        const message = items || groups
            ? `Obrisati grupu „${group.title}" i sve u njoj (${plural(groups, "podgrupa", "podgrupa")}, ${plural(items, "unos", "unosa")})?`
            : `Obrisati grupu „${group.title}"?`;

        const ok = await showConfirm(message, "Obriši grupu");
        if (!ok) return;

        found.list.splice(found.index, 1);

        if (!locateNode(selectedNodeId)) {
            selectedNodeId = found.parent
                ? found.parent.id
                : (tree.nodes.find(n => n.type === "group")?.id || null);
        }

        renderAll();
        await persistTree();
    }

    async function deleteItem(item) {
        const found = locateNode(item.id);
        if (!found) return;

        const ok = await showConfirm(`Obrisati unos „${item.title}"?`, "Obriši unos");
        if (!ok) return;

        found.list.splice(found.index, 1);

        if (!locateNode(selectedNodeId)) {
            selectedNodeId = found.parent?.id || null;
        }

        renderAll();
        await persistTree();
    }


    // ==========================================
    // 10. MODAL: GRUPA I UNOS
    // ==========================================

    let modalState = null;

    function renderImagePreview() {
        const image = modalState?.image || "";
        if (nodeImageLook) nodeImageLook.hidden = !image;
        if (image) {
            nodeImagePreview.hidden = false;
            nodeImageEmpty.hidden = true;
            nodeImageRemove.hidden = false;
            nodeImagePreview.src = "";
            if (typeof setProgressiveImageSrc === "function") setProgressiveImageSrc(nodeImagePreview, image);
            else nodeImagePreview.src = image;
        } else {
            nodeImagePreview.hidden = true;
            nodeImagePreview.removeAttribute("src");
            nodeImageEmpty.hidden = false;
            nodeImageRemove.hidden = true;
        }
    }

    // Polja za boju teksta i prekrivku.
    function fillLookInputs() {
        const color = modalState?.textColor || "#ffffff";
        const overlayNumber = Number(modalState?.overlay);
        const overlay = Number.isFinite(overlayNumber) ? overlayNumber : 45;
        nodeTextColorInput.value = color;
        nodeOverlayInput.value = String(overlay);
        nodeOverlayValue.textContent = `${overlay}%`;
        if (nodeColorSwatches) {
            nodeColorSwatches.querySelectorAll(".zm-swatch").forEach(btn => {
                btn.classList.toggle("is-active", btn.dataset.color.toLowerCase() === color.toLowerCase());
            });
        }
    }

    // Štikliranje oznaka (kuhinja) u modalu začina.
    function renderItemTagBoxes() {
        const tags = tagsOfTree();
        nodeTagsList.innerHTML = "";
        nodeTagsField.hidden = tags.length === 0;
        tags.forEach(tag => {
            const label = document.createElement("label");
            const box = document.createElement("input");
            box.type = "checkbox";
            box.value = tag;
            box.checked = modalState.tags.includes(tag);
            label.appendChild(box);
            label.appendChild(document.createTextNode(tag));
            nodeTagsList.appendChild(label);
        });
    }

    function openGroupModal({ mode, group = null, parent = null }) {
        modalState = {
            type: "group",
            mode,
            group,
            parent,
            image: group?.image || "",
            textColor: group?.textColor || "#ffffff",
            overlay: Number.isFinite(Number(group?.overlay)) ? Number(group.overlay) : 45,
            pendingUploads: []
        };

        if (mode === "create") {
            nodeModalTitle.textContent = parent ? "Nova podgrupa" : "Nova grana";
            nodeSaveBtn.textContent = "Dodaj";
        } else {
            nodeModalTitle.textContent = "Izmeni grupu";
            nodeSaveBtn.textContent = "Sačuvaj";
        }

        nodeTitleInput.value = group?.title || "";
        nodeLinesField.hidden = true;
        nodeGroupField.hidden = true;
        if (nodeImageLabel) nodeImageLabel.textContent = "Slika grupe";
        nodeImageField.hidden = mode !== "edit";
        nodeImageInput.value = "";
        fillLookInputs();
        nodeTagsField.hidden = true;
        nodeTagsList.innerHTML = "";
        renderImagePreview();
        nodeDeleteBtn.hidden = mode !== "edit";
        nodeDeleteBtn.textContent = "Obriši grupu";

        nodeModal.hidden = false;
        document.body.style.overflow = "hidden";
        nodeTitleInput.focus();
        nodeTitleInput.select();
    }

    function openItemModal({ mode, item = null, groupId = null }) {
        modalState = {
            type: "item",
            mode,
            item,
            image: item?.image || "",
            textColor: item?.textColor || "#ffffff",
            overlay: Number.isFinite(Number(item?.overlay)) ? Number(item.overlay) : 45,
            tags: Array.isArray(item?.tags) ? [...item.tags] : [],
            pendingUploads: []
        };

        nodeModalTitle.textContent = mode === "create" ? "Novi unos" : "Izmeni unos";
        nodeSaveBtn.textContent = mode === "create" ? "Dodaj" : "Sačuvaj";

        nodeTitleInput.value = item?.title || "";
        nodeLinesInput.value = item ? item.lines.join("\n") : "";

        // Padajuća lista svih grupa (za premeštanje unosa u drugu grupu).
        const groups = listAllGroups();
        nodeGroupSelect.innerHTML = "";
        groups.forEach(({ node, depth }) => {
            const option = document.createElement("option");
            option.value = node.id;
            option.textContent = `${"— ".repeat(depth)}${node.title}`;
            nodeGroupSelect.appendChild(option);
        });

        const currentGroupId = groupId || (item ? locateNode(item.id)?.parent?.id : "") ||
            groups[0]?.node.id || "";
        nodeGroupSelect.value = currentGroupId;

        nodeLinesField.hidden = false;
        nodeGroupField.hidden = groups.length === 0;
        if (nodeImageLabel) nodeImageLabel.textContent = "Slika kartice (pozadina)";
        nodeImageField.hidden = false;
        nodeImageInput.value = "";
        fillLookInputs();
        renderItemTagBoxes();
        renderImagePreview();
        nodeDeleteBtn.hidden = mode !== "edit";
        nodeDeleteBtn.textContent = "Obriši unos";

        nodeModal.hidden = false;
        document.body.style.overflow = "hidden";
        nodeTitleInput.focus();
        nodeTitleInput.select();
    }

    function closeNodeModal() {
        discardPendingUploads();
        nodeModal.hidden = true;
        document.body.style.overflow = "";
        modalState = null;
    }

    // Slike poslate u ovom otvaranju modala koje nisu sačuvane brišu se sa Drive-a.
    function discardPendingUploads(keepIds = []) {
        if (!modalState?.pendingUploads?.length) return;
        const keep = new Set(keepIds.filter(Boolean));
        modalState.pendingUploads.forEach(id => {
            if (keep.has(id) || typeof trashDriveFile !== "function") return;
            trashDriveFile(id).catch(error => console.error("Nova slika nije obrisana:", error));
        });
        modalState.pendingUploads = [];
    }

    nodeModal.querySelectorAll("[data-close-modal]").forEach(btn => {
        btn.addEventListener("click", closeNodeModal);
    });

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (!tagsModal.hidden) {
            closeTagsModal();
            return;
        }
        if (!nodeModal.hidden) closeNodeModal();
    });

    nodeImageInput.addEventListener("change", async () => {
        const file = nodeImageInput.files?.[0] || null;
        nodeImageInput.value = "";
        if (!file || !modalState) return;

        if (!file.type.startsWith("image/")) {
            showToast("Izaberi sliku.", "error");
            return;
        }

        showToast("Slika se šalje...", "info");

        try {
            const uploaded = await uploadMedia(file);
            if (!modalState) return;
            modalState.pendingUploads.push(uploaded.url);
            modalState.image = uploaded.url;
            renderImagePreview();
            showToast("Slika je poslata. Klikni „Sačuvaj“.", "success");
        } catch (error) {
            console.error("Slanje slike grupe nije uspelo:", error);
            showToast("Slika nije poslata.", "error");
        }
    });

    nodeImageRemove.addEventListener("click", () => {
        if (!modalState) return;
        modalState.image = "";
        renderImagePreview();
    });

    nodeTextColorInput.addEventListener("input", () => {
        if (!modalState) return;
        modalState.textColor = nodeTextColorInput.value;
        if (nodeColorSwatches) {
            nodeColorSwatches.querySelectorAll(".zm-swatch").forEach(btn => {
                btn.classList.toggle("is-active", btn.dataset.color.toLowerCase() === modalState.textColor.toLowerCase());
            });
        }
    });

    if (nodeColorSwatches) {
        nodeColorSwatches.addEventListener("click", event => {
            const swatch = event.target.closest(".zm-swatch");
            if (!swatch || !modalState) return;
            modalState.textColor = swatch.dataset.color;
            nodeTextColorInput.value = swatch.dataset.color;
            nodeColorSwatches.querySelectorAll(".zm-swatch").forEach(btn => {
                btn.classList.toggle("is-active", btn === swatch);
            });
        });
    }

    if (nodeColorCustomBtn) {
        nodeColorCustomBtn.addEventListener("click", () => {
            if (typeof nodeTextColorInput.showPicker === "function") nodeTextColorInput.showPicker();
            else nodeTextColorInput.click();
        });
    }

    nodeOverlayInput.addEventListener("input", () => {
        if (!modalState) return;
        modalState.overlay = Number(nodeOverlayInput.value);
        nodeOverlayValue.textContent = `${modalState.overlay}%`;
    });

    nodeTagsList.addEventListener("change", () => {
        if (!modalState) return;
        modalState.tags = Array.from(nodeTagsList.querySelectorAll('input[type="checkbox"]:checked'))
            .map(box => box.value);
    });

    nodeDeleteBtn.addEventListener("click", async () => {
        if (!modalState || modalState.mode !== "edit") return;
        if (modalState.type === "group" && modalState.group) {
            const group = modalState.group;
            closeNodeModal();
            await deleteGroup(group);
        } else if (modalState.type === "item" && modalState.item) {
            const item = modalState.item;
            closeNodeModal();
            await deleteItem(item);
        }
    });

    nodeForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!modalState) return;

        const title = nodeTitleInput.value.trim();
        if (!title) {
            showToast("Napiši naziv.", "error");
            nodeTitleInput.focus();
            return;
        }

        if (modalState.type === "group") {
            const { mode, group, parent, image, textColor, overlay } = modalState;

            if (mode === "create") {
                const newGroup = makeGroup(title);
                if (parent) parent.children.push(newGroup);
                else tree.nodes.push(newGroup);

                selectedNodeId = newGroup.id;
                if (parent) expandedGroups.add(parent.id);
                expandedGroups.add(newGroup.id);
                searchQuery = "";
                searchInput.value = "";
            } else if (group) {
                group.title = title;
                group.image = image || "";
                group.textColor = textColor;
                group.overlay = overlay;
                selectedNodeId = group.id;
            }

            discardPendingUploads([image]);
            closeNodeModal();
            renderAll();
            await persistTree();
            return;
        }

        // Unos
        const { mode, item, image, textColor, overlay, tags } = modalState;
        const targetGroupId = nodeGroupSelect.value;
        const targetGroup = locateNode(targetGroupId)?.node || null;

        if (!targetGroup || targetGroup.type !== "group") {
            showToast("Izaberi grupu za unos.", "error");
            return;
        }

        const lines = nodeLinesInput.value
            .split("\n")
            .map(line => line.trim())
            .filter(Boolean);

        let selectedId = null;

        const keptTags = tags.filter(tag => tagsOfTree().includes(tag));

        if (mode === "create") {
            const newItem = makeItem(title, lines);
            newItem.image = image || "";
            newItem.textColor = textColor;
            newItem.overlay = overlay;
            newItem.tags = keptTags;
            targetGroup.children.push(newItem);
            selectedId = newItem.id;
        } else if (item) {
            const found = locateNode(item.id);
            item.title = title;
            item.lines = lines;
            item.image = image || "";
            item.textColor = textColor;
            item.overlay = overlay;
            item.tags = keptTags;

            // Premeštanje u drugu grupu (ako je grupa promenjena).
            if (found && found.parent && found.parent.id !== targetGroup.id) {
                found.list.splice(found.index, 1);
                targetGroup.children.push(item);
            }
            selectedId = item.id;
        }

        // Prikaži unos u drvetu i na desnoj strani.
        const targetFound = locateNode(targetGroup.id);
        selectedNodeId = selectedId;
        if (targetFound) targetFound.path.forEach(group => expandedGroups.add(group.id));
        expandedGroups.add(targetGroup.id);
        searchQuery = "";
        searchInput.value = "";

        discardPendingUploads([image]);
        closeNodeModal();
        renderAll();
        await persistTree();
    });


    // ==========================================
    // 11. DOGAĐAJI
    // ==========================================

    searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value;
        activeTag = null;
        renderAll();
    });

    addRootGroupBtn.addEventListener("click", () => {
        openGroupModal({ mode: "create", parent: null });
    });

    openTreeBtn.addEventListener("click", () => {
        if (treePanel.classList.contains("is-open")) {
            closeTreePanel();
            return;
        }
        openTreePanel();
        // Na telefonu panel uvek počinje od prvog nivoa.
        mobileGroupId = null;
        renderTree();
    });

    closeTreeBtn?.addEventListener("click", closeTreePanel);
    treeBackdrop?.addEventListener("click", closeTreePanel);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeTreePanel();
    });

    // Promena širine ekrana (telefon ↔ računar): iscrtaj drvo na nov način.
    mobileQuery.addEventListener?.("change", () => {
        if (!mobileQuery.matches) closeTreePanel();
        renderTree();
    });

    editTagsBtn?.addEventListener("click", openTagsModal);

    reorderTreeBtn?.addEventListener("click", () => {
        reorderMode = !reorderMode;
        reorderTreeBtn.setAttribute("aria-pressed", String(reorderMode));
        reorderTreeBtn.classList.toggle("is-active", reorderMode);
        reorderTreeBtn.textContent = reorderMode ? "✓ Završi redosled" : "↕ Uredi redosled";
        renderTree();
    });
    tagsModal.querySelectorAll("[data-close-tags]").forEach(btn => {
        btn.addEventListener("click", closeTagsModal);
    });


    // ==========================================
    // 12. START: PRIJAVA, PODACI, PRIKAZ
    // ==========================================

    try {
        await waitForGoogleSignIn();
        await openDatabase();
    } catch (error) {
        console.error("Greška pri otvaranju baze:", error);
        showToast(error.message || "Google Drive nije dostupan.", "error");
        return;
    }

    const saved = readTree();

    if (saved) {
        tree = saved;
        if (!Array.isArray(tree.tags)) tree.tags = [];
    } else {
        // Prvi put: početni sadržaj iz data/zacini.json ili data/saveti.json.
        try {
            const seed = await readTreeSeed();
            if (seed) tree = seed;
        } catch (error) {
            console.error("Početni sadržaj nije učitan:", error);
        }

        if (tree.nodes.length && !guestMode) {
            try {
                await writeTree(tree);
            } catch (error) {
                console.error("Početni sadržaj nije poslat na Drive:", error);
                showToast("Početni sadržaj nije poslat na Drive.", "error");
            }
        }
    }

    // Prva grupa je izabrana; grane su otvorene u drvetu.
    const firstGroup = tree.nodes.find(node => node.type === "group");
    selectedNodeId = firstGroup ? firstGroup.id : null;
    tree.nodes.forEach(node => {
        if (node.type === "group") expandedGroups.add(node.id);
    });

    renderAll();
});
