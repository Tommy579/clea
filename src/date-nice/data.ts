import type { DialogueScript, Poi, TimePhase } from "./types";

/* ------------------------------------------------------------------ */
/*  Points d'interet                                                   */
/* ------------------------------------------------------------------ */

export const POIS: Poi[] = [
  /* --- Objectifs principaux ---------------------------------------- */
  {
    id: "quai-lunel",
    name: "Quai Lunel",
    district: "Port Lympia",
    x: 322,
    z: 235,
    radius: 20,
    kind: "principal",
    activity: "port",
    description:
      "Le quai des pointus et des pêcheurs. L'odeur du sel, le clapotis contre les coques bleues.",
    hint: "Retrouve Cléa sur le quai, face aux pointus.",
  },
  {
    id: "place-du-pin",
    name: "Place du Pin",
    district: "Quartier du Pin",
    x: 250,
    z: -20,
    radius: 24,
    kind: "principal",
    activity: "cafe",
    description:
      "Les terrasses du Pin, les guirlandes entre les platanes, le brouhaha des fins d'après-midi.",
    hint: "Un café place du Pin, Rue Bonaparte juste à côté.",
  },
  {
    id: "belvedere-chateau",
    name: "Belvédère du Château",
    district: "Colline du Château",
    x: 215,
    z: 185,
    radius: 22,
    kind: "principal",
    activity: "belvedere",
    description:
      "Panorama à 90 mètres : la Baie des Anges d'un côté, le port de l'autre, la ville en damier.",
    hint: "Monte au belvédère : la vue vaut l'effort.",
  },
  {
    id: "cascade-chateau",
    name: "Cascade du Château",
    district: "Parc du Château",
    x: 280,
    z: 220,
    radius: 12,
    kind: "principal",
    activity: "belvedere",
    description:
      "L'eau tombe en rideau sur la falaise artificielle, dans une fraîcheur de buis et de figuiers.",
    hint: "La cascade, derrière les escaliers Lesage.",
  },
  {
    id: "rauba-capeu",
    name: "Rauba-Capèu",
    district: "Quai des États-Unis",
    x: 150,
    z: 305,
    radius: 24,
    kind: "principal",
    activity: "monument",
    description:
      "« Rauba-capèu » : celui qui a perdu son chapeau. Le #ILoveNice face à la mer, les galets tièdes.",
    hint: "Le #ILoveNice, là où la ville tombe dans la mer.",
  },
  {
    id: "cours-saleya",
    name: "Cours Saleya",
    district: "Vieux-Nice",
    x: -20,
    z: 240,
    radius: 14,
    kind: "principal",
    activity: "marche",
    description:
      "Le marché aux fleurs : socca fumante, pan bagnat, olives, et les étals de lavande.",
    hint: "Traverse le marché aux fleurs du Cours Saleya.",
  },
  {
    id: "place-rossetti",
    name: "Place Rossetti",
    district: "Vieux-Nice",
    x: 60,
    z: 150,
    radius: 20,
    kind: "principal",
    activity: "eglise",
    description:
      "La cathédrale Sainte-Réparate, baroque ocre et clocher vert-de-gris. Les ruelles se resserrent.",
    hint: "Place Rossetti, devant Sainte-Réparate.",
  },
  {
    id: "place-massena",
    name: "Place Masséna",
    district: "Centre",
    x: -280,
    z: 40,
    radius: 30,
    kind: "principal",
    activity: "fontaine",
    description:
      "Le damier noir et blanc, la fontaine du Soleil, les façades rouges et les sept statues assises.",
    hint: "Place Masséna et son damier, à la nuit tombante.",
  },
  {
    id: "place-garibaldi",
    name: "Place Garibaldi",
    district: "Garibaldi",
    x: 330,
    z: -80,
    radius: 26,
    kind: "principal",
    activity: "tram",
    description:
      "Les arcades jaunes, la statue de Garibaldi, le tram qui grince entre les façades ocre.",
    hint: "Place Garibaldi, sous les arcades.",
  },
  {
    id: "promenade-anglais",
    name: "Promenade des Anglais",
    district: "Baie des Anges",
    x: -320,
    z: 305,
    radius: 30,
    kind: "principal",
    activity: "plage",
    description:
      "Les chaises bleues, les pergolas, les palmiers penchés sur les galets. Le vent du large.",
    hint: "Les chaises bleues de la Promenade.",
  },

  /* --- Points secondaires ------------------------------------------ */
  {
    id: "notre-dame-du-port",
    name: "Notre-Dame-du-Port",
    district: "Port Lympia",
    x: 470,
    z: 60,
    radius: 18,
    kind: "secondaire",
    activity: "eglise",
    description:
      "L'église néo-classique qui veille sur le port, ses deux clochers pâles au-dessus des toits.",
    hint: "L'église blanche au-dessus du port.",
  },
  {
    id: "grue-historique",
    name: "Grue historique",
    district: "Port Lympia",
    x: 578,
    z: 290,
    radius: 16,
    kind: "secondaire",
    activity: "port",
    description:
      "La vieille grue à vapeur, rouille et graisse, témoin des chantiers d'autrefois.",
    hint: "La grue rouillée, bout du Quai de la Douane.",
  },
  {
    id: "ferry-corse",
    name: "Ferry de Corse",
    district: "Port Lympia",
    x: 500,
    z: 122,
    radius: 20,
    kind: "secondaire",
    activity: "port",
    description:
      "Le grand ferry blanc amarré, prêt pour Ajaccio. Les haubans claquent dans le vent.",
    hint: "Le ferry blanc, visible depuis le quai des Deux Emmanuel.",
  },
  {
    id: "quai-douane",
    name: "Quai de la Douane",
    district: "Port Lympia",
    x: 585,
    z: 235,
    radius: 18,
    kind: "secondaire",
    activity: "port",
    description: "Les façades ocre à volets verts, les yachts alignés, l'eau qui clapote.",
    hint: "Le long du Quai de la Douane.",
  },
  {
    id: "quai-deux-emmanuel",
    name: "Quai des Deux Emmanuel",
    district: "Port Lympia",
    x: 435,
    z: 125,
    radius: 18,
    kind: "secondaire",
    activity: "port",
    description: "Le fond du bassin, les barques de pêche et les cordages qui sèchent.",
    hint: "Au fond du port, Quai des Deux Emmanuel.",
  },
  {
    id: "tour-bellanda",
    name: "Tour Bellanda",
    district: "Colline du Château",
    x: 262,
    z: 262,
    radius: 11,
    kind: "secondaire",
    activity: "monument",
    description:
      "La tour ronde du XIXe, posée sur l'éperon rocheux, face au large.",
    hint: "La tour ronde au-dessus de Rauba-Capèu.",
  },
  {
    id: "escaliers-lesage",
    name: "Escaliers Lesage",
    district: "Colline du Château",
    x: 240,
    z: 276,
    radius: 9,
    kind: "secondaire",
    activity: "belvedere",
    description: "Les marches de pierre qui grimpent entre les murs de soutènement.",
    hint: "Les escaliers qui montent vers le parc.",
  },
  {
    id: "coulee-verte",
    name: "Coulée Verte",
    district: "Promenade du Paillon",
    x: -180,
    z: -100,
    radius: 26,
    kind: "secondaire",
    activity: "fontaine",
    description:
      "Le jardin linéaire, ses pelouses, ses jets d'eau et le miroir d'eau qui reflète le ciel.",
    hint: "La Coulée Verte, entre Masséna et Garibaldi.",
  },
  {
    id: "miroir-eau",
    name: "Miroir d'eau",
    district: "Promenade du Paillon",
    x: -200,
    z: -40,
    radius: 18,
    kind: "secondaire",
    activity: "fontaine",
    description: "Quelques centimètres d'eau sur du granit noir : le ciel à l'envers.",
    hint: "Le miroir d'eau du Paillon.",
  },
  {
    id: "antiquaires",
    name: "Puces & Antiquaires",
    district: "Garibaldi",
    x: 390,
    z: -60,
    radius: 20,
    kind: "secondaire",
    activity: "antiquaires",
    description:
      "Les vitrines d'antiquaires, les bronzes, les affiches jaunies, les vinyles qui grésillent.",
    hint: "Les antiquaires, derrière Garibaldi.",
  },
  {
    id: "plage-galets",
    name: "Plage de galets",
    district: "Baie des Anges",
    x: -150,
    z: 314,
    radius: 22,
    kind: "secondaire",
    activity: "plage",
    description: "Les galets gris, l'eau claire, les parasols qui claquent.",
    hint: "Descends sur les galets.",
  },
  {
    id: "chaises-bleues",
    name: "Chaises bleues",
    district: "Promenade des Anglais",
    x: -260,
    z: 315,
    radius: 16,
    kind: "secondaire",
    activity: "plage",
    description: "Les iconiques chaises bleues, tournées vers le large.",
    hint: "Assieds-toi sur une chaise bleue.",
  },
  {
    id: "fenocchio",
    name: "Glacier Fenocchio",
    district: "Vieux-Nice",
    x: 30,
    z: 200,
    radius: 14,
    kind: "secondaire",
    activity: "glace",
    description: "Quatre-vingt-dix parfums : tomate-basilic, lavande, olive noire…",
    hint: "Une glace chez Fenocchio.",
  },
  {
    id: "socca-saleya",
    name: "Socca du Saleya",
    district: "Vieux-Nice",
    x: -10,
    z: 250,
    radius: 14,
    kind: "secondaire",
    activity: "marche",
    description: "La socca brûlante, poivrée, découpée au couteau dans la plaque de cuivre.",
    hint: "Une part de socca, tant qu'elle est chaude.",
  },
  {
    id: "tram-garibaldi",
    name: "Tramway L1 / L2",
    district: "Garibaldi",
    x: 330,
    z: -110,
    radius: 16,
    kind: "secondaire",
    activity: "tram",
    description: "La rame argentée qui glisse le long des arcades, sans un bruit.",
    hint: "Regarde passer le tram.",
  },
  {
    id: "port-yachts",
    name: "Yachts du bassin",
    district: "Port Lympia",
    x: 340,
    z: 272,
    radius: 18,
    kind: "secondaire",
    activity: "port",
    description: "Les yachts blancs, les passerelles, les mâts qui tintent.",
    hint: "Les yachts au milieu du bassin.",
  },
  {
    id: "pointus-nicois",
    name: "Pointus niçois",
    district: "Port Lympia",
    x: 335,
    z: 300,
    radius: 16,
    kind: "secondaire",
    activity: "port",
    description: "Les barques à coque bleue, rouge et jaune, ventre rond, proue haute.",
    hint: "Les pointus colorés, côté Quai Lunel.",
  },
  {
    id: "rue-bonaparte",
    name: "Rue Bonaparte",
    district: "Quartier du Pin",
    x: 230,
    z: 40,
    radius: 18,
    kind: "secondaire",
    activity: "cafe",
    description: "La rue des bars, des vélos, des affiches de concert et des odeurs de pizza.",
    hint: "Remonte la Rue Bonaparte.",
  },

  /* --- Lieux d'interaction libre (fleuriste, photographe, etc.) ---- */
  {
    id: "fleuriste-saleya",
    name: "Fleuriste du Saleya",
    district: "Vieux-Nice",
    x: -40,
    z: 232,
    radius: 14,
    kind: "secondaire",
    activity: "marche",
    description:
      "Des seaux de jasmins, de roses de mai, de lavande en bottes. La marchande te jauge d'un œil expert.",
    hint: "Offre une fleur à Cléa.",
  },
  {
    id: "photographe-rue",
    name: "Photographe de rue",
    district: "Vieux-Nice",
    x: 20,
    z: 175,
    radius: 14,
    kind: "secondaire",
    activity: "monument",
    description:
      "Un vieux Leica en bandoulière, un polaroid dans la poche. « Une photo ? C'est pour la vie, vous savez. »",
    hint: "Prends une photo polaroid.",
  },
  {
    id: "musicien-rue",
    name: "Musicien de rue",
    district: "Quartier du Pin",
    x: 268,
    z: 10,
    radius: 14,
    kind: "secondaire",
    activity: "cafe",
    description:
      "Un guitariste assis sur un cageot, étui ouvert, qui reprend des airs que tout le monde connaît sans savoir d'où.",
    hint: "Écoute le musicien.",
  },
  {
    id: "jumelles-port",
    name: "Jumelles d'observation",
    district: "Port Lympia",
    x: 340,
    z: 170,
    radius: 12,
    kind: "secondaire",
    activity: "port",
    description:
      "Des jumelles sur pied, face au large. Un euro dans la fente, et la mer s'approche de dix mètres.",
    hint: "Regarde au loin avec les jumelles.",
  },
  {
    id: "banc-panoramique",
    name: "Banc panoramique",
    district: "Colline du Château",
    x: 240,
    z: 215,
    radius: 14,
    kind: "secondaire",
    activity: "belvedere",
    description:
      "Un banc de bois usé, tourné vers la baie. Les lattes gardent la chaleur du soleil de l'après-midi.",
    hint: "Assieds-toi sur le banc panoramique.",
  },
  {
    id: "vendeur-souvenirs",
    name: "Vendeur de souvenirs",
    district: "Vieux-Nice",
    x: 5,
    z: 215,
    radius: 14,
    kind: "secondaire",
    activity: "marche",
    description:
      "Cartes postales, magnets, savons de Marseille et petits pointus en bois peint. Le tout sur une nappe à carreaux.",
    hint: "Chine un souvenir.",
  },
  {
    id: "galerie-rooftop",
    name: "Galerie & rooftop privé",
    district: "Port Lympia",
    x: 585,
    z: 180,
    radius: 16,
    kind: "secondaire",
    activity: "monument",
    description:
      "Une galerie d'art au troisième étage, et derrière, un toit-terrasse face aux yachts. Accès réservé.",
    hint: "Le rooftop privé, si tu y as accès.",
  },
  {
    id: "jetee-port",
    name: "Jetée du Port",
    district: "Port Lympia",
    x: 398,
    z: 330,
    radius: 10,
    kind: "secondaire",
    activity: "port",
    description:
      "Le bout de la jetée, le phare qui balaie l'eau, les lignes de pêcheurs tendues dans le noir.",
    hint: "La jetée, la nuit, face au phare.",
  },
  {
    id: "phare-lympia",
    name: "Phare du Port Lympia",
    district: "Port Lympia",
    x: 398,
    z: 343,
    radius: 9,
    kind: "secondaire",
    activity: "port",
    description:
      "Le phare vert et blanc, son faisceau qui tourne, et la mer qui répond par des clapotis argentés.",
    hint: "Le phare, à la fin de la jetée.",
  },
  {
    id: "concert-place",
    name: "Concert live",
    district: "Quartier du Pin",
    x: 240,
    z: -50,
    radius: 18,
    kind: "secondaire",
    activity: "cafe",
    description:
      "Une scène improvisée sous les platanes, trois musiciens, et tout le quartier assis par terre.",
    hint: "Le concert live du soir.",
  },
];

export const POI_BY_ID: Record<string, Poi> = Object.fromEntries(
  POIS.map((p) => [p.id, p])
);

/** Chaine d'objectifs principaux, dans l'ordre. */
export const OBJECTIVES: string[] = [
  "quai-lunel",
  "place-du-pin",
  "cours-saleya",
  "place-rossetti",
  "rauba-capeu",
  "belvedere-chateau",
  "place-massena",
  "place-garibaldi",
  "promenade-anglais",
];

/* ------------------------------------------------------------------ */
/*  Dialogues                                                          */
/* ------------------------------------------------------------------ */

export const DIALOGUES: Record<string, DialogueScript> = {
  "quai-lunel": {
    poiId: "quai-lunel",
    title: "Quai Lunel — le port",
    nodes: [
      {
        id: "start",
        clea: "Tu entends ? Le bois des pointus qui cogne contre le ponton. C'est le bruit de Nice qui respire.",
        expression: "sourire",
        choices: [
          {
            label: "« Et toi, tu respires comment ? »",
            reply:
              "Mieux, depuis que tu es là. Avant, je comptais les mouettes. Maintenant je compte les minutes.",
            expression: "amoureuse",
            affinity: 6,
            romance: 5,
            complicity: 2,
            minutes: 4,
          },
          {
            label: "« Ils sont peints à la main, non ? »",
            reply:
              "Bleu, rouge, jaune — chaque famille avait sa couleur. Mon grand-père jurait qu'on reconnaissait un pêcheur à sa coque avant de voir son visage.",
            expression: "reveuse",
            affinity: 4,
            complicity: 4,
            minutes: 3,
          },
          {
            label: "« On marche un peu ? »",
            reply: "Oui. Laisse-moi juste regarder l'eau une seconde de plus.",
            expression: "neutre",
            affinity: 2,
            energy: -4,
            minutes: 2,
          },
          {
            label: "« Et si on prenait un pointu ? »",
            reply: "Le patron du « Sant'Anna » te tend déjà la barre. Monte.",
            expression: "rire",
            affinity: 3,
            complicity: 3,
            minutes: 0,
            next: "pointu",
          },
        ],
      },
      {
        id: "pointu",
        clea: "Le ponton craque sous ton poids. Cléa s'accroche au bastingage et te regarde : « Alors, capitaine ? »",
        expression: "rire",
        choices: [
          {
            label: "« On embarque. »",
            reply: "Trois nœuds, le moteur tousse, et le port recule.",
            expression: "rire",
            complicity: 4,
            minutes: 0,
            activity: "pointu",
          },
          {
            label: "« Une autre fois, peut-être. »",
            reply: "Elle hoche la tête. « Une autre fois. Je note. »",
            expression: "sourire",
            affinity: 1,
            minutes: 2,
          },
        ],
      },
    ],
  },
  "place-du-pin": {
    poiId: "place-du-pin",
    title: "Place du Pin — les terrasses",
    nodes: [
      {
        id: "start",
        clea: "Ici, à dix-neuf heures, tout le quartier parle en même temps. J'adore ce désordre.",
        expression: "rire",
        choices: [
          {
            label: "« Deux verres, et on écoute les autres ? »",
            reply:
              "Un blanc bien frais pour moi. Et on invente la vie des gens à la table d'à côté.",
            expression: "rire",
            affinity: 5,
            complicity: 7,
            budget: -14,
            hunger: 8,
            minutes: 12,
          },
          {
            label: "« Tu viendrais danser ici un mardi ? »",
            reply:
              "Un mardi ? Surtout un mardi. Les mardis, personne ne juge personne.",
            expression: "amoureuse",
            romance: 7,
            affinity: 4,
            minutes: 6,
          },
          {
            label: "« Je préfère te regarder, toi. »",
            reply: "…Tu deviens dangereux. Continue.",
            expression: "surprise",
            romance: 6,
            affinity: 3,
            minutes: 3,
          },
          {
            label: "« On trinque à quoi ? »",
            reply: "Deux verres se posent sur la table. « À toi de choisir. »",
            expression: "sourire",
            affinity: 2,
            minutes: 0,
            next: "trinquer",
          },
        ],
      },
      {
        id: "trinquer",
        clea: "Les verres sont là, le quartier parle tout seul autour de vous. « Alors ? »",
        expression: "rire",
        choices: [
          {
            label: "« À cette journée. »",
            reply: "Les verres se touchent. Le bruit le plus ancien du monde.",
            expression: "rire",
            complicity: 3,
            minutes: 0,
            activity: "trinquer",
          },
          {
            label: "« Même pas soif, en fait. »",
            reply: "« Alors on regarde les autres boire. » Elle hausse les épaules, amusée.",
            expression: "sourire",
            affinity: 1,
            minutes: 3,
          },
        ],
      },
    ],
  },
  "cours-saleya": {
    poiId: "cours-saleya",
    title: "Cours Saleya — le marché",
    nodes: [
      {
        id: "start",
        clea: "Regarde : la lavande à gauche, les citrons à droite, et au milieu, la socca qui brûle les doigts.",
        expression: "sourire",
        choices: [
          {
            label: "« Une part de socca pour deux ? »",
            reply:
              "Poivrée, brûlante, coupée au couteau. Tiens, la première bouchée est pour toi.",
            expression: "rire",
            affinity: 5,
            hunger: 18,
            budget: -5,
            souvenirs: 1,
            minutes: 10,
          },
          {
            label: "« Choisis-moi un bouquet. »",
            reply:
              "Alors… des jasmins. Ça sent le soir d'été sur une terrasse, tu vois ?",
            expression: "reveuse",
            romance: 6,
            affinity: 4,
            budget: -8,
            souvenirs: 1,
            minutes: 8,
          },
          {
            label: "« Tu connais tous les vendeurs ? »",
            reply:
              "La moitié. L'autre moitié me connaît. C'est ça, un marché : personne n'est étranger plus de trois minutes.",
            expression: "sourire",
            complicity: 6,
            affinity: 3,
            minutes: 5,
          },
          {
            label: "« Il y a un fleuriste, là-bas… »",
            reply: "Des seaux de jasmin entiers. La marchande te jauge déjà d'un œil expert.",
            expression: "sourire",
            affinity: 2,
            minutes: 0,
            next: "fleuriste",
          },
        ],
      },
      {
        id: "fleuriste",
        clea: "« Alors ? » Elle attend, les mains derrière le dos, comme si elle ne savait pas déjà ce que tu vas faire.",
        expression: "reveuse",
        choices: [
          {
            label: "« Choisis toi-même. »",
            reply: "Le jasmin, toujours le jasmin. Elle le sait depuis le début.",
            expression: "amoureuse",
            romance: 3,
            minutes: 0,
            activity: "cadeau",
          },
          {
            label: "« Rien, juste regarder. »",
            reply: "« Regarder, c'est déjà offrir un peu. » Elle sourit et passe son chemin.",
            expression: "sourire",
            affinity: 1,
            minutes: 3,
          },
        ],
      },
    ],
  },
  "place-rossetti": {
    poiId: "place-rossetti",
    title: "Place Rossetti — Sainte-Réparate",
    nodes: [
      {
        id: "start",
        clea: "Le baroque, ici, n'a pas peur du rose. Regarde les volutes, on dirait de la crème.",
        expression: "reveuse",
        choices: [
          {
            label: "« On entre ? »",
            reply:
              "Cinq minutes. Juste pour le silence et la fraîcheur de la pierre.",
            expression: "neutre",
            affinity: 3,
            energy: 6,
            minutes: 7,
          },
          {
            label: "« Tu crois en quelque chose ? »",
            reply:
              "Je crois aux soirs où l'on n'a pas envie de rentrer. C'est déjà une religion, non ?",
            expression: "reveuse",
            romance: 5,
            affinity: 4,
            minutes: 6,
          },
          {
            label: "« Une glace chez Fenocchio, juste à côté ? »",
            reply: "Tomate-basilic. Je ne plaisante pas. Tu vas être surpris.",
            expression: "rire",
            complicity: 6,
            hunger: 12,
            budget: -7,
            souvenirs: 1,
            minutes: 9,
          },
          {
            label: "« Quatre-vingt-dix parfums. On y va ? »",
            reply: "« Deux boules. Et tu choisis. » Elle te pousse doucement vers le comptoir.",
            expression: "rire",
            affinity: 2,
            minutes: 0,
            next: "glacier",
          },
        ],
      },
      {
        id: "glacier",
        clea: "Le comptoir est un mur de couleurs. Cléa croise les bras : « Je te regarde. »",
        expression: "rire",
        choices: [
          {
            label: "« Tomate-basilic, évidemment. »",
            reply: "« Tu as osé. » Elle goûte, écarquille les yeux. « …C'est génial. »",
            expression: "surprise",
            complicity: 3,
            minutes: 0,
            activity: "glacier",
          },
          {
            label: "« Choisis pour moi. »",
            reply: "« Lavande. » Elle tend le cornet. « Ferme les yeux, ça ira mieux. »",
            expression: "amoureuse",
            romance: 3,
            minutes: 0,
            activity: "glacier",
          },
        ],
      },
    ],
  },
  "rauba-capeu": {
    poiId: "rauba-capeu",
    title: "Rauba-Capèu — le #ILoveNice",
    nodes: [
      {
        id: "start",
        clea: "« Celui qui a perdu son chapeau » — c'est le vent d'ici qui l'a volé, et personne ne l'a jamais retrouvé.",
        expression: "rire",
        choices: [
          {
            label: "« Photo devant le #ILoveNice ? »",
            reply:
              "Une seule. Et si elle est ratée, on la garde quand même.",
            expression: "sourire",
            affinity: 5,
            romance: 4,
            souvenirs: 2,
            minutes: 6,
          },
          {
            label: "« Le vent te décoiffe aussi. »",
            reply: "Alors ne me regarde pas comme ça, je vais finir par y croire.",
            expression: "amoureuse",
            romance: 7,
            affinity: 3,
            minutes: 4,
          },
          {
            label: "« On s'assoit face au large ? »",
            reply: "Oui. Sans parler. Juste le bruit des galets qui roule.",
            expression: "reveuse",
            affinity: 4,
            energy: 8,
            minutes: 10,
          },
        ],
      },
    ],
  },
  "belvedere-chateau": {
    poiId: "belvedere-chateau",
    title: "Belvédère du Château",
    nodes: [
      {
        id: "start",
        clea: "Là, la Baie des Anges. Là, le port. Et entre les deux, toute notre soirée qui nous attend.",
        expression: "reveuse",
        choices: [
          {
            label: "« C'est le plus bel endroit de la ville. »",
            reply:
              "Le plus bel endroit, c'est celui d'où l'on voit les autres. Celui-ci fait très bien le travail.",
            expression: "sourire",
            affinity: 6,
            romance: 4,
            minutes: 8,
          },
          {
            label: "« Tu viendrais t'y perdre avec moi ? »",
            reply:
              "On y est déjà perdus. C'est exactement ce que je voulais.",
            expression: "amoureuse",
            romance: 8,
            affinity: 4,
            minutes: 6,
          },
          {
            label: "« On redescend avant la nuit ? »",
            reply: "Reste encore un peu. La lumière est en train de tourner à l'or.",
            expression: "boudeuse",
            affinity: 2,
            romance: 2,
            minutes: 5,
          },
          {
            label: "« Il y a des jumelles, sur le belvédère. »",
            reply: "Un euro dans la fente, et la mer s'approche de dix mètres. Vas-y.",
            expression: "sourire",
            affinity: 2,
            complicity: 2,
            minutes: 0,
            next: "jumelles",
          },
        ],
      },
      {
        id: "jumelles",
        clea: "La baie entière dans deux ronds de verre. Cléa te laisse l'oculaire : « Qu'est-ce que tu vois ? »",
        expression: "reveuse",
        choices: [
          {
            label: "« Regardons ensemble. »",
            reply: "Elle colle son œil à l'autre oculaire. Vous voyez la même chose, en même temps.",
            expression: "amoureuse",
            romance: 2,
            minutes: 0,
            activity: "jumelles",
          },
          {
            label: "« Rien, c'est flou. »",
            reply: "« Tourne la molette. » Elle rit. « Tu ne sais pas regarder, toi. »",
            expression: "rire",
            complicity: 2,
            minutes: 2,
          },
        ],
      },
    ],
  },
  "place-massena": {
    poiId: "place-massena",
    title: "Place Masséna — le damier",
    nodes: [
      {
        id: "start",
        clea: "Le damier, la fontaine, les statues assises dans le vide… Masséna, c'est Nice qui se met en scène.",
        expression: "sourire",
        choices: [
          {
            label: "« On traverse en diagonale ? »",
            reply: "En diagonale, toujours. Les lignes droites sont pour les gens pressés.",
            expression: "rire",
            complicity: 6,
            affinity: 3,
            minutes: 5,
          },
          {
            label: "« La fontaine du Soleil, elle tourne ? »",
            reply:
              "Elle tourne, et personne ne la regarde vraiment. Nous, si.",
            expression: "reveuse",
            affinity: 4,
            minutes: 4,
          },
          {
            label: "« Tu danses ? »",
            reply: "Ici ? Devant tout le monde ? …Bon. Une mesure, pas plus.",
            expression: "surprise",
            romance: 7,
            complicity: 5,
            energy: -6,
            minutes: 6,
          },
        ],
      },
    ],
  },
  "place-garibaldi": {
    poiId: "place-garibaldi",
    title: "Place Garibaldi — les arcades",
    nodes: [
      {
        id: "start",
        clea: "Les arcades jaunes, le tram qui grince… Ici, même le bruit a une couleur.",
        expression: "sourire",
        choices: [
          {
            label: "« On prend le tram jusqu'au bout ? »",
            reply: "Ligne 1, terminus. On ne descend pas, on fait l'aller-retour.",
            expression: "rire",
            complicity: 7,
            budget: -3,
            energy: 5,
            minutes: 14,
          },
          {
            label: "« Les antiquaires, là-derrière ? »",
            reply:
              "Il y a un type qui vend des affiches de cinéma de 1962. Je lui dois encore dix euros.",
            expression: "sourire",
            affinity: 4,
            souvenirs: 1,
            budget: -10,
            minutes: 9,
          },
          {
            label: "« Tu as grandi dans ce quartier ? »",
            reply:
              "Non. Mais j'y ai déjà tout inventé. C'est presque pareil.",
            expression: "reveuse",
            romance: 4,
            affinity: 4,
            minutes: 6,
          },
        ],
      },
    ],
  },
  "promenade-anglais": {
    poiId: "promenade-anglais",
    title: "Promenade des Anglais",
    nodes: [
      {
        id: "start",
        clea: "Les chaises bleues, les pergolas, les palmiers… On s'assoit ? Le vent est parfait ce soir.",
        expression: "reveuse",
        choices: [
          {
            label: "« Deux chaises bleues, face au large. »",
            reply:
              "Voilà. Ne bouge plus. Ce moment, je le mets de côté pour les jours gris.",
            expression: "amoureuse",
            romance: 9,
            affinity: 6,
            energy: 10,
            souvenirs: 2,
            minutes: 15,
          },
          {
            label: "« On court jusqu'aux galets ? »",
            reply: "Allez ! Et le premier qui rit a perdu.",
            expression: "rire",
            complicity: 8,
            energy: -12,
            affinity: 4,
            minutes: 8,
          },
          {
            label: "« Il se fait tard, non ? »",
            reply:
              "Il se fait tard, oui. Mais la journée n'est pas finie, pas encore.",
            expression: "boudeuse",
            romance: 3,
            minutes: 4,
          },
          {
            label: "« Une dernière photo, sur les galets ? »",
            reply: "Le photographe de rue est justement là, un polaroid dans la poche.",
            expression: "sourire",
            affinity: 2,
            minutes: 0,
            next: "photo",
          },
        ],
      },
      {
        id: "photo",
        clea: "« Cadre, appuie, secoue. » Elle prend la pose en riant. « Dépêche-toi, je ne tiens pas longtemps. »",
        expression: "rire",
        choices: [
          {
            label: "« Ne bouge plus. »",
            reply: "Le flash claque. La photo sort, blanche, puis se colore lentement.",
            expression: "rire",
            romance: 2,
            minutes: 0,
            activity: "album-photo",
          },
          {
            label: "« Laisse tomber, je préfère te regarder. »",
            reply: "« Alors regarde. » Elle ne rit plus, elle sourit.",
            expression: "amoureuse",
            romance: 4,
            minutes: 3,
          },
        ],
      },
    ],
  },
};

/** Dialogue libre (touche C / Tab), hors point d'interet. */
export const FREE_TALK: DialogueScript = {
  poiId: "__free__",
  title: "Cléa",
  nodes: [
    {
      id: "start",
      clea: "Alors ? Où est-ce qu'on va, maintenant ?",
      expression: "sourire",
      choices: [
        {
          label: "« Raconte-moi un truc que je ne sais pas. »",
          reply:
            "Le nom « Lympia » vient du grec « limen », le port. Nice a toujours été un endroit où l'on arrive.",
          expression: "reveuse",
          affinity: 4,
          complicity: 4,
          minutes: 3,
        },
        {
          label: "« Tu es belle, ce soir. »",
          reply: "Ce soir ? Il fait encore jour. Attends la nuit, tu vas voir.",
          expression: "amoureuse",
          romance: 6,
          affinity: 3,
          minutes: 2,
        },
        {
          label: "« Une blague ? »",
          reply:
            "Deux Niçois se croisent : « Alors, ça va ? » — « Ça va, ça va. » — Ils ne se sont rien dit, et tout est dit.",
          expression: "rire",
          complicity: 7,
          minutes: 2,
        },
        {
          label: "« On continue la balade. »",
          reply: "Je te suis. Toujours.",
          expression: "neutre",
          affinity: 1,
          minutes: 1,
        },
      ],
    },
  ],
};

/** Petites phrases d'ambiance quand on marche longtemps sans rien faire. */
export const IDLE_LINES: string[] = [
  "Tu as vu la lumière sur les façades ? On dirait du miel.",
  "Il y a un chat qui nous suit depuis deux rues. Je crois qu'il nous adopte.",
  "Écoute : quelqu'un joue de l'accordéon, là-bas, derrière les arcades.",
  "J'ai les pieds qui chauffent. Mais je ne veux pas rentrer.",
  "Tu marches vite, tu sais. J'aime bien te suivre.",
  "Si on avait une heure de plus, on ferait quoi ?",
  "Le ciel change de couleur toutes les dix minutes, ici. C'est épuisant, la beauté.",
  "Regarde les volets verts. Toute mon enfance est peinte en vert.",
];

/** Panneaux de rue (nom affiché sur les plaques). */
export const STREET_SIGNS: Array<{ name: string; x: number; z: number; rot: number }> = [
  { name: "Quai Lunel", x: 318, z: 200, rot: Math.PI / 2 },
  { name: "Quai de la Douane", x: 556, z: 200, rot: -Math.PI / 2 },
  { name: "Quai des Deux Emmanuel", x: 435, z: 118, rot: 0 },
  { name: "Rue Bonaparte", x: 228, z: 10, rot: Math.PI / 2 },
  { name: "Place du Pin", x: 250, z: -46, rot: 0 },
  { name: "Cours Saleya", x: -20, z: 214, rot: 0 },
  { name: "Place Rossetti", x: 60, z: 128, rot: 0 },
  { name: "Place Masséna", x: -280, z: 8, rot: 0 },
  { name: "Place Garibaldi", x: 330, z: -112, rot: 0 },
  { name: "Promenade des Anglais", x: -320, z: 292, rot: 0 },
  { name: "Quai des États-Unis", x: 60, z: 292, rot: 0 },
  { name: "Rauba-Capèu", x: 150, z: 288, rot: 0 },
  { name: "Boulevard Jean Jaurès", x: 470, z: 96, rot: 0 },
  { name: "Promenade du Paillon", x: -180, z: -60, rot: 0 },
  { name: "Escaliers Lesage", x: 252, z: 258, rot: 0 },
];

/* ------------------------------------------------------------------ */
/*  Horloge / phases                                                   */
/* ------------------------------------------------------------------ */

export const DAY_START_MINUTES = 9 * 60; // 09:00
export const DAY_END_MINUTES = 23 * 60; // 23:00
export const DAY_LENGTH_MINUTES = DAY_END_MINUTES - DAY_START_MINUTES; // 840

/**
 * Duree reelle visee pour une journee complete (secondes).
 * 840 minutes de jeu en 2100 s ≈ 35 min de promenade.
 */
export const DAY_REAL_SECONDS = 2100;

/**
 * Vitesse de l'horloge : minutes de jeu ecoulees par seconde reelle.
 * Derivee de `DAY_LENGTH_MINUTES` pour que la constante pilote reellement
 * la duree de la journee (avant, 0.42 etait code en dur dans le moteur).
 */
export const CLOCK_MINUTES_PER_SECOND = DAY_LENGTH_MINUTES / DAY_REAL_SECONDS;

export function phaseForMinutes(minutes: number): TimePhase {
  if (minutes < 11 * 60 + 30) return "matin";
  if (minutes < 14 * 60) return "midi";
  if (minutes < 18 * 60) return "apresmidi";
  if (minutes < 20 * 60) return "golden";
  if (minutes < 21 * 60 + 15) return "crepuscule";
  return "nuit";
}

export function formatClock(minutes: number): string {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(minutes)));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function outfitForMinutes(minutes: number): "jour" | "soir" | "nuit" {
  if (minutes < 18 * 60 + 30) return "jour";
  if (minutes < 21 * 60) return "soir";
  return "nuit";
}
