// Makes the calculator react while you type, instead of when you leave a field.
// Number fields send their change event as soon as their value changes; the handlers and the
// maths are the calculator's own, so results are the same as pressing Enter.

(function () {
    let lastRun = new WeakMap();

    function inRange(input) {
        if (input.value === "") return false;
        let value = Number(input.value);
        if (Number.isNaN(value)) return false;
        if (input.min !== "" && value < Number(input.min)) return false;
        if (input.max !== "" && value > Number(input.max)) return false;
        return true;
    }

    function runNow(input) {
        if (!inRange(input)) return;
        if (lastRun.get(input) === input.value) return;
        lastRun.set(input, input.value);
        // The same event leaving the field sends, so every handler the calculator attached runs.
        input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    // "input" covers typing, pasting and the spinner arrows. "keyup" catches the value after the
    // field's own keyup handler has clamped it to its limits.
    document.addEventListener("input", function (event) {
        let input = event.target;
        if (input.matches && input.matches("input[type=number]")) runNow(input);
    });
    document.addEventListener("keyup", function (event) {
        let input = event.target;
        if (input.matches && input.matches("input[type=number]")) runNow(input);
    });
    // A real change (leaving the field) has already run the handler; remember it so typing resumes cleanly.
    document.addEventListener("change", function (event) {
        let input = event.target;
        if (input.matches && input.matches("input[type=number]")) lastRun.set(input, input.value);
    }, true);

    // Load every dropdown icon in the background once the page is idle, so lists show them immediately.
    function preloadIcons() {
        let paths = [];
        for (let key in loomianArt) {
            let entry = loomianArt[key];
            if (entry.menu) paths.push(entry.menu);
            if (entry.menuF) paths.push(entry.menuF);
        }
        for (let group of [itemArt, typeArt, categoryArt]) {
            for (let key in group) paths.push(group[key]);
        }
        let keep = [];
        let i = 0;
        function batch(deadline) {
            while (i < paths.length && (!deadline || deadline.timeRemaining() > 2)) {
                let img = new Image();
                img.decoding = "async";
                img.src = artBase + paths[i++];
                keep.push(img);
            }
            if (i < paths.length) idle(batch);
            else window.preloadedIcons = keep;
        }
        idle(batch);
    }

    function idle(fn) {
        if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 500 });
        else setTimeout(fn, 50);
    }

    if (document.readyState == "complete") preloadIcons();
    else window.addEventListener("load", preloadIcons);
})();
