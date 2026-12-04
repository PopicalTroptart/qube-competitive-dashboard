
const isLocalAdmin =
    location.hostname === "127.0.0.1" &&
    location.port === "8000";

const adminPinDialog =
    document.getElementById("admin-pin-dialog");

const adminPinInput =
    document.getElementById("admin-pin-input");

let committing = false;

async function adminRequest(path, payload) {
    if (!isLocalAdmin) {
        throw new Error(
            "Administration is only available locally."
        );
    }

    const response = await fetch(`/api/${path}`, {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            ...payload,
            formatId: getActiveFormatId()
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || "Administrator request failed."
        );
    }

    return data;
}

function requestAdminPin(title) {
    if (adminPinDialog.open) {
        return Promise.resolve(null);
    }

    document.getElementById("admin-pin-title")
        .textContent = title;

    adminPinInput.value = "";
    adminPinDialog.returnValue = "";

    return new Promise(resolve => {
        adminPinDialog.addEventListener("close", () => {
            const pin =
                adminPinDialog.returnValue === "confirm"
                    ? adminPinInput.value
                    : null;

            adminPinInput.value = "";

            resolve(pin);

        }, { once: true });

        adminPinDialog.showModal();
        adminPinInput.focus();
    });
}

adminPinInput.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) {
        return;
    }

    event.preventDefault();

    if (adminPinInput.value.trim()) {
        adminPinDialog.close("confirm");
    }
});

adminPinDialog.addEventListener("click", event => {
    if (event.target !== adminPinDialog) {
        return;
    }

    const bounds = adminPinDialog.getBoundingClientRect();

    const outside =
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom;

    if (outside) {
        adminPinDialog.close("cancel");
    }
});

async function authenticateAdmin(title) {
    if (!officialData) {
        throw new Error("Official data has not loaded.");
    }

    const pin = await requestAdminPin(title);

    if (pin === null) {
        return null;
    }

    const result = await adminRequest("unlock-admin", {
        pin,
        revision: officialData.revision
    });

    return {
        pin,
        revision: result.revision
    };
}

function refreshAdminButtons() {
    const playersButton =
        document.getElementById("manage-players-button");

    const historyButton =
        document.getElementById("manage-history-button");

    playersButton.hidden = !isLocalAdmin;
    historyButton.hidden = !isLocalAdmin;

    playersButton.disabled =
        committing || !officialData ||
        Boolean(historySession);

    historyButton.disabled =
        committing || !officialData ||
        Boolean(playerAdminSession);

    playersButton.textContent = playerAdminSession
        ? "Lock"
        : "Admin";

    historyButton.textContent = historySession
        ? "Lock"
        : "Admin";

    playersButton.title = playerAdminSession
        ? "Lock player management"
        : "Unlock player management";

    historyButton.title = historySession
        ? "Lock history management"
        : "Unlock history management";

    refreshFormatSelector();
}

document.addEventListener(
    "official-data-changed", refreshAdminButtons
);
