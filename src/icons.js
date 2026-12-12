// Shows Loomian sprites and the item, type and move-category icons listed in assets.js (files in img/).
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

    function icon(url, className, title) {
        let img = $("<img alt=\"\" loading=\"lazy\">").addClass(className).attr("src", url);
        if (title) img.attr("title", title);
        img.on("error", function () { $(this).remove(); });
        return img;
    }

    // ---------- Searchable dropdowns: icons in the list and in the chosen value ----------

    function decorate(state, chosen) {
        if (!state.id || !state.element) return state.text;
        let select = state.element.parentElement;
        if (select && select.tagName == "OPTGROUP") select = select.parentElement;
        let id = select ? select.id : "";
        let row = $("<span class=\"opt\"></span>");

        if (/^pokes[12]$/.test(id)) {
            let side = id.slice(-1);
            let gender = $("#gender" + side).val();
            let url = loomianArtFor(state.id, gender, "menu");
            if (url) row.append(icon(url, "opt-sprite"));
            else row.append("<span class=\"opt-sprite\"></span>");
        } else if (/^item(1|2|BP)$/.test(id)) {
            let path = itemArt[state.id] || itemArt[state.text];
            if (path) row.append(icon(artUrl(path), "opt-icon"));
            else row.append("<span class=\"opt-icon\"></span>");
        } else if (/^(primaryType|secondaryType)[12]$|^bpType$/.test(id)) {
            let url = typeUrl(state.text);
            if (url) row.append(icon(url, "opt-icon"));
            else row.append("<span class=\"opt-icon\"></span>");
        } else if (/^move(One|Two|Three|Four)[12]$|^moveBPDropdown\d?$/.test(id)) {
            // The move row already shows the type and category beside the chosen move, so only the list gets icons.
            if (chosen && /[12]$/.test(id)) return state.text;
            let move = state.id != "(No Move)" ? moveInfo(state.id) : null;
            if (move && move.type) row.append(icon(typeUrl(move.type), "opt-icon", move.type));
            else row.append("<span class=\"opt-icon\"></span>");
            if (move && categoryArt[move.mr]) row.append(icon(artUrl(categoryArt[move.mr]), "opt-icon opt-cat", move.mr));
        } else {
            return state.text;
        }

        row.append($("<span class=\"opt-text\"></span>").text(state.text));
        return row;
    }

    // Set before any dropdown is made, so the script's own re-creation of dropdowns keeps the icons.
    $.fn.select2.defaults.set("templateResult", function (state) { return decorate(state, false); });
    $.fn.select2.defaults.set("templateSelection", function (state) { return decorate(state, true); });
    // Lists grow to fit the longest name instead of cutting names off at the field's width.
    $.fn.select2.defaults.set("dropdownAutoWidth", true);

    const iconSelects = ["#item1", "#item2", "#primaryType1", "#secondaryType1", "#primaryType2", "#secondaryType2"];

    // ---------- Pictures beside fields ----------

    const moveSlots = ["One", "Two", "Three", "Four"];

    function setInputIcon(input, url, title) {
        if (!input) return;
        input.style.backgroundImage = url ? "url(\"" + url + "\")" : "";
        input.classList.toggle("has-icon", !!url);
        input.title = title || input.value || "";
    }

    function refreshSide(side) {
        let name = $("#pokes" + side).val();
        let gender = $("#gender" + side).val();
        let sprite = document.getElementById("sprite" + side);
        if (sprite) {
            let url = loomianArtFor(name, gender, "model");
            sprite.hidden = !url;
            if (url && sprite.getAttribute("src") != url) sprite.src = url;
            sprite.alt = name || "";
            sprite.parentElement.classList.toggle("empty", !url);
        }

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
                label.style.backgroundImage = url ? "url(\"" + url + "\")" : "";
                label.classList.toggle("has-icon", !!url);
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
            // The script sometimes sets these values directly; redraw the shown choice.
            // jQuery would also run the select's inline onchange, so it is switched off while redrawing.
            for (let sel of iconSelects) {
                let el = $(sel);
                if (!el.data("select2")) continue;
                let handler = el[0].onchange;
                el[0].onchange = null;
                el.trigger("change.select2");
                el[0].onchange = handler;
            }
        } finally {
            refreshing = false;
        }
    }

    // Redraw after the calculator's own updates. Inline handlers and the script call these by name, so wrapping them here covers every path.
    for (let fn of ["update", "loadSets", "updateItem", "updateAbility", "updateFormat"]) {
        let original = window[fn];
        if (typeof original != "function") continue;
        window[fn] = function () {
            let result = original.apply(this, arguments);
            refreshAll();
            return result;
        };
    }

    $(document).ready(function () {
        for (let sel of iconSelects) {
            $(sel).select2({ minimumResultsForSearch: /item/.test(sel) ? 0 : Infinity, dropdownAutoWidth: true });
        }
        // Gender switches between male and female art for Loomians that have both.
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
