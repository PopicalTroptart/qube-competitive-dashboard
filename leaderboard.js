const leaderboard = document.getElementById("leaderboard");

let officialLeaderboardElo = new Map();

function displayRecord(id, label, record, suffix = "") {
    let element = document.getElementById(id);

    if (!element) {
        element = document.createElement("p");
        element.id = id;
    }

    document.querySelector(".all-time-records")
        .appendChild(element);

    if (record.value == null || record.holders.length === 0) {
        element.textContent = `${label}: No record yet`;
        return;
    }

    element.textContent =
        `${label}: ${record.holders.join(", ")} - ` +
        `${record.value}${suffix}`;
}

function getPreviewEloChange(player) {
    const original = player.temporary
        ? customPlayers.get(player.name)
        : officialLeaderboardElo.get(player.name);

    return player.elo - (original ?? STARTING_ELO);
}

function createLeaderboardEloCell(player, preview) {
    const cell = document.createElement("td");

    const rating = document.createElement("span");
    rating.textContent = player.elo;

    cell.appendChild(rating);

    if (preview) {
        const change = getPreviewEloChange(player);

        const delta = document.createElement("small");
        delta.className = "leaderboard-elo-change";
        delta.title = "Change from starting Elo";

        delta.appendChild(createEloChange(change));
        cell.appendChild(delta);
    }

    return cell;
}

function createLeaderboardPlayerCell(
    player, rank, records, preview
) {
    const cell = document.createElement("td");

    const identity = document.createElement("div");
    identity.className = "leaderboard-player-identity";

    const text = document.createElement("div");
    text.className = "leaderboard-player-text";

    const nameButton = document.createElement("button");

    nameButton.type = "button";
    nameButton.className = "player-name";
    nameButton.textContent = player.name;

    nameButton.addEventListener("click", () => {
        openPlayerProfile(
            player, rank, records, preview
        );
    });

    text.appendChild(nameButton);

    if (player.temporary) {
        const customLabel = document.createElement("small");

        customLabel.className = "custom-player-label";
        customLabel.textContent = "Custom";

        text.appendChild(customLabel);
    }

    text.appendChild(
        createPlayerBadges(player, records)
    );

    identity.append(
        createPlayerAvatar(player, "leaderboard-avatar"),
        text
    );

    cell.appendChild(identity);

    return cell;
}

function createLeaderboardRow(player, rank, records, preview) {
    const row = document.createElement("tr");

    const rankCell = document.createElement("td");
    rankCell.textContent = rank;

    row.append(
        rankCell,

        createLeaderboardPlayerCell(
            player, rank, records, preview
        ),

        createLeaderboardEloCell(player, preview)
    );

    return row;
}

function displayLeaderboard(standings, preview = false) {
    leaderboard.replaceChildren();

    document.getElementById(
        "leaderboard-preview-note"
    ).hidden = !preview;

    const activeStandings = standings.filter(
        player => !isDeletedPlayer(player.name)
    );

    if (!preview) {
        officialLeaderboardElo = new Map(
            activeStandings.map(player => [
                player.name,
                player.elo
            ])
        );
    }

    const records = getPlayerRecords(activeStandings);

    setProfileStandings(
        activeStandings,
        records,
        preview
    );

    activeStandings.forEach((player, index) => {
        leaderboard.appendChild(
            createLeaderboardRow(
                player,
                index + 1,
                records,
                preview
            )
        );
    });

    displayRecord(
        "all-time-record",
        "Longest Win Streak",
        records.bestStreak,
        records.bestStreak.value === 1 ? " win" : " wins"
    );

    displayRecord(
        "loss-streak-record",
        "Longest Loss Streak",
        records.bestLossStreak,
        records.bestLossStreak.value === 1 ? " loss" : " losses"
    );

    displayRecord(
        "peak-elo-record",
        "Highest Elo",
        records.peakElo
    );

    displayRecord(
        "lowest-elo-record",
        "Lowest Elo",
        records.lowestElo
    );
}