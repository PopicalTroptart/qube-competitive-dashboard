function createPlayerStats(name, startingElo = STARTING_ELO) {
    return {
        name,
        elo: startingElo,
        peakElo: startingElo,
        lowestElo: startingElo,
        wins: 0,
        draws: 0,
        losses: 0,
        matchesPlayed: 0,
        streak: 0,
        bestStreak: 0,
        lossStreak: 0,
        bestLossStreak: 0,
        tournamentsAttended: 0,
        tournamentCount: 0,
        recentChanges: [],
        lastTenChange: null
    };
}

function recordPlayerMatch(player, score, newElo) {
    const change = newElo - player.elo;

    player.lowestElo = Math.min(
        player.lowestElo,
        player.elo,
        newElo
    );

    player.peakElo = Math.max(
        player.peakElo,
        player.elo,
        newElo
    );

    player.elo = newElo;
    player.matchesPlayed++;

    if (score === 1) {
        player.wins++;
        player.streak++;
        player.lossStreak = 0;

    } else if (score === 0) {
        player.losses++;
        player.lossStreak++;
        player.streak = 0;

    } else {
        player.draws++;
        player.streak = 0;
        player.lossStreak = 0;
    }

    player.bestStreak = Math.max(
        player.bestStreak,
        player.streak
    );

    player.bestLossStreak = Math.max(
        player.bestLossStreak,
        player.lossStreak
    );

    player.recentChanges.push(change);

    if (player.recentChanges.length > 10) {
        player.recentChanges.shift();
    }

    player.lastTenChange =
        player.recentChanges.length === 10
            ? player.recentChanges.reduce(
                (total, value) => total + value, 0
            )
            : null;
}

function recordTournamentAttendance(ratings, tournament) {
    const participants = new Set();

    for (const match of tournament.matches) {
        if (!match.guestA) {
            participants.add(match.a);
        }

        if (!match.guestB) {
            participants.add(match.b);
        }
    }

    for (const name of participants) {
        const player = ratings.get(name);

        if (player) {
            player.tournamentsAttended++;
        }
    }
}

function getWinRate(player) {
    if (player.matchesPlayed === 0) {
        return null;
    }

    return player.wins / player.matchesPlayed * 100;
}

function getStatRecord(
    standings,
    property,
    eligible = () => true,
    lowest = false
) {
    const players = standings.filter(eligible);

    if (players.length === 0) {
        return {
            value: null,
            holders: []
        };
    }

    const values = players.map(
        player => player[property]
    );

    const value = lowest
        ? Math.min(...values)
        : Math.max(...values);

    return {
        value,

        holders: players
            .filter(player => player[property] === value)
            .map(player => player.name)
    };
}

function getPlayerRecords(standings) {
    return {
        currentStreak: getStatRecord(
            standings,
            "streak",
            player => player.streak > 0
        ),

        bestStreak: getStatRecord(
            standings,
            "bestStreak",
            player => player.bestStreak > 0
        ),

        bestLossStreak: getStatRecord(
            standings,
            "bestLossStreak",
            player => player.bestLossStreak > 0
        ),

        peakElo: getStatRecord(
            standings,
            "peakElo",
            player => player.matchesPlayed > 0
        ),

        lowestElo: getStatRecord(
            standings,
            "lowestElo",
            player => player.matchesPlayed > 0,
            true
        ),

        improvement: getStatRecord(
            standings,
            "lastTenChange",
            player =>
                player.lastTenChange !== null &&
                player.lastTenChange > 0
        )
    };
}

function getPlayerBadges(player, records) {
    const badges = [];

    function addRecordBadge(record, emoji, description) {
        if (record.holders.includes(player.name)) {
            badges.push({ emoji, description });
        }
    }

    addRecordBadge(
        records.peakElo,
        "👑",
        `Highest Elo - ${records.peakElo.value}`
    );

    addRecordBadge(
        records.lowestElo,
        "🆘",
        `Lowest Elo - ${records.lowestElo.value}`
    );

    if (
        player.tournamentCount > 0 &&
        player.tournamentsAttended === player.tournamentCount
    ) {
        badges.push({
            emoji: "🏆",
            description:
                "Perfect Attendance - Attended every tournament"
        });
    }

    addRecordBadge(
        records.bestStreak,
        "⛓️",
        `Longest Win Streak - ${records.bestStreak.value} wins`
    );

    addRecordBadge(
        records.bestLossStreak,
        "⛓️‍💥",
        `Longest Loss Streak - ${records.bestLossStreak.value} losses`
    );

    addRecordBadge(
        records.currentStreak,
        "🔥",
        `On Fire - ${player.streak} consecutive wins`
    );

    addRecordBadge(
        records.improvement,
        "🦋",
        `Most Improved - +${player.lastTenChange} Elo ` +
        "over the last 10 matches"
    );

    return badges;
}