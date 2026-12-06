(() => {
    "use strict";

    const API_BASE = "/api/menus";
    const SSE_URL = "/api/menus-sse";
    const MAX_SSE_ITEMS = 30;

    const state = {
        menus: [],
        activeMenuId: null,
        activeView: null,
        activeViewMode: "tree",
        selectedParentId: null,
        selectedNodeType: "category",
        summaryTarget: null, // { kind: 'menu' | 'node', id: number }
        isDemoRunning: false,
        sseRefreshTimer: null,
        toastTimer: null
    };

    const dom = {
        menuSelect: document.getElementById("menu-select"),
        createMenuForm: document.getElementById("create-menu-form"),
        newMenuName: document.getElementById("new-menu-name"),
        btnDemo: document.getElementById("btn-demo"),
        globalToast: document.getElementById("global-toast"),

        sseStatus: document.getElementById("sse-status"),
        sseStatusText: document.getElementById("sse-status-text"),
        sseFeed: document.getElementById("sse-feed"),
        btnClearSse: document.getElementById("btn-clear-sse"),

        parentSelect: document.getElementById("parent-select"),
        nodeTypeTabs: document.getElementById("node-type-tabs"),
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

        tabTree: document.getElementById("tab-tree"),
        tabText: document.getElementById("tab-text"),
        btnRefreshView: document.getElementById("btn-refresh-view"),
        viewEmpty: document.getElementById("view-empty"),
        treeContainer: document.getElementById("tree-container"),
        textContainer: document.getElementById("text-container"),
        renderedTextPre: document.getElementById("rendered-text-pre"),
        btnCopyText: document.getElementById("btn-copy-text"),

        btnResetSummary: document.getElementById("btn-reset-summary"),
        summaryScope: document.getElementById("summary-scope"),
        summaryScopeBadge: document.getElementById("summary-scope-badge"),
        summaryScopeName: document.getElementById("summary-scope-name"),
        summaryEmpty: document.getElementById("summary-empty"),
        summaryContent: document.getElementById("summary-content"),
        statCategories: document.getElementById("stat-categories"),
        statDrinks: document.getElementById("stat-drinks"),
        statNodes: document.getElementById("stat-nodes"),
        statLeavesSub: document.getElementById("stat-leaves-sub"),
        statAvgPrice: document.getElementById("stat-avg-price"),
        statPriceRange: document.getElementById("stat-price-range"),
        statTotalPrice: document.getElementById("stat-total-price"),
        statAvgCalories: document.getElementById("stat-avg-calories"),
        statTotalCalories: document.getElementById("stat-total-calories"),
        statAvgPrep: document.getElementById("stat-avg-prep"),
        statTotalPrep: document.getElementById("stat-total-prep")
    };

    /* -------------------- HTTP & Helpers -------------------- */

    async function apiFetch(url, options = {}) {
        const config = { ...options };
        config.headers = { ...(options.headers || {}) };
        if (config.body !== undefined) {
            config.headers["Content-Type"] = "application/json";
        }

        const response = await fetch(url, config);
        const text = await response.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = { raw: text };
            }
        }

        if (!response.ok) {
            const message = (data && data.error) ? data.error : `Eroare server (HTTP ${response.status})`;
            throw new Error(message);
        }

        return data;
    }

    function showToast(message, variant = "info") {
        if (state.toastTimer) {
            clearTimeout(state.toastTimer);
        }
        dom.globalToast.textContent = message;
        dom.globalToast.className = `toast toast-${variant}`;
        state.toastTimer = setTimeout(() => {
            dom.globalToast.classList.add("hidden");
        }, 4000);
    }

    function showAddFeedback(message, isError = false) {
        dom.addFeedback.textContent = message;
        dom.addFeedback.className = `feedback ${isError ? "feedback-error" : "feedback-success"}`;
    }

    function clearAddFeedback() {
        dom.addFeedback.classList.add("hidden");
        dom.addFeedback.textContent = "";
    }

    function formatDecimal(value) {
        const num = Number(value);
        return Number.isFinite(num) ? num.toFixed(2) : "0.00";
    }

    function isSafeUrl(url) {
        if (typeof url !== "string") {
            return false;
        }
        const trimmed = url.trim();
        return trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("data:image/");
    }

    function isCompositeType(type) {
        return type === "Menu" || type === "Category" || type === "Drink";
    }

    /* -------------------- Menus & View Loading -------------------- */

    async function loadMenus(preferredMenuId = null) {
        try {
            const menus = await apiFetch(API_BASE);
            state.menus = Array.isArray(menus) ? menus : [];
            renderMenuSelect(preferredMenuId);

            if (state.activeMenuId != null) {
                await loadActiveMenu(state.activeMenuId);
            } else {
                clearActiveMenuView();
            }
        } catch (err) {
            showToast(`Nu s-a putut încărca lista de meniuri: ${err.message}`, "error");
        }
    }

    function renderMenuSelect(preferredMenuId = null) {
        dom.menuSelect.innerHTML = "";

        if (state.menus.length === 0) {
            const emptyOpt = document.createElement("option");
            emptyOpt.value = "";
            emptyOpt.textContent = "— Niciun meniu disponibil —";
            dom.menuSelect.appendChild(emptyOpt);
            state.activeMenuId = null;
            return;
        }

        const candidateId = preferredMenuId != null ? Number(preferredMenuId) : state.activeMenuId;
        const exists = state.menus.some((m) => Number(m.id) === candidateId);
        state.activeMenuId = exists ? candidateId : Number(state.menus[0].id);

        for (const menu of state.menus) {
            const option = document.createElement("option");
            option.value = String(menu.id);
            const count = Number(menu.childrenCount || 0);
            const label = count === 1 ? "1 secțiune" : `${count} secțiuni`;
            option.textContent = `${menu.name} (${label})`;
            if (Number(menu.id) === state.activeMenuId) {
                option.selected = true;
            }
            dom.menuSelect.appendChild(option);
        }
    }

    async function loadActiveMenu(menuId, keepSummaryTarget = false) {
        if (menuId == null) {
            clearActiveMenuView();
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

            if (state.summaryTarget.kind === "node" && nodeExistsInTree(viewData.tree, state.summaryTarget.id)) {
                await loadNodeSummary(state.summaryTarget.id);
            } else {
                await loadMenuSummary(state.activeMenuId);
            }
        } catch (err) {
            showToast(`Eroare la încărcarea meniului: ${err.message}`, "error");
        }
    }

    function clearActiveMenuView() {
        state.activeView = null;
        state.selectedParentId = null;
        state.summaryTarget = null;

        dom.parentSelect.innerHTML = "";
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "— Selectează un meniu mai întâi —";
        dom.parentSelect.appendChild(opt);

        dom.viewEmpty.classList.remove("hidden");
        dom.treeContainer.classList.add("hidden");
        dom.textContainer.classList.add("hidden");

        dom.summaryScope.classList.add("hidden");
        dom.summaryContent.classList.add("hidden");
        dom.summaryEmpty.classList.remove("hidden");
        dom.btnResetSummary.classList.add("hidden");
    }

    /* -------------------- Parent Selector (<add>) -------------------- */

    function collectCompositeNodes(node, depth = 0, acc = []) {
        if (!node) {
            return acc;
        }
        if (isCompositeType(node.type)) {
            acc.push({
                id: Number(node.id),
                type: node.type,
                name: node.name || `#${node.id}`,
                depth
            });
        }
        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                collectCompositeNodes(child, depth + 1, acc);
            }
        }
        return acc;
    }

    function nodeExistsInTree(node, targetId) {
        if (!node) {
            return false;
        }
        if (Number(node.id) === Number(targetId)) {
            return true;
        }
        if (Array.isArray(node.children)) {
            return node.children.some((child) => nodeExistsInTree(child, targetId));
        }
        return false;
    }

    function populateParentSelect(rootTree) {
        const compositeNodes = collectCompositeNodes(rootTree);
        dom.parentSelect.innerHTML = "";

        if (compositeNodes.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "— Fără noduri compuse —";
            dom.parentSelect.appendChild(opt);
            state.selectedParentId = null;
            return;
        }

        const stillValid = compositeNodes.some((n) => n.id === state.selectedParentId);
        if (!stillValid) {
            state.selectedParentId = compositeNodes[0].id;
        }

        for (const item of compositeNodes) {
            const option = document.createElement("option");
            option.value = String(item.id);
            const prefix = item.depth > 0 ? `${"\u00A0\u00A0".repeat(item.depth)}└ ` : "";
            option.textContent = `${prefix}[${item.type}] ${item.name} (#${item.id})`;
            if (item.id === state.selectedParentId) {
                option.selected = true;
            }
            dom.parentSelect.appendChild(option);
        }
    }

    function selectParentNode(nodeId) {
        state.selectedParentId = Number(nodeId);
        dom.parentSelect.value = String(state.selectedParentId);
        highlightSelectedParentInTree();
    }

    function highlightSelectedParentInTree() {
        const cards = dom.treeContainer.querySelectorAll(".node-composite");
        for (const card of cards) {
            const id = Number(card.dataset.nodeId);
            card.classList.toggle("node-selected", id === state.selectedParentId);
        }
    }

    /* -------------------- View Rendering (<view>) -------------------- */

    function renderView() {
        if (!state.activeView || !state.activeView.tree) {
            dom.viewEmpty.classList.remove("hidden");
            dom.treeContainer.classList.add("hidden");
            dom.textContainer.classList.add("hidden");
            return;
        }

        dom.viewEmpty.classList.add("hidden");

        // Populate tree DOM
        dom.treeContainer.innerHTML = "";
        dom.treeContainer.appendChild(buildTreeNodeElement(state.activeView.tree));
        highlightSelectedParentInTree();

        // Populate renderedText
        dom.renderedTextPre.textContent = state.activeView.renderedText || "";

        if (state.activeViewMode === "tree") {
            dom.treeContainer.classList.remove("hidden");
            dom.textContainer.classList.add("hidden");
        } else {
            dom.treeContainer.classList.add("hidden");
            dom.textContainer.classList.remove("hidden");
        }
    }

    function buildTreeNodeElement(node) {
        if (isCompositeType(node.type)) {
            return buildCompositeNodeElement(node);
        }
        return buildLeafNodeElement(node);
    }

    function buildCompositeNodeElement(node) {
        const wrapper = document.createElement("div");
        wrapper.className = "tree-node";

        const card = document.createElement("div");
        const typeLower = node.type.toLowerCase();
        card.className = `node-card node-composite node-${typeLower}`;
        card.dataset.nodeId = String(node.id);
        card.title = "Click pentru a selecta acest nod ca părinte în panoul <add>";

        card.addEventListener("click", () => {
            selectParentNode(node.id);
        });

        const header = document.createElement("div");
        header.className = "node-header";

        const titleGroup = document.createElement("div");
        titleGroup.className = "node-title-group";

        const typeBadge = document.createElement("span");
        typeBadge.className = `badge badge-${typeLower}`;
        typeBadge.textContent = node.type;

        const title = document.createElement("span");
        title.className = "node-title";
        title.textContent = node.name || "(fără nume)";

        const idTag = document.createElement("span");
        idTag.className = "node-id";
        idTag.textContent = `#${node.id}`;

        titleGroup.append(typeBadge, title, idTag);
        header.appendChild(titleGroup);

        const actions = document.createElement("div");
        actions.className = "node-actions";

        if (node.type === "Category" || node.type === "Drink") {
            const btnSubSummary = document.createElement("button");
            btnSubSummary.type = "button";
            btnSubSummary.className = "btn-summary-sub";
            btnSubSummary.textContent = "Summary subarbore";
            btnSubSummary.addEventListener("click", (event) => {
                event.stopPropagation();
                loadNodeSummary(node.id);
            });
            actions.appendChild(btnSubSummary);
        } else if (node.type === "Menu") {
            const btnMenuSummary = document.createElement("button");
            btnMenuSummary.type = "button";
            btnMenuSummary.className = "btn-summary-sub";
            btnMenuSummary.textContent = "Summary meniu";
            btnMenuSummary.addEventListener("click", (event) => {
                event.stopPropagation();
                loadMenuSummary(node.id);
            });
            actions.appendChild(btnMenuSummary);
        }

        header.appendChild(actions);
        card.appendChild(header);
        wrapper.appendChild(card);

        if (Array.isArray(node.children) && node.children.length > 0) {
            const childrenWrap = document.createElement("div");
            childrenWrap.className = "tree-children";
            for (const child of node.children) {
                childrenWrap.appendChild(buildTreeNodeElement(child));
            }
            wrapper.appendChild(childrenWrap);
        }

        return wrapper;
    }

    function buildLeafNodeElement(node) {
        const row = document.createElement("div");
        row.className = "leaf-row";
        const details = node.details || {};

        if (node.type === "FlavorNote") {
            const main = document.createElement("div");
            main.className = "leaf-main";

            const strategyBadge = document.createElement("span");
            strategyBadge.className = "badge badge-strategy";
            strategyBadge.textContent = `FlavorNote · ${details.formatType || "NONE"}`;

            const textSpan = document.createElement("span");
            textSpan.className = "flavor-text";
            textSpan.textContent = details.formattedText ?? details.rawText ?? "";
            if (details.rawText) {
                textSpan.title = `Text original: ${details.rawText}`;
            }

            main.append(strategyBadge, textSpan);
            row.appendChild(main);
            return row;
        }

        if (node.type === "DrinkPhotoProxy" || node.type === "DrinkPhoto") {
            const photoWrap = document.createElement("div");
            photoWrap.className = "photo-leaf";

            const thumbWrap = document.createElement("div");
            thumbWrap.className = "photo-thumb-wrap";

            const rawUrl = details.imageUrl || "";
            if (isSafeUrl(rawUrl)) {
                const img = document.createElement("img");
                img.className = "photo-thumb";
                img.alt = "Fotografie băutură";
                img.loading = "lazy";
                img.src = rawUrl;
                img.addEventListener("error", () => {
                    thumbWrap.innerHTML = "";
                    thumbWrap.textContent = "📷";
                });
                thumbWrap.appendChild(img);
            } else {
                thumbWrap.textContent = "📷";
            }

            const meta = document.createElement("div");
            meta.className = "photo-meta";

            const badge = document.createElement("span");
            badge.className = "badge badge-gold";
            badge.textContent = node.type === "DrinkPhotoProxy" ? "DrinkPhoto · Virtual Proxy" : "DrinkPhoto";

            if (isSafeUrl(rawUrl)) {
                const link = document.createElement("a");
                link.className = "photo-url";
                link.href = rawUrl;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = rawUrl;
                meta.append(badge, link);
            } else {
                const span = document.createElement("span");
                span.className = "photo-url";
                span.textContent = rawUrl || "(URL gol)";
                meta.append(badge, span);
            }

            photoWrap.append(thumbWrap, meta);
            row.appendChild(photoWrap);
            return row;
        }

        if (node.type === "Price") {
            const main = document.createElement("div");
            main.className = "leaf-main";

            const label = document.createElement("span");
            label.className = "badge badge-ruby";
            label.textContent = "Price";

            const value = document.createElement("span");
            value.className = "badge badge-gold";
            value.textContent = `${formatDecimal(details.amount)} ${details.currency || "RON"}`;

            main.append(label, value);
            row.appendChild(main);
            return row;
        }

        if (node.type === "NutritionAndPrep") {
            const main = document.createElement("div");
            main.className = "leaf-main";

            const calBadge = document.createElement("span");
            calBadge.className = "badge badge-botanical";
            calBadge.textContent = `${details.calories ?? 0} kcal`;

            const prepBadge = document.createElement("span");
            prepBadge.className = "badge badge-botanical";
            prepBadge.textContent = `${details.prepTimeMinutes ?? 0} min preparare`;

            main.append(calBadge, prepBadge);
            row.appendChild(main);
            return row;
        }

        row.textContent = `${node.type} (#${node.id})`;
        return row;
    }

    /* -------------------- Summary (<summary>) -------------------- */

    async function loadMenuSummary(menuId) {
        state.summaryTarget = { kind: "menu", id: Number(menuId) };
        try {
            const summary = await apiFetch(`${API_BASE}/${menuId}/summary`);
            renderSummary(summary, false);
        } catch (err) {
            showToast(`Nu s-a putut calcula summary-ul: ${err.message}`, "error");
        }
    }

    async function loadNodeSummary(nodeId) {
        state.summaryTarget = { kind: "node", id: Number(nodeId) };
        try {
            const summary = await apiFetch(`${API_BASE}/nodes/${nodeId}/summary`);
            renderSummary(summary, true);
        } catch (err) {
            showToast(`Nu s-a putut calcula summary-ul subarborelui: ${err.message}`, "error");
        }
    }

    function renderSummary(summary, isSubtree) {
        if (!summary) {
            dom.summaryEmpty.classList.remove("hidden");
            dom.summaryContent.classList.add("hidden");
            dom.summaryScope.classList.add("hidden");
            dom.btnResetSummary.classList.add("hidden");
            return;
        }

        dom.summaryEmpty.classList.add("hidden");
        dom.summaryContent.classList.remove("hidden");
        dom.summaryScope.classList.remove("hidden");

        dom.summaryScopeBadge.textContent = isSubtree
            ? `Subarbore · ${summary.rootType}`
            : summary.rootType || "Menu";
        dom.summaryScopeName.textContent = summary.rootName || `Nod #${summary.rootId}`;

        if (isSubtree && state.activeMenuId != null) {
            dom.btnResetSummary.classList.remove("hidden");
        } else {
            dom.btnResetSummary.classList.add("hidden");
        }

        dom.statCategories.textContent = String(summary.totalCategories ?? 0);
        dom.statDrinks.textContent = String(summary.totalDrinks ?? 0);
        dom.statNodes.textContent = String(summary.totalNodes ?? 0);
        dom.statLeavesSub.textContent =
            `${summary.totalFlavorNotes ?? 0} note · ${summary.totalPhotos ?? 0} poze`;

        dom.statAvgPrice.textContent = `${formatDecimal(summary.averagePrice)} RON`;
        dom.statPriceRange.textContent =
            `Min ${formatDecimal(summary.minPrice)} · Max ${formatDecimal(summary.maxPrice)}`;
        dom.statTotalPrice.textContent = `Total: ${formatDecimal(summary.totalPrice)} RON`;

        dom.statAvgCalories.textContent = `${formatDecimal(summary.averageCalories)} kcal`;
        dom.statTotalCalories.textContent = `Total: ${summary.totalCalories ?? 0} kcal`;

        dom.statAvgPrep.textContent = `${formatDecimal(summary.averagePrepTimeMinutes)} min`;
        dom.statTotalPrep.textContent = `Total: ${summary.totalPrepTimeMinutes ?? 0} min`;
    }

    /* -------------------- Add Forms (<add>) -------------------- */

    function switchNodeType(type) {
        state.selectedNodeType = type;
        clearAddFeedback();

        const buttons = dom.nodeTypeTabs.querySelectorAll(".type-btn");
        for (const btn of buttons) {
            const isActive = btn.dataset.type === type;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-selected", String(isActive));
        }

        dom.fieldsSection.classList.add("hidden");
        dom.fieldsFlavorNote.classList.add("hidden");
        dom.fieldsPhoto.classList.add("hidden");
        dom.fieldsPrice.classList.add("hidden");
        dom.fieldsNutrition.classList.add("hidden");

        if (type === "category") {
            dom.fieldsSection.classList.remove("hidden");
            dom.sectionNameLabel.textContent = "Nume categorie";
            dom.inputSectionName.placeholder = "ex. Espresso Bar";
        } else if (type === "drink") {
            dom.fieldsSection.classList.remove("hidden");
            dom.sectionNameLabel.textContent = "Nume băutură";
            dom.inputSectionName.placeholder = "ex. Gingerbread Oat Latte";
        } else if (type === "flavor-note") {
            dom.fieldsFlavorNote.classList.remove("hidden");
        } else if (type === "photo") {
            dom.fieldsPhoto.classList.remove("hidden");
        } else if (type === "price") {
            dom.fieldsPrice.classList.remove("hidden");
        } else if (type === "nutrition") {
            dom.fieldsNutrition.classList.remove("hidden");
        }
    }

    async function handleCreateMenu(event) {
        event.preventDefault();
        const name = dom.newMenuName.value.trim();
        if (!name) {
            showToast("Introdu un nume pentru meniu.", "error");
            return;
        }

        try {
            const created = await apiFetch(API_BASE, {
                method: "POST",
                body: JSON.stringify({ name })
            });
            dom.newMenuName.value = "";
            state.selectedParentId = Number(created.id);
            showToast(`Meniul „${created.name}” a fost creat (#${created.id}).`, "success");
            await loadMenus(created.id);
        } catch (err) {
            showToast(`Nu s-a putut crea meniul: ${err.message}`, "error");
        }
    }

    async function handleAddNode(event) {
        event.preventDefault();
        clearAddFeedback();

        const parentId = Number(dom.parentSelect.value);
        if (!parentId) {
            showAddFeedback("Selectează mai întâi un nod părinte (Menu, Category sau Drink).", true);
            return;
        }

        let endpoint = "";
        let payload = null;

        if (state.selectedNodeType === "category" || state.selectedNodeType === "drink") {
            const name = dom.inputSectionName.value.trim();
            if (!name) {
                showAddFeedback("Te rog completează numele elementului.", true);
                return;
            }
            endpoint = state.selectedNodeType === "category"
                ? `${API_BASE}/nodes/${parentId}/categories`
                : `${API_BASE}/nodes/${parentId}/drinks`;
            payload = { name };
        } else if (state.selectedNodeType === "flavor-note") {
            const text = dom.inputFlavorText.value.trim();
            const formatType = dom.inputFlavorFormat.value;
            if (!text) {
                showAddFeedback("Te rog completează textul notei de aromă.", true);
                return;
            }
            endpoint = `${API_BASE}/nodes/${parentId}/flavor-notes`;
            payload = { text, formatType };
        } else if (state.selectedNodeType === "photo") {
            const imageUrl = dom.inputPhotoUrl.value.trim();
            if (!imageUrl) {
                showAddFeedback("Te rog introdu URL-ul imaginii.", true);
                return;
            }
            endpoint = `${API_BASE}/nodes/${parentId}/photos`;
            payload = { imageUrl };
        } else if (state.selectedNodeType === "price") {
            const rawAmount = dom.inputPriceAmount.value;
            const amount = Number(rawAmount);
            const currency = dom.inputPriceCurrency.value.trim() || "RON";
            if (rawAmount === "" || !Number.isFinite(amount) || amount < 0) {
                showAddFeedback("Introdu un preț valid (>= 0).", true);
                return;
            }
            endpoint = `${API_BASE}/nodes/${parentId}/prices`;
            payload = { amount, currency };
        } else if (state.selectedNodeType === "nutrition") {
            const rawCalories = dom.inputNutritionCalories.value;
            const rawPrep = dom.inputNutritionPrep.value;
            const calories = Number.parseInt(rawCalories, 10);
            const prepTimeMinutes = Number.parseInt(rawPrep, 10);
            if (rawCalories === "" || rawPrep === "" || Number.isNaN(calories) || Number.isNaN(prepTimeMinutes) || calories < 0 || prepTimeMinutes < 0) {
                showAddFeedback("Introdu valori întregi valide (>= 0) pentru calorii și timp de preparare.", true);
                return;
            }
            endpoint = `${API_BASE}/nodes/${parentId}/nutrition`;
            payload = { calories, prepTimeMinutes };
        }

        dom.btnSubmitNode.disabled = true;
        try {
            const created = await apiFetch(endpoint, {
                method: "POST",
                body: JSON.stringify(payload)
            });

            resetActiveAddInputs();

            const createdLabel = created.name || created.formattedText || created.imageUrl
                || (created.amount != null ? `${formatDecimal(created.amount)} ${created.currency}` : "")
                || (created.calories != null ? `${created.calories} kcal, ${created.prepTimeMinutes} min` : "");

            showAddFeedback(`Adăugat ${created.type} (#${created.id})${createdLabel ? `: ${createdLabel}` : ""}.`, false);

            // Reîncarcă arborele și summary-ul imediat
            await loadMenus(state.activeMenuId);
        } catch (err) {
            showAddFeedback(err.message, true);
        } finally {
            dom.btnSubmitNode.disabled = false;
        }
    }

    function resetActiveAddInputs() {
        dom.inputSectionName.value = "";
        dom.inputFlavorText.value = "";
        dom.inputPhotoUrl.value = "";
        dom.inputPriceAmount.value = "";
        dom.inputNutritionCalories.value = "";
        dom.inputNutritionPrep.value = "";
    }

    /* -------------------- Demo Menu Loader -------------------- */

    async function handleLoadDemoMenu() {
        if (state.isDemoRunning) {
            return;
        }

        state.isDemoRunning = true;
        dom.btnDemo.disabled = true;
        const originalText = dom.btnDemo.textContent;
        dom.btnDemo.textContent = "Se creează demo...";
        showToast("Se construiește meniul demo prin cereri POST...", "info");

        try {
            const postJson = (url, body) => apiFetch(url, {
                method: "POST",
                body: JSON.stringify(body)
            });

            const menu = await postJson(API_BASE, { name: "Meniu de Iarnă — Specialty & Cocktails" });

            // Categoria 1: Espresso Bar
            const espressoBar = await postJson(`${API_BASE}/nodes/${menu.id}/categories`, {
                name: "Espresso Bar"
            });

            const latte = await postJson(`${API_BASE}/nodes/${espressoBar.id}/drinks`, {
                name: "Gingerbread Oat Latte"
            });
            await postJson(`${API_BASE}/nodes/${latte.id}/flavor-notes`, {
                text: "Note calde de turtă dulce, scorțișoară și espresso prăjit mediu",
                formatType: "QUOTE"
            });
            await postJson(`${API_BASE}/nodes/${latte.id}/photos`, {
                imageUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400"
            });
            await postJson(`${API_BASE}/nodes/${latte.id}/prices`, {
                amount: 21.5,
                currency: "RON"
            });
            await postJson(`${API_BASE}/nodes/${latte.id}/nutrition`, {
                calories: 195,
                prepTimeMinutes: 4
            });

            const flatWhite = await postJson(`${API_BASE}/nodes/${espressoBar.id}/drinks`, {
                name: "Single Origin Flat White"
            });
            await postJson(`${API_BASE}/nodes/${flatWhite.id}/flavor-notes`, {
                text: "Etiopia Yirgacheffe · note florale de iasomie și bergamotă",
                formatType: "UPPERCASE"
            });
            await postJson(`${API_BASE}/nodes/${flatWhite.id}/photos`, {
                imageUrl: "https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400"
            });
            await postJson(`${API_BASE}/nodes/${flatWhite.id}/prices`, {
                amount: 18.5,
                currency: "RON"
            });
            await postJson(`${API_BASE}/nodes/${flatWhite.id}/nutrition`, {
                calories: 115,
                prepTimeMinutes: 3
            });

            // Categoria 2: Signature Cocktails
            const cocktails = await postJson(`${API_BASE}/nodes/${menu.id}/categories`, {
                name: "Signature Cocktails"
            });

            const negroni = await postJson(`${API_BASE}/nodes/${cocktails.id}/drinks`, {
                name: "Spiced Orange Negroni"
            });
            await postJson(`${API_BASE}/nodes/${negroni.id}/flavor-notes`, {
                text: "Infuzie de portocală caramelizată, cuișoare și bitter artizanal",
                formatType: "QUOTE"
            });
            await postJson(`${API_BASE}/nodes/${negroni.id}/photos`, {
                imageUrl: "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=400"
            });
            await postJson(`${API_BASE}/nodes/${negroni.id}/prices`, {
                amount: 38.0,
                currency: "RON"
            });
            await postJson(`${API_BASE}/nodes/${negroni.id}/nutrition`, {
                calories: 220,
                prepTimeMinutes: 6
            });

            state.selectedParentId = Number(menu.id);
            state.summaryTarget = { kind: "menu", id: Number(menu.id) };
            await loadMenus(menu.id);
            showToast("Meniul Demo a fost creat cu 2 categorii, 3 băuturi și toate frunzele!", "success");
        } catch (err) {
            showToast(`Eroare la crearea meniului demo: ${err.message}`, "error");
        } finally {
            state.isDemoRunning = false;
            dom.btnDemo.disabled = false;
            dom.btnDemo.textContent = originalText;
        }
    }

    /* -------------------- SSE Live Feed (Observer) -------------------- */

    function connectSse() {
        const eventSource = new EventSource(SSE_URL);

        eventSource.onopen = () => {
            dom.sseStatus.className = "sse-pill sse-connected";
            dom.sseStatusText.textContent = "SSE: Conectat";
        };

        eventSource.onerror = () => {
            dom.sseStatus.className = "sse-pill sse-error";
            dom.sseStatusText.textContent = "SSE: Reconectare...";
        };

        // Backend-ul (SseObserver) emite evenimentul cu numele "menu-update"
        eventSource.addEventListener("menu-update", handleSseMessage);
        // Fallback pentru evenimente fără nume
        eventSource.onmessage = handleSseMessage;
    }

    function handleSseMessage(event) {
        let payload;
        try {
            payload = JSON.parse(event.data);
        } catch {
            payload = { type: "Event", name: event.data };
        }

        appendSseFeedItem(payload);

        if (!state.isDemoRunning) {
            scheduleLiveRefresh();
        }
    }

    function appendSseFeedItem(payload) {
        const placeholder = dom.sseFeed.querySelector(".sse-placeholder");
        if (placeholder) {
            placeholder.remove();
        }

        const item = document.createElement("li");
        item.className = "sse-item";

        const top = document.createElement("div");
        top.className = "sse-item-top";

        const badge = document.createElement("span");
        badge.className = "badge badge-gold";
        badge.textContent = `${payload.type || "Node"} #${payload.id ?? "?"}`;

        const time = document.createElement("span");
        time.className = "sse-time";
        time.textContent = new Date().toLocaleTimeString("ro-RO");

        top.append(badge, time);

        const detail = document.createElement("div");
        detail.className = "sse-detail";
        detail.textContent = describeSsePayload(payload);

        item.append(top, detail);
        dom.sseFeed.prepend(item);

        while (dom.sseFeed.children.length > MAX_SSE_ITEMS) {
            dom.sseFeed.lastElementChild.remove();
        }
    }

    function describeSsePayload(p) {
        const parentSuffix = p.parentId != null ? ` → părinte #${p.parentId}` : " (rădăcină)";
        if (p.name) {
            return `„${p.name}”${parentSuffix}`;
        }
        if (p.formattedText || p.text) {
            return `${p.formattedText || p.text} [${p.formatType || "NONE"}]${parentSuffix}`;
        }
        if (p.imageUrl) {
            return `Foto: ${p.imageUrl}${parentSuffix}`;
        }
        if (p.amount != null) {
            return `${formatDecimal(p.amount)} ${p.currency || "RON"}${parentSuffix}`;
        }
        if (p.calories != null || p.prepTimeMinutes != null) {
            return `${p.calories ?? 0} kcal, ${p.prepTimeMinutes ?? 0} min${parentSuffix}`;
        }
        return `Element actualizat${parentSuffix}`;
    }

    function scheduleLiveRefresh() {
        if (state.sseRefreshTimer) {
            clearTimeout(state.sseRefreshTimer);
        }
        state.sseRefreshTimer = setTimeout(async () => {
            try {
                const menus = await apiFetch(API_BASE);
                state.menus = Array.isArray(menus) ? menus : [];
                renderMenuSelect(state.activeMenuId);
                if (state.activeMenuId != null) {
                    await loadActiveMenu(state.activeMenuId, true);
                }
            } catch {
                // Ignoră erorile tranzitorii de refresh SSE
            }
        }, 250);
    }

    /* -------------------- Event Bindings & Init -------------------- */

    function bindEvents() {
        dom.menuSelect.addEventListener("change", () => {
            const val = dom.menuSelect.value;
            if (val) {
                state.selectedParentId = Number(val);
                loadActiveMenu(Number(val), false);
            }
        });

        dom.createMenuForm.addEventListener("submit", handleCreateMenu);
        dom.btnDemo.addEventListener("click", handleLoadDemoMenu);

        dom.parentSelect.addEventListener("change", () => {
            const val = Number(dom.parentSelect.value);
            if (val) {
                selectParentNode(val);
            }
        });

        dom.nodeTypeTabs.addEventListener("click", (event) => {
            const btn = event.target.closest(".type-btn");
            if (btn && btn.dataset.type) {
                switchNodeType(btn.dataset.type);
            }
        });

        dom.addNodeForm.addEventListener("submit", handleAddNode);

        dom.tabTree.addEventListener("click", () => {
            state.activeViewMode = "tree";
            dom.tabTree.classList.add("active");
            dom.tabTree.setAttribute("aria-selected", "true");
            dom.tabText.classList.remove("active");
            dom.tabText.setAttribute("aria-selected", "false");
            renderView();
        });

        dom.tabText.addEventListener("click", () => {
            state.activeViewMode = "text";
            dom.tabText.classList.add("active");
            dom.tabText.setAttribute("aria-selected", "true");
            dom.tabTree.classList.remove("active");
            dom.tabTree.setAttribute("aria-selected", "false");
            renderView();
        });

        dom.btnRefreshView.addEventListener("click", () => {
            if (state.activeMenuId != null) {
                loadActiveMenu(state.activeMenuId, true);
            } else {
                loadMenus();
            }
        });

        dom.btnCopyText.addEventListener("click", async () => {
            const text = dom.renderedTextPre.textContent || "";
            if (!text) {
                return;
            }
            try {
                await navigator.clipboard.writeText(text);
                showToast("Textul randat a fost copiat în clipboard.", "success");
            } catch {
                showToast("Copierea în clipboard nu este permisă în acest browser.", "error");
            }
        });

        dom.btnResetSummary.addEventListener("click", () => {
            if (state.activeMenuId != null) {
                loadMenuSummary(state.activeMenuId);
            }
        });

        dom.btnClearSse.addEventListener("click", () => {
            dom.sseFeed.innerHTML = "";
            const placeholder = document.createElement("li");
            placeholder.className = "sse-placeholder";
            placeholder.textContent = "Feed curățat. Se așteaptă evenimente noi...";
            dom.sseFeed.appendChild(placeholder);
        });
    }

    function init() {
        bindEvents();
        switchNodeType("category");
        connectSse();
        loadMenus();
    }

    document.addEventListener("DOMContentLoaded", init);
})();
