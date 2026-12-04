
export const STANDARD_FORMAT_ID = "standard";

export function normalizeFormatData(data) {
    if (Array.isArray(data.formats)) {
        return data;
    }

    const {
        tournaments = [],
        ...sharedData
    } = data;

    return {
        ...sharedData,

        formats: [
            {
                id: STANDARD_FORMAT_ID,
                name: "Standard",
                players: [...data.players],
                tournaments
            },
            {
                id: "reserve-ab",
                name: "Reserve AB",
                players: [],
                tournaments: []
            },
            {
                id: "otherworlds",
                name: "Otherworlds",
                players: [],
                tournaments: []
            }
        ]
    };
}

export function findFormat(data, formatId) {
    return data.formats.find(
        entry => entry.id === formatId
    );
}

export function createFormatView(data, formatId) {
    const entry = findFormat(data, formatId);

    if (!entry) {
        throw new Error("Competitive format not found.");
    }

    return {
        revision: data.revision,

        formatId: entry.id,
        formatName: entry.name,

        players: entry.players,
        tournaments: entry.tournaments,

        deletedPlayers: data.deletedPlayers || [],
        playerPictures: data.playerPictures || {}
    };
}
