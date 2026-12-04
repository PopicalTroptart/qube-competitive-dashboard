
const PICTURE_SIZE = 256;
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/webp"
]);

async function resizePicture(file) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        throw new Error("Choose a PNG, JPEG or WebP image.");
    }

    if (file.size > MAX_UPLOAD_SIZE) {
        throw new Error("Image must be smaller than 10 MB.");
    }

    const url = URL.createObjectURL(file);

    try {
        const image = new Image();
        image.src = url;

        await image.decode();

        const width = image.naturalWidth;
        const height = image.naturalHeight;

        if (!width || !height) {
            throw new Error("Invalid image dimensions.");
        }

        const cropSize = Math.min(width, height);
        const cropX = (width - cropSize) / 2;
        const cropY = (height - cropSize) / 2;

        const canvas = document.createElement("canvas");

        canvas.width = PICTURE_SIZE;
        canvas.height = PICTURE_SIZE;

        const context = canvas.getContext("2d");

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";

        context.drawImage(
            image,
            cropX, cropY,
            cropSize, cropSize,
            0, 0,
            PICTURE_SIZE, PICTURE_SIZE
        );

        return canvas.toDataURL("image/png");

    } finally {
        URL.revokeObjectURL(url);
    }
}

export function createPictureEditor({
    getName,
    getPreviewName,
    isCreating,
    isUnlocked,
    isBusy,
    onChange = () => {}
}) {
    let pendingPicture = null;
    let processing = false;
    let selectionVersion = 0;

    const section = document.createElement("section");
    section.className = "picture-editor";

    const preview = document.createElement("div");
    preview.className = "picture-editor-preview";

    const fileInput = document.createElement("input");

    fileInput.type = "file";
    fileInput.accept = "image/png,image/jpeg,image/webp";
    fileInput.hidden = true;

    const choose = document.createElement("button");

    choose.type = "button";
    choose.textContent = "Choose Image";

    const controls = document.createElement("div");
    controls.className = "controls";

    const fields = document.createElement("div");
    fields.className = "ui-stack ui-grow";

    const imageControls = document.createElement("div");
    imageControls.className = "controls";

    imageControls.appendChild(choose);
    fields.appendChild(imageControls);
    controls.appendChild(fields);

    const message = document.createElement("p");
    message.setAttribute("role", "status");

    function canChoosePicture() {
        return isUnlocked() &&
            (isCreating() ||
             Boolean(getName() && !isDeletedPlayer(getName())));
    }

    function refresh() {
        const name = getName();
        const creating = isCreating();

        preview.replaceChildren();

        if (isUnlocked() && (name || creating)) {
            const previewName =
                getPreviewName().trim() || name || "?";

            const currentPicture = creating
                ? null
                : getPlayerPicture(name);

            preview.appendChild(
                createPlayerAvatar(
                    { name: previewName },
                    "picture-editor-avatar",
                    pendingPicture ?? currentPicture
                )
            );
        }

        const disabled =
            !canChoosePicture() || isBusy() || processing;

        choose.disabled = disabled;
        fileInput.disabled = disabled;
    }

    function reset() {
        selectionVersion++;

        pendingPicture = null;
        processing = false;

        fileInput.value = "";
        message.textContent = "";

        refresh();
    }

    choose.addEventListener("click", () => {
        if (!choose.disabled) {
            fileInput.click();
        }
    });

    fileInput.addEventListener("change", async () => {
        const file = fileInput.files[0];

        if (!file || !canChoosePicture() || isBusy()) {
            return;
        }

        const version = ++selectionVersion;

        processing = true;
        message.textContent = "Preparing image...";

        refresh();
        onChange();

        try {
            const picture = await resizePicture(file);

            if (version !== selectionVersion) {
                return;
            }

            pendingPicture = picture;
            message.textContent = "";

        } catch (error) {
            if (version === selectionVersion) {
                message.textContent = error.message;
            }

        } finally {
            if (version === selectionVersion) {
                processing = false;
                fileInput.value = "";

                refresh();
                onChange();
            }
        }
    });

    section.append(
        preview,
        fileInput,
        controls,
        message
    );

    refresh();

    return {
        element: section,
        fields,
        refresh,
        reset,

        getPendingPicture() {
            return pendingPicture;
        },

        isProcessing() {
            return processing;
        }
    };
}
