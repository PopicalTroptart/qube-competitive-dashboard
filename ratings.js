function getMatchParticipantLabel(match, side) {
    const name = match[side.toLowerCase()];

    return match[`guest${side}`]
        ? `${name} (Custom)`
        : name;
}

function isRegisteredMatchParticipant(match, name) {
    return (!match.guestA && match.a === name) ||
        (!match.guestB && match.b === name);
}

function getMatchParticipant(ratings, guests, match, side) {
    const name = match[side.toLowerCase()];
    const guest = match[`guest${side}`];

    if (!guest) {
        return ratings.get(name);
    }

    if (!guests.has(guest.id)) {
        guests.set(
            guest.id,
            createPlayerStats(name, guest.elo)
        );
    }

    return guests.get(guest.id);
}

// Keep the registered player first in guest profile records.
// This prevents ambiguous names from confusing profile statistics.

function createProfileMatch(match, side) {
    if (!match.guestA && !match.guestB) {
        return match;
    }

    if (side === "A") {
        return match;
    }

    return {
        ...match,
        a: match.b,
        b: match.a,
        guestA: match.guestB,
        guestB: match.guestA,
        startA: match.startB,
        startB: match.startA,
        beforeA: match.beforeB,
        beforeB: match.beforeA,
        ratingA: match.ratingB,
        ratingB: match.ratingA,
        result: 1 - match.result,
        change: -match.change
    };
}

function rememberProfileMatch(player, entry, match) {
    if (!player.matchHistory) {
        player.matchHistory = [];
    }

    player.matchHistory.push({
        entry: {
            name: entry.name,
            kind: entry.kind,
            date: entry.date,
            preview: entry.preview === true
        },
        match
    });
}

function applyMatch(
    ratings, match, entry = null, guests = new Map()
) {
    const a = getMatchParticipant(ratings, guests, match, "A");
    const b = getMatchParticipant(ratings, guests, match, "B");

    if (!a || !b || a === b) {
        throw new Error("Invalid match participants.");
    }

    if (match.startA != null) {
        a.elo = match.startA;
    }

    if (match.startB != null) {
        b.elo = match.startB;
    }

    const beforeA = a.elo;
    const beforeB = b.elo;

    const result = calculateElo(
        beforeA,
        beforeB,
        match.result
    );

    recordPlayerMatch(
        a, match.result, result.ratingA
    );

    recordPlayerMatch(
        b, 1 - match.result, result.ratingB
    );

    const completed = {
        ...match,
        a: getMatchParticipantLabel(match, "A"),
        b: getMatchParticipantLabel(match, "B"),
        beforeA,
        beforeB,
        ratingA: a.elo,
        ratingB: b.elo,
        change: result.change
    };

    if (entry) {
        if (!match.guestA) {
            rememberProfileMatch(
                a, entry, createProfileMatch(completed, "A")
            );
        }

        if (!match.guestB) {
            rememberProfileMatch(
                b, entry, createProfileMatch(completed, "B")
            );
        }
    }

    return completed;
}

function calculateRatings(
    data,
    previewMatches = [],
    temporaryPlayers = new Map()
) {
    const ratings = new Map(
        data.players.map(name => [
            name,
            createPlayerStats(name)
        ])
    );

    const guests = new Map();

    const history = [];
    let tournamentCount = 0;

    for (const tournament of data.tournaments) {
        if (tournament.kind !== "match") {
            tournamentCount++;

            recordTournamentAttendance(ratings, tournament);
        }

        const results = tournament.matches.map(
            match => applyMatch(
                ratings, match, tournament, guests
            )
        );

        history.push({
            ...tournament,
            matches: results
        });
    }

    for (const [name, startingElo] of temporaryPlayers) {
        if (ratings.has(name)) {
            continue;
        }

        const player = createPlayerStats(name, startingElo);
        player.temporary = true;

        ratings.set(name, player);
    }

    for (const player of ratings.values()) {
        player.tournamentCount = tournamentCount;
    }

    const previewEntry = {
        kind: "match",
        name: "Simulated Match",
        preview: true
    };

    const preview = previewMatches.map(
        match => applyMatch(
            ratings, match, previewEntry, guests
        )
    );

    const standings = [...ratings.values()].sort(
        (a, b) => b.elo - a.elo ||
            a.name.localeCompare(b.name)
    );

    return {
        standings,
        history,
        preview
    };
}

function formatChange(change) {
    return change > 0 ? `+${change}` : `${change}`;
}

function formatMatch(match) {
    const outcome = match.result === 1
        ? `${match.a} Wins`
        : match.result === 0
            ? `${match.b} Wins`
            : "Draw";

    return `${match.a} vs. ${match.b} - ${outcome} | ` +
        `${match.a}: ${match.ratingA} ` +
        `(${formatChange(match.change)}) | ` +
        `${match.b}: ${match.ratingB} ` +
        `(${formatChange(-match.change)})`;
}