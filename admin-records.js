
let playerAdminSession = null;

let playerAdmin = null;
let formatAdmin = null;

const playerAdminPanel =
    document.getElementById("player-admin-panel");

const playerAdminMessage =
    document.getElementById("player-admin-message");

const managePlayersButton =
    document.getElementById("manage-players-button");

let activeAdminTab = "players";
let adminTabs = null;

function createAdminTab(label) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", "false");

    return button;
}

function selectAdminTab(tab) {
    if (committing || !adminTabs) {
        return;
    }

    activeAdminTab = tab;

    refreshAdminTabs();
}

function refreshAdminTabs() {
    if (!adminTabs) {
        return;
    }

    const players = activeAdminTab === "players";

    adminTabs.players.setAttribute(
        "aria-pressed", String(players)
    );

    adminTabs.formats.setAttribute(
        "aria-pressed", String(!players)
    );

    adminTabs.players.disabled = committing;
    adminTabs.formats.disabled = committing;

    playerAdmin.element.hidden = !players;
    formatAdmin.element.hidden = players;
}

function setPlayerAdminMessage(text) {
    playerAdminMessage.textContent = text;

    playerAdmin?.setMessage(text);
    formatAdmin?.setMessage(text);
}

function refreshRecordControls() {
    playerAdmin?.refresh();
    formatAdmin?.refresh();
}

function refreshPlayerAdminControls() {
    playerAdminPanel.hidden =
        playerAdminSession === null;

    refreshRecordControls();
    refreshAdminTabs();
    refreshAdminButtons();
}

async function initializeAdminWorkspace() {
    if (adminTabs) {
        return;
    }

    const [playerModule, formatModule] = await Promise.all([
        import("./player-admin.js"),
        import("./format-admin.js")
    ]);

    const options = {
        isUnlocked: () => playerAdminSession !== null,
        isBusy: () => committing,
        save: commitPlayerChange
    };

    playerAdmin = playerModule.createPlayerAdmin(options);
    formatAdmin = formatModule.createFormatEditor(options);

    const tabs = document.createElement("nav");
    tabs.className = "admin-tabs";

    const players = createAdminTab("Players");
    const formats = createAdminTab("Formats");

    players.addEventListener("click", () => {
        selectAdminTab("players");
    });

    formats.addEventListener("click", () => {
        selectAdminTab("formats");
    });

    tabs.append(players, formats);

    adminTabs = { players, formats };

    playerAdminPanel.replaceChildren(
        tabs,
        playerAdmin.element,
        formatAdmin.element,
        playerAdminMessage
    );

    refreshAdminTabs();
}

function lockPlayerAdmin() {
    playerAdminSession = null;
    activeAdminTab = "players";

    playerAdmin?.reset();
    formatAdmin?.reset();

    setPlayerAdminMessage("");

    refreshPlayerAdminControls();
}

async function togglePlayerAdmin() {
    if (committing || historySession) {
        return;
    }

    if (playerAdminSession) {
        lockPlayerAdmin();
        return;
    }

    committing = true;
    refreshPlayerAdminControls();

    try {
        const session = await authenticateAdmin(
            "Unlock Leaderboard Admin"
        );

        if (!session) {
            return;
        }

        await initializeAdminWorkspace();

        playerAdminSession = session;
        activeAdminTab = "players";

        setPlayerAdminMessage("");

    } catch (error) {
        console.error(error);

        playerAdminSession = null;
        alert(error.message);

    } finally {
        committing = false;
        refreshPlayerAdminControls();
    }
}

async function commitPlayerChange(
    path,
    payload,
    message,
    onSaved = null
) {
    if (!playerAdminSession || committing || historySession) {
        return false;
    }

    committing = true;
    setPlayerAdminMessage("");

    refreshPlayerAdminControls();

    try {
        const data = await adminRequest(path, {
            ...payload,
            pin: playerAdminSession.pin,
            revision: playerAdminSession.revision
        });

        playerAdminSession.revision = data.revision;

        if (onSaved) {
            onSaved();
        }

        setOfficialData(data);

        setPlayerAdminMessage(message);

        return true;

    } catch (error) {
        console.error(error);

        setPlayerAdminMessage(error.message);

        return false;

    } finally {
        committing = false;
        refreshPlayerAdminControls();
    }
}

if (isLocalAdmin) {
    managePlayersButton.addEventListener(
        "click", togglePlayerAdmin
    );

    document.addEventListener(
        "official-data-changed", refreshRecordControls
    );
}
