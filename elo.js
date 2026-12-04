
const STARTING_ELO = 1000;
const K_FACTOR = 32;

function calculateElo(ratingA, ratingB, result) {
    const expectedA = 1 / (
        1 + 10 ** ((ratingB - ratingA) / 400)
    );

    const change = Math.round(
        K_FACTOR * (result - expectedA)
    );

    return {
        ratingA: ratingA + change,
        ratingB: ratingB - change,
        change: change
    };
}
