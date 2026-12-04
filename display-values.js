
function createEloChange(change, prefix = "", suffix = "") {
    const value = document.createElement("span");

    value.className =
        change > 0
            ? "elo-positive"
            : change < 0
                ? "elo-negative"
                : "elo-neutral";

    value.textContent =
        prefix + formatChange(change) + suffix;

    return value;
}

function createMatchRatings(match) {
    const ratings = document.createElement("div");
    ratings.className = "match-rating-lines";

    const players = [
        [
            match.a,
            match.beforeA,
            match.ratingA,
            match.change
        ],
        [
            match.b,
            match.beforeB,
            match.ratingB,
            -match.change
        ]
    ];

    for (const [name, before, after, change] of players) {
        const line = document.createElement("div");

        line.append(
            `${name}: ${before} → ${after} `,
            createEloChange(change, "(", ")")
        );

        ratings.appendChild(line);
    }

    return ratings;
}

function setIconLabel(element, icon, text) {
    element.classList.add("ui-icon-label");

    const symbol = document.createElement("span");
    symbol.className = "ui-emoji";
    symbol.textContent = icon;

    symbol.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.textContent = text;

    element.replaceChildren(symbol, label);
}
