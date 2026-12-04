
const openHistoryDraftEntries = new Set();
const historyDraftDetails = new Map();

const historyEditDialog =
    document.getElementById("history-edit-dialog");

const historyEditContent =
    document.getElementById("history-edit-content");

let draggedHistoryItem = null;

function resetHistoryDraftView() {
    openHistoryDraftEntries.clear();
    historyDraftDetails.clear();
    draggedHistoryItem = null;
    resetHistoryMatchViews();
}

function openHistoryEditMenu(title, content) {
    if (!historySession || committing || historyEditDialog.open) {
        return;
    }

    document.getElementById("history-edit-title").textContent =
        title;

    historyEditContent.replaceChildren(content);
    historyEditDialog.showModal();

    refreshHistoryRatingHints();
}

function editHistoricalMatch(match, entry) {
    openHistoryEditMenu(
        "Edit ELO Match",
        createHistoryMatchEditor(match, entry)
    );
}

function editHistoricalTournament(entry) {
    const fields = document.createElement("div");
    fields.className = "history-editor-grid";

    const name = document.createElement("input");

    name.type = "text";
    name.value = entry.name || "";

    name.addEventListener("input", () => {
        entry.name = name.value;
        historyDraftChanged();
    });

    fields.append(
        createEditorField("Tournament Name", name),
        createHistoryDateField(entry, "Tournament Date")
    );

    openHistoryEditMenu("Edit Tournament", fields);
}

function bindHistoryEdit(element, action) {
    element.classList.add("editable-history-target");
    element.tabIndex = 0;
    element.title = "Right-click to edit";

    element.addEventListener("contextmenu", event => {
        if (!historySession || committing) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        action();
    });

    element.addEventListener("keydown", event => {
        if (event.key === "Enter" ||
            event.key === "ContextMenu" ||
            (event.shiftKey && event.key === "F10")) {

            event.preventDefault();
            action();
        }
    });
}

historyEditDialog.addEventListener("close", () => {
    historyEditContent.replaceChildren();

    if (historySession) {
        renderHistoryDraft();
    }
});

function createHistoryEditorButton(text, title, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.title = title;
    button.setAttribute("aria-label", title);

    if (action) {
        button.addEventListener("click", action);
    }

    return button;
}

function moveHistoryItem(list, item, direction) {
    if (!historySession || committing) {
        return;
    }

    const index = list.indexOf(item);
    const destination = index + direction;

    if (index < 0 ||
        destination < 0 ||
        destination >= list.length) {
        return;
    }

    list.splice(index, 1);
    list.splice(destination, 0, item);

    renderHistoryDraft();
}

function bindHistoryDrag(row, handle, list, item) {
    handle.draggable = true;
    handle.className = "drag-handle";

    handle.addEventListener("dragstart", event => {
        event.stopPropagation();

        draggedHistoryItem = { list, item };

        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", "qube-history");

        row.classList.add("dragging");
    });

    handle.addEventListener("dragend", () => {
        draggedHistoryItem = null;
        row.classList.remove("dragging");
    });

    row.addEventListener("dragover", event => {
        if (draggedHistoryItem?.list !== list) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        event.dataTransfer.dropEffect = "move";
    });

    row.addEventListener("drop", event => {
        if (draggedHistoryItem?.list !== list ||
            !historySession || committing) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        const moving = draggedHistoryItem.item;
        draggedHistoryItem = null;

        if (moving === item) {
            row.classList.remove("dragging");
            return;
        }

        const bounds = row.getBoundingClientRect();

        const after =
            event.clientY > bounds.top + bounds.height / 2;

        const source = list.indexOf(moving);

        if (source < 0) {
            return;
        }

        list.splice(source, 1);

        const destination = list.indexOf(item);

        list.splice(destination + (after ? 1 : 0), 0, moving);

        renderHistoryDraft();
    });
}

function createHistoryItemControls(row, list, item, onRemove) {
    const controls = document.createElement("div");
    controls.className = "history-item-controls";

    const index = list.indexOf(item);

    const handle = createHistoryEditorButton(
        "⠿", "Drag to reorder"
    );

    bindHistoryDrag(row, handle, list, item);

    const up = createHistoryEditorButton(
        "↑", "Move up",
        () => moveHistoryItem(list, item, -1)
    );

    const down = createHistoryEditorButton(
        "↓", "Move down",
        () => moveHistoryItem(list, item, 1)
    );

    up.disabled = index === 0;
    down.disabled = index === list.length - 1;

    const remove = createHistoryEditorButton(
        "🗑️", "Delete from draft", onRemove
    );

    remove.className = "history-delete-button";

    controls.append(handle, up, down, remove);

    return controls;
}

function createIndividualDraft(entry) {
    const row = document.createElement("article");
    row.className = "history-entry history-draft-entry";

    const match = entry.matches[0];

    const content = createCompactHistoryMatch(match, entry);

    bindHistoryEdit(
        content, () => editHistoricalMatch(match, entry)
    );

    const controls = createHistoryItemControls(
        row,
        historySession.draft,
        entry,
        () => removeHistoryItem(historySession.draft, entry)
    );

    row.append(content, controls);

    return row;
}

function createTournamentDraftMatch(entry, match) {
    const row = document.createElement("li");
    row.className = "history-match";

    const content = createCompactHistoryMatch(match, entry);

    bindHistoryEdit(
        content, () => editHistoricalMatch(match, entry)
    );

    const controls = createHistoryItemControls(
        row,
        entry.matches,
        match,
        () => {
            if (entry.matches.length === 1) {
                removeHistoryItem(historySession.draft, entry);
            } else {
                removeHistoryItem(entry.matches, match);
            }
        }
    );

    row.append(content, controls);

    return row;
}

function addMatchToHistoryTournament(entry) {
    if (!historySession || committing) {
        return;
    }

    const match = createBlankHistoryMatch();

    if (!entry.date) {
        match.date = todayDate();
    }

    entry.matches.push(match);

    renderHistoryDraft();
}

function createTournamentDraft(entry) {
    const row = document.createElement("article");
    row.className = "history-entry history-draft-entry";

    const controls = createHistoryItemControls(
        row,
        historySession.draft,
        entry,
        () => removeHistoryItem(historySession.draft, entry)
    );

    const details = document.createElement("details");
    details.open = openHistoryDraftEntries.has(entry);

    historyDraftDetails.set(entry, details);

    const summary = document.createElement("summary");

    const title = document.createElement("strong");
    title.className = "history-label";

    setIconLabel(
        title,
        "🏆",
        entry.name || "Untitled Tournament"
    );

    const count = document.createElement("small");
    count.className = "history-match-count";

    count.textContent =
        `${entry.matches.length} ` +
        (entry.matches.length === 1 ? "match" : "matches") +
        ` · ${formatHistoryDate(entry.date)}`;

    summary.append(title, count);

    bindHistoryEdit(
        summary, () => editHistoricalTournament(entry)
    );

    const list = document.createElement("ul");
    list.className = "tournament-match-list";

    for (const match of entry.matches) {
        list.appendChild(
            createTournamentDraftMatch(entry, match)
        );
    }

    const add = createHistoryEditorButton(
        "+ Add Match",
        "Add match to tournament",
        () => addMatchToHistoryTournament(entry)
    );

    add.className = "add-tournament-match";

    details.append(summary, list, add);
    details.addEventListener("toggle", updateExpandButton);

    row.append(details, controls);

    return row;
}

function renderHistoryDraft() {
    if (!historySession) {
        return;
    }

    const panel =
        historyContainer.closest(".workspace-window");

    const previousScroll = panel?.scrollTop ?? 0;

    for (const [entry, details] of historyDraftDetails) {
        if (details.open) {
            openHistoryDraftEntries.add(entry);
        } else {
            openHistoryDraftEntries.delete(entry);
        }
    }

    historyDraftDetails.clear();
    resetHistoryMatchViews();

    historyContainer.replaceChildren();

    if (historySession.draft.length === 0) {
        historyContainer.textContent =
            "History is empty. Add a match or tournament.";
    }

    for (const entry of historySession.draft) {
        const row = isIndividualMatch(entry)
            ? createIndividualDraft(entry)
            : createTournamentDraft(entry);

        historyContainer.appendChild(row);
    }

    updateExpandButton();
    historyDraftChanged();

    if (panel) {
        panel.scrollTop = previousScroll;
    }
}
