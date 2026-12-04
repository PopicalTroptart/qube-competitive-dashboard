
export function createFormatSelector(onChange) {
    const element = document.createElement("label");

    element.id = "format-selector";
    element.className = "format-selector";

    const label = document.createElement("span");
    label.textContent = "Format";

    const select = document.createElement("select");

    select.id = "competitive-format";

    select.setAttribute(
        "aria-label", "Competitive format"
    );

    select.addEventListener("change", () => {
        onChange(select.value);
    });

    element.append(label, select);

    function refresh(formats, activeId, disabled) {
        const previousOptions = JSON.stringify(
            Array.from(select.options, option => [
                option.value,
                option.textContent
            ])
        );

        const nextOptions = JSON.stringify(
            formats.map(entry => [
                entry.id,
                entry.name
            ])
        );

        if (previousOptions !== nextOptions) {
            select.replaceChildren();

            for (const entry of formats) {
                select.add(
                    new Option(entry.name, entry.id)
                );
            }
        }

        select.value = activeId;

        select.disabled =
            disabled || formats.length === 0;

        element.title = disabled
            ? "Close administrator management before switching formats."
            : "Switch competitive format";
    }

    return {
        element,
        refresh
    };
}
