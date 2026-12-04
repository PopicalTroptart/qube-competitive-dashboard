let historySession = null;

const historyAdminPanel =
    document.getElementById("history-admin-panel");

const historyEditorMessage =
    document.getElementById("history-editor-message");

const manageHistoryButton =
    document.getElementById("manage-history-button");

const saveHistoryButton =
    document.getElementById("save-history");

const registrationDate =
    document.getElementById("registration-date");

const tournamentName =
    document.getElementById("tournament-name");

function createBlankHistoryMatch() {
    const names = officialData.players;

    return {
        a: names[0] || "",
        b: names[1] || "",
        result: null
    };
}

function hasHistoryChanges() {
    return historySession !== null &&
        JSON.stringify(historySession.draft) !==
            historySession.original;
}

function refreshHistoryEditorControls() {
    const unlocked = historySession !== null;

    historyAdminPanel.hidden = !unlocked;
    historyContainer.inert = unlocked && committing;

    for (const control of historyAdminPanel.querySelectorAll(
        "button, input, select"
    )) {
        control.disabled = !unlocked || committing;
    }

    refreshAdminButtons();
}

function historyDraftChanged() {
    refreshHistoryRatingHints();
    refreshHistoryEditorControls();
}

function createHistoryEntry(kind, name, date, matches) {
    return {
        kind,
        name: kind === "match" ? "Individual Match" : name,
        ...(date ? { date } : {}),
        matches
    };
}

function attachGuestParticipants(matches) {
    const guests = new Map();

    return matches.map(match => {
        const saved = { ...match };

        for (const side of ["A", "B"]) {
            const name = match[side.toLowerCase()];

            if (!customPlayers.has(name)) {
                continue;
            }

            if (!guests.has(name)) {
                guests.set(name, {
                    id: crypto.randomUUID(),
                    elo: customPlayers.get(name)
                });
            }

            saved[`guest${side}`] = {
                ...guests.get(name)
            };
        }

        return saved;
    });
}

function calculatorSnapshot(draft) {
    return JSON.stringify({
        matches: draft,
        customPlayers: [...customPlayers]
    });
}

function stageCalculatorResults(event) {
    event.preventDefault();

    if (!historySession || committing) {
        return;
    }

    try {
        const calculatorDraft = readMatches(true);
        const draft = attachGuestParticipants(calculatorDraft);

        const individual = event.submitter?.value === "match";
        const date = registrationDate.value;
        const name = tournamentName.value.trim();

        if (!individual && !name) {
            throw new Error("Enter a tournament name.");
        }

        if (individual) {
            for (const match of draft) {
                historySession.draft.push(
                    createHistoryEntry("match", "", date, [match])
                );
            }
        } else {
            historySession.draft.push(
                createHistoryEntry("tournament", name, date, draft)
            );
        }

        historySession.importedCalculator =
            calculatorSnapshot(calculatorDraft);

        tournamentName.value = "";

        renderHistoryDraft();

        historyEditorMessage.textContent =
            `${draft.length} ${draft.length === 1
                ? "match" : "matches"} staged.`;

    } catch (error) {
        historyEditorMessage.textContent = error.message;
    }
}

function removeHistoryItem(list, item) {
    if (!historySession || committing) {
        return;
    }

    const index = list.indexOf(item);

    if (index < 0) {
        return;
    }

    list.splice(index, 1);

    renderHistoryDraft();
}

function verifyHistoryDependencies() {
    if (typeof resetHistoryDraftView !== "function" ||
        typeof renderHistoryDraft !== "function" ||
        typeof createHistoryMatchEditor !== "function" ||
        typeof refreshHistoryRatingHints !== "function" ||
        typeof resetHistoryMatchViews !== "function") {

        throw new Error(
            "History editing modules could not be loaded."
        );
    }
}

async function toggleHistoryAdmin() {
    if (committing || playerAdminSession) {
        return;
    }

    if (historySession) {
        if (hasHistoryChanges() &&
            !confirm("Discard all unsaved history changes?")) {
            return;
        }

        discardHistoryChanges();
        return;
    }

    committing = true;
    refreshHistoryEditorControls();

    try {
        verifyHistoryDependencies();

        const session = await authenticateAdmin(
            "Unlock Competitive History"
        );

        if (!session) {
            return;
        }

        const original =
            JSON.stringify(officialData.tournaments);

        resetHistoryDraftView();

        historySession = {
            ...session,
            original,
            draft: JSON.parse(original),
            importedCalculator: null
        };

        registrationDate.value = todayDate();
        tournamentName.value = "";
        historyEditorMessage.textContent = "";

        renderHistoryDraft();

    } catch (error) {
        historySession = null;

        displayHistory(
            calculateRatings(officialData).history
        );

        historyEditorMessage.textContent = error.message;

    } finally {
        committing = false;
        refreshHistoryEditorControls();
    }
}

function closeHistorySession() {
    historySession = null;

    resetHistoryDraftView();
    refreshHistoryEditorControls();
}

function calculatorMatchesImported(imported) {
    if (!imported) {
        return false;
    }

    try {
        return calculatorSnapshot(readMatches(true)) === imported;
    } catch {
        return false;
    }
}

async function saveHistoryChanges() {
    if (!historySession || committing) {
        return;
    }

    if (!hasHistoryChanges()) {
        discardHistoryChanges();
        return;
    }

    committing = true;
    refreshHistoryEditorControls();

    try {
        const data = await adminRequest("replace-history", {
            pin: historySession.pin,
            revision: historySession.revision,
            history: historySession.draft
        });

        const imported = historySession.importedCalculator;

        closeHistorySession();
        setOfficialData(data);

        if (calculatorMatchesImported(imported)) {
            resetMatches();
        }

        historyEditorMessage.textContent = "History saved.";

    } catch (error) {
        historyEditorMessage.textContent = error.message;

    } finally {
        committing = false;
        refreshHistoryEditorControls();
    }
}

function discardHistoryChanges() {
    if (committing || !historySession) {
        return;
    }

    closeHistorySession();

    displayHistory(
        calculateRatings(officialData).history
    );

    historyEditorMessage.textContent = "";
}

if (isLocalAdmin) {
    manageHistoryButton.addEventListener(
        "click", toggleHistoryAdmin
    );

    document.getElementById("register-tournament")
        .addEventListener("submit", stageCalculatorResults);

    saveHistoryButton.addEventListener(
        "click", saveHistoryChanges
    );

    window.addEventListener("beforeunload", event => {
        if (hasHistoryChanges()) {
            event.preventDefault();
            event.returnValue = "";
        }
    });
}