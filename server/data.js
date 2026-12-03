// Contenu PROVISOIRE : à remplacer par les vraies œuvres du musée.
// Les entrées `imagine: true` sont des inventions du futur (2026 → 2046).

export const salles = [
  { id: 'horizon', nom: 'Salle Horizon', theme: 'Climat et énergie', annees: '2015 – 2044', oeuvres: 14,
    description: 'Des mangroves replantées par des machines aux villes qui produisent plus d’énergie qu’elles n’en consomment.' },
  { id: 'pulse', nom: 'Salle Pulse', theme: 'Santé et médecine', annees: '2012 – 2040', oeuvres: 11,
    description: 'Les ciseaux moléculaires, les traitements sur mesure et la fin de quelques maladies que l’on croyait installées.' },
  { id: 'agora', nom: 'Salle Agora', theme: 'Société et démocratie', annees: '2018 – 2046', oeuvres: 9,
    description: 'Quand les quartiers prennent la parole et que les décisions se font à hauteur d’habitant.' },
  { id: 'sillage', nom: 'Salle Sillage', theme: 'Mobilité et espace', annees: '2019 – 2045', oeuvres: 12,
    description: 'Du premier portrait d’un trou noir aux câbles qui montent vers l’orbite.' },
  { id: 'cortex', nom: 'Salle Cortex', theme: 'Numérique et intelligences', annees: '2006 – 2046', oeuvres: 10,
    description: 'Vingt ans pour apprendre aux machines à nous aider sans nous remplacer.' },
  { id: 'lepine', nom: 'Salle Lépine', theme: 'Inventions improbables', annees: '2006 – 2046', oeuvres: 17,
    description: 'Les idées de savants un peu fous, d’inventeurs du dimanche et de hasards heureux.' }
];

export const frise = [
  { id: 'crispr', annee: 2012, imagine: false, salle: 'Salle Pulse', titre: 'Les ciseaux moléculaires',
    texte: 'Deux équipes montrent qu’on peut programmer une protéine pour couper l’ADN à l’endroit voulu. La biologie change d’outil.' },
  { id: 'paris', annee: 2015, imagine: false, salle: 'Salle Horizon', titre: 'L’Accord de Paris',
    texte: 'Presque tous les pays du monde s’engagent à limiter le réchauffement. Un texte imparfait, mais un cadre commun.' },
  { id: 'trou-noir', annee: 2019, imagine: false, salle: 'Salle Sillage', titre: 'Le premier portrait d’un trou noir',
    texte: 'Des radiotélescopes répartis sur la planète fabriquent l’image de l’ombre d’un trou noir. Des centaines de chercheurs, un seul cliché.' },
  { id: 'mangrove', annee: 2029, imagine: true, salle: 'Salle Horizon', titre: 'La Mangrove-Machine',
    texte: 'Des drones plantent et surveillent des mangroves le long des côtes. Les littoraux retrouvent leur première défense contre les tempêtes.' },
  { id: 'remede', annee: 2033, imagine: true, salle: 'Salle Pulse', titre: 'Le remède sur mesure',
    texte: 'Un premier traitement conçu à partir de la biologie d’un seul patient est remboursé comme un médicament ordinaire.' },
  { id: 'parlement', annee: 2037, imagine: true, salle: 'Salle Agora', titre: 'Le Parlement des quartiers',
    texte: 'Chaque quartier décide d’une partie de son budget grâce à une plateforme ouverte, simple et accessible à tous.' },
  { id: 'cable', annee: 2041, imagine: true, salle: 'Salle Sillage', titre: 'Le Câble de Quito',
    texte: 'Premier ascenseur spatial à échelle réduite : une cabine, un câble, et l’espace à portée d’une journée de voyage.' },
  { id: 'reparer', annee: 2046, imagine: true, salle: 'Salle Lépine', titre: 'Le droit de réparer, pour de bon',
    texte: 'Tout objet vendu doit pouvoir être ouvert, réparé et réutilisé. Les inventeurs du dimanche deviennent une industrie.' }
];

export const cartes = [
  { id: 'mangrove', nom: 'La Mangrove-Machine', auteur: 'Collectif Palétuvier, 2029', enseigne: 'deco', symbole: '♣',
    rarete: 'commune', numero: '012/350', glyphe: '❦', teinte: ['#1f6b4f', '#0a2a22'] },
  { id: 'cable', nom: 'Le Câble de Quito', auteur: 'Agence Orbitale, 2041', enseigne: 'sculpture', symbole: '♥',
    rarete: 'rare', numero: '087/350', glyphe: '✦', teinte: ['#4a5d8f', '#14182e'] },
  { id: 'trou-noir', nom: 'Portrait d’un trou noir', auteur: 'Collaboration EHT, 2019', enseigne: 'photo', symbole: '♦',
    rarete: 'legendaire', numero: '001/350', glyphe: '◉', teinte: ['#b4561e', '#0a0a0f'] }
];
