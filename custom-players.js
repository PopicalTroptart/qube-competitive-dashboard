
const customPlayers = new Map();

const customPlayerForm =
    document.getElementById("custom-player-form");

const customPlayerList =
    document.getElementById("custom-player-list");

const customPlayerMessage =
    document.getElementById("custom-player-message");

function isDeletedPlayer(name) {
    return officialData?.deletedPlayers?.includes(name) ?? false;
}

function getActivePlayerNames() {
    if (!officialData) {
        return [];
    }

    return officialData.players.filter(
        name => !isDeletedPlayer(name)
    );
}

function getAvailablePlayerNames() {
    if (!officialData) {
        return [];
    }

    if (editingTournamentIndex !== null) {
        return getActivePlayerNames();
    }

    return [
        ...getActivePlayerNames(),
        ...customPlayers.keys()
    ];
}

function isCustomPlayer(name) {
    return customPlayers.has(name);
}

function isValidStartingElo(value) {
    return value.trim() !== "" &&
        Number.isSafeInteger(Number(value)) &&
        Math.abs(Number(value)) <= 1000000;
}

function addCustomPlayer(name, elo) {
    name = name.trim();

    if (!officialData) {
        throw new Error("Official data has not loaded.");
    }

    if (editingTournamentIndex !== null) {
        throw new Error("Cannot add custom players while editing.");
    }

    if (!name) {
        throw new Error("Enter a player name.");
    }

    const existingNames = [
        ...officialData.players,
        ...customPlayers.keys()
    ];

    const duplicate = existingNames.some(
        existing => existing.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
        throw new Error("That player name already exists.");
    }

    if (!isValidStartingElo(elo)) {
        throw new Error("Enter a valid whole-number Elo.");
    }

    customPlayers.set(name, Number(elo));

    refreshCustomPlayerControls();
    refreshMatchPlayers();
    clearPreview();
}

function removeCustomPlayer(name) {
    customPlayers.delete(name);

    refreshCustomPlayerControls();
    refreshMatchPlayers();
    clearPreview();
}

function clearCustomPlayers() {
    customPlayers.clear();
    refreshCustomPlayerControls();
}

function reconcileCustomPlayers() {
    const registered = new Set(
        officialData.players.map(name => name.toLowerCase())
    );

    let changed = false;

    for (const name of customPlayers.keys()) {
        if (registered.has(name.toLowerCase())) {
            customPlayers.delete(name);
            changed = true;
        }
    }

    return changed;
}

function bindCustomEloInput(input, name) {
    input.addEventListener("input", () => {
        if (!isValidStartingElo(input.value)) {
            customPlayerMessage.textContent =
                "Enter a valid whole-number Elo.";

            return;
        }

        customPlayers.set(name, Number(input.value));

        customPlayerMessage.textContent = "";
        clearPreview();
    });

    input.addEventListener("change", () => {
        if (!isValidStartingElo(input.value)) {
            input.value = customPlayers.get(name);

            customPlayerMessage.textContent =
                "Invalid Elo. Previous value restored.";
        }
    });
}

function createCustomPlayerRow(name, elo) {
    const row = document.createElement("li");
    const label = document.createElement("span");
    const input = document.createElement("input");
    const remove = document.createElement("button");

    label.textContent = `${name} (Custom)`;

    input.type = "number";
    input.step = "1";
    input.value = elo;
    input.className = "custom-elo-input";

    input.setAttribute(
        "aria-label", `${name}'s starting Elo`
    );

    bindCustomEloInput(input, name);

    remove.type = "button";
    remove.textContent = "×";
    remove.title = `Remove ${name}`;

    remove.setAttribute("aria-label", `Remove ${name}`);

    remove.addEventListener("click", () => {
        removeCustomPlayer(name);
    });

    row.append(label, input, remove);

    return row;
}

function refreshCustomPlayerControls() {
    document.getElementById("custom-players").hidden =
        editingTournamentIndex !== null;

    customPlayerList.replaceChildren();

    for (const [name, elo] of customPlayers) {
        customPlayerList.appendChild(
            createCustomPlayerRow(name, elo)
        );
    }
}

customPlayerForm.addEventListener("submit", event => {
    event.preventDefault();

    const nameInput =
        document.getElementById("custom-player-name");

    const eloInput =
        document.getElementById("custom-player-elo");

    try {
        addCustomPlayer(nameInput.value, eloInput.value);

        nameInput.value = "";
        eloInput.value = STARTING_ELO;
        customPlayerMessage.textContent = "";

    } catch (error) {
        customPlayerMessage.textContent = error.message;
    }
});
