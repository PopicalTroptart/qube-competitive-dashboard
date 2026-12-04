import { createPictureEditor } from "./player-pictures.js";
import { createPlayerEnrollment } from "./player-enrollment.js";

function confirmRemoval(name, mode) {
    let matches = 0;
    let formats = 0;

    for (const format of getAllFormats()) {
        if (format.players.includes(name)) {
            formats++;
        }

        for (const entry of format.tournaments) {
            matches += entry.matches.filter(
                match => isRegisteredMatchParticipant(match, name)
            ).length;
        }
    }

    return confirm(
        `${mode === "wipe" ? "Wipe" : "Anonymize"} "${name}"?\n\n` +
        `Formats affected: ${formats}\n` +
        `Matches affected: ${matches}\n\n` +
        (mode === "wipe"
            ? "The player and their matches will be deleted."
            : "Their identity will be removed, but matches preserved.") +
        "\n\nAn automatic backup will be created."
    );
}

export function createPlayerEditor({
    isUnlocked,
    isBusy,
    save,
    onSavedName
}) {
    let name = "";
    let creating = false;

    const dialog = document.createElement("dialog");
    dialog.className = "player-admin-dialog";

    dialog.innerHTML = `
        <h2 id="player-editor-title">Manage Player</h2>

        <form class="ui-stack">
            <div class="player-picture-slot"></div>
            <div class="player-enrollment-slot"></div>

            <section class="admin-section player-removal">
                <h3>Player Removal</h3>

                <div class="controls">
                    <button type="button" data-action="anonymize">
                        Anonymize
                    </button>
                    <button type="button" data-action="wipe">
                        Wipe Player
                    </button>
                </div>
            </section>

            <p role="status"></p>

            <div class="controls"
                 style="justify-content: flex-end">

                <button type="button" class="secondary-button">
                    Cancel
                </button>

                <button type="submit" class="admin-button">
                    Apply
                </button>
            </div>
        </form>
    `;

    dialog.setAttribute(
        "aria-labelledby", "player-editor-title"
    );

    const title = dialog.querySelector("h2");
    const form = dialog.querySelector("form");

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Player Name";
    input.required = true;
    input.setAttribute("aria-label", "Player name");

    const apply = form.querySelector('[type="submit"]');
    const cancel = form.querySelector(".secondary-button");

    const removal = dialog.querySelector(".player-removal");

    const anonymize =
        dialog.querySelector('[data-action="anonymize"]');

    const wipe = dialog.querySelector('[data-action="wipe"]');
    const message = dialog.querySelector('[role="status"]');

    const getName = () => dialog.open ? name : "";

    const isCreating = () => dialog.open && creating;

    const picture = createPictureEditor({
        getName,
        getPreviewName: () => input.value,
        isCreating,
        isUnlocked,
        isBusy,
        onChange: refreshButtons
    });

    picture.fields.prepend(input);

    const enrollment = createPlayerEnrollment({
        getName,
        isCreating,
        isBusy,
        save
    });

    dialog.querySelector(".player-picture-slot")
        .appendChild(picture.element);

    dialog.querySelector(".player-enrollment-slot")
        .appendChild(enrollment.element);

    function refreshButtons() {
        const valid = dialog.open && isUnlocked() &&
            (creating || getAllPlayerNames().includes(name));

        const disabled = !valid || isBusy();
        const deleted = !creating && isDeletedPlayer(name);

        input.disabled = disabled || deleted;

        apply.disabled =
            disabled ||
            picture.isProcessing() ||
            !input.value.trim();

        removal.hidden = creating;

        anonymize.disabled = disabled || deleted || creating;
        wipe.disabled = disabled || creating;
        cancel.disabled = isBusy();
    }

    function refresh() {
        picture.refresh();
        enrollment.refresh();
        refreshButtons();
    }

    function openEditor(player, newPlayer) {
        if (!isUnlocked() || isBusy() || dialog.open) {
            return;
        }

        if (!newPlayer && !getAllPlayerNames().includes(player)) {
            return;
        }

        creating = newPlayer;
        name = player;
        input.value = player;
        message.textContent = "";

        title.textContent = creating
            ? "Register Player"
            : "Manage Player";

        dialog.showModal();

        picture.reset();
        enrollment.reset();

        refresh();
        input.focus();
    }

    function resetEditor() {
        creating = false;
        name = "";
        input.value = "";

        picture.reset();
        enrollment.reset();
        refreshButtons();
    }

    function closeEditor() {
        if (dialog.open) {
            dialog.close();
        }

        resetEditor();
    }

    input.addEventListener("input", () => {
        picture.refresh();
        refreshButtons();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (apply.disabled || isBusy()) {
            return;
        }

        const nextName = input.value.trim();
        const newPicture = picture.getPendingPicture();
        const renamed = !creating && nextName !== name;
        const wasCreating = creating;

        if (!creating && !renamed && newPicture === null) {
            closeEditor();
            return;
        }

        const payload = creating
            ? {
                name: nextName,
                formatIds: enrollment.getSelectedFormatIds()
            }
            : {
                oldName: name,
                ...(renamed ? { name: nextName } : {})
            };

        if (newPicture !== null) {
            payload.picture = newPicture;
        }

        const saved = await save(
            creating ? "register-player" : "edit-player",
            payload,
            creating
                ? "Player registered."
                : "Player changes applied."
        );

        if (!saved) {
            return;
        }

        closeEditor();

        if (wasCreating || renamed) {
            onSavedName(nextName);
        }

        if (renamed) {
            resetMatches();
        }
    });

    async function removePlayer(mode) {
        if (creating || isBusy() || !name ||
            !confirmRemoval(name, mode)) {
            return;
        }

        const saved = await save(
            "delete-player",
            { name, mode },
            mode === "wipe"
                ? "Player wiped."
                : "Player anonymized."
        );

        if (saved) {
            closeEditor();
            resetMatches();
        }
    }

    anonymize.addEventListener("click", () => {
        if (!anonymize.disabled) {
            removePlayer("anonymize");
        }
    });

    wipe.addEventListener("click", () => {
        if (!wipe.disabled) {
            removePlayer("wipe");
        }
    });

    cancel.addEventListener("click", closeEditor);

    dialog.addEventListener("cancel", event => {
        if (isBusy()) {
            event.preventDefault();
        }
    });

    dialog.addEventListener("close", () => {
        if (!dialog.open) {
            resetEditor();
        }
    });

    document.body.appendChild(dialog);

    return {
        open: player => openEditor(player, false),
        openNew: () => openEditor("", true),
        close: closeEditor,
        refresh,

        setMessage(text) {
            if (dialog.open) {
                message.textContent = text;
            }
        }
    };
}