export function createPlayerEnrollment({
    getName,
    isCreating,
    isBusy,
    save
}) {
    const selectedFormats = new Set();

    const section = document.createElement("section");
    section.className = "player-enrollment admin-section";

    const heading = document.createElement("h3");
    heading.textContent = "Format Enrollment";

    const list = document.createElement("div");
    list.className = "enrollment-list";

    section.append(heading, list);

    function refresh() {
        const name = getName();
        const creating = isCreating();

        list.replaceChildren();

        if (!creating && !name) {
            return;
        }

        for (const format of getAllFormats()) {
            const standard = format.id === "standard";

            const enrolled = creating
                ? standard || selectedFormats.has(format.id)
                : format.players.includes(name);

            const hasHistory = !creating &&
                format.tournaments.some(entry =>
                    entry.matches.some(match =>
                        isRegisteredMatchParticipant(match, name)
                    )
                );

            const row = document.createElement("div");
            row.className = "enrollment-row ui-box";

            const label = document.createElement("span");
            label.textContent = format.name;

            const button = document.createElement("button");
            button.type = "button";

            if (creating) {
                button.textContent = enrolled
                    ? "Enrolled"
                    : "Enroll";

                button.classList.toggle(
                    "admin-button", enrolled
                );

                button.setAttribute(
                    "aria-pressed", String(enrolled)
                );

            } else {
                button.textContent = enrolled
                    ? standard || hasHistory
                        ? "Enrolled"
                        : "Remove"
                    : "Enroll";
            }

            button.disabled =
                isBusy() ||
                standard ||
                (!creating && isDeletedPlayer(name)) ||
                (enrolled && hasHistory);

            if (standard) {
                button.title = "Standard enrollment is permanent";

            } else if (hasHistory) {
                button.title = "Player has competitive history";

            } else {
                button.title = enrolled
                    ? "Remove enrollment"
                    : "Enroll player";
            }

            button.setAttribute(
                "aria-label",
                `${button.textContent}: ${format.name}`
            );

            button.addEventListener("click", async () => {
                if (button.disabled || isBusy()) {
                    return;
                }

                if (creating) {
                    if (selectedFormats.has(format.id)) {
                        selectedFormats.delete(format.id);
                    } else {
                        selectedFormats.add(format.id);
                    }

                    refresh();
                    return;
                }

                await save(
                    "change-format-membership",
                    {
                        name,
                        targetFormatId: format.id,
                        action: enrolled ? "leave" : "join"
                    },
                    enrolled
                        ? `Removed from ${format.name}.`
                        : `Enrolled in ${format.name}.`
                );

                refresh();
            });

            row.append(label, button);
            list.appendChild(row);
        }
    }

    return {
        element: section,
        refresh,

        getSelectedFormatIds() {
            return [...selectedFormats];
        },

        reset() {
            selectedFormats.clear();
            refresh();
        }
    };
}