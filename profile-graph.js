
const GRAPH_NAMESPACE = "http://www.w3.org/2000/svg";

function graphElement(tag, attributes = {}) {
    const element = document.createElementNS(
        GRAPH_NAMESPACE, tag
    );

    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }

    return element;
}

function graphText(x, y, value, anchor = "start") {
    const text = graphElement("text", {
        x,
        y,
        "text-anchor": anchor,
        class: "profile-graph-label"
    });

    text.textContent = value;

    return text;
}

function getRecentGraphPoints(player) {
    const history = player.matchHistory || [];
    const recent = history.slice(-10);

    if (recent.length === 0) {
        return [];
    }

    const first = recent[0].match;
    const offset = history.length - recent.length;

    const points = [{
        number: offset,
        elo: first.a === player.name
            ? first.beforeA
            : first.beforeB,
        description: "Starting Elo"
    }];

    recent.forEach(({ entry, match }, index) => {
        const firstPlayer = match.a === player.name;

        const opponent = firstPlayer
            ? match.b
            : match.a;

        const elo = firstPlayer
            ? match.ratingA
            : match.ratingB;

        const change = firstPlayer
            ? match.change
            : -match.change;

        points.push({
            number: offset + index + 1,
            elo,
            description:
                `vs. ${opponent} (${formatChange(change)})`,
            preview: entry.preview === true
        });
    });

    return points;
}

function createGraphPoint(point, x, y) {
    const size = 8;

    const square = graphElement("rect", {
        x: x - size / 2,
        y: y - size / 2,

        width: size,
        height: size,

        class: point.preview
            ? "profile-graph-point preview-point"
            : "profile-graph-point"
    });

    const tooltip = graphElement("title");

    tooltip.textContent =
        `Match ${point.number}: ${point.elo} Elo - ` +
        point.description +
        (point.preview ? " - Preview" : "");

    square.appendChild(tooltip);

    return square;
}

export function createProfileGraph(player) {
    const container = document.createElement("section");
    container.className = "profile-graph-section";

    const heading = document.createElement("h3");
    heading.textContent = "Recent Elo Progression";

    container.appendChild(heading);

    const points = getRecentGraphPoints(player);

    if (points.length === 0) {
        const empty = document.createElement("p");
        empty.className = "profile-muted";
        empty.textContent = "No matches played yet.";

        container.appendChild(empty);

        return container;
    }

    const values = points.map(point => point.elo);

    const lowest = Math.min(...values);
    const highest = Math.max(...values);

    const padding = Math.max(
        10, Math.ceil((highest - lowest) * 0.1)
    );

    const minimum = lowest - padding;
    const maximum = highest + padding;

    const width = 420;
    const height = 175;

    const left = 48;
    const right = 18;
    const top = 18;
    const bottom = 28;

    const x = index =>
        left + index / (points.length - 1) *
        (width - left - right);

    const y = elo =>
        top + (maximum - elo) / (maximum - minimum) *
        (height - top - bottom);

    const svg = graphElement("svg", {
        viewBox: `0 0 ${width} ${height}`,
        class: "profile-elo-graph",
        role: "img",
        "aria-label":
            `Elo progression over the last ${points.length - 1} matches`
    });

    for (let index = 0; index <= 4; index++) {
        const value = minimum +
            (maximum - minimum) * index / 4;

        svg.appendChild(
            graphElement("line", {
                x1: left,
                y1: y(value),
                x2: width - right,
                y2: y(value),
                class: "profile-graph-gridline"
            })
        );

        svg.appendChild(
            graphText(
                left - 6,
                y(value) + 4,
                Math.round(value),
                "end"
            )
        );
    }

    const coordinates = points.map(
        (point, index) =>
            `${x(index)},${y(point.elo)}`
    );

    svg.appendChild(
        graphElement("polyline", {
            points: coordinates.join(" "),
            class: "profile-graph-line",
            fill: "none"
        })
    );

    points.forEach((point, index) => {
        svg.appendChild(
            createGraphPoint(
                point,
                x(index),
                y(point.elo)
            )
        );
    });

    svg.append(
        graphText(
            left,
            height - 7,
            `Match ${points[0].number}`
        ),
        graphText(
            width - right,
            height - 7,
            `Match ${points.at(-1).number}`,
            "end"
        )
    );

    const change = points.at(-1).elo - points[0].elo;

    const description = document.createElement("p");
    description.className = "profile-muted";

    description.append(
        `Last ${points.length - 1} matches: ` +
        `${points[0].elo} → ${points.at(-1).elo} `,

        createEloChange(change, "(", " Elo)")
    );

    container.append(svg, description);

    return container;
}
