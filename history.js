
const historyContainer =
    document.getElementById("tournament-history");

const expandHistoryButton =
    document.getElementById("expand-history");

let lastOfficialHistory = [];

function isIndividualMatch(entry) {
    return entry.kind === "match";
}

function todayDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatHistoryDate(value) {
    if (!value) {
        return "Undated";
    }

    const [year, month, day] = value.split("-");

    return `${month}/${day}/${year}`;
}

function getMatchOutcomeLabel(match) {
    if (match.result === 1) {
        return `${match.a} defeated ${match.b}`;
    }

    if (match.result === 0) {
        return `${match.b} defeated ${match.a}`;
    }

    return `${match.a} drew with ${match.b}`;
}

function getHistoryEntries(history) {
    return history.map((entry, index) => ({
        entry,
        index
    }));
}

function getHistoryLabel(item) {
    return isIndividualMatch(item.entry)
        ? "⚔️ ELO Match"
        : `🏆 ${item.entry.name}`;
}

function createMatchContent(match, fallbackDate = null) {
    const content = document.createElement("div");
    content.className = "history-content";

    const heading = document.createElement("strong");
    heading.className = "history-label";

    setIconLabel(heading, "⚔️", "ELO Match");

    const date = document.createElement("small");
    date.className = "ui-date";
    date.textContent =
        formatHistoryDate(match.date || fallbackDate);

    const outcome = document.createElement("p");
    outcome.textContent = getMatchOutcomeLabel(match);

    content.append(
        heading,
        date,
        outcome,
        createMatchRatings(match)
    );

    if (match.startA != null || match.startB != null) {
        const note = document.createElement("small");

        note.className = "history-ratings";
        note.textContent = "Manual starting Elo override";

        content.appendChild(note);
    }

    return content;
}

function createIndividualHistoryRow(item) {
    const row = document.createElement("article");
    row.className = "history-entry";

    row.appendChild(
        createMatchContent(
            item.visibleMatches[0],
            item.entry.date
        )
    );

    return row;
}

function createTournamentHistoryRow(item, expanded) {
    const { entry, index, visibleMatches } = item;

    const row = document.createElement("article");
    row.className = "history-entry";

    const details = document.createElement("details");
    details.dataset.historyIndex = index;
    details.open = expanded;

    const summary = document.createElement("summary");

    const label = document.createElement("strong");
    label.className = "history-label";

    setIconLabel(label, "🏆", entry.name);

    const count = document.createElement("small");
    count.className = "history-match-count";

    const total = entry.matches.length;
    const visible = visibleMatches.length;

    const matchCount = visible === total
        ? `${total} ${total === 1 ? "match" : "matches"}`
        : `${visible} of ${total} matches`;

    count.textContent =
        `${matchCount} · ${formatHistoryDate(entry.date)}`;

    summary.append(label, count);

    const results = document.createElement("ul");
    results.className = "tournament-match-list";

    for (const match of visibleMatches) {
        const matchRow = document.createElement("li");
        matchRow.className = "history-match";

        matchRow.appendChild(
            createMatchContent(match, entry.date)
        );

        results.appendChild(matchRow);
    }

    details.append(summary, results);
    details.addEventListener("toggle", updateExpandButton);

    row.appendChild(details);

    return row;
}

function getTournamentDetails() {
    return [...historyContainer.querySelectorAll("details")];
}

function updateExpandButton() {
    const details = getTournamentDetails();

    const allExpanded =
        details.length > 0 &&
        details.every(item => item.open);

    expandHistoryButton.disabled = details.length === 0;

    expandHistoryButton.textContent = allExpanded
        ? "Collapse All"
        : "Expand All";
}

function createHistoryDescription(history, entries) {
    const total = history.reduce(
        (count, entry) => count + entry.matches.length, 0
    );

    const visible = entries.reduce(
        (count, item) => count + item.visibleMatches.length, 0
    );

    const tournaments = history.filter(
        entry => !isIndividualMatch(entry)
    ).length;

    const visibleTournaments = entries.filter(
        item => !isIndividualMatch(item.entry)
    ).length;

    const description = document.createElement("p");
    description.className = "history-result-count";

    description.textContent =
        `${visible} of ${total} matches · ` +
        `${visibleTournaments} of ${tournaments} tournaments`;

    return description;
}

function displayHistory(history, preserveExpansion = false) {
    lastOfficialHistory = history;

    refreshHistoryPlayerFilter();

    const expanded = new Set(
        preserveExpansion
            ? getTournamentDetails()
                .filter(item => item.open)
                .map(item => item.dataset.historyIndex)
            : []
    );

    historyContainer.replaceChildren();

    if (history.length === 0) {
        historyContainer.textContent =
            "No competitive history yet.";

        updateExpandButton();
        return;
    }

    const entries = getFilteredHistoryEntries(history);

    historyContainer.appendChild(
        createHistoryDescription(history, entries)
    );

    if (entries.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No records match your filters.";

        historyContainer.appendChild(message);

        updateExpandButton();
        return;
    }

    for (const item of entries) {
        const row = isIndividualMatch(item.entry)
            ? createIndividualHistoryRow(item)
            : createTournamentHistoryRow(
                item,
                expanded.has(String(item.index))
            );

        historyContainer.appendChild(row);
    }

    updateExpandButton();
}

expandHistoryButton.addEventListener("click", () => {
    const details = getTournamentDetails();
    const expand = !details.every(item => item.open);

    for (const item of details) {
        item.open = expand;
    }

    updateExpandButton();
});
