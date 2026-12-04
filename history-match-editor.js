let historyMatchViews = new WeakMap();

function resetHistoryMatchViews() {
    historyMatchViews = new WeakMap();
}

function createEditorField(label, control) {
    const field = document.createElement("label");
    field.className = "history-editor-field";

    const title = document.createElement("span");
    title.textContent = label;

    field.append(title, control);

    return field;
}

function createHistoryDateField(
    owner, label, alternate = null, inheritedDate = ""
) {
    const input = document.createElement("input");

    input.type = "date";
    input.value =
        alternate?.date ||
        owner.date ||
        inheritedDate ||
        "";

    if (inheritedDate) {
        input.title =
            "Clear the date to inherit the tournament date.";
    }

    input.addEventListener("input", () => {
        if (alternate) {
            delete alternate.date;
        }

        if (input.value) {
            owner.date = input.value;
        } else {
            delete owner.date;
        }

        historyDraftChanged();
    });

    return createEditorField(label, input);
}

function isValidHistoryOverride(value) {
    return value == null ||
        (Number.isSafeInteger(value) &&
         Math.abs(value) <= 1000000);
}

function createOverrideInput(match, key) {
    const input = document.createElement("input");

    input.type = "text";
    input.inputMode = "numeric";
    input.value = match[key] ?? "";
    input.placeholder = "Automatic";

    input.addEventListener("input", () => {
        const value = input.value.trim();

        if (value === "") {
            delete match[key];

        } else if (/^-?\d+$/.test(value) &&
            isValidHistoryOverride(Number(value))) {

            match[key] = Number(value);

        } else {
            match[key] = value;
        }

        historyDraftChanged();
    });

    return input;
}

function createCompactHistoryMatch(match, entry) {
    const content = document.createElement("div");
    content.className = "history-content";

    const title = document.createElement("strong");
    title.className = "history-label";

    setIconLabel(title, "⚔️", "ELO Match");

    const date = document.createElement("small");
    date.className = "ui-date";

    const outcome = document.createElement("p");

    const ratings = document.createElement("div");
    ratings.className = "history-ratings";

    content.append(title, date, outcome, ratings);

    historyMatchViews.set(match, {
        entry,
        date,
        outcome,
        ratings,
        editor: null
    });

    return content;
}

function clearHistoryOverride(match, key, input) {
    delete match[key];
    input.value = "";
}

function createHistoryParticipantChoices(match, side) {
    const choices = new Map(
        officialData.players.map(name => [
            `player:${name}`,
            { name, guest: null, label: name }
        ])
    );

    const guest = match[`guest${side}`];

    if (guest) {
        const name = match[side.toLowerCase()];

        choices.set(`guest:${guest.id}`, {
            name,
            guest,
            label: `${name} (Custom)`
        });
    }

    return choices;
}

function getHistoryParticipantKey(match, side) {
    const name = match[side.toLowerCase()];
    const guest = match[`guest${side}`];

    return guest
        ? `guest:${guest.id}`
        : name ? `player:${name}` : "";
}

function writeHistoryParticipant(match, side, choice, input) {
    match[side.toLowerCase()] = choice?.name || "";

    if (choice?.guest) {
        match[`guest${side}`] = choice.guest;
    } else {
        delete match[`guest${side}`];
    }

    clearHistoryOverride(match, `start${side}`, input);
}

function createHistoryMatchEditor(match, entry) {
    const container = document.createElement("div");
    container.className = "history-editor-grid";

    const a = document.createElement("select");
    const b = document.createElement("select");
    const outcome = document.createElement("select");

    const startA = createOverrideInput(match, "startA");
    const startB = createOverrideInput(match, "startB");

    const choicesA = createHistoryParticipantChoices(match, "A");
    const choicesB = createHistoryParticipantChoices(match, "B");

    function refreshSelections() {
        const keyA = getHistoryParticipantKey(match, "A");
        const keyB = getHistoryParticipantKey(match, "B");

        fillPlayerSelect(
            a, [...choicesA.keys()],
            keyA, keyB, key => choicesA.get(key).label
        );

        fillPlayerSelect(
            b, [...choicesB.keys()],
            keyB, keyA, key => choicesB.get(key).label
        );

        setOutcomeOptions(
            outcome, a.value, b.value,
            match.result == null ? "" : String(match.result)
        );

        if (!outcome.disabled) {
            outcome.options[1].textContent =
                `${choicesA.get(a.value).label} Wins`;

            outcome.options[2].textContent =
                `${choicesB.get(b.value).label} Wins`;
        }
    }

    function changeParticipant(side, choice, input) {
        writeHistoryParticipant(match, side, choice, input);

        match.result = null;

        refreshSelections();
        historyDraftChanged();
    }

    a.addEventListener("change", () => {
        changeParticipant("A", choicesA.get(a.value), startA);
    });

    b.addEventListener("change", () => {
        changeParticipant("B", choicesB.get(b.value), startB);
    });

    outcome.addEventListener("change", () => {
        match.result = outcome.value === ""
            ? null
            : Number(outcome.value);

        historyDraftChanged();
    });

    refreshSelections();

    const individual = isIndividualMatch(entry);

    const dateField = individual
        ? createHistoryDateField(entry, "Match Date", match)
        : createHistoryDateField(
            match, "Match Date", null, entry.date || ""
        );

    const info = document.createElement("div");
    info.className = "history-ratings editor-full-width";

    container.append(
        createEditorField("First Player", a),
        createEditorField("Second Player", b),
        createEditorField("Starting Elo A", startA),
        createEditorField("Starting Elo B", startB),
        createEditorField("Result", outcome),
        dateField,
        info
    );

    const view = historyMatchViews.get(match);

    if (view) {
        view.editor = { startA, startB, info };
    }

    return container;
}

function updateCompactMatch(view, match, message, result = null) {
    if (!view) {
        return;
    }

    view.date.textContent =
        formatHistoryDate(match.date || view.entry.date);

    const displayMatch = result ?? {
        ...match,
        a: getMatchParticipantLabel(match, "A"),
        b: getMatchParticipantLabel(match, "B")
    };

    view.outcome.textContent =
        [0, 0.5, 1].includes(match.result)
            ? getMatchOutcomeLabel(displayMatch)
            : `${displayMatch.a || "Select player"} vs. ` +
              `${displayMatch.b || "Select player"}`;

    const updateRatings = element => {
        if (!result) {
            element.textContent = message;
            return;
        }

        element.replaceChildren(
            createMatchRatings(result)
        );

        if (match.startA != null || match.startB != null) {
            const note = document.createElement("small");
            note.textContent = "Manual Elo";
            element.appendChild(note);
        }
    };

    updateRatings(view.ratings);

    if (view.editor) {
        updateRatings(view.editor.info);
    }
}

function refreshHistoryRatingHints() {
    if (!historySession) {
        return;
    }

    const ratings = new Map(
        officialData.players.map(name => [
            name, createPlayerStats(name)
        ])
    );

    const guests = new Map();
    let blocked = false;

    for (const entry of historySession.draft) {
        for (const match of entry.matches) {
            const view = historyMatchViews.get(match);

            const a = getMatchParticipant(
                ratings, guests, match, "A"
            );

            const b = getMatchParticipant(
                ratings, guests, match, "B"
            );

            if (view?.editor) {
                view.editor.startA.placeholder =
                    !blocked && a ? `Auto: ${a.elo}` : "Automatic";

                view.editor.startB.placeholder =
                    !blocked && b ? `Auto: ${b.elo}` : "Automatic";
            }

            let message = "";
            let result = null;

            if (blocked) {
                message = "Waiting for an earlier match.";

            } else if (!a || !b || a === b) {
                message = "Select two different players.";
                blocked = true;

            } else if (!isValidHistoryOverride(match.startA) ||
                       !isValidHistoryOverride(match.startB)) {

                message = "Invalid starting Elo override.";
                blocked = true;

            } else if (![0, 0.5, 1].includes(match.result)) {
                message = "Select a match result.";
                blocked = true;

            } else {
                result = applyMatch(ratings, match, null, guests);
            }

            updateCompactMatch(view, match, message, result);
        }
    }
}