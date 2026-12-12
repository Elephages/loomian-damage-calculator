// Shows the Loomian menu icons and the item, type and move-category icons listed in assets.js (files in img/).
// It only adds pictures: it reads the calculator's dropdowns and fields and never changes a value.

(function () {
    function artUrl(path) {
        return path ? artBase + path : "";
    }

    function loomianArtFor(name, gender, kind) {
        let entry = name && loomianArt[name.toLowerCase()];
        if (!entry) return "";
        let path = (gender == "Female" && entry[kind + "F"]) || entry[kind];
        return artUrl(path);
    }

    function typeUrl(type) {
        return type ? artUrl(typeArt[type.toLowerCase()]) : "";
    }

    let movesByName = null;

    function moveInfo(name) {
        if (!name) return null;
        if (!movesByName) {
            movesByName = {};
            for (let key in moves) movesByName[moves[key].name] = moves[key];
        }
        return movesByName[name] || null;
    }

    function removeBroken() {
        this.remove();
    }

    function icon(url, className, title) {
        let img = document.createElement("img");
        img.alt = "";
        img.className = className;
        img.src = url;
        if (title) img.title = title;
        img.onerror = removeBroken;
        return img;
    }

    function blank(className) {
        let span = document.createElement("span");
        span.className = className;
        return span;
    }

    // ---------- Searchable dropdowns: icons in the list and in the chosen value ----------

    // Finished rows, by dropdown kind and option. Lists of 400+ options are drawn each time one opens,
    // so each row is built once and copied after that.
    const rowCache = new Map();

    function buildRow(kind, value, text, gender) {
        let row = document.createElement("span");
        row.className = "opt";
        if (kind == "loomian") {
            let url = loomianArtFor(value, gender, "menu");
            row.appendChild(url ? icon(url, "opt-sprite") : blank("opt-sprite"));
        } else if (kind == "item") {
            let path = itemArt[value] || itemArt[text];
            row.appendChild(path ? icon(artUrl(path), "opt-icon") : blank("opt-icon"));
        } else if (kind == "type") {
            let url = typeUrl(text);
            row.appendChild(url ? icon(url, "opt-icon") : blank("opt-icon"));
        } else if (kind == "move") {
            let move = value != "(No Move)" ? moveInfo(value) : null;
            row.appendChild(move && move.type ? icon(typeUrl(move.type), "opt-icon", move.type) : blank("opt-icon"));
            if (move && categoryArt[move.mr]) row.appendChild(icon(artUrl(categoryArt[move.mr]), "opt-icon opt-cat", move.mr));
        }
        let label = document.createElement("span");
        label.className = "opt-text";
        label.textContent = text;
        row.appendChild(label);
        return row;
    }

    function decorate(state, chosen) {
        if (!state.id || !state.element) return state.text;
        let select = state.element.parentElement;
        if (select && select.tagName == "OPTGROUP") select = select.parentElement;
        let id = select ? select.id : "";
        let kind, gender = "";

        if (/^pokes[12]$/.test(id)) {
            kind = "loomian";
            gender = $("#gender" + id.slice(-1)).val() || "";
        } else if (/^item(1|2|BP)$/.test(id)) {
            kind = "item";
        } else if (/^(primaryType|secondaryType)[12]$|^bpType$/.test(id)) {
            kind = "type";
        } else if (/^move(One|Two|Three|Four)[12]$|^moveBPDropdown\d?$/.test(id)) {
            // Only the open list gets icons; the chosen move shows as plain text in every move dropdown
            // (the move rows already show its type and category), so all of them line up the same.
            if (chosen) return state.text;
            kind = "move";
        } else {
            return state.text;
        }

        let key = kind + "|" + gender + "|" + state.id + "|" + state.text;
        let row = rowCache.get(key);
        if (!row) {
            row = buildRow(kind, state.id, state.text, gender);
            rowCache.set(key, row);
        }
        let copy = row.cloneNode(true);
        for (let img of copy.querySelectorAll("img")) img.onerror = removeBroken;
        return copy;
    }

    // Set before any dropdown is made, so the script's own re-creation of dropdowns keeps the icons.
    $.fn.select2.defaults.set("templateResult", function (state) { return decorate(state, false); });
    $.fn.select2.defaults.set("templateSelection", function (state) { return decorate(state, true); });
    // Lists grow to fit the longest name instead of cutting names off at the field's width.
    $.fn.select2.defaults.set("dropdownAutoWidth", true);

    const iconSelects = ["#item1", "#item2", "#primaryType1", "#secondaryType1", "#primaryType2", "#secondaryType2"];

    // ---------- Pictures beside fields ----------

    const moveSlots = ["One", "Two", "Three", "Four"];

    // Only touch the page when something actually changed, so a redraw costs the browser nothing otherwise.
    function setBackgroundIcon(element, url) {
        let image = url ? "url(\"" + url + "\")" : "";
        if (element.style.backgroundImage != image && element.dataset.icon != url) element.style.backgroundImage = image;
        element.dataset.icon = url;
        if (element.classList.contains("has-icon") != !!url) element.classList.toggle("has-icon", !!url);
    }

    function setInputIcon(input, url, title) {
        if (!input) return;
        setBackgroundIcon(input, url);
        let newTitle = title || input.value || "";
        if (input.title != newTitle) input.title = newTitle;
    }

    function refreshSide(side) {
        for (let slot of moveSlots) {
            let typeInput = document.getElementById("move" + slot + "Type" + side);
            let catInput = document.getElementById("move" + slot + "MR" + side);
            let chosen = $("#move" + slot + side).val();
            let hasMove = chosen && chosen != "(No Move)";
            if (typeInput) setInputIcon(typeInput, hasMove ? typeUrl(typeInput.value) : "", typeInput.value);
            if (catInput) setInputIcon(catInput, hasMove && categoryArt[catInput.value] ? artUrl(categoryArt[catInput.value]) : "", catInput.value);

            // Type icon on the move's result button above the panels.
            let label = document.getElementById("move" + slot + "Lbl" + side);
            if (label) {
                let labelText = label.textContent.trim();
                let move = labelText != "(No Move)" ? moveInfo(labelText) : null;
                let url = move && move.type ? typeUrl(move.type) : "";
                setBackgroundIcon(label, url);
            }
        }
    }

    let refreshing = false;

    function refreshAll() {
        if (refreshing) return;
        refreshing = true;
        try {
            refreshSide(1);
            refreshSide(2);
            // Other presentation-only passes, such as the colour coding in colors.js.
            for (let decorate of window.calcDecorators || []) decorate();
            // The script sometimes sets these values directly; redraw the shown choice when it no longer matches.
            // jQuery would also run the select's inline onchange, so it is switched off while redrawing.
            for (let sel of iconSelects) {
                let el = $(sel);
                if (!el.data("select2")) continue;
                let option = el[0].options[el[0].selectedIndex];
                let shown = el.next(".select2-container").find(".select2-selection__rendered").attr("title");
                if (option && shown == option.text) continue;
                let handler = el[0].onchange;
                el[0].onchange = null;
                el.trigger("change.select2");
                el[0].onchange = handler;
            }
        } finally {
            refreshing = false;
        }
    }

    // One change can run the calculator's update several times in a row (choosing a Loomian runs it about ten times),
    // so the redraw waits until all of them have finished and then runs once.
    let refreshQueued = false;

    function scheduleRefresh() {
        if (refreshQueued) return;
        refreshQueued = true;
        queueMicrotask(function () {
            refreshQueued = false;
            refreshAll();
        });
    }
    window.scheduleCalcRefresh = scheduleRefresh;

    // Redraw after the calculator's own updates. Inline handlers and the script call these by name, so wrapping them here covers every path.
    for (let fn of ["update", "loadSets", "updateItem", "updateAbility", "updateFormat"]) {
        let original = window[fn];
        if (typeof original != "function") continue;
        window[fn] = function () {
            let result = original.apply(this, arguments);
            scheduleRefresh();
            return result;
        };
    }

    $(document).ready(function () {
        for (let sel of iconSelects) {
            $(sel).select2({ minimumResultsForSearch: /item/.test(sel) ? 0 : Infinity, dropdownAutoWidth: true });
        }
        // Gender switches between male and female icons for Loomians that have both.
        $("#gender1, #gender2").on("change", function () {
            let side = this.id.slice(-1);
            let pokes = $("#pokes" + side)[0];
            let handler = pokes.onchange;
            pokes.onchange = null;
            $(pokes).trigger("change.select2");
            pokes.onchange = handler;
            refreshAll();
        });
        refreshAll();
    });
})();
