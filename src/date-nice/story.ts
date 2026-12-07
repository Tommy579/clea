import type {
  ActId,
  ActivityId,
  BranchId,
  CleaExpression,
  DialogueChoice,
  DialogueScript,
  DinnerId,
  EndingId,
  GameState,
  LunchId,
  MorningSpotId,
} from "./types";
import { FREE_TALK, IDLE_LINES } from "./data";

/* ------------------------------------------------------------------ */
/*  Actes                                                              */
/* ------------------------------------------------------------------ */

export interface ActMeta {
  id: ActId;
  index: number;
  label: string;
  window: string;
  startMinutes: number;
  endMinutes: number;
  pitch: string;
}

export const ACTS: ActMeta[] = [
  {
    id: "acte1",
    index: 1,
    label: "Acte I — Retrouvailles au Port",
    window: "09:00 → 11:00",
    startMinutes: 9 * 60,
    endMinutes: 11 * 60,
    pitch: "Quai Lunel, face aux pointus. Choisissez ensemble où prendre le petit-déjeuner.",
  },
  {
    id: "acte2",
    index: 2,
    label: "Acte II — Exploration matinale",
    window: "11:00 → 13:00",
    startMinutes: 11 * 60,
    endMinutes: 13 * 60,
    pitch: "Trois branches : marché du Saleya, antiquaires & Coulée Verte, ou quais et pointu.",
  },
  {
    id: "acte3",
    index: 3,
    label: "Acte III — Le grand choix du déjeuner",
    window: "13:00 → 15:00",
    startMinutes: 13 * 60,
    endMinutes: 15 * 60,
    pitch: "Quatre tables, quatre suites très différentes. Demandez à Cléa.",
  },
  {
    id: "acte4",
    index: 4,
    label: "Acte IV — Après-midi",
    window: "15:00 → 17:30",
    startMinutes: 15 * 60,
    endMinutes: 17 * 60 + 30,
    pitch: "Colline du Château, glace Fenocchio, galets et chaises bleues.",
  },
  {
    id: "acte5",
    index: 5,
    label: "Acte V — Golden hour",
    window: "17:30 → 20:00",
    startMinutes: 17 * 60 + 30,
    endMinutes: 20 * 60,
    pitch: "Coucher de soleil à Rauba-Capèu, apéritif en terrasse, confidences.",
  },
  {
    id: "acte6",
    index: 6,
    label: "Acte VI — Soirée & dénouement",
    window: "20:00 → 23:00",
    startMinutes: 20 * 60,
    endMinutes: 23 * 60,
    pitch: "Nice illuminée, dîner, dernière promenade sous les étoiles.",
  },
];

export function actForMinutes(minutes: number): ActId {
  for (const act of ACTS) {
    if (minutes < act.endMinutes) return act.id;
  }
  return "acte6";
}

export function actMeta(id: ActId): ActMeta {
  return ACTS.find((a) => a.id === id) ?? ACTS[0];
}

/* ------------------------------------------------------------------ */
/*  Acte I — petit-déjeuner                                            */
/* ------------------------------------------------------------------ */

export interface MorningSpot {
  id: MorningSpotId;
  name: string;
  place: string;
  pitch: string;
  /** Effets appliqués au choix. */
  affinity: number;
  romance: number;
  complicity: number;
  energy: number;
  hunger: number;
  budget: number;
  minutes: number;
  /** Sujet de conversation débloqué. */
  unlocks: string;
  /** Drapeaux posés. */
  flags: Record<string, boolean>;
}

export const MORNING_SPOTS: MorningSpot[] = [
  {
    id: "cafe-port",
    name: "Café traditionnel du Port",
    place: "Quai Lunel",
    pitch:
      "Comptoir en zinc, pastis à sept heures du matin, et les pêcheurs qui refont le monde. Cléa adore l'authenticité brute.",
    affinity: 6,
    romance: 2,
    complicity: 7,
    energy: 12,
    hunger: 22,
    budget: -9,
    minutes: 25,
    unlocks: "Les histoires de pêcheurs et le parler niçois",
    flags: { "matin-cafe-port": true, "sujet-pecheurs": true },
  },
  {
    id: "coffee-bonaparte",
    name: "Coffee shop branché",
    place: "Rue Bonaparte",
    pitch:
      "Latte art, plantes vertes, playlists douces. Cléa commande un flat white et parle de ses projets.",
    affinity: 5,
    romance: 6,
    complicity: 3,
    energy: 14,
    hunger: 18,
    budget: -14,
    minutes: 30,
    unlocks: "Ses projets, ses rêves, ce qu'elle veut dans cinq ans",
    flags: { "matin-coffee": true, "sujet-projets": true },
  },
  {
    id: "boulangerie-banc",
    name: "Boulangerie artisanale + banc",
    place: "Face aux pointus",
    pitch:
      "Une fougasse tiède, deux cafés à emporter, et le banc de pierre face aux barques. Simple, complice, inoubliable.",
    affinity: 7,
    romance: 5,
    complicity: 6,
    energy: 10,
    hunger: 20,
    budget: -5,
    minutes: 22,
    unlocks: "Les souvenirs d'enfance, les étés au port",
    flags: { "matin-boulangerie": true, "sujet-enfance": true },
  },
];

export const MORNING_BY_ID: Record<MorningSpotId, MorningSpot> = Object.fromEntries(
  MORNING_SPOTS.map((m) => [m.id, m])
) as Record<MorningSpotId, MorningSpot>;

/* ------------------------------------------------------------------ */
/*  Acte II — branches                                                 */
/* ------------------------------------------------------------------ */

export interface Branch {
  id: BranchId;
  name: string;
  place: string;
  pitch: string;
  /** POI principal de la branche. */
  poiId: string;
  flags: Record<string, boolean>;
  /** Objet souvenir éventuel. */
  souvenir?: string;
}

export const BRANCHES: Branch[] = [
  {
    id: "A",
    name: "Marché du Cours Saleya & Vieux-Nice",
    place: "Cours Saleya",
    pitch:
      "Socca brûlante, bouquets de jasmin, ruelles ocre. On déguste, on offre des fleurs, on se perd exprès.",
    poiId: "cours-saleya",
    flags: { "branche-A": true, "fleurs-offertes": true },
    souvenir: "Bouquet de jasmin",
  },
  {
    id: "B",
    name: "Antiquaires & Coulée Verte",
    place: "Place Garibaldi",
    pitch:
      "Chiner un objet qui resservira le soir, puis le miroir d'eau du Paillon. Cléa aime les objets qui ont une histoire.",
    poiId: "antiquaires",
    flags: { "branche-B": true, "objet-chine": true },
    souvenir: "Petit miroir de poche ancien",
  },
  {
    id: "C",
    name: "Quais, Rauba-Capèu & tour en pointu",
    place: "Quai Lunel",
    pitch:
      "Marcher jusqu'à Rauba-Capèu puis embarquer sur un pointu niçois. Le vent, le sel, les rires.",
    poiId: "rauba-capeu",
    flags: { "branche-C": true, "tour-pointu": true },
    souvenir: "Bout de cordage du pointu",
  },
];

export const BRANCH_BY_ID: Record<BranchId, Branch> = Object.fromEntries(
  BRANCHES.map((b) => [b.id, b])
) as Record<BranchId, Branch>;

/* ------------------------------------------------------------------ */
/*  Acte III — déjeuners                                               */
/* ------------------------------------------------------------------ */

export interface LunchOption {
  id: LunchId;
  name: string;
  place: string;
  pitch: string;
  /** Conséquences durables. */
  consequences: string;
  affinity: number;
  romance: number;
  complicity: number;
  energy: number;
  hunger: number;
  budget: number;
  minutes: number;
  flags: Record<string, boolean>;
  /** Activité interactive associée. */
  activity?: ActivityId;
}

export const LUNCHES: LunchOption[] = [
  {
    id: "pipo",
    name: "Chez Pipo / René Socca",
    place: "Vieux-Nice",
    pitch:
      "Socca chaude, pissaladière, ambiance niçoise vivante. On mange debout, on parle fort, on rit.",
    consequences:
      "Cléa est détendue et pleine d'énergie : la montée du Château sera facile. Débloque la quête du secret du Vieux-Nice.",
    affinity: 7,
    romance: 2,
    complicity: 9,
    energy: 22,
    hunger: 40,
    budget: -12,
    minutes: 55,
    flags: { "lunch-pipo": true, "quete-secret-vieux-nice": true, "energie-haute": true },
    activity: "carte-resto",
  },
  {
    id: "gastro",
    name: "Restaurant gastronomique du Port",
    place: "Port Lympia",
    pitch:
      "Loup grillé, nappe blanche, vue sur les yachts. Le temps s'étire, les regards aussi.",
    consequences:
      "Ambiance très romantique mais déjeuner plus long. Ouvre l'accès privé à une galerie / rooftop et à la promenade digestive du Quai des États-Unis.",
    affinity: 6,
    romance: 12,
    complicity: 3,
    energy: 8,
    hunger: 45,
    budget: -58,
    minutes: 85,
    flags: { "lunch-gastro": true, "acces-rooftop": true, "digestif-quai": true },
    activity: "carte-resto",
  },
  {
    id: "pique-nique",
    name: "Pique-nique au Parc du Château",
    place: "Colline du Château",
    pitch:
      "Pan bagnat, tomates, olives, un melon. Assis sur l'herbe face à la cascade, on joue à se poser des questions.",
    consequences:
      "Économique et complice. Débloque le quiz de confidences sur l'herbe et laisse du budget pour la soirée.",
    affinity: 8,
    romance: 5,
    complicity: 10,
    energy: 16,
    hunger: 38,
    budget: -14,
    minutes: 70,
    flags: { "lunch-pique-nique": true, "quiz-herbe": true, "budget-preserve": true },
    activity: "quiz-complicite",
  },
  {
    id: "trattoria",
    name: "Trattoria italienne",
    place: "Place du Pin / Rue Bonaparte",
    pitch:
      "Pâtes à la truffe, tiramisu partagé, un musicien de rue qui s'invite entre deux tables.",
    consequences:
      "Ambiance festive. Rencontre avec un musicien de rue qui réapparaîtra le soir pour le concert.",
    affinity: 7,
    romance: 6,
    complicity: 8,
    energy: 14,
    hunger: 42,
    budget: -32,
    minutes: 75,
    flags: { "lunch-trattoria": true, "musicien-rencontre": true, "concert-soir": true },
    activity: "carte-resto",
  },
];

export const LUNCH_BY_ID: Record<LunchId, LunchOption> = Object.fromEntries(
  LUNCHES.map((l) => [l.id, l])
) as Record<LunchId, LunchOption>;

/* ------------------------------------------------------------------ */
/*  Acte VI — soirées                                                  */
/* ------------------------------------------------------------------ */

export interface DinnerOption {
  id: DinnerId;
  name: string;
  place: string;
  pitch: string;
  affinity: number;
  romance: number;
  complicity: number;
  energy: number;
  hunger: number;
  budget: number;
  minutes: number;
  flags: Record<string, boolean>;
  activity?: ActivityId;
}

export const DINNERS: DinnerOption[] = [
  {
    id: "vins",
    name: "Bar à vins intimiste",
    place: "Vieux-Nice",
    pitch:
      "Une cave voûtée, des bougies, un sommelier qui chuchote. On parle bas, on se penche, on trinque.",
    affinity: 6,
    romance: 11,
    complicity: 6,
    energy: 10,
    hunger: 35,
    budget: -42,
    minutes: 90,
    flags: { "diner-vins": true },
    activity: "trinquer",
  },
  {
    id: "port",
    name: "Restaurant du Port aux chandelles",
    place: "Port Lympia",
    pitch:
      "Les mâts qui tintent, les lumières qui tremblent sur l'eau. Le dîner le plus romantique de la journée.",
    affinity: 7,
    romance: 13,
    complicity: 4,
    energy: 8,
    hunger: 40,
    budget: -55,
    minutes: 95,
    flags: { "diner-port": true },
    activity: "trinquer",
  },
  {
    id: "street",
    name: "Balade nocturne & street-food",
    place: "Vieux-Nice → Port",
    pitch:
      "Socca de nuit, pan bagnat, un concert live au coin d'une place. Improvisé, joyeux, inattendu.",
    affinity: 8,
    romance: 5,
    complicity: 12,
    energy: 14,
    hunger: 32,
    budget: -18,
    minutes: 80,
    flags: { "diner-street": true },
    activity: "trinquer",
  },
];

export const DINNER_BY_ID: Record<DinnerId, DinnerOption> = Object.fromEntries(
  DINNERS.map((d) => [d.id, d])
) as Record<DinnerId, DinnerOption>;

/* ------------------------------------------------------------------ */
/*  Fins                                                               */
/* ------------------------------------------------------------------ */

export interface Ending {
  id: EndingId;
  title: string;
  place: string;
  text: string;
  /** Score minimal requis (affinité + romantisme + complicité). */
  minScore: number;
  /** Condition supplémentaire lisible. */
  requirement: string;
}

export const ENDINGS: Ending[] = [
  {
    id: "coup-de-foudre",
    title: "Coup de Foudre Éternel sur la Jetée du Port",
    place: "Jetée du Port Lympia",
    text:
      "Le phare balaie l'eau, une fois, deux fois. Cléa ne dit rien — elle pose sa tête sur ton épaule et le temps s'arrête net. « Tu sais, je crois que je n'ai jamais eu aussi peur et aussi envie à la fois. » Vous restez là jusqu'à ce que les lumières du port s'éteignent une à une. Ce soir-là, Nice n'était plus une ville : c'était vous deux.",
    minScore: 235,
    requirement: "Romantisme très élevé + dîner romantique + affinité forte",
  },
  {
    id: "complicite",
    title: "Complicité Fusionnelle & Fou Rire",
    place: "Place du Pin",
    text:
      "Vous finissez la soirée assis sur un banc, pliés en deux pour une blague que personne d'autre ne comprendra jamais. Cléa s'essuie les yeux : « J'ai mal au ventre de rire. C'est peut-être ça, le bonheur : avoir mal au ventre avec quelqu'un. » Vous vous promettez de vous rappeler cette blague dans vingt ans.",
    minScore: 200,
    requirement: "Complicité très élevée + soirée street-food ou trattoria",
  },
  {
    id: "romantique",
    title: "Romance Poétique au Clair de Lune",
    place: "Rauba-Capèu",
    text:
      "La lune se lève sur la Baie des Anges. Cléa récite un poème qu'elle a appris au lycée, se trompe, rit, recommence. Le vent emporte les mots vers le large. « On revient demain ? » demande-t-elle. Tu réponds oui avant même qu'elle ait fini sa phrase.",
    minScore: 175,
    requirement: "Romantisme élevé + coucher de soleil à Rauba-Capèu",
  },
  {
    id: "amitie",
    title: "Amitié Tendre & Promesse d'un Second Date",
    place: "Promenade des Anglais",
    text:
      "Sur les chaises bleues, Cléa te prend la main — pas comme une amoureuse, comme quelqu'un qui a trouvé un allié. « Je ne veux pas que ça s'arrête à une journée. On se revoit samedi ? » Le vent du large apporte un peu de sel sur vos lèvres. C'est doux, c'est simple, c'est le début de quelque chose.",
    minScore: 130,
    requirement: "Affinité solide mais romantisme modéré",
  },
  {
    id: "boheme",
    title: "Soirée Bohème Improvisée",
    place: "Ruelles du Vieux-Nice",
    text:
      "Un musicien de rue, trois inconnus qui dansent, une bouteille qui circule. Cléa t'entraîne dans la ronde et vous finissez la nuit à chanter faux sous les fenêtres. Rien ne s'est passé comme prévu, et c'est exactement pour ça que c'était parfait.",
    minScore: 100,
    requirement: "Musicien rencontré + soirée street-food",
  },
  {
    id: "melancolie",
    title: "Fin de Journée, Douce Amertume",
    place: "Quai Lunel",
    text:
      "Le port s'endort. Cléa regarde l'eau sans rien dire, puis sourit — un sourire qui n'arrive pas tout à fait aux yeux. « C'était une belle journée, tu sais. Vraiment. » Vous vous séparez sur un au revoir trop poli, avec le sentiment d'être passés à côté de quelque chose. Il reste les lumières, et le bruit du bois contre le ponton.",
    minScore: 0,
    requirement: "Journée trop dispersée : les jauges n'ont pas décollé",
  },
];

export const ENDING_BY_ID: Record<EndingId, Ending> = Object.fromEntries(
  ENDINGS.map((e) => [e.id, e])
) as Record<EndingId, Ending>;

/**
 * Détermine la fin de la journée à partir de l'état complet.
 * Ordre de priorité : du plus exigeant au plus permissif.
 */
export function computeEnding(state: GameState): EndingId {
  const score = state.affinity + state.romance + state.complicity;
  const f = state.flags;
  const { affinity: a, romance: r, complicity: c } = state;

  // Axe dominant : départage les fins de même niveau.
  const romanceDominant = r >= a && r >= c;
  const complicityDominant = c >= a && c >= r;

  // Coup de foudre : romance écrasante + dîner aux chandelles.
  if (
    score >= 200 &&
    r >= 85 &&
    romanceDominant &&
    (state.dinner === "port" || state.dinner === "vins") &&
    a >= 65
  ) {
    return "coup-de-foudre";
  }

  // Bohème improvisée : le musicien, la rue, la nuit qui s'étire.
  if (f["musicien-rencontre"] && state.dinner === "street" && score >= 120 && r < 80) {
    return "boheme";
  }

  // Complicité fusionnelle : le rire avant tout.
  if (
    score >= 190 &&
    c >= 80 &&
    complicityDominant &&
    (state.dinner === "street" || state.lunch === "trattoria" || f["concert-soir"])
  ) {
    return "complicite";
  }

  // Romance poétique : le coucher de soleil, la lumière, les confidences.
  if (score >= 175 && r >= 62 && (f["coucher-rauba"] || f["coucher-chateau"])) {
    return "romantique";
  }

  // Amitié tendre : une journée douce, sans bascule amoureuse.
  if (score >= 140 && a >= 55) {
    return "amitie";
  }

  return "melancolie";
}

/* ------------------------------------------------------------------ */
/*  Sujets de conversation contextuels (parler à Cléa en marchant)      */
/* ------------------------------------------------------------------ */

export interface TalkTopic {
  id: string;
  label: string;
  reply: string;
  expression: "neutre" | "sourire" | "rire" | "reveuse" | "amoureuse" | "boudeuse" | "surprise";
  affinity?: number;
  romance?: number;
  complicity?: number;
  minutes?: number;
  /** Condition d'apparition. */
  when?: (state: GameState) => boolean;
}

const DISTRICT_TOPICS: Record<string, TalkTopic[]> = {
  "Port Lympia": [
    {
      id: "port-pointus",
      label: "« Ces barques, elles ont quel âge ? »",
      reply:
        "Certaines ont cent ans. On les radoube, on les repeint, on ne les jette jamais. Ici, un bateau, c'est un membre de la famille.",
      expression: "reveuse",
      affinity: 3,
      complicity: 3,
      minutes: 2,
    },
    {
      id: "port-depart",
      label: "« Tu as déjà pris le ferry pour la Corse ? »",
      reply:
        "Une fois, à dix-sept ans. J'ai passé toute la traversée à l'arrière, à regarder Nice disparaître. J'ai pleuré. Je ne sais toujours pas pourquoi.",
      expression: "reveuse",
      romance: 4,
      affinity: 3,
      minutes: 3,
    },
  ],
  "Vieux-Nice": [
    {
      id: "vieux-linge",
      label: "« Regarde, le linge aux fenêtres. »",
      reply:
        "C'est la carte postale vivante du Vieux. Ici, on étend son linge comme on accroche son drapeau : « je suis là, je vis, je respire ».",
      expression: "sourire",
      affinity: 3,
      complicity: 4,
      minutes: 2,
    },
    {
      id: "vieux-secret",
      label: "« Il paraît qu'il y a un secret dans le Vieux-Nice… »",
      reply:
        "Chut. Il y a une cour, derrière la place Rossetti, où l'on dit qu'un peintre a caché une fresque sous le crépi. On la cherche ce soir ?",
      expression: "surprise",
      complicity: 6,
      affinity: 3,
      minutes: 3,
    },
  ],
  "Colline du Château": [
    {
      id: "chateau-souffle",
      label: "« Tu tiens le coup, dans les escaliers ? »",
      reply:
        "Je souffle, mais je ne m'arrête pas. La vue en haut, c'est mon salaire. Et puis tu es devant moi, ça aide.",
      expression: "rire",
      complicity: 5,
      affinity: 3,
      minutes: 2,
    },
  ],
  "Baie des Anges": [
    {
      id: "baie-galets",
      label: "« Les galets, c'est pas du sable, hein. »",
      reply:
        "C'est mieux. Le sable s'accroche partout, les galets te massent les pieds. Nice a choisi la version qui fait du bien.",
      expression: "rire",
      complicity: 4,
      affinity: 2,
      minutes: 2,
    },
  ],
  "Quartier du Pin": [
    {
      id: "pin-musique",
      label: "« On entend de la musique, non ? »",
      reply:
        "Quelqu'un répète dans un appartement. C'est toujours la même chanson au Pin, et pourtant personne ne s'en lasse.",
      expression: "reveuse",
      complicity: 4,
      minutes: 2,
    },
  ],
  Centre: [
    {
      id: "centre-damier",
      label: "« Le damier de Masséna, c'est fou. »",
      reply:
        "Noir et blanc, comme un échiquier géant. Les Niçois disent que la ville joue sa partie contre la mer. Et elle gagne, en général.",
      expression: "sourire",
      affinity: 3,
      complicity: 3,
      minutes: 2,
    },
  ],
  Garibaldi: [
    {
      id: "garibaldi-arcades",
      label: "« Ces arcades jaunes… »",
      reply:
        "Ocre, comme les façades de Gênes. Nice a longtemps regardé vers l'Italie avant de regarder vers Paris. Ça se voit dans les pierres.",
      expression: "reveuse",
      affinity: 3,
      minutes: 2,
    },
  ],
  "Promenade du Paillon": [
    {
      id: "paillon-eau",
      label: "« Le miroir d'eau, on dirait le ciel à l'envers. »",
      reply:
        "C'est exactement ça. Les enfants y courent, les amoureux s'y photographient. Moi, j'y viens quand j'ai besoin de m'asseoir au milieu du ciel.",
      expression: "reveuse",
      romance: 4,
      affinity: 3,
      minutes: 2,
    },
  ],
  "Parc du Château": [
    {
      id: "parc-cascade",
      label: "« Cette cascade au milieu des pins… »",
      reply:
        "Elle a été creusée pour les bateaux, tu sais. Aujourd'hui elle ne sert plus qu'à faire du bruit et à rafraîchir les amoureux. C'est un beau recyclage.",
      expression: "sourire",
      affinity: 3,
      complicity: 4,
      minutes: 2,
    },
    {
      id: "parc-herbe",
      label: "« On s'assoit cinq minutes ? »",
      reply:
        "Cinq minutes ici, ça dure une heure. L'herbe est tiède, la ville est en dessous, et personne ne nous cherche.",
      expression: "reveuse",
      romance: 4,
      complicity: 3,
      minutes: 3,
    },
  ],
  "Quai des États-Unis": [
    {
      id: "quai-chaises",
      label: "« Les chaises bleues, c'est une institution. »",
      reply:
        "Bleu de Nice, exactement le même que la mer à midi. On dit que c'est pour que les gens assis disparaissent dans le paysage. Ça marche.",
      expression: "sourire",
      affinity: 3,
      complicity: 3,
      minutes: 2,
    },
  ],
  "Promenade des Anglais": [
    {
      id: "prom-anglais",
      label: "« Pourquoi « des Anglais » ? »",
      reply:
        "Parce que ce sont eux qui l'ont payée, au XIXe. Ils venaient passer l'hiver ici et trouvaient la plage trop boueuse. Ils ont financé la plus belle promenade d'Europe par confort personnel.",
      expression: "rire",
      complicity: 5,
      affinity: 2,
      minutes: 3,
    },
    {
      id: "prom-avions",
      label: "« Regarde l'avion qui descend. »",
      reply:
        "Il passe si bas qu'on voit les hublots. Les gens d'ici ne lèvent même plus la tête. Toi, tu lèves la tête. C'est pour ça que je marche avec toi.",
      expression: "amoureuse",
      romance: 5,
      affinity: 3,
      minutes: 2,
    },
  ],
};

/** Sujets liés à l'état (faim, heure, repas, objets). */
function stateTopics(state: GameState): TalkTopic[] {
  const topics: TalkTopic[] = [];

  if (state.hunger < 35) {
    topics.push({
      id: "faim",
      label: "« Tu as faim ? »",
      reply:
        "Une faim de loup. Si tu ne me nourris pas dans l'heure, je commence à mordre les passants. Gentiment.",
      expression: "rire",
      complicity: 4,
      minutes: 1,
    });
  }

  if (state.lunch === "pipo") {
    topics.push({
      id: "rappel-pipo",
      label: "« Cette socca, quand même… »",
      reply:
        "Brûlante, poivrée, coupée au couteau. J'en ai encore le goût. On y retourne demain ? Non, sérieusement, on y retourne demain.",
      expression: "rire",
      complicity: 5,
      affinity: 2,
      minutes: 2,
    });
  } else if (state.lunch === "gastro") {
    topics.push({
      id: "rappel-gastro",
      label: "« Ce loup grillé était parfait. »",
      reply:
        "Et la vue sur les yachts… J'avais l'impression d'être dans un film dont on aurait oublié le scénario. Juste les images.",
      expression: "amoureuse",
      romance: 5,
      minutes: 2,
    });
  } else if (state.lunch === "pique-nique") {
    topics.push({
      id: "rappel-pique-nique",
      label: "« Le pan bagnat sur l'herbe… »",
      reply:
        "Le meilleur restaurant de Nice, c'est une nappe à même le sol avec vue sur la cascade. Je note l'adresse pour toujours.",
      expression: "sourire",
      complicity: 5,
      minutes: 2,
    });
  } else if (state.lunch === "trattoria") {
    topics.push({
      id: "rappel-trattoria",
      label: "« Ce musicien, il jouait bien. »",
      reply:
        "Il a promis de rejouer ce soir, près du port. Je crois qu'il nous a adoptés. Ou qu'il a senti qu'on avait besoin d'une bande-son.",
      expression: "rire",
      complicity: 5,
      minutes: 2,
    });
  }

  /* --- Conséquences du déjeuner sur l'après-midi et le soir --------- */

  if (state.lunch === "pipo" && state.clockMinutes >= 15 * 60) {
    topics.push({
      id: "pipo-energie",
      label: "« Tu as la pêche, dis donc. »",
      reply:
        "La socca, c'est du carburant. Je pourrais monter cette colline trois fois. Bon, deux. Avec une pause.",
      expression: "rire",
      complicity: 5,
      affinity: 2,
      minutes: 2,
    });
  }

  if (state.lunch === "gastro" && state.clockMinutes >= 15 * 60) {
    topics.push({
      id: "gastro-rooftop",
      label: "« On monte sur ce rooftop ? »",
      reply:
        "Le patron m'a glissé l'adresse en partant. Il a dit « pour la vue, pas pour le vin ». J'ai fait semblant de le croire.",
      expression: "amoureuse",
      romance: 6,
      complicity: 3,
      minutes: 3,
    });
  }

  if (state.lunch === "pique-nique" && state.clockMinutes >= 15 * 60) {
    topics.push({
      id: "pique-nique-budget",
      label: "« On a encore du budget, tu sais. »",
      reply:
        "Alors on le dépense bien : une glace, un verre, une bêtise. L'argent du pique-nique, c'est l'argent du soir.",
      expression: "rire",
      complicity: 6,
      affinity: 2,
      minutes: 2,
    });
  }

  if (state.lunch === "trattoria" && state.clockMinutes >= 18 * 60) {
    topics.push({
      id: "trattoria-concert",
      label: "« Tu crois qu'il va vraiment rejouer ? »",
      reply:
        "Il a dit « ce soir, près du port ». Les musiciens ne mentent pas sur ça. Ils mentent sur tout le reste, mais pas sur la musique.",
      expression: "rire",
      complicity: 6,
      romance: 3,
      minutes: 2,
    });
  }

  if (state.flags["fleurs-offertes"]) {    topics.push({
      id: "rappel-fleurs",
      label: "« Le jasmin tient encore ? »",
      reply:
        "Il embaume ma poche. Chaque fois que je bouge, je sens le marché. Tu m'as offert un souvenir qui sent bon, c'est dangereux.",
      expression: "amoureuse",
      romance: 4,
      affinity: 2,
      minutes: 1,
    });
  }

  if (state.flags["objet-chine"]) {
    topics.push({
      id: "rappel-objet",
      label: "« Tu as toujours ton miroir de poche ? »",
      reply:
        "Là, dans ma poche. Le vendeur m'a dit qu'il avait cent ans. Je lui ai répondu que ce soir, il en aurait cent un.",
      expression: "reveuse",
      complicity: 4,
      minutes: 2,
    });
  }

  if (state.clockMinutes >= 20 * 60) {
    topics.push({
      id: "soir-tard",
      label: "« Il est tard. Tu veux rentrer ? »",
      reply:
        "Rentrer ? Maintenant ? Regarde la ville. Elle est allumée exprès pour nous. Ce serait impoli de partir.",
      expression: "amoureuse",
      romance: 5,
      affinity: 3,
      minutes: 2,
    });
  }

  if (state.clockMinutes >= 17 * 60 && state.clockMinutes < 20 * 60) {
    topics.push({
      id: "golden",
      label: "« Cette lumière… »",
      reply:
        "L'heure dorée. Vingt minutes par jour où Nice devient un tableau. Les peintres venaient exprès pour ça. Toi, tu es là par hasard, et tu as de la chance.",
      expression: "reveuse",
      romance: 4,
      minutes: 2,
    });
  }

  return topics;
}

/** Construit la liste des sujets disponibles selon le contexte. */
export function talkTopics(state: GameState, district: string | null): TalkTopic[] {
  const base: TalkTopic[] = [
    {
      id: "base-beaute",
      label: "« Tu es belle, tu sais. »",
      reply: "Arrête. Ou continue. Je n'ai pas encore décidé.",
      expression: "amoureuse",
      romance: 5,
      affinity: 2,
      minutes: 1,
    },
    {
      id: "base-blague",
      label: "« Une blague ? »",
      reply:
        "Un Niçois demande à un Parisien : « Tu connais la mer ? » — « Oui, j'en ai vu une en photo. » Le Niçois a mis trois jours à s'en remettre.",
      expression: "rire",
      complicity: 5,
      minutes: 1,
    },
    {
      id: "base-reve",
      label: "« Tu rêves de quoi, la nuit ? »",
      reply:
        "De portes bleues, de ruelles qui montent, d'une voix qui m'appelle depuis une terrasse. Je crois que je rêve de Nice même quand j'y suis.",
      expression: "reveuse",
      romance: 3,
      affinity: 2,
      minutes: 2,
    },
  ];

  const districtTopics = district ? DISTRICT_TOPICS[district] ?? [] : [];
  return [...districtTopics, ...stateTopics(state), ...base];
}

/* ------------------------------------------------------------------ */
/*  Activités interactives (mini-jeux)                                 */
/* ------------------------------------------------------------------ */

export interface MenuItem {
  name: string;
  price: number;
  note: string;
  /** Effets. */
  affinity?: number;
  romance?: number;
  complicity?: number;
  hunger?: number;
  energy?: number;
}

export interface ActivityDef {
  id: ActivityId;
  title: string;
  intro: string;
  kind: "menu" | "quiz" | "choice" | "photo" | "toast";
  /** Points d'interet qui declenchent l'activite (touche E). */
  pois: string[];
  /** Duree par defaut si l'activite n'est pas portee par un choix. */
  minutes: number;
}

export const ACTIVITIES: Record<ActivityId, ActivityDef> = {
  "carte-resto": {
    id: "carte-resto",
    title: "La carte du restaurant",
    intro: "Choisis les plats. Cléa lit la carte par-dessus ton épaule et commente tout.",
    kind: "menu",
    pois: ["socca-saleya", "cours-saleya", "place-du-pin"],
    minutes: 45,
  },
  glacier: {
    id: "glacier",
    title: "Chez Fenocchio — 90 parfums",
    intro: "Deux boules. Cléa te regarde choisir, un sourcil levé.",
    kind: "choice",
    pois: ["fenocchio", "place-rossetti"],
    minutes: 25,
  },
  "quiz-complicite": {
    id: "quiz-complicite",
    title: "Quiz de complicité",
    intro: "Trois questions. Cléa a déjà ses réponses. À toi de deviner juste.",
    kind: "quiz",
    pois: ["banc-panoramique", "coulee-verte", "miroir-eau"],
    minutes: 20,
  },
  "album-photo": {
    id: "album-photo",
    title: "Photo polaroid",
    intro: "Cadre, appuie, secoue la photo. Elle ira dans l'album.",
    kind: "photo",
    pois: ["photographe-rue", "rauba-capeu", "belvedere-chateau", "chaises-bleues"],
    minutes: 8,
  },
  cadeau: {
    id: "cadeau",
    title: "Offrir un cadeau",
    intro: "Choisis ce que tu lui offres. Chaque objet dit quelque chose de toi.",
    kind: "choice",
    pois: ["fleuriste-saleya", "vendeur-souvenirs", "antiquaires"],
    minutes: 12,
  },
  trinquer: {
    id: "trinquer",
    title: "Trinquer",
    intro: "Deux verres qui se touchent. Le bruit le plus ancien du monde.",
    kind: "toast",
    pois: ["place-du-pin", "rue-bonaparte", "concert-place", "musicien-rue"],
    minutes: 15,
  },
  jumelles: {
    id: "jumelles",
    title: "Jumelles d'observation",
    intro: "Regarde au loin : un voilier, un avion, un couple sur la jetée.",
    kind: "choice",
    pois: ["jumelles-port", "jetee-port", "phare-lympia", "grue-historique"],
    minutes: 10,
  },
  pointu: {
    id: "pointu",
    title: "Tour en pointu",
    intro: "Le patron du bateau te tend la barre. Cléa s'accroche et rit.",
    kind: "choice",
    pois: ["pointus-nicois", "quai-lunel", "port-yachts", "quai-deux-emmanuel"],
    minutes: 30,
  },
};

/** Activite associee a un point d'interet, ou `null`. */
export function activityForPoi(poiId: string): ActivityId | null {
  for (const def of Object.values(ACTIVITIES)) {
    if (def.pois.includes(poiId)) return def.id;
  }
  return null;
}

export function activityDef(id: ActivityId): ActivityDef {
  return ACTIVITIES[id];
}

/** Options du mini-jeu « tour en pointu ». */
export const POINTU_OPTIONS: Array<{
  name: string;
  detail: string;
  reaction: string;
  expression: "rire" | "surprise" | "amoureuse" | "sourire" | "reveuse";
  complicity?: number;
  romance?: number;
  affinity?: number;
  energy?: number;
}> = [
  {
    name: "Prendre la barre",
    detail: "Le patron te laisse le gouvernail. Cléa s'accroche au bastingage.",
    reaction: "« Tu tiens la barre comme si tu savais où tu vas. Moi je te suis quand même. »",
    expression: "rire",
    complicity: 6,
    affinity: 3,
    energy: -4,
  },
  {
    name: "S'asseoir à l'avant, jambes dans le vide",
    detail: "Le clapotis sous les pieds, le port qui rétrécit derrière.",
    reaction: "« Là, tout de suite, je n'ai plus envie d'être ailleurs. C'est rare. »",
    expression: "reveuse",
    romance: 5,
    affinity: 3,
  },
  {
    name: "Demander au patron l'histoire du pointu",
    detail: "Trois générations de pêche, le même bleu sur la coque.",
    reaction: "« Il raconte comme mon grand-père. Même rythme, mêmes mains. »",
    expression: "sourire",
    affinity: 4,
    complicity: 4,
  },
  {
    name: "Rentrer au port tout de suite",
    detail: "Le moteur tousse, le quai revient trop vite.",
    reaction: "« Déjà ? » Elle regarde l'eau une dernière fois, sans rien ajouter.",
    expression: "sourire",
    affinity: 1,
    energy: 2,
  },
];

/** Poses du mini-jeu « photo polaroid ». */
export const PHOTO_POSES: Array<{
  name: string;
  detail: string;
  caption: string;
  expression: "rire" | "surprise" | "amoureuse" | "sourire" | "reveuse";
  romance?: number;
  complicity?: number;
  affinity?: number;
}> = [
  {
    name: "Cléa qui rit, prise sur le vif",
    detail: "Elle n'a pas eu le temps de se composer un visage.",
    caption: "Le rire, juste avant qu'elle ne se cache les yeux.",
    expression: "rire",
    complicity: 5,
    affinity: 3,
  },
  {
    name: "Cléa de profil, face au large",
    detail: "Le vent dans les cheveux, le menton levé.",
    caption: "Profil perdu dans la lumière du soir.",
    expression: "reveuse",
    romance: 5,
    affinity: 2,
  },
  {
    name: "Vous deux, bras dessus bras dessous",
    detail: "Un passant accepte de tenir l'appareil.",
    caption: "Nous deux, ce soir-là, à Nice.",
    expression: "amoureuse",
    romance: 6,
    affinity: 3,
  },
  {
    name: "Le paysage, sans personne",
    detail: "Juste la ville, comme elle était avant vous.",
    caption: "Nice, sans nous. Presque aussi beau.",
    expression: "sourire",
    affinity: 1,
  },
];

/** Carte du restaurant niçois (mini-jeu « carte-resto »). */
export const MENU_ITEMS: MenuItem[] = [
  { name: "Socca poivrée", price: 4, note: "La base. Brûlante, coupée au couteau.", hunger: 12, complicity: 3 },
  { name: "Pissaladière", price: 6, note: "Oignons confits, anchois, olives noires.", hunger: 14, affinity: 2 },
  { name: "Pan bagnat", price: 7, note: "Le sandwich niçois : thon, tomate, huile d'olive.", hunger: 16, complicity: 2 },
  { name: "Salade niçoise", price: 12, note: "Sans cuisson, sans triche : la vraie recette.", hunger: 12, energy: 6, affinity: 2 },
  { name: "Loup grillé au fenouil", price: 26, note: "Pêché le matin, grillé au feu de bois.", hunger: 22, romance: 6 },
  { name: "Pâtes à la truffe", price: 19, note: "Crème, parmesan, truffe noire râpée devant toi.", hunger: 20, romance: 4, complicity: 2 },
  { name: "Ratatouille du Vieux", price: 14, note: "Courgettes, aubergines, poivrons, thym.", hunger: 15, affinity: 3 },
  { name: "Tiramisu maison", price: 8, note: "À partager. Une seule cuillère, deux personnes.", hunger: 6, romance: 5, complicity: 3 },
  { name: "Glace Fenocchio (2 boules)", price: 5, note: "Tomate-basilic ou lavande. On ose.", hunger: 5, complicity: 4 },
  { name: "Verre de rosé de Provence", price: 6, note: "Frais, pâle, parfait à treize heures.", romance: 3, complicity: 2 },
];

/** Parfums du glacier. */
export const ICE_CREAM_FLAVORS: Array<{
  name: string;
  reaction: string;
  expression: "rire" | "surprise" | "amoureuse" | "sourire";
  complicity?: number;
  romance?: number;
  affinity?: number;
}> = [
  {
    name: "Tomate-basilic",
    reaction: "« Tu as osé ! » Elle goûte, écarquille les yeux. « …C'est génial. Je déteste que tu aies raison. »",
    expression: "surprise",
    complicity: 6,
  },
  {
    name: "Lavande",
    reaction: "« Ça sent le drap propre et l'été. » Elle ferme les yeux une seconde de trop.",
    expression: "amoureuse",
    romance: 5,
  },
  {
    name: "Olive noire",
    reaction: "« C'est… déroutant. » Elle en reprend une bouchée. « Déroutant et délicieux. Comme toi. »",
    expression: "rire",
    complicity: 5,
    affinity: 2,
  },
  {
    name: "Chocolat noir intense",
    reaction: "« Le classique qui ne trahit jamais. » Elle te tend sa cuillère sans un mot.",
    expression: "sourire",
    affinity: 3,
  },
  {
    name: "Citron de Menton",
    reaction: "« Acide, vif, ça réveille. » Elle grimace puis sourit. « Exactement ce qu'il me fallait. »",
    expression: "rire",
    complicity: 4,
    affinity: 2,
  },
  {
    name: "Fleur d'oranger",
    reaction: "« Ma grand-mère en mettait dans l'eau des pâtes. » Sa voix baisse d'un ton.",
    expression: "amoureuse",
    romance: 4,
    affinity: 3,
  },
];

/** Questions du quiz de complicité. */
export const QUIZ_QUESTIONS: Array<{
  question: string;
  options: string[];
  correct: number;
  success: string;
  fail: string;
}> = [
  {
    question: "Quel est le vrai nom du port de Nice ?",
    options: ["Port Lympia", "Port Masséna", "Port Garibaldi"],
    correct: 0,
    success: "« Lympia, du grec limen. Tu écoutais, finalement. »",
    fail: "« Lympia ! Du grec limen, le port. Je te l'ai dit ce matin… »",
  },
  {
    question: "Que signifie « Rauba-Capèu » en niçois ?",
    options: ["Celui qui a perdu son chapeau", "Le rocher des anges", "La porte du vent"],
    correct: 0,
    success: "« Exactement. Le vent d'ici vole les chapeaux depuis toujours. »",
    fail: "« Celui qui a perdu son chapeau. C'est le vent, tu te souviens ? »",
  },
  {
    question: "Combien de parfums propose Fenocchio ?",
    options: ["Environ 90", "Environ 30", "Environ 150"],
    correct: 0,
    success: "« Quatre-vingt-dix. Tu m'as écoutée, c'est dangereux. »",
    fail: "« Quatre-vingt-dix ! Presque cent. On n'a pas fini d'y retourner. »",
  },
];

/** Objets cadeaux. */
export const GIFT_OPTIONS: Array<{
  name: string;
  price: number;
  reaction: string;
  expression: "amoureuse" | "rire" | "reveuse" | "surprise";
  affinity?: number;
  romance?: number;
  complicity?: number;
  souvenir?: boolean;
}> = [
  {
    name: "Un bouquet de jasmin",
    price: 8,
    reaction: "« Ça sent le soir d'été sur une terrasse. » Elle le glisse dans ses cheveux.",
    expression: "amoureuse",
    romance: 6,
    affinity: 3,
    souvenir: true,
  },
  {
    name: "Un petit miroir de poche ancien",
    price: 15,
    reaction: "« Cent ans, et il reflète encore. » Elle te le tend : « Regarde-toi dedans, tu es bien. »",
    expression: "reveuse",
    romance: 4,
    complicity: 4,
    souvenir: true,
  },
  {
    name: "Une carte postale de Nice, écrite à l'encre",
    price: 2,
    reaction: "« Tu m'écris quoi ? » — « Reviens demain. » Elle la range sans la lire devant toi.",
    expression: "amoureuse",
    romance: 5,
    complicity: 3,
    souvenir: true,
  },
  {
    name: "Un coquillage ramassé sur les galets",
    price: 0,
    reaction: "« C'est le plus beau cadeau : il ne coûte rien et il vient d'ici. »",
    expression: "rire",
    affinity: 5,
    complicity: 5,
    souvenir: true,
  },
];

/** Observations aux jumelles. */
export const BINOCULAR_VIEWS: Array<{ name: string; text: string; complicity?: number; romance?: number }> = [
  {
    name: "Un voilier qui rentre au port",
    text: "« Il a mis trois heures à rentrer. Nous, on a toute la soirée. »",
    romance: 3,
  },
  {
    name: "Un avion qui descend vers l'aéroport",
    text: "« Quelqu'un arrive à Nice en ce moment. Il ne sait pas encore qu'il va tomber amoureux de cette ville. »",
    complicity: 3,
  },
  {
    name: "Un couple sur la jetée",
    text: "« Regarde-les. Ils se tiennent la main comme s'ils portaient un truc fragile. »",
    romance: 4,
  },
  {
    name: "Les mouettes sur les pontons",
    text: "« Elles ont l'air de tenir une réunion très sérieuse. »",
    complicity: 4,
  },
];

/** Répliques de trinque. */
export const TOAST_LINES: string[] = [
  "« À cette journée. » — « À celle qui vient. »",
  "« Aux inconnus qui deviennent importants. »",
  "« À Nice, qui nous a prêté sa lumière. »",
  "« À nous. » — « Tu vas vite. » — « Je sais. »",
];

/* ------------------------------------------------------------------ */
/*  Résolution des nœuds de dialogue (choice.next)                     */
/* ------------------------------------------------------------------ */

/**
 * Retrouve un nœud de dialogue par identifiant.
 *
 * `choice.next` peut désigner :
 *  - un nœud du script courant (`nodes[].id`),
 *  - un identifiant de beat (`BEAT_BY_ID`), résolu par l'appelant,
 *  - un identifiant de POI, dont on prend le premier nœud.
 * Renvoie `null` si rien ne correspond : l'appelant ferme alors le dialogue.
 */
export function findDialogueNode(
  script: { nodes: Array<{ id: string }> } | null,
  nodeId: string | null | undefined
): number {
  if (!script || !nodeId) return -1;
  return script.nodes.findIndex((n) => n.id === nodeId);
}

/* ------------------------------------------------------------------ */
/*  Dialogue libre : construction du script contextuel                 */
/* ------------------------------------------------------------------ */

/**
 * Construit le script du dialogue libre avec Cléa.
 *
 * Utilise `FREE_TALK` comme socle (réplique d'ouverture + repli), puis y
 * greffe les sujets contextuels de `talkTopics` (quartier, heure, repas,
 * drapeaux). Les activités disponibles sont proposées en fin de liste pour
 * que « Discuter » ne soit jamais un cul-de-sac.
 */
export function buildFreeTalkScript(
  state: GameState,
  district: string | null,
  activities: ActivityId[] = []
): DialogueScript {
  const topics = talkTopics(state, district).slice(0, 6);
  const opening = district
    ? `On est dans ${district}. Alors ? De quoi tu veux parler, là, maintenant ?`
    : FREE_TALK.nodes[0].clea;

  const choices: DialogueChoice[] = topics.map((t) => ({
    label: t.label,
    reply: t.reply,
    expression: t.expression,
    affinity: t.affinity,
    romance: t.romance,
    complicity: t.complicity,
    minutes: t.minutes,
  }));

  for (const id of activities) {
    const def = ACTIVITIES[id];
    choices.push({
      label: `« On fait ${def.title.toLowerCase()} ? »`,
      reply: def.intro,
      expression: "sourire",
      minutes: 0,
      activity: id,
    });
  }

  choices.push({
    label: "« On continue la balade. »",
    reply: "Je te suis. Toujours.",
    expression: "neutre",
    affinity: 1,
    minutes: 1,
  });

  return {
    poiId: FREE_TALK.poiId,
    title: district ? `Cléa — ${district}` : FREE_TALK.title,
    nodes: [{ id: "start", clea: opening, expression: "sourire", choices }],
  };
}

/* ------------------------------------------------------------------ */
/*  Répliques ambiantes (IDLE_LINES)                                   */
/* ------------------------------------------------------------------ */

/**
 * Choisit une réplique ambiante de Cléa, en évitant la dernière servie.
 * `seed` permet de rester déterministe en test.
 */
export function pickIdleLine(seed: number, last: string | null = null): string {
  if (IDLE_LINES.length === 0) return "";
  const start = Math.abs(Math.floor(seed)) % IDLE_LINES.length;
  for (let i = 0; i < IDLE_LINES.length; i++) {
    const line = IDLE_LINES[(start + i) % IDLE_LINES.length];
    if (line !== last) return line;
  }
  return IDLE_LINES[start];
}

/** Intervalle (en secondes réelles) entre deux répliques ambiantes. */
export const IDLE_LINE_INTERVAL_SECONDS = 42;

/* ------------------------------------------------------------------ */
/*  Activités : catalogue disponible selon le contexte                 */
/* ------------------------------------------------------------------ */

/**
 * Activités proposables à un instant donné : celles des POI déjà visités
 * ou du POI courant, plus celles débloquées par les drapeaux narratifs.
 * Sert au menu « Activités » du HUD et au dialogue libre.
 */
export function availableActivities(state: GameState, poiId: string | null): ActivityId[] {
  const ids = new Set<ActivityId>();
  const current = poiId ? activityForPoi(poiId) : null;
  if (current) ids.add(current);
  for (const visited of state.visited) {
    const id = activityForPoi(visited);
    if (id) ids.add(id);
  }
  if (state.flags["glacier-fenocchio"]) ids.add("glacier");
  if (state.flags["quiz-herbe"]) ids.add("quiz-complicite");
  if (state.flags["tour-pointu"]) ids.add("pointu");
  if (state.flags["fleurs-offertes"] || state.flags["objet-chine"]) ids.add("cadeau");
  if (state.lunch) ids.add("carte-resto");
  if (state.dinner) ids.add("trinquer");
  return [...ids];
}
