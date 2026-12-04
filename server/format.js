export const RARETES = { 1: 'commune', 2: 'rare', 3: 'epique', 4: 'legendaire' };

export const SELECT_CARTE = `
    SELECT c.*, i.nom AS nom_invention, i.description, i.annee, i.image, t.nom AS thematique
    FROM carte c
    JOIN invention i ON i.id = c.id_invention
    LEFT JOIN thematique t ON t.id = i.id_thematique`;

export function formatCarte(r) {
    return {
        ...r,
        nom: r.nom ?? r.nom_invention,
        rarete: RARETES[r.rarete] ?? r.rarete,
        inventionId: r.id_invention,
    };
}