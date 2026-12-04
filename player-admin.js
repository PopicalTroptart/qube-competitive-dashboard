
import { createPlayerEditor } from "./player-editor.js";

export function createPlayerAdmin({
    isUnlocked,
    isBusy,
    save
}) {
    const section = document.createElement("section");
    section.className = "player-admin-tab";

    section.innerHTML = `
        <section class="admin-section">
            <h3>Manage Player</h3>

            <div class="controls admin-manage-controls">
                <select id="manage-player-select"
                        aria-label="Select player to manage">
                    <option value="">Select Player</option>
                </select>

                <button type="button" class="open-player-editor">
                    Manage
                </button>
            </div>
        </section>

        <button type="button" class="register-player-button">
            Register Player
        </button>
    `;

    const select = section.querySelector("select");

    const manage =
        section.querySelector(".open-player-editor");

    const register =
        section.querySelector(".register-player-button");

    const editor = createPlayerEditor({
        isUnlocked,
        isBusy,
        save,

        onSavedName(name) {
            refresh();
            select.value = name;
            refreshButtons();
        }
    });

    function refreshButtons() {
        const disabled = !isUnlocked() || isBusy();

        select.disabled = disabled;
        manage.disabled = disabled || !select.value;
        register.disabled = disabled;
    }

    function refresh() {
        const previous = select.value;
        const names = getAllPlayerNames();

        select.replaceChildren();
        select.add(new Option("Select Player", ""));

        for (const name of names) {
            const label = isDeletedPlayer(name)
                ? `${name} (Anonymized)`
                : name;

            select.add(new Option(label, name));
        }

        select.value = names.includes(previous)
            ? previous
            : "";

        refreshButtons();
        editor.refresh();
    }

    select.addEventListener("change", refreshButtons);

    manage.addEventListener("click", () => {
        if (!manage.disabled) {
            editor.open(select.value);
        }
    });

    register.addEventListener("click", () => {
        if (!register.disabled) {
            editor.openNew();
        }
    });

    return {
        element: section,
        refresh,

        reset() {
            editor.close();
            select.value = "";
            refresh();
        },

        setMessage(text) {
            editor.setMessage(text);
        }
    };
}
