
const matchResults =
    document.getElementById("match-results");

const calculatorMessage =
    document.getElementById("calculator-message");

let officialData = null;
let fullOfficialData = null;

let activeFormatId = "standard";
let formatDataModule = null;
let formatSelector = null;

const editingTournamentIndex = null;

function getAllFormats() {
    return fullOfficialData?.formats || [];
}

function getAllPlayerNames() {
    return fullOfficialData?.players || [];
}

function getActiveFormatId() {
    return activeFormatId;
}

function getActiveFormat() {
    return getAllFormats().find(
        entry => entry.id === activeFormatId
    );
}

function refreshFormatSelector() {
    formatSelector?.refresh(
        getAllFormats(),
        activeFormatId,
        Boolean(
            committing ||
            playerAdminSession ||
            historySession
        )
    );
}

function readMatch(row, index, names, allowCustom) {
    const a = row.querySelector(".player-a").value;
    const b = row.querySelector(".player-b").value;
    const outcome = row.querySelector(".outcome").value;

    if (!a || !b || a === b ||
        !names.includes(a) || !names.includes(b)) {

        throw new Error(
            `Match ${index + 1}: Select two different players.`
        );
    }

    if (!allowCustom &&
        (!officialData.players.includes(a) ||
         !officialData.players.includes(b))) {

        throw new Error(
            `Match ${index + 1}: Both players must be enrolled ` +
            "in the selected format."
        );
    }

    if (!["1", "0", "0.5"].includes(outcome)) {
        throw new Error(
            `Match ${index + 1}: Select a result.`
        );
    }

    return { a, b, result: Number(outcome) };
}

function readMatches(allowCustom = false) {
    if (!officialData) {
        throw new Error("Official data has not loaded.");
    }

    const rows = [...matches.children];
    const names = getAvailablePlayerNames();

    if (!rows.length) {
        throw new Error("Add at least one match.");
    }

    return rows.map(
        (row, index) =>
            readMatch(row, index, names, allowCustom)
    );
}

function displayMatches(container, results) {
    container.replaceChildren();

    for (const result of results) {
        const row = document.createElement("li");

        const heading = document.createElement("p");
        heading.textContent = getMatchOutcomeLabel(result);

        row.append(
            heading,
            createMatchRatings(result)
        );

        container.appendChild(row);
    }
}

function renderActiveFormat(reset = false) {
    officialData = formatDataModule.createFormatView(
        fullOfficialData,
        activeFormatId
    );

    if (reset) {
        clearCustomPlayers();
        resetMatches();

        calculatorMessage.textContent = "";
        customPlayerMessage.textContent = "";

    } else {
        const customConflict = reconcileCustomPlayers();

        if (customConflict) {
            resetMatches();
        } else {
            refreshCustomPlayerControls();
            refreshMatchPlayers();
            clearPreview();
        }
    }

    displayHistory(
        calculateRatings(officialData).history
    );

    if (reset) {
        document.getElementById(
            "clear-history-filters"
        )?.click();
    }

    document.dispatchEvent(
        new Event("official-data-changed")
    );

    refreshFormatSelector();
}

function setOfficialData(data) {
    fullOfficialData =
        formatDataModule.normalizeFormatData(data);

    if (!getActiveFormat()) {
        activeFormatId = "standard";
    }

    renderActiveFormat();
}

function hasCalculatorDraft() {
    if (customPlayers.size > 0 ||
        matches.children.length > 1) {

        return true;
    }

    return Array.from(
        matches.querySelectorAll(".outcome")
    ).some(control => control.value !== "");
}

function switchCompetitiveFormat(formatId) {
    if (!fullOfficialData ||
        committing ||
        playerAdminSession ||
        historySession ||
        formatId === activeFormatId) {

        refreshFormatSelector();
        return;
    }

    const nextFormat = getAllFormats().find(
        entry => entry.id === formatId
    );

    if (!nextFormat) {
        refreshFormatSelector();
        return;
    }

    if (hasCalculatorDraft() &&
        !confirm(
            "Switch competitive format?\n\n" +
            "Your unsaved calculator matches and custom " +
            "players will be cleared."
        )) {

        refreshFormatSelector();
        return;
    }

    activeFormatId = formatId;

    renderActiveFormat(true);
}

function calculateDraft(draft) {
    return calculateRatings(
        officialData,
        draft,
        customPlayers
    );
}

function resetCalculator() {
    clearCustomPlayers();
    resetMatches();

    calculatorMessage.textContent = "Calculator reset.";
    customPlayerMessage.textContent = "";
}

async function initializeCalculator() {
    try {
        const [dataModule, selectorModule] =
            await Promise.all([
                import("./format-data.js"),
                import("./format-selector.js")
            ]);

        formatDataModule = dataModule;

        formatSelector = selectorModule.createFormatSelector(
            switchCompetitiveFormat
        );

        document.getElementById("manage-players-button")
            .closest(".workspace-heading")
            .after(formatSelector.element);

        refreshFormatSelector();

        const response = await fetch("data.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Could not load player data.");
        }

        setOfficialData(await response.json());

    } catch (error) {
        console.error(error);
        calculatorMessage.textContent = error.message;
    }
}

document.getElementById("reset-calculator")
    .addEventListener("click", resetCalculator);

document.addEventListener(
    "DOMContentLoaded", initializeCalculator
);
