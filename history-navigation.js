const DEFAULT_HISTORY_SORT = "reverse";

const historySearch =
    document.getElementById("history-search");

const historyPlayerFilter =
    document.getElementById("history-player-filter");

const historyTypeFilter =
    document.getElementById("history-type-filter");

const historyDateFrom =
    document.getElementById("history-date-from");

const historyDateTo =
    document.getElementById("history-date-to");

const historySort =
    document.getElementById("history-sort");

const historyFilterMessage =
    document.getElementById("history-filter-message");

function refreshHistoryPlayerFilter() {
    const previous = historyPlayerFilter.value;
    const names = [...(officialData?.players || [])];

    names.sort((a, b) => a.localeCompare(b));

    historyPlayerFilter.replaceChildren();
    historyPlayerFilter.add(new Option("All Players", ""));

    for (const name of names) {
        historyPlayerFilter.add(new Option(name, name));
    }

    historyPlayerFilter.value =
        names.includes(previous) ? previous : "";
}

function readHistoryFilters() {
    return {
        terms: historySearch.value
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean),

        player: historyPlayerFilter.value,
        registeredOnly: true,
        kind: historyTypeFilter.value,
        from: historyDateFrom.value,
        to: historyDateTo.value,
        sort: historySort.value || DEFAULT_HISTORY_SORT
    };
}

function getEffectiveMatchDate(entry, match) {
    return match.date || entry.date || "";
}

function getHistorySortDate(entry) {
    if (isIndividualMatch(entry)) {
        return getEffectiveMatchDate(entry, entry.matches[0]);
    }

    if (entry.date) {
        return entry.date;
    }

    const dates = entry.matches
        .map(match => match.date)
        .filter(Boolean)
        .sort();

    return dates[0] || "";
}

function matchesHistorySearch(entry, match, filters) {
    const date = getEffectiveMatchDate(entry, match);

    if (filters.player) {
        const matchesPlayer = filters.registeredOnly
            ? isRegisteredMatchParticipant(match, filters.player)
            : match.a === filters.player ||
              match.b === filters.player;

        if (!matchesPlayer) {
            return false;
        }
    }

    if (filters.from && (!date || date < filters.from)) {
        return false;
    }

    if (filters.to && (!date || date > filters.to)) {
        return false;
    }

    const title = isIndividualMatch(entry)
        ? "ELO Match Individual Match"
        : entry.name;

    const searchable = [
        title,
        match.a,
        match.b,
        getMatchOutcomeLabel(match),
        date
    ].join(" ").toLowerCase();

    return filters.terms.every(
        term => searchable.includes(term)
    );
}

function compareHistoryDates(a, b, newestFirst) {
    const dateA = getHistorySortDate(a.entry);
    const dateB = getHistorySortDate(b.entry);

    if (!dateA && !dateB) {
        return a.index - b.index;
    }

    if (!dateA) {
        return 1;
    }

    if (!dateB) {
        return -1;
    }

    const comparison = newestFirst
        ? dateB.localeCompare(dateA)
        : dateA.localeCompare(dateB);

    return comparison || a.index - b.index;
}

function sortHistoryEntries(
    entries,
    sort = DEFAULT_HISTORY_SORT
) {
    if (sort === "order") {
        return entries.sort(
            (a, b) => a.index - b.index
        );
    }

    if (sort === "date-new") {
        return entries.sort(
            (a, b) => compareHistoryDates(a, b, true)
        );
    }

    if (sort === "date-old") {
        return entries.sort(
            (a, b) => compareHistoryDates(a, b, false)
        );
    }

    return entries.sort(
        (a, b) => b.index - a.index
    );
}

function getFilteredHistoryEntries(history) {
    const filters = readHistoryFilters();
    const entries = [];

    historyFilterMessage.textContent = "";

    if (filters.from && filters.to &&
        filters.from > filters.to) {

        historyFilterMessage.textContent =
            "The start date must come before the end date.";

        return entries;
    }

    history.forEach((entry, index) => {
        const kind = isIndividualMatch(entry)
            ? "match"
            : "tournament";

        if (filters.kind && filters.kind !== kind) {
            return;
        }

        const visibleMatches = entry.matches.filter(
            match => matchesHistorySearch(
                entry, match, filters
            )
        );

        if (visibleMatches.length > 0) {
            entries.push({
                entry,
                index,
                visibleMatches
            });
        }
    });

    return sortHistoryEntries(entries, filters.sort);
}

function refreshFilteredHistory() {
    if (!officialData || historySession) {
        return;
    }

    displayHistory(lastOfficialHistory, true);
}

function clearHistoryFilters() {
    historySearch.value = "";
    historyPlayerFilter.value = "";
    historyTypeFilter.value = "";
    historyDateFrom.value = "";
    historyDateTo.value = "";

    historySort.value = DEFAULT_HISTORY_SORT;

    refreshFilteredHistory();
}

historySearch.addEventListener(
    "input", refreshFilteredHistory
);

for (const control of [
    historyPlayerFilter,
    historyTypeFilter,
    historyDateFrom,
    historyDateTo,
    historySort
]) {
    control.addEventListener(
        "change", refreshFilteredHistory
    );
}

document.getElementById("clear-history-filters")
    .addEventListener("click", clearHistoryFilters);

historySort.value = DEFAULT_HISTORY_SORT;