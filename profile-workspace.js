
import { createProfileGraph } from "./profile-graph.js";
import { createProfileHistory } from "./profile-history.js";

function profileButton(text, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", action);

    return button;
}

function createFormatLabel(formatName) {
    const label = document.createElement("span");

    label.className = "profile-format-label";
    label.textContent = formatName;

    return label;
}

function createProfileStat(label, value) {
    const stat = document.createElement("div");
    stat.className = "profile-stat";

    const title = document.createElement("dt");
    title.textContent = label;

    const content = document.createElement("dd");
    content.append(value);

    stat.append(title, content);

    return stat;
}

function createProfileStats(player, rank) {
    const grid = document.createElement("dl");
    grid.className = "profile-stat-grid";

    const winRate = getWinRate(player);

    const stats = [
        // First row

        ["Rank", `#${rank}`],

        ["Current Elo", player.elo],

        ["Peak Elo", player.peakElo],

        ["Last 10 Match ELO Change",
            player.lastTenChange == null
                ? "Not enough matches"
                : createEloChange(player.lastTenChange)],

        ["Win Rate",
            winRate == null
                ? "-"
                : `${winRate.toFixed(1)}%`],

        // Second row

        ["Tournament Attendance",
            `${player.tournamentsAttended} / ${player.tournamentCount}`],

        ["Current Win Streak", player.streak],

        ["Best Win Streak", player.bestStreak],

        ["W/D/L",
            `${player.wins} / ${player.draws} / ${player.losses}`],

        ["Matches Played", player.matchesPlayed]
    ];

    for (const [label, value] of stats) {
        grid.appendChild(createProfileStat(label, value));
    }

    return grid;
}

function createProfilePane(player, snapshot, remove) {
    const pane = document.createElement("article");
    pane.className = "profile-pane";
    pane.tabIndex = 0;

    pane.setAttribute(
        "aria-label", `${player.name}'s profile`
    );

    const rank = snapshot.standings.findIndex(
        item => item.name === player.name
    ) + 1;

    const header = document.createElement("div");
    header.className = "profile-player-heading";

    const identity = document.createElement("div");
    identity.className = "profile-identity";

    const name = document.createElement("h2");
    name.textContent = player.name;

    identity.append(
        name,
        createPlayerBadges(player, snapshot.records)
    );

    if (player.temporary) {
        const customLabel = document.createElement("small");

        customLabel.className = "profile-muted";
        customLabel.textContent = "Custom Player";

        identity.appendChild(customLabel);
    }

    const removeButton = profileButton("×", remove);

    removeButton.className = "remove-profile";
    removeButton.title = "Close this profile";

    removeButton.setAttribute(
        "aria-label", `Close ${player.name}'s profile`
    );

    header.append(
        createPlayerAvatar(player, "profile-avatar"),
        identity,
        removeButton
    );

    pane.appendChild(header);

    if (snapshot.preview) {
        const notice = document.createElement("p");

        notice.className = "profile-preview-notice";
        notice.textContent = "Simulated profile - Not Saved";

        pane.appendChild(notice);
    }

    pane.append(
        createProfileStats(player, rank),
        createProfileGraph(player),
        createProfileHistory(player)
    );

    return { pane, removeButton };
}

export function openProfileWorkspace(name, snapshot) {
    const dialog = playerProfileDialog;
    const content = playerProfileContent;

    const players = new Map(
        snapshot.standings.map(player => [
            player.name, player
        ])
    );

    const firstPlayer = players.get(name);

    if (!firstPlayer) {
        throw new Error("Player profile not found.");
    }

    const formatName = officialData.formatName;
    const opened = new Map();

    const eligiblePlayers = snapshot.standings.filter(
        player =>
            !player.temporary &&
            officialData.players.includes(player.name)
    );

    dialog.classList.add("profile-fullscreen");

    const toolbar = document.createElement("div");
    toolbar.className = "profile-toolbar";

    const title = document.createElement("h2");

    const controls = document.createElement("div");
    controls.className = "profile-toolbar-controls";

    const picker = document.createElement("select");
    picker.hidden = true;

    picker.setAttribute(
        "aria-label", "Select a player to compare"
    );

    const compare = profileButton("+ Compare", () => {
        picker.hidden = !picker.hidden;

        if (!picker.hidden) {
            picker.focus();
        }
    });

    const close = profileButton("Close Profiles", () => {
        dialog.close();
    });

    controls.append(compare, picker, close);
    toolbar.append(title, controls);

    const grid = document.createElement("div");
    grid.className = "profile-workspace-grid";

    content.replaceChildren(toolbar, grid);

    function refreshControls() {
        grid.style.setProperty(
            "--profile-count", opened.size
        );

        const titleSuffix = opened.size === 1
            ? " - Player Profile"
            : ` - Compare Players (${opened.size}/3)`;

        title.replaceChildren(
            createFormatLabel(formatName),
            titleSuffix
        );

        const available = eligiblePlayers.filter(
            player => !opened.has(player.name)
        );

        picker.replaceChildren();
        picker.add(new Option("Select Player", ""));

        for (const player of available) {
            picker.add(new Option(player.name, player.name));
        }

        compare.disabled =
            firstPlayer.temporary ||
            opened.size >= 3 ||
            available.length === 0;

        if (compare.disabled) {
            picker.hidden = true;
        }

        for (const profile of opened.values()) {
            profile.removeButton.hidden = opened.size === 1;
        }
    }

    function removeProfile(playerName) {
        if (opened.size <= 1) {
            return;
        }

        opened.get(playerName)?.pane.remove();
        opened.delete(playerName);

        refreshControls();
    }

    function addProfile(playerName) {
        if (!players.has(playerName) ||
            opened.has(playerName) ||
            opened.size >= 3) {
            return;
        }

        if (opened.size > 0 &&
            (firstPlayer.temporary ||
             !eligiblePlayers.some(
                 player => player.name === playerName
             ))) {
            return;
        }

        const profile = createProfilePane(
            players.get(playerName),
            snapshot,
            () => removeProfile(playerName)
        );

        opened.set(playerName, profile);
        grid.appendChild(profile.pane);

        picker.hidden = true;

        refreshControls();
    }

    picker.addEventListener("change", () => {
        if (picker.value) {
            addProfile(picker.value);
        }
    });

    dialog.addEventListener("close", () => {
        dialog.classList.remove("profile-fullscreen");
        content.replaceChildren();
        opened.clear();
    }, { once: true });

    addProfile(name);
    dialog.showModal();
}
