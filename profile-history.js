function createProfileSelect(options) {
    const select = document.createElement("select");

    for (const [value, label] of options) {
        select.add(new Option(label, value));
    }

    return select;
}

function createProfileFilterField(label, control) {
    const field = document.createElement("label");
    field.className = "profile-filter-field";

    const text = document.createElement("span");
    text.textContent = label;

    field.append(text, control);

    return field;
}

function getProfileOpponent(player, match) {
    return match.a === player.name
        ? match.b
        : match.a;
}

function getPersonalHistoryEntries(player) {
    return (player.matchHistory || []).map(
        (record, index) => ({
            ...record,
            index,
            date: getEffectiveMatchDate(
                record.entry, record.match
            )
        })
    );
}

function comparePersonalHistory(a, b, newestFirst) {
    if (!a.date && !b.date) {
        return a.index - b.index;
    }

    if (!a.date) {
        return 1;
    }

    if (!b.date) {
        return -1;
    }

    const difference = newestFirst
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date);

    return difference || a.index - b.index;
}

function sortPersonalHistory(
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
            (a, b) => comparePersonalHistory(a, b, true)
        );
    }

    if (sort === "date-old") {
        return entries.sort(
            (a, b) => comparePersonalHistory(a, b, false)
        );
    }

    return entries.sort(
        (a, b) => b.index - a.index
    );
}

function createPersonalMatchRow(player, record) {
    const { entry, match, date } = record;

    const firstPlayer = match.a === player.name;

    const score = firstPlayer
        ? match.result
        : 1 - match.result;

    const before = firstPlayer
        ? match.beforeA
        : match.beforeB;

    const after = firstPlayer
        ? match.ratingA
        : match.ratingB;

    const change = firstPlayer
        ? match.change
        : -match.change;

    const row = document.createElement("article");
    row.className = "personal-match-row";

    const heading = document.createElement("div");
    heading.className = "personal-match-heading";

    const result = document.createElement("strong");

    result.className =
        score === 1
            ? "elo-positive"
            : score === 0
                ? "elo-negative"
                : "elo-neutral";

    result.textContent =
        score === 1 ? "W" : score === 0 ? "L" : "D";

    const opponent = document.createElement("strong");
    opponent.textContent =
        `vs. ${getProfileOpponent(player, match)}`;

    const delta = createEloChange(change, "", " Elo");

    heading.append(result, opponent, delta);

    const metadata = document.createElement("p");
    metadata.className = "profile-muted";

    if (entry.preview) {
        metadata.textContent = "Simulated Match - Not Saved";
    } else {
        const individual = isIndividualMatch(entry);

        const icon = individual ? "⚔️" : "🏆";

        const label = individual
            ? "ELO Match"
            : entry.name;

        setIconLabel(
            metadata,
            icon,
            `${label} · ${formatHistoryDate(date)}`
        );
    }

    const rating = document.createElement("p");
    rating.className = "profile-muted";
    rating.textContent = `Elo: ${before} → ${after}`;

    row.append(heading, metadata, rating);

    return row;
}

export function createProfileHistory(player) {
    const container = document.createElement("section");
    container.className = "profile-history";

    const heading = document.createElement("h3");
    heading.textContent = "Match History";

    const entries = getPersonalHistoryEntries(player);

    const opponents = [...new Set(
        entries.map(record =>
            getProfileOpponent(player, record.match)
        )
    )].sort((a, b) => a.localeCompare(b));

    const search = document.createElement("input");

    search.type = "search";
    search.placeholder = "Search match history...";
    search.setAttribute("aria-label", "Search match history");

    const opponent = createProfileSelect([
        ["", "All Opponents"],
        ...opponents.map(name => [name, name])
    ]);

    const kind = createProfileSelect([
        ["", "All Records"],
        ["match", "ELO Matches"],
        ["tournament", "Tournaments"]
    ]);

    const sort = createProfileSelect([
        ["reverse", "Recently Added First"],
        ["order", "Oldest Added First"],
        ["date-new", "Date - Newest First"],
        ["date-old", "Date - Oldest First"]
    ]);

    sort.value = DEFAULT_HISTORY_SORT;

    const from = document.createElement("input");
    const to = document.createElement("input");

    from.type = "date";
    to.type = "date";

    const details = document.createElement("details");
    details.className = "profile-filter-details";

    const summary = document.createElement("summary");
    summary.textContent = "Sort & Filter";

    const filters = document.createElement("div");
    filters.className = "profile-filter-grid";

    const sortField = createProfileFilterField(
        "Sort By", sort
    );

    sortField.classList.add("profile-full-width");

    filters.append(
        sortField,
        createProfileFilterField("Opponent", opponent),
        createProfileFilterField("Record Type", kind),
        createProfileFilterField("From Date", from),
        createProfileFilterField("To Date", to)
    );

    details.append(summary, filters);

    const clear = document.createElement("button");

    clear.type = "button";
    clear.className = "secondary-button";
    clear.textContent = "Clear Filters";

    const count = document.createElement("p");
    count.className = "profile-muted";

    const results = document.createElement("div");

    function refresh() {
        results.replaceChildren();

        if (from.value && to.value &&
            from.value > to.value) {

            count.textContent = "Invalid date range.";
            return;
        }

        const currentFilters = {
            terms: search.value.trim().toLowerCase()
                .split(/\s+/).filter(Boolean),

            player: opponent.value,
            from: from.value,
            to: to.value
        };

        const matching = entries.filter(record => {
            const recordKind =
                isIndividualMatch(record.entry)
                    ? "match"
                    : "tournament";

            return (!kind.value || kind.value === recordKind) &&
                matchesHistorySearch(
                    record.entry,
                    record.match,
                    currentFilters
                );
        });

        sortPersonalHistory(matching, sort.value);

        count.textContent =
            `${matching.length} of ${entries.length} matches`;

        for (const record of matching) {
            results.appendChild(
                createPersonalMatchRow(player, record)
            );
        }

        if (matching.length === 0) {
            const message = document.createElement("p");
            message.textContent = "No matching matches.";

            results.appendChild(message);
        }
    }

    search.addEventListener("input", refresh);

    for (const control of [opponent, kind, from, to, sort]) {
        control.addEventListener("change", refresh);
    }

    clear.addEventListener("click", () => {
        search.value = "";
        opponent.value = "";
        kind.value = "";
        from.value = "";
        to.value = "";

        sort.value = DEFAULT_HISTORY_SORT;

        refresh();
    });

    container.append(
        heading, search, details, clear, count, results
    );

    refresh();

    return container;
}