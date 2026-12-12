// Colour coding, in the style of the Eleon Adventures Damage Calculator (EDC):
// status dropdowns, the stat a status lowers, stat stages, crits, weather,
// type effectiveness, and the matching words in the detailed result.
// It only adds classes and spans for colour; it never changes a value or a calculation.

(function () {
    const STATUS_CLASS = {
        healthy: "status-healthy",
        paralasis: "status-paralyzed",
        burned: "status-burned",
        freezing: "status-frozen",
        poisoned: "status-poisoned",
        diseased: "status-poisoned",
        asleep: "status-asleep"
    };
    const STATUS_CLASSES = ["status-healthy", "status-paralyzed", "status-burned", "status-frozen", "status-poisoned", "status-asleep"];
    const STAGE_SELECTS = ["atkStages", "defStages", "atkRStages", "defRStages", "spdStages"];
    const STAT_SPANS = ["statHP", "statEnergy", "statAtk", "statDef", "statAtkR", "statDefR", "statSpd"];
    const SLOTS = ["One", "Two", "Three", "Four"];
    const EFF_CLASSES = ["eff-4x", "eff-2x", "eff-half", "eff-quarter", "eff-immune"];

    function el(id) {
        return document.getElementById(id);
    }

    // Swap one class from a group for another, touching the element only if it changes.
    function setOneClass(element, group, cls) {
        if (!element || element.dataset.colour === cls) return;
        element.classList.remove(...group);
        if (cls) element.classList.add(cls);
        element.dataset.colour = cls;
    }

    const STAGE_CLASSES = ["stage-pos", "stage-neg", "stage-neutral"];

    function stageClass(value) {
        let n = parseInt(value);
        if (isNaN(n) || n == 0) return "stage-neutral";
        return n > 0 ? "stage-pos" : "stage-neg";
    }

    // ---------- Stat stages: green for +, red for - ----------

    function colorStages(side) {
        for (let name of STAGE_SELECTS) {
            let select = el(name + side);
            if (!select) continue;
            setOneClass(select, STAGE_CLASSES, stageClass(select.value));
            if (!select.dataset.optionsColored) {
                for (let opt of select.options) opt.className = stageClass(opt.value || opt.text);
                select.dataset.optionsColored = "1";
            }
        }
    }

    // ---------- Status dropdown and the badly-poisoned counter ----------

    function colorStatus(side) {
        let select = el("status" + side);
        if (select) {
            setOneClass(select, STATUS_CLASSES, STATUS_CLASS[select.value] || "");
            if (!select.dataset.optionsColored) {
                for (let opt of select.options) if (STATUS_CLASS[opt.value]) opt.className = STATUS_CLASS[opt.value];
                select.dataset.optionsColored = "1";
            }
        }

        // 1/16 to 15/16: light to deep purple, as in EDC.
        let counter = el("diseased" + side);
        if (counter && counter.options.length > 1) {
            let from = [177, 156, 222], to = [110, 76, 185];
            let count = counter.options.length;
            for (let i = 0; i < count; i++) {
                let t = i / (count - 1);
                let rgb = from.map((c, k) => Math.round(c + (to[k] - c) * t));
                let colour = "rgb(" + rgb.join(",") + ")";
                if (!counter.dataset.optionsColored) counter.options[i].style.color = colour;
                if (i == counter.selectedIndex && counter.dataset.shownColour != colour) {
                    counter.style.color = colour;
                    counter.dataset.shownColour = colour;
                }
            }
            counter.dataset.optionsColored = "1";
        }
    }

    // ---------- The stat a status lowers takes that status's colour ----------

    function currentTypes(side) {
        let list = [];
        for (let id of ["primaryType" + side, "secondaryType" + side]) {
            let select = el(id);
            if (select && select.value && select.value != "None") list.push(select.value);
        }
        return list;
    }

    function colorStatNumbers(side) {
        let wanted = {};
        let status = el("status" + side) ? el("status" + side).value : "healthy";
        let types = currentTypes(side);
        let ability = el("ability" + side) ? el("ability" + side).value : "";

        // Same exceptions the calculator applies: a Loomian of the matching type, or with these abilities, is unaffected.
        if (status == "burned" && !types.includes("Fire") && ability != "Vigorous" && ability != "Aqua Body") {
            wanted.statAtk = "status-burned";
        } else if (status == "freezing" && !types.includes("Ice")) {
            wanted.statAtkR = "status-frozen";
        } else if (status == "paralasis" && !types.includes("Electric") && ability != "Thriving Pace") {
            wanted.statSpd = "status-paralyzed";
        }
        for (let name of STAT_SPANS) setOneClass(el(name + side), STATUS_CLASSES, wanted[name] || "");
    }

    // ---------- Type effectiveness ----------

    let movesByName = null;

    function moveNamed(name) {
        if (!name || name == "(No Move)") return null;
        if (!movesByName) {
            movesByName = {};
            for (let key in moves) movesByName[moves[key].name] = moves[key];
        }
        return movesByName[name] || null;
    }

    function multiplier(moveType, defenderTypes) {
        if (!moveType) return 1;
        let attack = moveType.toLowerCase();
        let total = 1;
        for (let defender of defenderTypes) {
            let chart = types[defender.toLowerCase()];
            if (!chart) continue;
            if (chart.immunities && chart.immunities.includes(attack)) total *= 0;
            else if (chart.weaknesses && chart.weaknesses.includes(attack)) total *= 2;
            else if (chart.resistances && chart.resistances.includes(attack)) total *= 0.5;
        }
        return total;
    }

    function effClass(multi) {
        if (multi == 0) return "eff-immune";
        if (multi >= 4) return "eff-4x";
        if (multi >= 2) return "eff-2x";
        if (multi <= 0.25) return "eff-quarter";
        if (multi < 1) return "eff-half";
        return "";
    }

    function effLabel(multi) {
        if (multi == 0) return "Immune";
        if (multi >= 4) return "4×";
        if (multi >= 2) return "2×";
        if (multi <= 0.25) return "¼×";
        if (multi < 1) return "½×";
        return "";
    }

    // Effectiveness of a damaging move against the other side's current types; null for support moves.
    function moveEffect(moveName, attackerSide, typeOverride) {
        let move = moveNamed(moveName);
        if (!move || move.mr == "Support") return null;
        let defender = attackerSide == 1 ? 2 : 1;
        return multiplier(typeOverride || move.type, currentTypes(defender));
    }

    function colorResults(side) {
        for (let slot of SLOTS.concat(["Soul"])) {
            let prefix = slot == "Soul" ? "soulMove" : "move" + slot;
            let label = el(prefix + "Lbl" + side);
            let dmg = el(prefix + "Dmg" + side);
            if (!label || !dmg) continue;
            let typeInput = slot == "Soul" ? null : el("move" + slot + "Type" + side);
            let multi = moveEffect(label.textContent.trim(), side, typeInput && typeInput.value);
            let cls = multi == null ? "" : effClass(multi);

            if (dmg.dataset.eff != cls) {
                dmg.classList.remove(...EFF_CLASSES);
                if (cls) dmg.classList.add(cls);
                dmg.dataset.eff = cls;
            }

            // A small 2× / ½× / Immune tag after the damage, kept as the row's last item.
            let badge = dmg.parentElement.querySelector(".eff-badge");
            if (!badge) {
                badge = document.createElement("span");
                badge.className = "eff-badge";
                dmg.parentElement.appendChild(badge);
            }
            let text = cls ? effLabel(multi) : "";
            if (badge.textContent != text) badge.textContent = text;
            let badgeClass = "eff-badge" + (cls ? " " + cls : "");
            if (badge.className != badgeClass) badge.className = badgeClass;
            badge.hidden = !cls || dmg.style.display == "none";
            if (slot == "Soul") {
                let hide = label.style.display == "none";
                if (dmg.parentElement.hidden != hide) dmg.parentElement.hidden = hide;
            }
        }
    }

    // ---------- Detailed result line ----------

    const WEATHER_PHRASES = [
        ["Heavy Rainfall", "weather-rain"],
        ["Strong Gusts", "weather-gusts"],
        ["Smoldering Heat", "weather-heat"],
        ["Dense Fog", "weather-fog"],
        ["Severe Thunderstorms", "weather-storm"],
        ["Heavy Snowfall", "weather-snow"],
        ["Cosmic Pressure", "effect-cosmic"],
        ["Fungus Curse", "effect-fungus"]
    ];
    const STATUS_WORDS = [
        ["Badly Poisoned", "status-poisoned"],
        ["Poisoned", "status-poisoned"],
        ["Burned", "status-burned"],
        ["Paralyzed", "status-paralyzed"],
        ["Frostbitten", "status-frozen"],
        ["Asleep", "status-asleep"]
    ];
    const DAMAGE_PHRASES = [
        ["burn damage", "status-burned"],
        ["frostbite damage", "status-frozen"],
        ["poison damage", "status-poisoned"],
        ["inferno damage", "status-burned"],
        ["snowstorm damage", "weather-snow"]
    ];

    function escapeHtml(text) {
        return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function wrap(cls, text) {
        return "<span class=\"" + cls + "\">" + text + "</span>";
    }

    function selectedMove() {
        let radio = document.querySelector("input[name='moveResult']:checked");
        if (!radio) return null;
        let label = document.querySelector("label[for='" + radio.id + "']");
        if (!label) return null;
        let side = parseInt(radio.id.slice(-1));
        let slot = radio.id.replace(/Radio\d$/, "");      // moveOne, soulMove, ...
        let typeInput = slot == "soulMove" ? null : el(slot + "Type" + side);
        return { name: label.textContent.trim(), side: side, type: typeInput && typeInput.value };
    }

    let lastColoured = null;

    function colorDetailedResult() {
        let result = el("detailedResult");
        if (!result) return;
        // Skip when the line hasn't been rebuilt since it was last coloured.
        if (lastColoured !== null && result.innerHTML === lastColoured) return;

        let text = result.textContent;
        let cut = text.indexOf(" -- ");
        let head = escapeHtml(cut == -1 ? text : text.slice(0, cut));
        let tail = cut == -1 ? "" : escapeHtml(text.slice(cut));

        // Attacker's and defender's stages, e.g. "+2 252 AtkM ..." and "HP / -1 ...".
        head = head.replace(/^(\s*)([+-]\d+)(?= )/, (m, space, stage) => space + wrap(stageClass(stage) == "stage-pos" ? "stage-text-pos" : "stage-text-neg", stage));
        head = head.replace(/(HP \/ )([+-]\d+)(?= )/, (m, before, stage) => before + wrap(stageClass(stage) == "stage-pos" ? "stage-text-pos" : "stage-text-neg", stage));

        let vs = head.indexOf(" vs. ");
        let attacker = vs == -1 ? head : head.slice(0, vs);
        let rest = vs == -1 ? "" : head.slice(vs);
        attacker = attacker.replace(/ Crit (?=\S)/, " " + wrap("crit-text", "Crit") + " ");

        for (let [word, cls] of STATUS_WORDS) {
            let pattern = new RegExp("(^|[ >])(" + word + ")(?= )");
            attacker = attacker.replace(pattern, (m, before, w) => before + wrap(cls, w));
            rest = rest.replace(pattern, (m, before, w) => before + wrap(cls, w));
        }
        for (let [phrase, cls] of WEATHER_PHRASES) rest = rest.split(phrase).join(wrap(cls, phrase));

        // The damage range takes the move's effectiveness colour.
        let picked = selectedMove();
        let multi = picked ? moveEffect(picked.name, picked.side, picked.type) : null;
        let cls = multi == null ? "" : effClass(multi);
        if (cls) rest = rest.replace(/(\d+-\d+ \([\d.]+ - [\d.]+%\))/, (m) => wrap(cls, m));

        for (let [phrase, phraseCls] of DAMAGE_PHRASES) tail = tail.split(phrase).join(wrap(phraseCls, phrase));

        result.innerHTML = attacker + rest + tail;
        lastColoured = result.innerHTML;
    }

    function colorAll() {
        for (let side of [1, 2]) {
            colorStages(side);
            colorStatus(side);
            colorStatNumbers(side);
            colorResults(side);
        }
        colorDetailedResult();
    }

    // icons.js runs these after every calculator update.
    window.calcDecorators = window.calcDecorators || [];
    window.calcDecorators.push(colorAll);

    $(document).ready(function () {
        // Every field reruns the calculator's update, which already triggers a recolour; this catches anything that doesn't.
        $(document).on("change", "select, input", function () { window.scheduleCalcRefresh(); });
        colorAll();
    });
})();
