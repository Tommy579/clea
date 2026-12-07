/**
 * Rendu SSR des composants UI narratifs : attrape les erreurs runtime
 * (hooks, props manquantes, acces a des donnees mortes) que tsc ne voit pas.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const root = "/home/tom/Documents/projets/clea";
// Sortie DANS le projet : les modules compiles doivent resoudre react.
const out = mkdtempSync(join(root, ".tmp-ssr-"));
// Le projet est "type": "module" : on force CommonJS dans le dossier temporaire.
writeFileSync(join(out, "package.json"), JSON.stringify({ type: "commonjs" }));

try {
  execSync(
    `./node_modules/.bin/tsc src/date-nice/ActivityPanel.tsx src/date-nice/Dialogue.tsx src/date-nice/EndingPanel.tsx src/date-nice/StoryPanel.tsx src/date-nice/story.ts src/date-nice/storyboard.ts src/date-nice/data.ts src/date-nice/types.ts src/date-nice/store.ts --outDir ${out} --module commonjs --target es2020 --moduleResolution node --jsx react-jsx --skipLibCheck --noEmitOnError false`,
    { cwd: root, stdio: "pipe" }
  );
} catch {
  /* warnings tsc */
}

const require = createRequire(join(root, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const load = (name) => require(join(out, name));
const { ActivityPanel } = load("ActivityPanel.js");
const { DialoguePanel } = load("Dialogue.js");
const { EndingPanel } = load("EndingPanel.js");
const story = load("story.js");
const board = load("storyboard.js");
const data = load("data.js");
const store = load("store.js");

let failures = 0;
const check = (label, cond, detail = "") => {
  if (cond) console.log(`  OK   ${label}`);
  else {
    failures++;
    console.log(`  FAIL ${label} ${detail}`);
  }
};

const state = { ...store.createInitialState(), started: true, clockMinutes: 15 * 60 };

console.log("\n=== ActivityPanel : les 8 mini-jeux rendent ===");
for (const id of Object.keys(story.ACTIVITIES)) {
  let html = "";
  let err = null;
  try {
    html = renderToStaticMarkup(
      React.createElement(ActivityPanel, {
        activity: id,
        state,
        onFinish: () => {},
        onClose: () => {},
      })
    );
  } catch (e) {
    err = e;
  }
  check(
    `${id} rendu`,
    !err && html.length > 200,
    err ? err.message : `len=${html.length}`
  );
}

console.log("\n=== ActivityPanel : contenu reel des donnees ===");
const menuHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "carte-resto", state, onFinish: () => {}, onClose: () => {} })
);
check("MENU_ITEMS affiche Socca poivrée", menuHtml.includes("Socca poivrée"));
check("MENU_ITEMS affiche Tiramisu", menuHtml.includes("Tiramisu"));
check("prix affiches", menuHtml.includes("26 €"));

const quizHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "quiz-complicite", state, onFinish: () => {}, onClose: () => {} })
);
check("QUIZ_QUESTIONS affiche la 1re question", quizHtml.includes("vrai nom du port de Nice"));
check("QUIZ_QUESTIONS affiche Port Lympia", quizHtml.includes("Port Lympia"));

const giftHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "cadeau", state, onFinish: () => {}, onClose: () => {} })
);
check("GIFT_OPTIONS affiche le jasmin", giftHtml.includes("bouquet de jasmin"));
check("GIFT_OPTIONS affiche le coquillage", giftHtml.includes("coquillage"));

const binHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "jumelles", state, onFinish: () => {}, onClose: () => {} })
);
check("BINOCULAR_VIEWS affiche le voilier", binHtml.includes("voilier"));
check("vignette jumelles presente", binHtml.includes("dn-binocular__lens"));

const toastHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "trinquer", state, onFinish: () => {}, onClose: () => {} })
);
check("TOAST_LINES affiche « À cette journée »", toastHtml.includes("cette journée"));
check("TOAST_LINES affiche « À nous »", toastHtml.includes("À nous"));

const glacierHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "glacier", state, onFinish: () => {}, onClose: () => {} })
);
check("ICE_CREAM_FLAVORS affiche Tomate-basilic", glacierHtml.includes("Tomate-basilic"));

const pointuHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "pointu", state, onFinish: () => {}, onClose: () => {} })
);
check("POINTU_OPTIONS affiche Prendre la barre", pointuHtml.includes("Prendre la barre"));

const photoHtml = renderToStaticMarkup(
  React.createElement(ActivityPanel, { activity: "album-photo", state, onFinish: () => {}, onClose: () => {} })
);
check("PHOTO_POSES affiche un cadrage", photoHtml.includes("Cléa qui rit"));

console.log("\n=== DialoguePanel : noeuds multiples + badges ===");
const multiScript = data.DIALOGUES["quai-lunel"];
const dlgHtml = renderToStaticMarkup(
  React.createElement(DialoguePanel, {
    script: multiScript,
    expression: "sourire",
    onChoice: () => {},
    onClose: () => {},
  })
);
check("dialogue rendu", dlgHtml.length > 500);
check("choix next marque data-branch", dlgHtml.includes('data-branch="true"'));
check("script a bien 2 noeuds", multiScript.nodes.length === 2);
// Le badge d'activite est sur le 2e noeud (le 1er ne fait qu'y renvoyer) :
// on rend ce noeud directement pour verifier le badge.
const activityNodeScript = {
  ...multiScript,
  nodes: [multiScript.nodes[1]],
};
const actNodeHtml = renderToStaticMarkup(
  React.createElement(DialoguePanel, {
    script: activityNodeScript,
    expression: "rire",
    onChoice: () => {},
    onClose: () => {},
  })
);
check("choix activity marque data-activity", actNodeHtml.includes('data-activity="true"'));
check("badge activite affiche", actNodeHtml.includes("dn-choice__badge"));

console.log("\n=== EndingPanel : plus de « — » ===");
const emptyState = { ...state, ending: "complicite", clockMinutes: 23 * 60 };
const endHtml = renderToStaticMarkup(
  React.createElement(EndingPanel, { state: emptyState, onRestart: () => {}, onClose: () => {} })
);
check("ending rendu", endHtml.length > 500);
check("aucun tiret cadratin seul dans le recap", !/>—</.test(endHtml), endHtml.match(/>—</)?.join(""));
check("fallback petit-dejeuner present", endHtml.includes("On a sauté le café"));
check("fallback dejeuner present", endHtml.includes("Déjeuner avalé sur le pouce"));
check("badge non joué present", endHtml.includes("non joué"));

const fullState = {
  ...state,
  ending: "coup-de-foudre",
  clockMinutes: 23 * 60,
  morningSpot: "cafe-port",
  branch: "A",
  lunch: "pipo",
  dinner: "vins",
  flags: { "beat-morning": true, "beat-branch": true, "beat-lunch": true, "beat-dinner": true, "glacier-fenocchio": true, "coucher-rauba": true },
};
const fullHtml = renderToStaticMarkup(
  React.createElement(EndingPanel, { state: fullState, onRestart: () => {}, onClose: () => {} })
);
check("recap complet affiche le vrai nom du petit-dejeuner", fullHtml.includes("Café traditionnel du Port"));
check("recap complet affiche la glace", fullHtml.includes("Fenocchio, Place Rossetti"));
check("recap complet affiche le golden hour", fullHtml.includes("Rauba-Capèu, face au large"));
check("recap complet n'a plus de fallback matin", !fullHtml.includes("On a sauté le café"));

console.log("\n=== StoryPanel : options de beat avec activite ===");
const { StoryPanel } = load("StoryPanel.js");
const lunchBeat = board.BEAT_BY_ID["beat-lunch"];
const storyHtml = renderToStaticMarkup(
  React.createElement(StoryPanel, {
    beat: lunchBeat,
    clockLabel: "13:00",
    onChoose: () => {},
    onClose: () => {},
  })
);
check("StoryPanel rendu", storyHtml.length > 500);
check("StoryPanel liste les 4 dejeuners", lunchBeat.options.length === 4);

console.log(`\n${failures === 0 ? "TOUT OK" : `${failures} ECHEC(S)`}`);
rmSync(out, { recursive: true, force: true });
process.exit(failures === 0 ? 0 : 1);
