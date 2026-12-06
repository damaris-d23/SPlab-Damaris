(() => {
    "use strict";

    const API_BASE = "/api/menus";
    const SSE_URL = "/api/menus-sse";
    const MAX_SSE_ITEMS = 25;

    const TYPE_LABELS = {
        Menu: "Meniu",
        Category: "Categorie",
        Drink: "Băutură",
        FlavorNote: "Notă degustare",
        DrinkPhotoProxy: "Fotografie",
        DrinkPhoto: "Fotografie",
        Price: "Preț",
        NutritionAndPrep: "Nutriție"
    };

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
        btnEmptyDemo: document.getElementById("btn-empty-demo"),
        globalToast: document.getElementById("global-toast"),

        sseStatus: document.getElementById("sse-status"),
        sseStatusText: document.getElementById("sse-status-text"),
        sseFeed: document.getElementById("sse-feed"),
        btnClearSse: document.getElementById("btn-clear-sse"),

        parentBreadcrumb: document.getElementById("parent-breadcrumb"),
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
        btnCopyText: document.getElementById("btn-copy-text"),
        viewEmpty: document.getElementById("view-empty"),
        treeContainer: document.getElementById("tree-container"),
        textContainer: document.getElementById("text-container"),
        renderedTextPre: document.getElementById("rendered-text-pre"),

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
        }, 3800);
    }

    function showAddFeedback(message, isError = false) {
        dom.addFeedback.textContent = message;
        dom.addFeedback.className = `inline-feedback ${isError ? "feedback-error" : "feedback-success"}`;
    }

    function clearAddFeedback() {
        dom.addFeedback.classList.add("hidden");
        dom.addFeedback.textContent = "";
    }

    function formatDecimal(value) {
        const num = Number(value);
        return Number.isFinite(num) ? num.toFixed(2) : "0.00";
    }

    function labelForType(type) {
        return TYPE_LABELS[type] || type || "Element";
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

    function createPhotoFallbackSvg() {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", "18");
        svg.setAttribute("height", "18");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "1.5");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        const rect = document.createElementNS(svgNS, "rect");
        rect.setAttribute("x", "3");
        rect.setAttribute("y", "3");
        rect.setAttribute("width", "18");
        rect.setAttribute("height", "18");
        rect.setAttribute("rx", "2");

        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", "8.5");
        circle.setAttribute("cy", "8.5");
        circle.setAttribute("r", "1.5");

        const poly = document.createElementNS(svgNS, "polyline");
        poly.setAttribute("points", "21 15 16 10 5 21");

        svg.append(rect, circle, poly);
        return svg;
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
            emptyOpt.textContent = "Fără meniuri";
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
            const suffix = count === 1 ? "1 secțiune" : `${count} secțiuni`;
            option.textContent = `${menu.name} (${suffix})`;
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
            populateParentControls(viewData.tree);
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
        opt.textContent = "— Niciun nod selectat —";
        dom.parentSelect.appendChild(opt);
        renderParentBreadcrumb([]);

        dom.viewEmpty.classList.remove("hidden");
        dom.treeContainer.classList.add("hidden");
        dom.textContainer.classList.add("hidden");
        dom.btnCopyText.classList.add("hidden");

        dom.summaryScope.classList.add("hidden");
        dom.summaryContent.classList.add("hidden");
        dom.summaryEmpty.classList.remove("hidden");
        dom.btnResetSummary.classList.add("hidden");
    }

    /* -------------------- Parent Selector & Breadcrumb -------------------- */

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

    function findPathToNode(node, targetId, path = []) {
        if (!node) {
            return null;
        }
        const nextPath = [...path, node];
        if (Number(node.id) === Number(targetId)) {
            return nextPath;
        }
        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                const found = findPathToNode(child, targetId, nextPath);
                if (found) {
                    return found;
                }
            }
        }
        return null;
    }

    function nodeExistsInTree(node, targetId) {
        return Boolean(findPathToNode(node, targetId));
    }

    function populateParentControls(rootTree) {
        const compositeNodes = collectCompositeNodes(rootTree);
        dom.parentSelect.innerHTML = "";

        if (compositeNodes.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "— Fără secțiuni disponibile —";
            dom.parentSelect.appendChild(opt);
            state.selectedParentId = null;
            renderParentBreadcrumb([]);
            return;
        }

        const stillValid = compositeNodes.some((n) => n.id === state.selectedParentId);
        if (!stillValid) {
            state.selectedParentId = compositeNodes[0].id;
        }

        for (const item of compositeNodes) {
            const option = document.createElement("option");
            option.value = String(item.id);
            const indent = item.depth > 0 ? `${"\u00A0\u00A0".repeat(item.depth)}— ` : "";
            option.textContent = `${indent}${item.name} (${labelForType(item.type)})`;
            if (item.id === state.selectedParentId) {
                option.selected = true;
            }
            dom.parentSelect.appendChild(option);
        }

        const path = findPathToNode(rootTree, state.selectedParentId) || [];
        renderParentBreadcrumb(path);
    }

    function renderParentBreadcrumb(pathNodes) {
        dom.parentBreadcrumb.innerHTML = "";
        if (!pathNodes || pathNodes.length === 0) {
            const empty = document.createElement("span");
            empty.className = "breadcrumb-empty";
            empty.textContent = "Selectează un meniu";
            dom.parentBreadcrumb.appendChild(empty);
            return;
        }

        pathNodes.forEach((node, idx) => {
            if (idx > 0) {
                const sep = document.createElement("span");
                sep.className = "breadcrumb-sep";
                sep.textContent = "/";
                dom.parentBreadcrumb.appendChild(sep);
            }
            const crumb = document.createElement("span");
            crumb.className = "breadcrumb-crumb";
            crumb.textContent = node.name || `#${node.id}`;
            dom.parentBreadcrumb.appendChild(crumb);
        });
    }

    function selectParentNode(nodeId) {
        state.selectedParentId = Number(nodeId);
        dom.parentSelect.value = String(state.selectedParentId);
        if (state.activeView && state.activeView.tree) {
            const path = findPathToNode(state.activeView.tree, state.selectedParentId) || [];
            renderParentBreadcrumb(path);
        }
        highlightSelectedNodeInSheet();
    }

    function highlightSelectedNodeInSheet() {
        const selectableNodes = dom.treeContainer.querySelectorAll("[data-selectable-id]");
        for (const el of selectableNodes) {
            const id = Number(el.dataset.selectableId);
            const isSelected = id === state.selectedParentId;
            el.classList.toggle("is-selected", isSelected);
            const pill = el.querySelector(".selected-pill");
            if (pill) {
                pill.classList.toggle("hidden", !isSelected);
            }
        }
    }

    /* -------------------- Printed Menu Sheet (<view>) -------------------- */

    function renderView() {
        if (!state.activeView || !state.activeView.tree) {
            dom.viewEmpty.classList.remove("hidden");
            dom.treeContainer.classList.add("hidden");
            dom.textContainer.classList.add("hidden");
            dom.btnCopyText.classList.add("hidden");
            return;
        }

        dom.viewEmpty.classList.add("hidden");

        dom.treeContainer.innerHTML = "";
        dom.treeContainer.appendChild(renderMenuSheetRoot(state.activeView.tree));
        highlightSelectedNodeInSheet();

        dom.renderedTextPre.textContent = state.activeView.renderedText || "";

        if (state.activeViewMode === "tree") {
            dom.treeContainer.classList.remove("hidden");
            dom.textContainer.classList.add("hidden");
            dom.btnCopyText.classList.add("hidden");
        } else {
            dom.treeContainer.classList.add("hidden");
            dom.textContainer.classList.remove("hidden");
            dom.btnCopyText.classList.remove("hidden");
        }
    }

    function renderMenuSheetRoot(menuNode) {
        const fragment = document.createDocumentFragment();

        // Editorial Menu Header
        const header = document.createElement("div");
        header.className = "sheet-menu-header";
        header.dataset.selectableId = String(menuNode.id);
        header.title = "Click pentru a adăuga categorii sau băuturi în acest meniu";
        header.addEventListener("click", () => selectParentNode(menuNode.id));

        const topRow = document.createElement("div");
        topRow.className = "sheet-menu-top";

        const overline = document.createElement("span");
        overline.className = "sheet-overline";
        overline.textContent = "Selecție de meniu";

        const actions = createHoverActions(menuNode.id, "Statistici meniu", () => {
            loadMenuSummary(menuNode.id);
        });

        topRow.append(overline, actions);

        const title = document.createElement("h1");
        title.className = "sheet-menu-title";
        title.textContent = menuNode.name || "Meniu fără titlu";

        header.append(topRow, title);
        fragment.appendChild(header);

        const children = Array.isArray(menuNode.children) ? menuNode.children : [];
        if (children.length === 0) {
            const emptyMsg = document.createElement("p");
            emptyMsg.className = "sheet-category-empty";
            emptyMsg.textContent = "Meniul este gol. Adaugă prima categorie din panoul din stânga.";
            fragment.appendChild(emptyMsg);
            return fragment;
        }

        for (const child of children) {
            fragment.appendChild(renderSheetChild(child, 0));
        }

        return fragment;
    }

    function renderSheetChild(node, categoryDepth) {
        if (node.type === "Category") {
            return renderCategorySection(node, categoryDepth);
        }
        if (node.type === "Drink") {
            return renderDrinkRow(node);
        }
        return renderOrphanLeaf(node);
    }

    function renderCategorySection(categoryNode, depth) {
        const section = document.createElement("section");
        section.className = depth > 0 ? "sheet-category sheet-category-nested" : "sheet-category";

        const head = document.createElement("div");
        head.className = "sheet-category-head";
        head.dataset.selectableId = String(categoryNode.id);
        head.title = "Click pentru a selecta această categorie ca destinație";
        head.addEventListener("click", () => selectParentNode(categoryNode.id));

        const heading = document.createElement("h2");
        heading.className = "sheet-category-title";
        heading.textContent = categoryNode.name || "Categorie";

        const actions = createHoverActions(categoryNode.id, "Statistici ramură", () => {
            loadNodeSummary(categoryNode.id);
        });

        head.append(heading, actions);
        section.appendChild(head);

        const children = Array.isArray(categoryNode.children) ? categoryNode.children : [];
        if (children.length === 0) {
            const empty = document.createElement("p");
            empty.className = "sheet-category-empty";
            empty.textContent = "Nicio băutură în această categorie încă.";
            section.appendChild(empty);
            return section;
        }

        for (const child of children) {
            section.appendChild(renderSheetChild(child, depth + 1));
        }

        return section;
    }

    function renderDrinkRow(drinkNode) {
        const row = document.createElement("article");
        row.className = "sheet-drink";
        row.dataset.selectableId = String(drinkNode.id);
        row.title = "Click pentru a adăuga note, preț, fotografie sau nutriție acestei băuturi";
        row.addEventListener("click", () => selectParentNode(drinkNode.id));

        const children = Array.isArray(drinkNode.children) ? drinkNode.children : [];
        const photos = children.filter((c) => c.type === "DrinkPhotoProxy" || c.type === "DrinkPhoto");
        const prices = children.filter((c) => c.type === "Price");
        const notes = children.filter((c) => c.type === "FlavorNote");
        const nutritions = children.filter((c) => c.type === "NutritionAndPrep");
        const nestedSections = children.filter((c) => isCompositeType(c.type));

        // Optional clean square thumbnail on the left
        if (photos.length > 0) {
            const primaryPhoto = photos[0];
            const url = (primaryPhoto.details && primaryPhoto.details.imageUrl) || "";
            const thumbLink = document.createElement(isSafeUrl(url) ? "a" : "div");
            thumbLink.className = "drink-thumb-link";

            if (isSafeUrl(url)) {
                thumbLink.href = url;
                thumbLink.target = "_blank";
                thumbLink.rel = "noopener noreferrer";
                thumbLink.title = url;
                thumbLink.addEventListener("click", (e) => e.stopPropagation());

                const img = document.createElement("img");
                img.className = "drink-thumb-img";
                img.alt = drinkNode.name || "Fotografie băutură";
                img.loading = "lazy";
                img.src = url;
                img.addEventListener("error", () => {
                    thumbLink.innerHTML = "";
                    thumbLink.appendChild(createPhotoFallbackSvg());
                });
                thumbLink.appendChild(img);
            } else {
                thumbLink.appendChild(createPhotoFallbackSvg());
            }

            row.appendChild(thumbLink);
        }

        const content = document.createElement("div");
        content.className = "drink-content";

        // Top line: Drink Name ........ Price (monospace right-aligned)
        const topline = document.createElement("div");
        topline.className = "drink-topline";

        const nameEl = document.createElement("span");
        nameEl.className = "drink-name";
        nameEl.textContent = drinkNode.name || "Băutură";
        topline.appendChild(nameEl);

        if (prices.length > 0) {
            const leader = document.createElement("span");
            leader.className = "drink-leader";
            leader.setAttribute("aria-hidden", "true");
            topline.appendChild(leader);

            const priceGroup = document.createElement("span");
            priceGroup.className = "drink-prices";
            for (const p of prices) {
                const details = p.details || {};
                const priceEl = document.createElement("span");
                priceEl.className = "drink-price";
                priceEl.textContent = `${formatDecimal(details.amount)} ${details.currency || "RON"}`;
                priceGroup.appendChild(priceEl);
            }
            topline.appendChild(priceGroup);
        }

        content.appendChild(topline);

        // Tasting / Flavor Notes (italic under drink name)
        if (notes.length > 0) {
            const notesWrap = document.createElement("div");
            notesWrap.className = "drink-notes";

            for (const note of notes) {
                const details = note.details || {};
                const p = document.createElement("p");
                p.className = "drink-note";
                p.textContent = details.formattedText ?? details.rawText ?? "";
                if (details.rawText) {
                    p.title = `Original: ${details.rawText}`;
                }

                if (details.formatType && details.formatType !== "NONE") {
                    const styleTag = document.createElement("span");
                    styleTag.className = "note-style-tag";
                    styleTag.textContent = details.formatType;
                    p.appendChild(styleTag);
                }

                notesWrap.appendChild(p);
            }

            content.appendChild(notesWrap);
        }

        // Bottom meta row: Nutrition/Prep + extra photos + discreet hover actions
        const metaRow = document.createElement("div");
        metaRow.className = "drink-meta-row";

        const metaLeft = document.createElement("div");
        metaLeft.className = "drink-meta";

        for (const nut of nutritions) {
            const details = nut.details || {};
            const span = document.createElement("span");
            span.textContent = `${details.calories ?? 0} kcal · ${details.prepTimeMinutes ?? 0} min`;
            metaLeft.appendChild(span);
        }

        if (photos.length > 1) {
            photos.slice(1).forEach((extra, index) => {
                const url = (extra.details && extra.details.imageUrl) || "";
                if (isSafeUrl(url)) {
                    const link = document.createElement("a");
                    link.className = "drink-extra-photo";
                    link.href = url;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    link.textContent = `Foto ${index + 2}`;
                    link.addEventListener("click", (e) => e.stopPropagation());
                    metaLeft.appendChild(link);
                }
            });
        }

        const actions = createHoverActions(drinkNode.id, "Statistici ramură", () => {
            loadNodeSummary(drinkNode.id);
        });

        metaRow.append(metaLeft, actions);
        content.appendChild(metaRow);

        for (const nested of nestedSections) {
            content.appendChild(renderSheetChild(nested, 1));
        }

        row.appendChild(content);
        return row;
    }

    function renderOrphanLeaf(node) {
        const div = document.createElement("div");
        div.className = "sheet-orphan-leaf";
        const details = node.details || {};
        if (node.type === "FlavorNote") {
            div.textContent = details.formattedText ?? details.rawText ?? "";
        } else if (node.type === "Price") {
            div.textContent = `${formatDecimal(details.amount)} ${details.currency || "RON"}`;
        } else if (node.type === "NutritionAndPrep") {
            div.textContent = `${details.calories ?? 0} kcal · ${details.prepTimeMinutes ?? 0} min`;
        } else if (node.type === "DrinkPhotoProxy" || node.type === "DrinkPhoto") {
            div.textContent = details.imageUrl || "Fotografie";
        } else {
            div.textContent = `${labelForType(node.type)} (#${node.id})`;
        }
        return div;
    }

    function createHoverActions(nodeId, summaryLabel, onSummaryClick) {
        const wrap = document.createElement("div");
        wrap.className = "hover-actions";

        const selectedPill = document.createElement("span");
        selectedPill.className = "selected-pill hidden";
        selectedPill.textContent = "Selectat";

        const summaryBtn = document.createElement("button");
        summaryBtn.type = "button";
        summaryBtn.className = "btn-subtle-action";
        summaryBtn.textContent = summaryLabel;
        summaryBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            onSummaryClick();
        });

        wrap.append(selectedPill, summaryBtn);
        return wrap;
    }

    /* -------------------- Summary Spec Ticket (<summary>) -------------------- */

    async function loadMenuSummary(menuId) {
        state.summaryTarget = { kind: "menu", id: Number(menuId) };
        try {
            const summary = await apiFetch(`${API_BASE}/${menuId}/summary`);
            renderSummary(summary, false);
        } catch (err) {
            showToast(`Nu s-a putut calcula rezumatul: ${err.message}`, "error");
        }
    }

    async function loadNodeSummary(nodeId) {
        state.summaryTarget = { kind: "node", id: Number(nodeId) };
        try {
            const summary = await apiFetch(`${API_BASE}/nodes/${nodeId}/summary`);
            renderSummary(summary, true);
        } catch (err) {
            showToast(`Nu s-a putut calcula rezumatul ramurii: ${err.message}`, "error");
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
            ? `Ramură · ${labelForType(summary.rootType)}`
            : labelForType(summary.rootType);
        dom.summaryScopeName.textContent = summary.rootName || `#${summary.rootId}`;

        if (isSubtree && state.activeMenuId != null) {
            dom.btnResetSummary.classList.remove("hidden");
        } else {
            dom.btnResetSummary.classList.add("hidden");
        }

        dom.statCategories.textContent = String(summary.totalCategories ?? 0);
        dom.statDrinks.textContent = String(summary.totalDrinks ?? 0);
        dom.statNodes.textContent = String(summary.totalNodes ?? 0);
        dom.statLeavesSub.textContent =
            `${summary.totalFlavorNotes ?? 0} note · ${summary.totalPhotos ?? 0} foto`;

        dom.statAvgPrice.textContent = `${formatDecimal(summary.averagePrice)} RON`;
        dom.statPriceRange.textContent =
            `${formatDecimal(summary.minPrice)} – ${formatDecimal(summary.maxPrice)} RON`;
        dom.statTotalPrice.textContent = `${formatDecimal(summary.totalPrice)} RON`;

        dom.statAvgCalories.textContent = `${formatDecimal(summary.averageCalories)} kcal`;
        dom.statTotalCalories.textContent = `${summary.totalCalories ?? 0} kcal`;

        dom.statAvgPrep.textContent = `${formatDecimal(summary.averagePrepTimeMinutes)} min`;
        dom.statTotalPrep.textContent = `${summary.totalPrepTimeMinutes ?? 0} min`;
    }

    /* -------------------- Add Forms (<add>) -------------------- */

    function switchNodeType(type) {
        state.selectedNodeType = type;
        clearAddFeedback();

        const buttons = dom.nodeTypeTabs.querySelectorAll(".type-item");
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
            dom.sectionNameLabel.textContent = "Denumire categorie";
            dom.inputSectionName.placeholder = "ex. Espresso Bar";
        } else if (type === "drink") {
            dom.fieldsSection.classList.remove("hidden");
            dom.sectionNameLabel.textContent = "Denumire băutură";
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
            showToast("Introdu un nume pentru noul meniu.", "error");
            return;
        }

        try {
            const created = await apiFetch(API_BASE, {
                method: "POST",
                body: JSON.stringify({ name })
            });
            dom.newMenuName.value = "";
            state.selectedParentId = Number(created.id);
            showToast(`Meniul „${created.name}” a fost creat.`, "success");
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
            showAddFeedback("Selectează mai întâi o destinație din meniu.", true);
            return;
        }

        let endpoint = "";
        let payload = null;

        if (state.selectedNodeType === "category" || state.selectedNodeType === "drink") {
            const name = dom.inputSectionName.value.trim();
            if (!name) {
                showAddFeedback("Completează denumirea elementului.", true);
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
                showAddFeedback("Completează descrierea aromei.", true);
                return;
            }
            endpoint = `${API_BASE}/nodes/${parentId}/flavor-notes`;
            payload = { text, formatType };
        } else if (state.selectedNodeType === "photo") {
            const imageUrl = dom.inputPhotoUrl.value.trim();
            if (!imageUrl) {
                showAddFeedback("Introdu adresa URL a imaginii.", true);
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
                showAddFeedback("Introdu valori întregi (>= 0) pentru calorii și timp.", true);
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

            showAddFeedback(`Adăugat: ${labelForType(created.type)}${createdLabel ? ` — ${createdLabel}` : ""}.`, false);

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
        if (dom.btnEmptyDemo) {
            dom.btnEmptyDemo.disabled = true;
        }
        const originalText = dom.btnDemo.textContent;
        dom.btnDemo.textContent = "Se pregătește...";
        showToast("Se încarcă selecția demo...", "info");

        try {
            const postJson = (url, body) => apiFetch(url, {
                method: "POST",
                body: JSON.stringify(body)
            });

            const menu = await postJson(API_BASE, { name: "Meniu de Iarnă — Roastery & Bar" });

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
            showToast("Meniul demo a fost creat cu 2 categorii și 3 băuturi.", "success");
        } catch (err) {
            showToast(`Eroare la crearea meniului demo: ${err.message}`, "error");
        } finally {
            state.isDemoRunning = false;
            dom.btnDemo.disabled = false;
            if (dom.btnEmptyDemo) {
                dom.btnEmptyDemo.disabled = false;
            }
            dom.btnDemo.textContent = originalText;
        }
    }

    /* -------------------- SSE Live Journal -------------------- */

    function connectSse() {
        const eventSource = new EventSource(SSE_URL);

        eventSource.onopen = () => {
            dom.sseStatus.className = "live-indicator live-connected";
            dom.sseStatusText.textContent = "Live";
        };

        eventSource.onerror = () => {
            dom.sseStatus.className = "live-indicator live-error";
            dom.sseStatusText.textContent = "Reconectare";
        };

        eventSource.addEventListener("menu-update", handleSseMessage);
        eventSource.onmessage = handleSseMessage;
    }

    function handleSseMessage(event) {
        let payload;
        try {
            payload = JSON.parse(event.data);
        } catch {
            payload = { type: "Actualizare", name: event.data };
        }

        appendSseFeedItem(payload);

        if (!state.isDemoRunning) {
            scheduleLiveRefresh();
        }
    }

    function appendSseFeedItem(payload) {
        const placeholder = dom.sseFeed.querySelector(".activity-empty");
        if (placeholder) {
            placeholder.remove();
        }

        const item = document.createElement("li");
        item.className = "activity-item";

        const time = document.createElement("span");
        time.className = "activity-time";
        time.textContent = new Date().toLocaleTimeString("ro-RO", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });

        const textWrap = document.createElement("div");
        textWrap.className = "activity-text";

        const kind = document.createElement("span");
        kind.className = "activity-kind";
        kind.textContent = labelForType(payload.type);

        const detail = document.createTextNode(` — ${describeSsePayload(payload)}`);
        textWrap.append(kind, detail);

        item.append(time, textWrap);
        dom.sseFeed.prepend(item);

        while (dom.sseFeed.children.length > MAX_SSE_ITEMS) {
            dom.sseFeed.lastElementChild.remove();
        }
    }

    function describeSsePayload(p) {
        if (p.name) {
            return `„${p.name}”`;
        }
        if (p.formattedText || p.text) {
            return p.formattedText || p.text;
        }
        if (p.imageUrl) {
            return "imagine adăugată";
        }
        if (p.amount != null) {
            return `${formatDecimal(p.amount)} ${p.currency || "RON"}`;
        }
        if (p.calories != null || p.prepTimeMinutes != null) {
            return `${p.calories ?? 0} kcal, ${p.prepTimeMinutes ?? 0} min`;
        }
        return `element #${p.id ?? "?"}`;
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
                // Ignoră erorile tranzitorii de refresh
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
        if (dom.btnEmptyDemo) {
            dom.btnEmptyDemo.addEventListener("click", handleLoadDemoMenu);
        }

        dom.parentSelect.addEventListener("change", () => {
            const val = Number(dom.parentSelect.value);
            if (val) {
                selectParentNode(val);
            }
        });

        dom.nodeTypeTabs.addEventListener("click", (event) => {
            const btn = event.target.closest(".type-item");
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
                showToast("Textul brut a fost copiat.", "success");
            } catch {
                showToast("Copierea în clipboard nu este disponibilă.", "error");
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
            placeholder.className = "activity-empty";
            placeholder.textContent = "Jurnal golit. Se așteaptă modificări noi.";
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
