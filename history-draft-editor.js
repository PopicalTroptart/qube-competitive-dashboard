
const openHistoryDraftEntries = new Set();
const historyDraftDetails = new Map();

let draggedHistoryItem = null;

function resetHistoryDraftView() {
    openHistoryDraftEntries.clear();
    historyDraftDetails.clear();
    draggedHistoryItem = null;
    resetHistoryMatchViews();
}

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
    row.className = "history-draft-entry";

    const controls = createHistoryItemControls(
        row,
        historySession.draft,
        entry,
        () => removeHistoryItem(historySession.draft, entry)
    );

    row.append(
        createHistoryMatchEditor(entry.matches[0], false, controls),
        createHistoryDateField(entry, "Match Date")
    );

    return row;
}

function createTournamentDraft(entry) {
    const row = document.createElement("article");
    row.className = "history-draft-entry";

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

    function updateTitle() {
        title.textContent =
            `🏆 ${entry.name || "Untitled Tournament"} ` +
            `— ${entry.matches.length} matches`;
    }

    updateTitle();
    summary.appendChild(title);

    const heading = document.createElement("div");
    heading.className = "history-editor-heading";
    heading.appendChild(controls);

    const name = document.createElement("input");
    name.type = "text";
    name.value = entry.name || "";

    name.addEventListener("input", () => {
        entry.name = name.value;
        updateTitle();
        historyDraftChanged();
    });

    const fields = document.createElement("div");
    fields.className = "history-editor-grid";

    fields.append(
        createEditorField("Tournament Name", name),
        createHistoryDateField(entry, "Tournament Date")
    );

    const list = document.createElement("div");
    list.className = "tournament-draft-matches";

    for (const match of entry.matches) {
        const matchRow = document.createElement("div");

        const matchControls = createHistoryItemControls(
            matchRow,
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

        matchRow.appendChild(
            createHistoryMatchEditor(match, true, matchControls)
        );

        list.appendChild(matchRow);
    }

    const add = createHistoryEditorButton(
        "+ Add Match",
        "Add match to tournament",
        () => {
            entry.matches.push(createBlankHistoryMatch());
            renderHistoryDraft();
        }
    );

    details.append(summary, fields, list, add);
    details.addEventListener("toggle", updateExpandButton);

    row.append(heading, details);

    return row;
}

function renderHistoryDraft() {
    if (!historySession) {
        return;
    }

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
}
