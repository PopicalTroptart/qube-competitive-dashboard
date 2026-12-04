
const automaticPreview =
    document.getElementById("auto-preview");

const calculatePreviewButton =
    document.getElementById("calculate-preview");

let automaticPreviewEnabled = true;

function showOfficialRatings() {
    matchResults.replaceChildren();
    calculatorMessage.textContent = "";

    if (officialData) {
        displayLeaderboard(
            calculateRatings(officialData).standings
        );
    }
}

function renderPreview(draft) {
    const result = calculateDraft(draft);

    displayMatches(matchResults, result.preview);
    displayLeaderboard(result.standings, true);
}

function isBlankMatch(row) {
    return !row.querySelector(".player-a").value &&
        !row.querySelector(".player-b").value &&
        !row.querySelector(".outcome").value;
}

function readCompletedMatches() {
    const rows = [...matches.children];
    const names = getAvailablePlayerNames();

    const completed = [];

    for (const [index, row] of rows.entries()) {
        try {
            completed.push(
                readMatch(row, index, names, true)
            );

        } catch (error) {
            return {
                completed,
                remaining: rows.length - completed.length,
                error: isBlankMatch(row) ? null : error.message
            };
        }
    }

    return {
        completed,
        remaining: 0,
        error: null
    };
}

function renderAutomaticPreview() {
    if (!officialData) {
        return;
    }

    try {
        if (editingTournamentIndex !== null) {
            renderPreview(readMatches(true));
            return;
        }

        const draft = readCompletedMatches();

        if (draft.completed.length > 0 ||
            customPlayers.size > 0) {

            renderPreview(draft.completed);
        }

        if (draft.remaining > 0 &&
            draft.completed.length > 0) {

            const count =
                `Previewing ${draft.completed.length} of ` +
                `${matches.children.length} matches.`;

            calculatorMessage.textContent = draft.error
                ? `${count} ${draft.error}`
                : count;

        } else if (draft.error) {
            calculatorMessage.textContent = draft.error;
        }

    } catch (error) {
        calculatorMessage.textContent = error.message;
    }
}

function clearPreview() {
    showOfficialRatings();

    if (automaticPreviewEnabled) {
        renderAutomaticPreview();
    }
}

function refreshPreviewControls() {
    automaticPreview.textContent = automaticPreviewEnabled
        ? "Auto Preview: On"
        : "Auto Preview: Off";

    automaticPreview.setAttribute(
        "aria-pressed",
        String(automaticPreviewEnabled)
    );

    calculatePreviewButton.hidden =
        automaticPreviewEnabled;

    clearPreview();
}

document.getElementById("calculator")
    .addEventListener("submit", event => {
        event.preventDefault();

        showOfficialRatings();

        try {
            renderPreview(readMatches(true));

        } catch (error) {
            calculatorMessage.textContent = error.message;
        }
    });

automaticPreview.addEventListener("click", () => {
    automaticPreviewEnabled = !automaticPreviewEnabled;
    refreshPreviewControls();
});

calculatePreviewButton.hidden =
    automaticPreviewEnabled;
