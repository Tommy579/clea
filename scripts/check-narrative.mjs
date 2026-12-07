/**
 * Verification runtime des mecaniques narratives (sans navigateur).
 *
 * Compile les modules TS en JS via esbuild-like transform de tsc, puis
 * execute les fonctions pures : nextBeat, clampClockToPendingBeat,
 * buildFreeTalkScript, pickIdleLine, activityForPoi, availableActivities,
 * recapFallback, et la resolution de `choice.next`.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const root = "/home/tom/Documents/projets/clea";
const out = mkdtempSync(join(tmpdir(), "clea-check-"));

try {
  execSync(
    `./node_modules/.bin/tsc src/date-nice/story.ts src/date-nice/storyboard.ts src/date-nice/data.ts src/date-nice/types.ts src/date-nice/store.ts --outDir ${out} --module commonjs --target es2020 --moduleResolution node --skipLibCheck --noEmitOnError false`,
    { cwd: root, stdio: "pipe" }
  );
} catch {
  // tsc sort en code != 0 sur warnings ; on verifie juste que les .js existent.
}

// tsc en module commonjs laisse les imports relatifs sans extension : Node
// les resout quand meme via require, donc on passe par createRequire.
const require = createRequire(join(out, "index.js"));
const mod = async (name) => require(join(out, name));

let failures = 0;
const check = (label, cond, detail = "") => {
  if (cond) {
    console.log(`  OK   ${label}`);
  } else {
    failures++;
    console.log(`  FAIL ${label} ${detail}`);
  }
};

const story = await mod("story.js");
const board = await mod("storyboard.js");
const data = await mod("data.js");
const store = await mod("store.js");

console.log("\n=== 1. Donnees narratives branchees ===");
check("ACTIVITIES a 8 activites", Object.keys(story.ACTIVITIES).length === 8);
check("MENU_ITEMS non vide", story.MENU_ITEMS.length === 10);
check("QUIZ_QUESTIONS a 3 questions", story.QUIZ_QUESTIONS.length === 3);
check("GIFT_OPTIONS a 4 cadeaux", story.GIFT_OPTIONS.length === 4);
check("BINOCULAR_VIEWS a 4 vues", story.BINOCULAR_VIEWS.length === 4);
check("TOAST_LINES a 4 toasts", story.TOAST_LINES.length === 4);
check("IDLE_LINES non vide", data.IDLE_LINES.length === 8);
check("FREE_TALK existe", Boolean(data.FREE_TALK?.nodes?.length));
check("BEAT_BY_ID resout beat-morning", Boolean(board.BEAT_BY_ID["beat-morning"]));

console.log("\n=== 2. DAY_LENGTH_MINUTES pilote l'horloge ===");
check(
  "CLOCK_MINUTES_PER_SECOND derive de DAY_LENGTH_MINUTES",
  Math.abs(data.CLOCK_MINUTES_PER_SECOND - data.DAY_LENGTH_MINUTES / data.DAY_REAL_SECONDS) < 1e-9,
  `got ${data.CLOCK_MINUTES_PER_SECOND}`
);
check("DAY_LENGTH_MINUTES = 840", data.DAY_LENGTH_MINUTES === 840);

console.log("\n=== 3. choice.next : noeuds multiples ===");
const multiNode = Object.entries(data.DIALOGUES).filter(([, s]) => s.nodes.length > 1);
check("des scripts ont plusieurs noeuds", multiNode.length >= 5, `got ${multiNode.length}`);
let danglingNext = [];
for (const [poiId, script] of Object.entries(data.DIALOGUES)) {
  for (const node of script.nodes) {
    for (const choice of node.choices) {
      if (!choice.next) continue;
      const inScript = script.nodes.some((n) => n.id === choice.next);
      const isBeat = Boolean(board.BEAT_BY_ID[choice.next]);
      const isPoi = Boolean(data.DIALOGUES[choice.next]);
      if (!inScript && !isBeat && !isPoi) danglingNext.push(`${poiId}/${node.id} -> ${choice.next}`);
    }
  }
}
check("aucun choice.next orphelin", danglingNext.length === 0, danglingNext.join(", "));

console.log("\n=== 4. choice.activity / option.activity cables ===");
const activityChoices = [];
for (const [poiId, script] of Object.entries(data.DIALOGUES)) {
  for (const node of script.nodes) {
    for (const choice of node.choices) {
      if (choice.activity) activityChoices.push(`${poiId}:${choice.activity}`);
    }
  }
}
check("des choix declenchent une activite", activityChoices.length >= 5, activityChoices.join(", "));
const beatActivities = board.BEATS.flatMap((b) => b.options.filter((o) => o.activity));
check("des options de beat declenchent une activite", beatActivities.length >= 4, `${beatActivities.length}`);

console.log("\n=== 5. activityForPoi / availableActivities ===");
check("jumelles-port -> jumelles", story.activityForPoi("jumelles-port") === "jumelles");
check("fenocchio -> glacier", story.activityForPoi("fenocchio") === "glacier");
check("fleuriste-saleya -> cadeau", story.activityForPoi("fleuriste-saleya") === "cadeau");
check("photographe-rue -> album-photo", story.activityForPoi("photographe-rue") === "album-photo");
check("POI inconnu -> null", story.activityForPoi("inexistant") === null);
const st0 = store.createInitialState();
check("availableActivities vide au depart", story.availableActivities(st0, null).length === 0);
const st1 = { ...st0, visited: ["jumelles-port", "fenocchio"] };
const avail = story.availableActivities(st1, "jumelles-port");
check("availableActivities inclut jumelles+glacier", avail.includes("jumelles") && avail.includes("glacier"), avail.join(","));

console.log("\n=== 6. buildFreeTalkScript (FREE_TALK branche) ===");
const freeScript = story.buildFreeTalkScript(st0, "Port Lympia", ["jumelles", "cadeau"]);
check("script libre a un noeud", freeScript.nodes.length === 1);
check("script libre a des choix", freeScript.nodes[0].choices.length > 3);
check(
  "script libre propose les activites",
  freeScript.nodes[0].choices.filter((c) => c.activity).length === 2
);
check("script libre garde une sortie", freeScript.nodes[0].choices.some((c) => c.label.includes("balade")));
check("poiId __free__", freeScript.poiId === "__free__");

console.log("\n=== 7. pickIdleLine (IDLE_LINES) ===");
const l1 = story.pickIdleLine(0, null);
const l2 = story.pickIdleLine(0, l1);
check("pickIdleLine renvoie une ligne connue", data.IDLE_LINES.includes(l1));
check("pickIdleLine evite la repetition", l1 !== l2, `${l1} / ${l2}`);
check("pickIdleLine deterministe", story.pickIdleLine(3, null) === story.pickIdleLine(3, null));

console.log("\n=== 8. nextBeat : plus de saut silencieux ===");
// Beat du matin non fait, horloge a 15h : l'ancienne regle (end+90) le sautait.
const lateMorning = { ...st0, clockMinutes: 15 * 60 };
const lateBeat = board.nextBeat(lateMorning);
check(
  "petit-dejeuner non fait n'expire plus a 15h",
  lateBeat?.id === "beat-morning",
  `got ${lateBeat?.id}`
);
// Horloge a 23h : denouement, pas de beat.
check("23h -> plus de beat", board.nextBeat({ ...st0, clockMinutes: 23 * 60 }) === null);
// Beat fait : on passe au suivant.
const morningDone = { ...st0, clockMinutes: 12 * 60, flags: { "beat-morning": true } };
check("beat fait -> beat suivant", board.nextBeat(morningDone)?.id === "beat-branch");

console.log("\n=== 9. clampClockToPendingBeat : l'acte ne se referme plus ===");
const atCeiling = { ...st0, clockMinutes: 11 * 60 - 1 };
const capped = board.clampClockToPendingBeat(atCeiling, 15 * 60);
check("horloge plafonnee a la fin de l'acte I", capped === 11 * 60 - 1, `got ${capped}`);
check("isClockHeldByBeat vrai au plafond", board.isClockHeldByBeat(atCeiling) === true);
const early = { ...st0, clockMinutes: 9 * 60 + 10 };
check("pas de plafond tot dans l'acte", board.clampClockToPendingBeat(early, 9 * 60 + 20) === 9 * 60 + 20);
check("pas de plafond si tout est fait", board.clampClockToPendingBeat(
  { ...st0, clockMinutes: 22 * 60, flags: Object.fromEntries(board.BEATS.map((b) => [b.doneFlag, true])) },
  22 * 60 + 30
) === 22 * 60 + 30);

console.log("\n=== 10. recapFallback : plus de « — » ===");
for (const beat of board.BEATS) {
  const fb = board.recapFallback(beat.id);
  check(`fallback ${beat.id} non vide et != « — »`, Boolean(fb) && fb !== "—", fb);
}
check("fallback inconnu generique", board.recapFallback("xyz").length > 0);

console.log("\n=== 11. store : applyDeltas / setClock coherents ===");
const s = store.createInitialState();
const gs = new store.GameStore();
gs.state = { ...s, started: true };
gs.applyDeltas({ affinity: 10, minutes: 30 });
check("affinite appliquee", gs.state.affinity === 30, `${gs.state.affinity}`);
check("horloge avancee", gs.state.clockMinutes === data.DAY_START_MINUTES + 30);
check("phase recalculee", gs.state.phase === data.phaseForMinutes(gs.state.clockMinutes));
gs.setClock(20 * 60);
check("acte recalcule a 20h", gs.state.act === "acte6", gs.state.act);
check("tenue recalculee a 20h", gs.state.cleaOutfit === "soir", gs.state.cleaOutfit);

console.log("\n=== 12. Quiz / cadeaux / toasts : donnees exploitables ===");
check("chaque question a 3 options", story.QUIZ_QUESTIONS.every((q) => q.options.length === 3));
check("chaque question a un index correct valide", story.QUIZ_QUESTIONS.every((q) => q.correct >= 0 && q.correct < q.options.length));
check("chaque cadeau a une reaction", story.GIFT_OPTIONS.every((g) => g.reaction.length > 10));
check("chaque vue jumelles a un texte", story.BINOCULAR_VIEWS.every((v) => v.text.length > 10));
check("POINTU_OPTIONS non vide", story.POINTU_OPTIONS.length === 4);
check("PHOTO_POSES non vide", story.PHOTO_POSES.length === 4);

console.log(`\n${failures === 0 ? "TOUT OK" : `${failures} ECHEC(S)`}`);
rmSync(out, { recursive: true, force: true });
process.exit(failures === 0 ? 0 : 1);
