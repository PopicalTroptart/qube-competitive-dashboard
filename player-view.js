const playerProfileDialog =
    document.getElementById("player-profile");

const playerProfileContent =
    document.getElementById("profile-content");

let profileSnapshot = {
    standings: [],
    records: null,
    preview: false
};

function setProfileStandings(standings, records, preview) {
    profileSnapshot = {
        standings,
        records,
        preview
    };
}

function getPlayerPicture(name) {
    if (!officialData || isDeletedPlayer(name)) {
        return null;
    }

    const pictures = officialData.playerPictures || {};

    if (!Object.prototype.hasOwnProperty.call(pictures, name)) {
        return null;
    }

    const picture = pictures[name];

    return typeof picture === "string" &&
        picture.startsWith("data:image/png;base64,")
            ? picture
            : null;
}

function getPlayerInitials(name) {
    return name.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => Array.from(word)[0] || "")
        .join("")
        .toUpperCase() || "?";
}

function createPlayerAvatar(
    player,
    className = "profile-avatar",
    pictureOverride = undefined
) {
    const avatar = document.createElement("div");

    avatar.className = `player-avatar ${className}`;
    avatar.setAttribute("aria-hidden", "true");

    const initials = getPlayerInitials(player.name);

    const picture = pictureOverride !== undefined
        ? pictureOverride
        : player.temporary
            ? null
            : getPlayerPicture(player.name);

    if (!picture) {
        avatar.textContent = initials;
        return avatar;
    }

    const image = document.createElement("img");

    image.alt = "";
    image.decoding = "async";
    image.draggable = false;

    image.addEventListener("error", () => {
        avatar.textContent = initials;
    }, { once: true });

    image.src = picture;

    avatar.appendChild(image);

    return avatar;
}

function createPlayerBadges(player, records) {
    const container = document.createElement("span");
    container.className = "player-badges";

    const badges = getPlayerBadges(player, records);

    for (const badge of badges) {
        const wrapper = document.createElement("span");
        wrapper.className = "player-badge-wrapper";

        const icon = document.createElement("span");

        icon.className = "player-badge ui-icon-label";
        icon.title = badge.description;

        icon.setAttribute("role", "img");
        icon.setAttribute("aria-label", badge.description);

        const emoji = document.createElement("span");

        emoji.className = "ui-emoji";
        emoji.textContent = badge.emoji;
        emoji.setAttribute("aria-hidden", "true");

        icon.appendChild(emoji);
        wrapper.appendChild(icon);
        container.appendChild(wrapper);
    }

    return container;
}

async function openPlayerProfile(
    player, rank, records, preview
) {
    if (playerProfileDialog.open) {
        return;
    }

    try {
        const workspace = await import(
            "./profile-workspace.js"
        );

        if (!playerProfileDialog.open) {
            workspace.openProfileWorkspace(
                player.name,
                profileSnapshot
            );
        }

    } catch (error) {
        console.error(error);

        playerProfileDialog.classList.remove(
            "profile-fullscreen"
        );

        playerProfileContent.textContent =
            "Could not open the player profile. " +
            "Check that the profile files have loaded. " +
            error.message;

        if (!playerProfileDialog.open) {
            playerProfileDialog.showModal();
        }
    }
}