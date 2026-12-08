(() => {
    "use strict";

    const API_BASE = "/api/menus";
    const SSE_URL = "/api/menus-sse";
    const MAX_SSE_LINES = 5;

    const state = {
        menus: [],
        activeMenuId: null,
        activeView: null,
        viewMode: "tree", // "tree" | "text"
        selectedParentId: null,
        summaryTarget: null, // { kind: "menu" | "node", id: number }
        isDemoRunning: false,
        sseRefreshTimer: null
    };

    const el = {
        menuSelect: document.getElementById("menu-select"),
        createMenuForm: document.getElementById("create-menu-form"),
        newMenuName: document.getElementById("new-menu-name"),
        btnDemo: document.getElementById("btn-demo"),
        topMessage: document.getElementById("top-message"),
        sseStatus: document.getElementById("sse-status"),

        parentSelect: document.getElementById("parent-select"),
        nodeTypeSelect: document.getElementById("node-type-select"),
        addNodeForm: document.getElementById("add-node-form"),
        btnSubmitNode: document.getElementById("btn-submit-node"),
        addFeedback: document.getElementById("add-feedback"),

        fieldsSection: document.getElementById("fields-section"),
        sectionNameLabel: document.getElementById("section-name-label"),
        inputSectionName: document.getElementById("input-section-name"),
        fieldsFlavorNote: document.getElementById("fields-flavor-note"),
        inputFlavorText: document.getElementById("input-flavor-text"),
        inputFlavorFormat: document.getElementById("input-flavor-format"),
        fieldsPhoto: document.getElementById("fields-photo"),
        inputPhotoUrl: document.getElementById("input-photo-url"),
        fieldsPrice: document.getElementById("fields-price"),
        inputPriceAmount: document.getElementById("input-price-amount"),
        inputPriceCurrency: document.getElementById("input-price-currency"),
        fieldsNutrition: document.getElementById("fields-nutrition"),
        inputNutritionCalories: document.getElementById("input-nutrition-calories"),
        inputNutritionPrep: document.getElementById("input-nutrition-prep"),

        btnToggleView: document.getElementById("btn-toggle-view"),
        viewEmpty: document.getElementById("view-empty"),
        treeContainer: document.getElementById("tree-container"),
        renderedText: document.getElementById("rendered-text"),

        btnResetSummary: document.getElementById("btn-reset-summary"),
        summaryScope: document.getElementById("summary-scope"),
        summaryEmpty: document.getElementById("summary-empty"),
        summaryList: document.getElementById("summary-list"),
        statCategories: document.getElementById("stat-categories"),
        statDrinks: document.getElementById("stat-drinks"),
        statNodes: document.getElementById("stat-nodes"),
        statAvgPrice: document.getElementById("stat-avg-price"),
        statPriceRange: document.getElementById("stat-price-range"),
        statAvgCalories: document.getElementById("stat-avg-calories"),
        statAvgPrep: document.getElementById("stat-avg-prep"),

        sseLog: document.getElementById("sse-log")
    };

    /* -------------------- HTTP & Helpers -------------------- */

    async function apiFetch(url, options = {}) {
        const config = { ...options, headers: { ...(options.headers || {}) } };
        if (config.body !== undefined) {
            config.headers["Content-Type"] = "application/json";
        }
        const res = await fetch(url, config);
        const text = await res.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = { raw: text };
            }
        }
        if (!res.ok) {
            throw new Error((data && data.error) || `Eroare HTTP ${res.status}`);
        }
        return data;
    }

    function showMessage(targetEl, text, isError = false) {
        targetEl.textContent = text;
        targetEl.className = `status-msg ${isError ? "status-err" : "status-ok"}`;
    }

    function clearMessage(targetEl) {
        targetEl.textContent = "";
        targetEl.classList.add("hidden");
    }

    function fmt2(val) {
        const n = Number(val);
        return Number.isFinite(n) ? n.toFixed(2) : "0.00";
    }

    function isComposite(type) {
        return type === "Menu" || type === "Category" || type === "Drink";
    }

    /* -------------------- Menus & View -------------------- */

    async function loadMenus(preferredMenuId = null) {
        try {
            const list = await apiFetch(API_BASE);
            state.menus = Array.isArray(list) ? list : [];
            renderMenuSelect(preferredMenuId);

            if (state.activeMenuId != null) {
                await loadActiveMenu(state.activeMenuId);
            } else {
                clearViewAndSummary();
            }
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        }
    }

    function renderMenuSelect(preferredMenuId = null) {
        el.menuSelect.innerHTML = "";
        if (state.menus.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "— Niciun meniu —";
            el.menuSelect.appendChild(opt);
            state.activeMenuId = null;
            return;
        }

        const candidate = preferredMenuId != null ? Number(preferredMenuId) : state.activeMenuId;
        const exists = state.menus.some((m) => Number(m.id) === candidate);
        state.activeMenuId = exists ? candidate : Number(state.menus[0].id);

        for (const m of state.menus) {
            const opt = document.createElement("option");
            opt.value = String(m.id);
            opt.textContent = `${m.name} (${m.childrenCount ?? 0})`;
            if (Number(m.id) === state.activeMenuId) {
                opt.selected = true;
            }
            el.menuSelect.appendChild(opt);
        }
    }

    async function loadActiveMenu(menuId, keepSummaryTarget = false) {
        if (menuId == null) {
            clearViewAndSummary();
            return;
        }
        state.activeMenuId = Number(menuId);
        if (!keepSummaryTarget || !state.summaryTarget) {
            state.summaryTarget = { kind: "menu", id: state.activeMenuId };
        }

        try {
            const viewData = await apiFetch(`${API_BASE}/${state.activeMenuId}/view`);
            state.activeView = viewData;
            populateParentSelect(viewData.tree);
            renderView();

            if (state.summaryTarget.kind === "node" && nodeExists(viewData.tree, state.summaryTarget.id)) {
                await loadNodeSummary(state.summaryTarget.id);
            } else {
                await loadMenuSummary(state.activeMenuId);
            }
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        }
    }

    function clearViewAndSummary() {
        state.activeView = null;
        state.selectedParentId = null;
        state.summaryTarget = null;

        el.parentSelect.innerHTML = "<option value=\"\">— Selectează un meniu —</option>";
        el.viewEmpty.classList.remove("hidden");
        el.treeContainer.classList.add("hidden");
        el.renderedText.classList.add("hidden");

        el.summaryScope.classList.add("hidden");
        el.summaryList.classList.add("hidden");
        el.summaryEmpty.classList.remove("hidden");
        el.btnResetSummary.classList.add("hidden");
    }

    /* -------------------- Parent Selection -------------------- */

    function collectCompositeNodes(node, depth = 0, acc = []) {
        if (!node) {
            return acc;
        }
        if (isComposite(node.type)) {
            acc.push({ id: Number(node.id), type: node.type, name: node.name || `#${node.id}`, depth });
        }
        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                collectCompositeNodes(child, depth + 1, acc);
            }
        }
        return acc;
    }

    function nodeExists(node, targetId) {
        if (!node) {
            return false;
        }
        if (Number(node.id) === Number(targetId)) {
            return true;
        }
        return Array.isArray(node.children) && node.children.some((c) => nodeExists(c, targetId));
    }

    function populateParentSelect(rootTree) {
        const nodes = collectCompositeNodes(rootTree);
        el.parentSelect.innerHTML = "";
        if (nodes.length === 0) {
            el.parentSelect.innerHTML = "<option value=\"\">— Fără noduri —</option>";
            state.selectedParentId = null;
            return;
        }

        if (!nodes.some((n) => n.id === state.selectedParentId)) {
            state.selectedParentId = nodes[0].id;
        }

        for (const n of nodes) {
            const opt = document.createElement("option");
            opt.value = String(n.id);
            const prefix = n.depth > 0 ? `${"\u00A0\u00A0".repeat(n.depth)}└ ` : "";
            opt.textContent = `${prefix}[${n.type}] ${n.name} (#${n.id})`;
            if (n.id === state.selectedParentId) {
                opt.selected = true;
            }
            el.parentSelect.appendChild(opt);
        }
    }

    function selectParent(nodeId) {
        state.selectedParentId = Number(nodeId);
        el.parentSelect.value = String(state.selectedParentId);
        highlightSelectedParent();
    }

    function highlightSelectedParent() {
        const rows = el.treeContainer.querySelectorAll(".node-composite");
        for (const row of rows) {
            row.classList.toggle("node-selected", Number(row.dataset.nodeId) === state.selectedParentId);
        }
    }

    /* -------------------- Tree & Rendered Text (<view>) -------------------- */

    function renderView() {
        if (!state.activeView || !state.activeView.tree) {
            el.viewEmpty.classList.remove("hidden");
            el.treeContainer.classList.add("hidden");
            el.renderedText.classList.add("hidden");
            return;
        }

        el.viewEmpty.classList.add("hidden");
        el.treeContainer.innerHTML = "";

        const rootList = document.createElement("ul");
        rootList.appendChild(buildNodeItem(state.activeView.tree));
        el.treeContainer.appendChild(rootList);
        highlightSelectedParent();

        el.renderedText.textContent = state.activeView.renderedText || "";

        if (state.viewMode === "tree") {
            el.treeContainer.classList.remove("hidden");
            el.renderedText.classList.add("hidden");
            el.btnToggleView.textContent = "Text randat";
        } else {
            el.treeContainer.classList.add("hidden");
            el.renderedText.classList.remove("hidden");
            el.btnToggleView.textContent = "Arbore";
        }
    }

    function buildNodeItem(node) {
        const li = document.createElement("li");

        if (isComposite(node.type)) {
            const line = document.createElement("div");
            line.className = "node-line node-composite";
            line.dataset.nodeId = String(node.id);
            line.addEventListener("click", () => selectParent(node.id));

            const main = document.createElement("div");
            main.className = "node-main";

            const tag = document.createElement("span");
            tag.className = node.type === "Menu" ? "node-tag node-tag-root" : "node-tag";
            tag.textContent = node.type;

            const title = document.createElement("span");
            title.className = "node-title";
            title.textContent = node.name || `#${node.id}`;

            main.append(tag, title);
            line.appendChild(main);

            if (node.type === "Category" || node.type === "Drink") {
                const actions = document.createElement("div");
                actions.className = "node-actions";

                const btnParent = document.createElement("button");
                btnParent.type = "button";
                btnParent.className = "link-btn";
                btnParent.textContent = "Selectează părinte";
                btnParent.addEventListener("click", (e) => {
                    e.stopPropagation();
                    selectParent(node.id);
                });

                const btnSummary = document.createElement("button");
                btnSummary.type = "button";
                btnSummary.className = "link-btn";
                btnSummary.textContent = "Summary";
                btnSummary.addEventListener("click", (e) => {
                    e.stopPropagation();
                    loadNodeSummary(node.id);
                });

                actions.append(btnParent, btnSummary);
                line.appendChild(actions);
            }

            li.appendChild(line);

            if (Array.isArray(node.children) && node.children.length > 0) {
                const ul = document.createElement("ul");
                for (const child of node.children) {
                    ul.appendChild(buildNodeItem(child));
                }
                li.appendChild(ul);
            }
            return li;
        }

        // Leaf node
        const leaf = document.createElement("div");
        leaf.className = "leaf-line";
        const details = node.details || {};

        if (node.type === "FlavorNote") {
            const tag = document.createElement("span");
            tag.className = "node-tag";
            tag.textContent = details.formatType && details.formatType !== "NONE"
                ? `FlavorNote (${details.formatType})`
                : "FlavorNote";

            const text = document.createElement("span");
            text.className = "leaf-note";
            text.textContent = details.formattedText ?? details.rawText ?? "";
            leaf.append(tag, text);
        } else if (node.type === "DrinkPhotoProxy" || node.type === "DrinkPhoto") {
            const tag = document.createElement("span");
            tag.className = "node-tag";
            tag.textContent = "Foto";

            const text = document.createElement("span");
            text.className = "mono";
            text.textContent = details.imageUrl || "";
            leaf.append(tag, text);
        } else if (node.type === "Price") {
            const tag = document.createElement("span");
            tag.className = "node-tag";
            tag.textContent = "Preț";

            const text = document.createElement("span");
            text.className = "mono";
            text.textContent = `${fmt2(details.amount)} ${details.currency || "RON"}`;
            leaf.append(tag, text);
        } else if (node.type === "NutritionAndPrep") {
            const tag = document.createElement("span");
            tag.className = "node-tag";
            tag.textContent = "Nutriție";

            const text = document.createElement("span");
            text.className = "mono";
            text.textContent = `${details.calories ?? 0} kcal, ${details.prepTimeMinutes ?? 0} min`;
            leaf.append(tag, text);
        } else {
            leaf.textContent = `${node.type} (#${node.id})`;
        }

        li.appendChild(leaf);
        return li;
    }

    /* -------------------- Summary (<summary>) -------------------- */

    async function loadMenuSummary(menuId) {
        state.summaryTarget = { kind: "menu", id: Number(menuId) };
        try {
            const data = await apiFetch(`${API_BASE}/${menuId}/summary`);
            renderSummary(data, false);
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        }
    }

    async function loadNodeSummary(nodeId) {
        state.summaryTarget = { kind: "node", id: Number(nodeId) };
        try {
            const data = await apiFetch(`${API_BASE}/nodes/${nodeId}/summary`);
            renderSummary(data, true);
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        }
    }

    function renderSummary(summary, isSubtree) {
        if (!summary) {
            el.summaryEmpty.classList.remove("hidden");
            el.summaryList.classList.add("hidden");
            el.summaryScope.classList.add("hidden");
            el.btnResetSummary.classList.add("hidden");
            return;
        }

        el.summaryEmpty.classList.add("hidden");
        el.summaryList.classList.remove("hidden");
        el.summaryScope.classList.remove("hidden");
        el.summaryScope.textContent = `${isSubtree ? "Subarbore" : "Meniu"}: ${summary.rootType} — ${summary.rootName || `#${summary.rootId}`}`;
        el.btnResetSummary.classList.toggle("hidden", !isSubtree || state.activeMenuId == null);

        el.statCategories.textContent = String(summary.totalCategories ?? 0);
        el.statDrinks.textContent = String(summary.totalDrinks ?? 0);
        el.statNodes.textContent = String(summary.totalNodes ?? 0);
        el.statAvgPrice.textContent = `${fmt2(summary.averagePrice)} RON`;
        el.statPriceRange.textContent = `${fmt2(summary.minPrice)} / ${fmt2(summary.maxPrice)} RON`;
        el.statAvgCalories.textContent = `${fmt2(summary.averageCalories)} kcal`;
        el.statAvgPrep.textContent = `${fmt2(summary.averagePrepTimeMinutes)} min`;
    }

    /* -------------------- Add Forms (<add>) -------------------- */

    function updateDynamicFields() {
        const type = el.nodeTypeSelect.value;
        clearMessage(el.addFeedback);

        el.fieldsSection.classList.add("hidden");
        el.fieldsFlavorNote.classList.add("hidden");
        el.fieldsPhoto.classList.add("hidden");
        el.fieldsPrice.classList.add("hidden");
        el.fieldsNutrition.classList.add("hidden");

        if (type === "category") {
            el.fieldsSection.classList.remove("hidden");
            el.sectionNameLabel.textContent = "Nume categorie";
            el.inputSectionName.placeholder = "ex. Espresso Bar";
        } else if (type === "drink") {
            el.fieldsSection.classList.remove("hidden");
            el.sectionNameLabel.textContent = "Nume băutură";
            el.inputSectionName.placeholder = "ex. Flat White";
        } else if (type === "flavor-note") {
            el.fieldsFlavorNote.classList.remove("hidden");
        } else if (type === "photo") {
            el.fieldsPhoto.classList.remove("hidden");
        } else if (type === "price") {
            el.fieldsPrice.classList.remove("hidden");
        } else if (type === "nutrition") {
            el.fieldsNutrition.classList.remove("hidden");
        }
    }

    async function handleCreateMenu(e) {
        e.preventDefault();
        const name = el.newMenuName.value.trim();
        if (!name) {
            showMessage(el.topMessage, "Introdu un nume pentru meniu.", true);
            return;
        }
        try {
            const created = await apiFetch(API_BASE, {
                method: "POST",
                body: JSON.stringify({ name })
            });
            el.newMenuName.value = "";
            state.selectedParentId = Number(created.id);
            showMessage(el.topMessage, `Meniul „${created.name}” a fost creat.`, false);
            await loadMenus(created.id);
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        }
    }

    async function handleAddNode(e) {
        e.preventDefault();
        clearMessage(el.addFeedback);

        const parentId = Number(el.parentSelect.value);
        if (!parentId) {
            showMessage(el.addFeedback, "Selectează mai întâi un nod părinte.", true);
            return;
        }

        const type = el.nodeTypeSelect.value;
        let url = "";
        let body = null;

        if (type === "category" || type === "drink") {
            const name = el.inputSectionName.value.trim();
            if (!name) {
                showMessage(el.addFeedback, "Câmpul nume este obligatoriu.", true);
                return;
            }
            url = type === "category"
                ? `${API_BASE}/nodes/${parentId}/categories`
                : `${API_BASE}/nodes/${parentId}/drinks`;
            body = { name };
        } else if (type === "flavor-note") {
            const text = el.inputFlavorText.value.trim();
            if (!text) {
                showMessage(el.addFeedback, "Textul notei este obligatoriu.", true);
                return;
            }
            url = `${API_BASE}/nodes/${parentId}/flavor-notes`;
            body = { text, formatType: el.inputFlavorFormat.value };
        } else if (type === "photo") {
            const imageUrl = el.inputPhotoUrl.value.trim();
            if (!imageUrl) {
                showMessage(el.addFeedback, "Introdu numele sau URL-ul imaginii.", true);
                return;
            }
            url = `${API_BASE}/nodes/${parentId}/photos`;
            body = { imageUrl };
        } else if (type === "price") {
            const raw = el.inputPriceAmount.value;
            const amount = Number(raw);
            if (raw === "" || !Number.isFinite(amount) || amount < 0) {
                showMessage(el.addFeedback, "Introdu un preț valid (>= 0).", true);
                return;
            }
            url = `${API_BASE}/nodes/${parentId}/prices`;
            body = { amount, currency: el.inputPriceCurrency.value.trim() || "RON" };
        } else if (type === "nutrition") {
            const cRaw = el.inputNutritionCalories.value;
            const pRaw = el.inputNutritionPrep.value;
            const calories = Number.parseInt(cRaw, 10);
            const prepTimeMinutes = Number.parseInt(pRaw, 10);
            if (cRaw === "" || pRaw === "" || Number.isNaN(calories) || Number.isNaN(prepTimeMinutes) || calories < 0 || prepTimeMinutes < 0) {
                showMessage(el.addFeedback, "Introdu calorii și minute valide (>= 0).", true);
                return;
            }
            url = `${API_BASE}/nodes/${parentId}/nutrition`;
            body = { calories, prepTimeMinutes };
        }

        el.btnSubmitNode.disabled = true;
        try {
            const created = await apiFetch(url, {
                method: "POST",
                body: JSON.stringify(body)
            });
            el.inputSectionName.value = "";
            el.inputFlavorText.value = "";
            el.inputPhotoUrl.value = "";
            el.inputPriceAmount.value = "";
            el.inputNutritionCalories.value = "";
            el.inputNutritionPrep.value = "";

            showMessage(el.addFeedback, `Adăugat ${created.type} (#${created.id}).`, false);
            await loadMenus(state.activeMenuId);
        } catch (err) {
            showMessage(el.addFeedback, err.message, true);
        } finally {
            el.btnSubmitNode.disabled = false;
        }
    }

    /* -------------------- Demo Menu Loader -------------------- */

    async function handleLoadDemoMenu() {
        if (state.isDemoRunning) {
            return;
        }
        state.isDemoRunning = true;
        el.btnDemo.disabled = true;
        el.btnDemo.textContent = "Se creează...";

        const post = (url, body) => apiFetch(url, { method: "POST", body: JSON.stringify(body) });

        try {
            const menu = await post(API_BASE, { name: "Meniu de Iarnă" });

            const espresso = await post(`${API_BASE}/nodes/${menu.id}/categories`, { name: "Espresso Bar" });

            const flatWhite = await post(`${API_BASE}/nodes/${espresso.id}/drinks`, { name: "Flat White" });
            await post(`${API_BASE}/nodes/${flatWhite.id}/flavor-notes`, {
                text: "Etiopia Yirgacheffe, note de iasomie și citrice",
                formatType: "UPPERCASE"
            });
            await post(`${API_BASE}/nodes/${flatWhite.id}/photos`, { imageUrl: "flat-white.jpg" });
            await post(`${API_BASE}/nodes/${flatWhite.id}/prices`, { amount: 18.5, currency: "RON" });
            await post(`${API_BASE}/nodes/${flatWhite.id}/nutrition`, { calories: 115, prepTimeMinutes: 3 });

            const latte = await post(`${API_BASE}/nodes/${espresso.id}/drinks`, { name: "Gingerbread Oat Latte" });
            await post(`${API_BASE}/nodes/${latte.id}/flavor-notes`, {
                text: "Note calde de turtă dulce și scorțișoară",
                formatType: "QUOTE"
            });
            await post(`${API_BASE}/nodes/${latte.id}/photos`, { imageUrl: "gingerbread-latte.jpg" });
            await post(`${API_BASE}/nodes/${latte.id}/prices`, { amount: 21.5, currency: "RON" });
            await post(`${API_BASE}/nodes/${latte.id}/nutrition`, { calories: 195, prepTimeMinutes: 4 });

            const cocktails = await post(`${API_BASE}/nodes/${menu.id}/categories`, { name: "Signature Cocktails" });

            const negroni = await post(`${API_BASE}/nodes/${cocktails.id}/drinks`, { name: "Spiced Orange Negroni" });
            await post(`${API_BASE}/nodes/${negroni.id}/flavor-notes`, {
                text: "Portocală caramelizată, cuișoare și bitter artizanal",
                formatType: "QUOTE"
            });
            await post(`${API_BASE}/nodes/${negroni.id}/photos`, { imageUrl: "spiced-negroni.jpg" });
            await post(`${API_BASE}/nodes/${negroni.id}/prices`, { amount: 38.0, currency: "RON" });
            await post(`${API_BASE}/nodes/${negroni.id}/nutrition`, { calories: 220, prepTimeMinutes: 6 });

            state.selectedParentId = Number(menu.id);
            state.summaryTarget = { kind: "menu", id: Number(menu.id) };
            await loadMenus(menu.id);
            showMessage(el.topMessage, "Meniul demo a fost încărcat.", false);
        } catch (err) {
            showMessage(el.topMessage, err.message, true);
        } finally {
            state.isDemoRunning = false;
            el.btnDemo.disabled = false;
            el.btnDemo.textContent = "Încarcă Meniu Demo";
        }
    }

    /* -------------------- SSE (Observer) -------------------- */

    function connectSse() {
        const source = new EventSource(SSE_URL);

        source.onopen = () => {
            el.sseStatus.textContent = "Live";
            el.sseStatus.className = "sse-badge sse-live";
        };

        source.onerror = () => {
            el.sseStatus.textContent = "Offline";
            el.sseStatus.className = "sse-badge sse-offline";
        };

        source.addEventListener("menu-update", onSseEvent);
        source.onmessage = onSseEvent;
    }

    function onSseEvent(event) {
        let payload;
        try {
            payload = JSON.parse(event.data);
        } catch {
            payload = { type: "Event", name: event.data };
        }

        appendSseLog(payload);

        if (!state.isDemoRunning) {
            if (state.sseRefreshTimer) {
                clearTimeout(state.sseRefreshTimer);
            }
            state.sseRefreshTimer = setTimeout(async () => {
                try {
                    const list = await apiFetch(API_BASE);
                    state.menus = Array.isArray(list) ? list : [];
                    renderMenuSelect(state.activeMenuId);
                    if (state.activeMenuId != null) {
                        await loadActiveMenu(state.activeMenuId, true);
                    }
                } catch {
                    // ignoră erorile tranzitorii
                }
            }, 250);
        }
    }

    function appendSseLog(p) {
        const empty = el.sseLog.querySelector(".empty-log");
        if (empty) {
            empty.remove();
        }

        const time = new Date().toLocaleTimeString("ro-RO");
        const detail = p.name
            || p.formattedText
            || p.text
            || p.imageUrl
            || (p.amount != null ? `${fmt2(p.amount)} ${p.currency || "RON"}` : null)
            || (p.calories != null ? `${p.calories} kcal, ${p.prepTimeMinutes ?? 0} min` : `#${p.id ?? "?"}`);

        const li = document.createElement("li");
        li.textContent = `[${time}] ${p.type || "Node"}: ${detail}`;
        el.sseLog.prepend(li);

        while (el.sseLog.children.length > MAX_SSE_LINES) {
            el.sseLog.lastElementChild.remove();
        }
    }

    /* -------------------- Init -------------------- */

    function init() {
        el.menuSelect.addEventListener("change", () => {
            if (el.menuSelect.value) {
                state.selectedParentId = Number(el.menuSelect.value);
                loadActiveMenu(Number(el.menuSelect.value), false);
            }
        });

        el.createMenuForm.addEventListener("submit", handleCreateMenu);
        el.btnDemo.addEventListener("click", handleLoadDemoMenu);

        el.parentSelect.addEventListener("change", () => {
            if (el.parentSelect.value) {
                selectParent(Number(el.parentSelect.value));
            }
        });

        el.nodeTypeSelect.addEventListener("change", updateDynamicFields);
        el.addNodeForm.addEventListener("submit", handleAddNode);

        el.btnToggleView.addEventListener("click", () => {
            state.viewMode = state.viewMode === "tree" ? "text" : "tree";
            renderView();
        });

        el.btnResetSummary.addEventListener("click", () => {
            if (state.activeMenuId != null) {
                loadMenuSummary(state.activeMenuId);
            }
        });

        updateDynamicFields();
        connectSse();
        loadMenus();
    }

    document.addEventListener("DOMContentLoaded", init);
})();
