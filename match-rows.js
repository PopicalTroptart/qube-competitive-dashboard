
const matches = document.getElementById("matches");
const addMatchButton = document.getElementById("add-match");

let draggedMatch = null;

function fillPlayerSelect(
    select, names, selected = "",
    excluded = "", labelFor = name => name
) {
    select.replaceChildren();
    select.add(new Option("Select Player", ""));

    const available = names.filter(
        name => name !== excluded
    );

    for (const name of available) {
        select.add(new Option(labelFor(name), name));
    }

    select.value = available.includes(selected)
        ? selected
        : "";
}

function setOutcomeOptions(select, a, b, selected = "") {
    select.replaceChildren();
    select.add(new Option("Select Result", ""));

    const valid = Boolean(a && b && a !== b);

    if (valid) {
        select.add(new Option(`${a} Wins`, "1"));
        select.add(new Option(`${b} Wins`, "0"));
        select.add(new Option("Draw", "0.5"));
    }

    select.disabled = !valid;

    select.value = valid &&
        ["1", "0", "0.5"].includes(selected)
            ? selected
            : "";
}

function playerOptionLabel(name) {
    return isCustomPlayer(name)
        ? `${name} (Custom)`
        : name;
}

function updateOutcome(row, reset = false) {
    const a = row.querySelector(".player-a").value;
    const b = row.querySelector(".player-b").value;
    const outcome = row.querySelector(".outcome");

    setOutcomeOptions(
        outcome, a, b, reset ? "" : outcome.value
    );
}

function createMatchButton(text, label, className, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.title = label;
    button.className = className;
    button.setAttribute("aria-label", label);

    if (action) {
        button.addEventListener("click", action);
    }

    return button;
}

function refreshMoveButtons() {
    const rows = [...matches.children];

    rows.forEach((row, index) => {
        row.querySelector(".move-up").disabled = index === 0;

        row.querySelector(".move-down").disabled =
            index === rows.length - 1;
    });
}

function onMatchListChanged() {
    refreshMoveButtons();
    clearPreview();
}

function moveMatch(row, direction) {
    if (direction < 0 && row.previousElementSibling) {
        matches.insertBefore(row, row.previousElementSibling);
    }

    if (direction > 0 && row.nextElementSibling) {
        matches.insertBefore(row.nextElementSibling, row);
    }

    onMatchListChanged();
}

function createDragHandle(row) {
    const handle = createMatchButton(
        "⠿", "Drag to reorder match", "drag-handle"
    );

    handle.draggable = true;

    handle.addEventListener("dragstart", event => {
        draggedMatch = row;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", "qube-match");
        row.classList.add("dragging");
    });

    handle.addEventListener("dragend", () => {
        row.classList.remove("dragging");
        draggedMatch = null;
    });

    return handle;
}

function createMatchRow(savedMatch = null) {
    const row = document.createElement("li");
    const a = document.createElement("select");
    const b = document.createElement("select");
    const outcome = document.createElement("select");

    a.className = "player-a";
    b.className = "player-b";
    outcome.className = "outcome";

    a.setAttribute("aria-label", "First player");
    b.setAttribute("aria-label", "Second player");
    outcome.setAttribute("aria-label", "Match result");

    const names = getAvailablePlayerNames();

    fillPlayerSelect(
        a, names, savedMatch?.a ?? "", "", playerOptionLabel
    );

    fillPlayerSelect(
        b, names, savedMatch?.b ?? "", a.value, playerOptionLabel
    );

    setOutcomeOptions(
        outcome, a.value, b.value,
        savedMatch ? String(savedMatch.result) : ""
    );

    a.addEventListener("change", () => {
        fillPlayerSelect(
            b, getAvailablePlayerNames(),
            b.value, a.value, playerOptionLabel
        );

        updateOutcome(row, true);
    });

    b.addEventListener("change", () => {
        updateOutcome(row, true);
    });

    const controls = document.createElement("div");
    controls.className = "match-controls";

    controls.append(
        createDragHandle(row),

        createMatchButton(
            "↑", "Move match up", "move-up",
            () => moveMatch(row, -1)
        ),

        createMatchButton(
            "↓", "Move match down", "move-down",
            () => moveMatch(row, 1)
        ),

        createMatchButton(
            "×", "Remove match", "remove-match",
            () => {
                row.remove();
                onMatchListChanged();
            }
        )
    );

    const fields = document.createElement("div");
    fields.className = "match-fields";

    fields.append(a, " vs. ", b, outcome);
    row.append(fields, controls);

    return row;
}

function addMatch() {
    if (getAvailablePlayerNames().length < 2) {
        return;
    }

    matches.appendChild(createMatchRow());
    onMatchListChanged();
}

function loadMatches(savedMatches) {
    matches.replaceChildren();

    for (const match of savedMatches) {
        matches.appendChild(createMatchRow(match));
    }

    refreshCustomPlayerControls();
    onMatchListChanged();
}

function refreshMatchPlayers() {
    const names = getAvailablePlayerNames();

    addMatchButton.disabled = names.length < 2;

    if (names.length < 2) {
        matches.replaceChildren();
        return;
    }

    for (const row of matches.children) {
        const a = row.querySelector(".player-a");
        const b = row.querySelector(".player-b");

        const previousA = a.value;
        const previousB = b.value;

        fillPlayerSelect(
            a, names, previousA, "", playerOptionLabel
        );

        fillPlayerSelect(
            b, names, previousB, a.value, playerOptionLabel
        );

        updateOutcome(
            row,
            previousA !== a.value || previousB !== b.value
        );
    }

    if (matches.children.length === 0) {
        addMatch();
    }

    refreshMoveButtons();
}

function resetMatches() {
    matches.replaceChildren();
    refreshCustomPlayerControls();
    refreshMatchPlayers();
    clearPreview();
}

matches.addEventListener("dragover", event => {
    if (draggedMatch) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
    }
});

matches.addEventListener("drop", event => {
    if (!draggedMatch) {
        return;
    }

    event.preventDefault();

    const target = event.target.closest("li");

    if (target && target !== draggedMatch &&
        target.parentElement === matches) {

        const bounds = target.getBoundingClientRect();

        const after =
            event.clientY > bounds.top + bounds.height / 2;

        matches.insertBefore(
            draggedMatch,
            after ? target.nextElementSibling : target
        );

    } else if (!target) {
        matches.appendChild(draggedMatch);
    }

    draggedMatch.classList.remove("dragging");
    draggedMatch = null;

    onMatchListChanged();
});

matches.addEventListener("change", clearPreview);
addMatchButton.addEventListener("click", addMatch);
