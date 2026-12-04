
export function createFormatEditor({
    isUnlocked,
    isBusy,
    save
}) {
    const section = document.createElement("section");
    section.className = "format-admin admin-section";

    section.innerHTML = `
        <h3>Manage Formats</h3>

        <select aria-label="Select format to manage"></select>

        <div class="controls">
            <button type="button" class="add-format-button">
                Add Format
            </button>

            <button type="button" class="remove-format-button">
                Remove Format
            </button>
        </div>
    `;

    const select = section.querySelector("select");
    const add = section.querySelector(".add-format-button");
    const remove = section.querySelector(".remove-format-button");

    const dialog = document.createElement("dialog");
    dialog.className = "format-name-dialog";

    dialog.innerHTML = `
        <h2 id="new-format-title">Add Format</h2>

        <form class="new-format-form">
            <input type="text"
                   placeholder="Format Name"
                   aria-label="New format name"
                   required>

            <div class="controls">
                <button type="submit">Add Format</button>

                <button type="button" class="secondary-button">
                    Cancel
                </button>
            </div>

            <p role="status"></p>
        </form>
    `;

    dialog.setAttribute("aria-labelledby", "new-format-title");

    const form = dialog.querySelector("form");
    const input = form.querySelector("input");
    const submit = form.querySelector('[type="submit"]');
    const cancel = form.querySelector('[type="button"]');
    const message = form.querySelector('[role="status"]');

    function refreshButtons() {
        const disabled = !isUnlocked() || isBusy();

        select.disabled = disabled;
        add.disabled = disabled;

        remove.disabled =
            disabled ||
            !select.value ||
            select.value === "standard";

        remove.title = select.value === "standard"
            ? "Standard cannot be removed"
            : "Remove selected format";

        input.disabled = disabled;
        submit.disabled = disabled || !input.value.trim();
        cancel.disabled = isBusy();
    }

    function refresh() {
        const previous = select.value;
        const formats = getAllFormats();

        select.replaceChildren();

        for (const format of formats) {
            select.add(new Option(format.name, format.id));
        }

        if (formats.some(format => format.id === previous)) {
            select.value = previous;
        } else {
            select.value = getActiveFormatId();
        }

        refreshButtons();
    }

    add.addEventListener("click", () => {
        if (add.disabled) {
            return;
        }

        form.reset();
        message.textContent = "";

        dialog.showModal();
        refreshButtons();
        input.focus();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (submit.disabled) {
            return;
        }

        const existing = new Set(
            getAllFormats().map(format => format.id)
        );

        const saved = await save(
            "create-format",
            { name: input.value.trim() },
            "Format created."
        );

        if (saved) {
            dialog.close();

            refresh();

            const created = getAllFormats().find(
                format => !existing.has(format.id)
            );

            if (created) {
                select.value = created.id;
            }

            refreshButtons();
        }
    });

    remove.addEventListener("click", async () => {
        if (remove.disabled) {
            return;
        }

        const format = getAllFormats().find(
            item => item.id === select.value
        );

        if (!format || format.id === "standard") {
            return;
        }

        const matches = format.tournaments.reduce(
            (total, entry) => total + entry.matches.length,
            0
        );

        const wasActive =
            getActiveFormatId() === format.id;

        const activeWarning = wasActive
            ? "\n\nThe dashboard will return to Standard " +
              "and your calculator draft will be cleared."
            : "";

        if (!confirm(
            `Remove "${format.name}" permanently?\n\n` +
            `Player enrollments: ${format.players.length}\n` +
            `Matches to delete: ${matches}\n\n` +
            "Player accounts and other formats will be preserved." +
            activeWarning +
            "\n\nAn automatic backup will be created."
        )) {
            return;
        }

        const saved = await save(
            "delete-format",
            { targetFormatId: format.id },
            "Format removed."
        );

        if (saved && wasActive) {
            resetCalculator();

            document.getElementById(
                "clear-history-filters"
            )?.click();
        }

        refresh();
    });

    select.addEventListener("change", refreshButtons);
    input.addEventListener("input", refreshButtons);

    cancel.addEventListener("click", () => {
        if (!isBusy()) {
            dialog.close();
        }
    });

    dialog.addEventListener("cancel", event => {
        if (isBusy()) {
            event.preventDefault();
        }
    });

    document.body.appendChild(dialog);

    return {
        element: section,
        refresh,

        reset() {
            if (dialog.open) {
                dialog.close();
            }

            form.reset();
            message.textContent = "";
            refresh();
        },

        setMessage(text) {
            if (dialog.open) {
                message.textContent = text;
            }
        }
    };
}
