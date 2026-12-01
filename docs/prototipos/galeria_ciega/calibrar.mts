// Calibrates the criterion of §5.3 (docs/ESPECIFICACION_MERMAID_LAYOUT.md) on the author's votes
// in the three rounds of the blind gallery:
// - round 1: clave.json and votos/;
// - round 2: ronda2/clave.json and ronda2/votos/;
// - round 4, the B2 prototype against smart: docs/prototipos/optimizador/salida/ronda4/, and
//   round 5, path A's rules against smart: docs/prototipos/reglas/salida/ronda5/, also kept out;
// - round 3, the ceiling experiment (the sketch of the author's description against smart), on
//   the author's real diagrams: docs/prototipos/techo/ronda3/ (clave.json, votos/votos/,
//   medidas.json), kept out of the repository; it counts when it is on this machine.
// Every drawing is measured with the criterion's own measures by forma.mts (medidas-forma.json,
// and ronda3/medidas.json); without them, the measures saved with each round. The votes are
// saved from each gallery's database as one JSON file per pair. Writes calibracion.md and
// criterio.json next to this file.
//   npx tsx docs/prototipos/galeria_ciega/calibrar.mts
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Measures } from "./medidas.mts";

const here = dirname(fileURLToPath(import.meta.url));

const FEATURES = [
  "legibility",
  "economy",
  "proportion",
  "balance",
  "contact",
  "exits",
  "returns",
  "crossings",
  "sizes",
  "grid",
  "straight",
] as const;
type Feature = (typeof FEATURES)[number];
const NAMES: Record<Feature, string> = {
  legibility: "Legibilidad",
  economy: "Economía",
  proportion: "Proporción",
  balance: "Equilibrio",
  contact: "Contacto",
  exits: "Salidas limpias",
  returns: "Retornos",
  crossings: "Cruces y quiebres",
  sizes: "Cajas iguales",
  grid: "Retícula",
  straight: "Aristas rectas",
};

interface Side {
  candidato: string;
  escala: number;
  alto: number;
  medidas?: Measures;
}
interface KeyEntry {
  id: string;
  ronda: number;
  diagrama: string;
  tipo: string;
  A: Side;
  B: Side;
}
const readJson = <T,>(...path: string[]) =>
  JSON.parse(readFileSync(join(here, ...path), "utf8")) as T;
const readVotes = (dir: string) =>
  Object.fromEntries(
    readdirSync(join(here, dir))
      .filter((f) => f.endsWith(".json"))
      .map((f) => [f.replace(/\.json$/, ""), readJson<{ voto: string | null }>(dir, f)]),
  );
const round1 = readJson<KeyEntry[]>("clave.json").map((k) => ({ ...k, ronda: 1 }));
const measures1 = readJson<Record<string, { A: Measures; B: Measures }>>("medidas.json");
const round2 = existsSync(join(here, "ronda2/clave.json"))
  ? readJson<KeyEntry[]>("ronda2", "clave.json").map((k) => ({ ...k, ronda: 2 }))
  : [];
const THIRD = "../techo/ronda3";
const round3 = existsSync(join(here, THIRD, "medidas.json"))
  ? readJson<KeyEntry[]>(THIRD, "clave.json").map(
      // The title stays out: only the diagram's number goes to the report.
      ({ id, diagrama, A, B }) => ({ id, diagrama, A, B, ronda: 3, tipo: "boceto-smart" }),
    )
  : [];
const FOURTH = "../optimizador/salida/ronda4";
const round4 = existsSync(join(here, FOURTH, "medidas.json"))
  ? readJson<KeyEntry[]>(FOURTH, "clave.json").map(({ id, diagrama, A, B }) => ({
      id,
      diagrama,
      A,
      B,
      ronda: 4,
      tipo: "optimizador-smart",
    }))
  : [];
const FIFTH = "../reglas/salida/ronda5";
const round5 = existsSync(join(here, FIFTH, "medidas.json"))
  ? readJson<KeyEntry[]>(FIFTH, "clave.json").map(({ id, diagrama, A, B }) => ({
      id,
      diagrama,
      A,
      B,
      ronda: 5,
      tipo: "reglas-smart",
    }))
  : [];
const key: KeyEntry[] = [...round1, ...round2, ...round3, ...round4, ...round5];
const measures: Record<string, { A: Measures; B: Measures }> = {
  ...measures1,
  ...Object.fromEntries(round2.map((k) => [k.id, { A: k.A.medidas!, B: k.B.medidas! }])),
  ...(existsSync(join(here, "medidas-forma.json"))
    ? readJson<Record<string, { A: Measures; B: Measures }>>("medidas-forma.json")
    : {}),
  ...(round3.length
    ? readJson<Record<string, { A: Measures; B: Measures }>>(THIRD, "medidas.json")
    : {}),
  ...(round4.length
    ? readJson<Record<string, { A: Measures; B: Measures }>>(FOURTH, "medidas.json")
    : {}),
  ...(round5.length
    ? readJson<Record<string, { A: Measures; B: Measures }>>(FIFTH, "medidas.json")
    : {}),
};
const votes: Record<string, { voto: string | null; motivos?: string[] }> = {
  ...readVotes("votos"),
  ...(round2.length ? readVotes("ronda2/votos") : {}),
  ...(round3.length ? readVotes(`${THIRD}/votos/votos`) : {}),
  ...(round4.length ? readVotes(`${FOURTH}/votos/votos`) : {}),
  ...(round5.length ? readVotes(`${FIFTH}/votos/votos`) : {}),
};
/** Pairs whose two drawings came out the same (a generator slip): they say nothing. */
const sameDrawing = (k: KeyEntry) =>
  JSON.stringify(measures[k.id]?.A) === JSON.stringify(measures[k.id]?.B);
const skipped = key.filter((k) => votes[k.id]?.voto && sameDrawing(k));

/** A pair: feature differences A − B and the vote (+1 A, −1 B, 0 equal). */
interface Pair {
  id: string;
  tipo: string;
  diagrama: string;
  x: number[];
  y: number;
  m: { A: Measures; B: Measures };
}
const pairs: (Pair & { ronda: number })[] = key
  .filter((k) => votes[k.id]?.voto && !sameDrawing(k))
  .map((k) => {
    const m = measures[k.id]!;
    const v = votes[k.id]!.voto;
    return {
      id: k.id,
      ronda: k.ronda,
      tipo: k.tipo,
      diagrama: k.diagrama,
      m,
      x: FEATURES.map((f) => m.A[f] - m.B[f]),
      y: v === "A" ? 1 : v === "B" ? -1 : 0,
    };
  });
/** Smallest print scale the author accepted in the gallery was 0.54: the hard floor is 0.5. */
const MIN_SCALE = 0.5;
/** Hard conditions of §5.3: a candidate that fails one loses to one that passes them all. */
const fails = (m: Measures) =>
  m.scale < MIN_SCALE || m.looseEnds > 0 || m.edgesThroughBoxes > 0 || m.nodeOverlaps > 0;
/** +1 or −1 when the hard conditions decide the pair, 0 when the score has to. */
const hard = (p: Pair) => (fails(p.m.A) === fails(p.m.B) ? 0 : fails(p.m.A) ? -1 : 1);
const decisive = pairs.filter((p) => p.y !== 0 && hard(p) === 0);

// Standardise each difference by its spread over all pairs.
const spread = FEATURES.map((_, j) => {
  const v = pairs.map((p) => p.x[j]!);
  const mean = v.reduce((s, a) => s + a, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, a) => s + (a - mean) ** 2, 0) / v.length);
  return sd > 1e-9 ? sd : 1;
});
const z = (p: Pair, use: boolean[]) => p.x.map((v, j) => (use[j] ? v / spread[j]! : 0));

/** L2-regularised logistic regression without intercept (the criterion is symmetric in A, B). */
function fit(train: Pair[], use: boolean[], lambda: number): number[] {
  const w = FEATURES.map(() => 0);
  const X = train.map((p) => z(p, use));
  for (let it = 0; it < 3000; it++) {
    const g = w.map((wj) => -lambda * wj);
    X.forEach((x, i) => {
      const yi = train[i]!.y;
      const s = x.reduce((a, v, j) => a + v * w[j]!, 0);
      const p = 1 / (1 + Math.exp(yi * s));
      x.forEach((v, j) => (g[j]! += yi * v * p));
    });
    w.forEach((_, j) => (w[j]! += (0.5 / train.length) * g[j]!));
  }
  return w;
}
const score = (p: Pair, w: number[], use: boolean[]) =>
  z(p, use).reduce((a, v, j) => a + v * w[j]!, 0);

/** Leave-one-out scores: each pair scored by a model fitted without it. */
function looScores(use: boolean[], lambda: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of pairs) {
    const w = fit(
      decisive.filter((q) => q.id !== p.id),
      use,
      lambda,
    );
    out.set(p.id, score(p, w, use));
  }
  return out;
}
const decisiveAccuracy = (s: Map<string, number>) =>
  decisive.filter((p) => Math.sign(s.get(p.id)!) === p.y).length / decisive.length;
/** The criterion's answer: hard conditions first, then the score ("equal" under the margin). */
const predict = (p: Pair, v: number, margin: number) =>
  hard(p) || (Math.abs(v) < margin ? 0 : Math.sign(v));
/** Three-way accuracy over every voted pair. */
const threeWay = (s: Map<string, number>, margin: number) =>
  pairs.filter((p) => predict(p, s.get(p.id)!, margin) === p.y).length / pairs.length;

const ALL = FEATURES.map(() => true);
/** Feature sets fixed beforehand, not selected on the votes (too few for a stable selection). */
const VARIANTS: { name: string; use: boolean[] }[] = [
  { name: "todas las medidas", use: ALL },
  {
    name: "las de los motivos del autor (economía, legibilidad, equilibrio, retornos)",
    use: FEATURES.map((f) => ["economy", "legibility", "balance", "returns"].includes(f)),
  },
  { name: "solo economía", use: FEATURES.map((f) => f === "economy") },
];
const lambdas = [0.03, 0.1, 0.3, 1, 3];
const margins = [0, 0.1, 0.2, 0.3, 0.5, 0.75, 1];
const results = VARIANTS.map((v) => {
  const byLambda = lambdas.map((l) => ({ l, s: looScores(v.use, l) }));
  const bestL = byLambda.reduce((a, b) =>
    decisiveAccuracy(b.s) > decisiveAccuracy(a.s) + 1e-9 ? b : a,
  );
  const m = margins.reduce((a, b) => (threeWay(bestL.s, b) > threeWay(bestL.s, a) + 1e-9 ? b : a));
  return { ...v, lambda: bestL.l, loo: bestL.s, margin: m, acc: threeWay(bestL.s, m) };
});
const chosen = results.reduce((a, b) => (b.acc > a.acc + 1e-9 ? b : a));

/**
 * Stepped rules: hard conditions; then, step by step, the drawing better by more than the step's
 * threshold in that step's measure wins (economy: the more compact, by a share of the page;
 * balance: the better centred…); if no step decides, equal. Each order of steps is fixed
 * beforehand; its thresholds are chosen on the votes, and the agreement is measured with each
 * pair left out, also when choosing the thresholds.
 */
const pct = (v: number) => `${Math.round(v * 100)} %`;
type StepMeasure = "economy" | "balance" | "proportion" | "exits" | "grid" | "straight";
const GRID: Record<StepMeasure, number[]> = {
  economy: [0, 0.02, 0.05, 0.1, 0.15, 0.2, 0.3],
  balance: [0, 0.02, 0.05, 0.1, 0.2],
  proportion: [0, 0.1, 0.2, 0.3, 0.5, 0.75],
  exits: [0, 0.05, 0.1, 0.2],
  grid: [0, 0.05, 0.1, 0.15, 0.2],
  straight: [0, 0.1, 0.2, 0.3],
};
const ORDERS: StepMeasure[][] = [
  ["economy", "balance"],
  ["economy", "balance", "proportion"],
  ["economy", "proportion", "balance"],
  ["economy", "balance", "exits"],
  ["economy", "exits", "balance"],
  ["exits", "economy", "balance"],
  ["grid", "economy", "balance"],
  ["economy", "grid", "balance"],
  ["straight", "economy", "balance"],
  ["grid", "straight", "economy"],
];
const steppedBy = (steps: StepMeasure[], t: number[]) => (p: Pair) => {
  if (hard(p)) return hard(p);
  for (const [i, f] of steps.entries()) {
    const d = p.m.A[f] - p.m.B[f];
    if (Math.abs(d) > t[i]!) return Math.sign(d);
  }
  return 0;
};
const combos = (steps: StepMeasure[]): number[][] =>
  steps.reduce<number[][]>((acc, f) => acc.flatMap((t) => GRID[f].map((v) => [...t, v])), [[]]);
const accuracyOf = (rule: (p: Pair) => number, set: Pair[]) =>
  set.filter((p) => rule(p) === p.y).length / set.length;
const bestFor = (steps: StepMeasure[], train: Pair[]) => {
  let best = { t: [] as number[], acc: -1 };
  for (const t of combos(steps)) {
    const acc = accuracyOf(steppedBy(steps, t), train);
    if (acc > best.acc + 1e-9) best = { t, acc };
  }
  return best;
};
const steppedRules = ORDERS.map((steps) => {
  const loo =
    pairs.filter((p) => {
      const t = bestFor(
        steps,
        pairs.filter((q) => q.id !== p.id),
      ).t;
      return steppedBy(steps, t)(p) === p.y;
    }).length / pairs.length;
  const all = bestFor(steps, pairs);
  return { steps, loo, ...all };
});
const STEP_NAMES: Record<StepMeasure, string> = {
  economy: "más compacto",
  balance: "mejor centrado",
  proportion: "mejor proporcionado",
  exits: "salidas más limpias",
  grid: "mejor en retícula",
  straight: "aristas más rectas",
};
const describeSteps = (r: { steps: StepMeasure[]; t: number[] }) =>
  r.steps.map((f, i) => `${STEP_NAMES[f]} (> ${r.t[i]})`).join(", luego ");
// The rule kept: the best agreement with each pair left out; on a tie, the fewer steps.
const steppedBest = steppedRules.reduce((a, b) =>
  b.loo > a.loo + 1e-9 || (Math.abs(b.loo - a.loo) < 1e-9 && b.steps.length < a.steps.length)
    ? b
    : a,
);
const stepped = steppedBy(steppedBest.steps, steppedBest.t);
const steppedLoo = steppedBest.loo;
const steppedMisses = pairs.filter((p) => stepped(p) !== p.y);
const byRound = (rule: (p: Pair) => number) =>
  [1, 2, 3, 4, 5].map((r) => {
    const set = pairs.filter((p) => p.ronda === r);
    return `ronda ${r}: ${set.length ? pct(accuracyOf(rule, set)) : "—"} de ${set.length}`;
  });
const byType = (rule: (p: Pair) => number) =>
  [...new Set(pairs.map((p) => p.tipo))].map((tipo) => {
    const set = pairs.filter((p) => p.tipo === tipo);
    return `${tipo}: ${pct(accuracyOf(rule, set))} de ${set.length}`;
  });
const { use, lambda, loo, margin } = chosen;
const dropped: string[] = [];
const byLambda = lambdas.map((l) => ({ l, acc: decisiveAccuracy(looScores(use, l)) }));
const hardDecided = pairs.filter((p) => hard(p) !== 0);
const hardRight = hardDecided.filter((p) => hard(p) === p.y).length;

// The 25 % hold-out of §5.4 (fixed, seeded), as a second check.
let seed = 20261128;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const order = [...pairs].sort(() => rand() - 0.5);
const held = new Set(order.slice(0, Math.round(pairs.length / 4)).map((p) => p.id));
const wHold = fit(
  decisive.filter((p) => !held.has(p.id)),
  use,
  lambda,
);
const heldPairs = pairs.filter((p) => held.has(p.id));
const heldAcc =
  heldPairs.filter((p) => {
    return predict(p, score(p, wHold, use), margin) === p.y;
  }).length / heldPairs.length;

// Reference rules
const rule = (pick: (p: Pair) => number) =>
  pairs.filter((p) => pick(p) === p.y).length / pairs.length;
const larger = (a: number, b: number, tol: number) => (Math.abs(a - b) <= tol ? 0 : a > b ? 1 : -1);
const refScale = rule((p) => larger(p.m.A.scale, p.m.B.scale, 0.02));
const refShort = rule((p) => larger(-p.m.A.printedHeight, -p.m.B.printedHeight, 8));
const classicSmart = pairs.filter((p) => p.tipo === "classic-smart");
const refClassic =
  classicSmart.filter((p) => {
    const k = key.find((k) => k.id === p.id)!;
    return (k.A.candidato.startsWith("classic") ? 1 : -1) === p.y;
  }).length / classicSmart.length;
const equalW = FEATURES.map(() => 1);
const eqScores = new Map(pairs.map((p) => [p.id, score(p, equalW, ALL)]));
const refEqual = Math.max(...margins.map((m) => threeWay(eqScores, m)));
const refHardClassic =
  classicSmart.filter((p) => {
    const k = key.find((k) => k.id === p.id)!;
    return (hard(p) || (k.A.candidato.startsWith("classic") ? 1 : -1)) === p.y;
  }).length / classicSmart.length;

// Final weights, fitted on every decisive vote; in raw units for Q(c) = Σ wᵢ·mᵢ(c).
const wStd = fit(decisive, use, lambda);
const wRaw = wStd.map((w, j) => (use[j] ? w / spread[j]! : 0));
const misses = pairs.filter((p) => predict(p, loo.get(p.id)!, margin) !== p.y);

writeFileSync(
  join(here, "criterio.json"),
  JSON.stringify(
    {
      fecha: new Date().toISOString().slice(0, 10),
      votos: pairs.length,
      regla: "escalonada",
      escala_minima: MIN_SCALE,
      pasos: steppedBest.steps.map((f, i) => ({ medida: f, umbral: steppedBest.t[i] })),
      coincidencia_dejando_fuera: Number(steppedLoo.toFixed(3)),
      coincidencia_con_todos: Number(steppedBest.acc.toFixed(3)),
      pares_omitidos_por_mismo_dibujo: skipped.map((k) => k.id),
      modelo_de_pesos: {
        variante: chosen.name,
        lambda,
        margen: margin,
        coincidencia_dejando_fuera: Number(threeWay(loo, margin).toFixed(3)),
        pesos: Object.fromEntries(
          FEATURES.map((f, j) => [f, use[j] ? Number(wRaw[j]!.toFixed(4)) : null]),
        ),
      },
    },
    null,
    2,
  ) + "\n",
);

const md = [
  "# Calibración del criterio (§5.3–§5.4)",
  "",
  `Generado por \`calibrar.mts\` con ${pairs.length} votos (${pairs.filter((p) => p.y !== 0).length} con preferencia, ${pairs.filter((p) => p.y === 0).length} «iguales»).`,
  "",
  "## Coincidencia con el autor",
  "",
  `Condiciones obligatorias (letra ≥ ${MIN_SCALE}, flechas que tocan su forma, ninguna arista a través de una caja, sin solapes): deciden ${hardDecided.length} pares y aciertan en ${hardRight}.`,
  "",
  "| Conjunto de medidas (después de las condiciones obligatorias) | λ | Margen | Coincidencia, dejando cada par fuera |",
  "| --- | --- | --- | --- |",
  ...results.map(
    (r) =>
      `| ${r === chosen ? "**" + r.name + "**" : r.name} | ${r.lambda} | ${r.margin} | ${pct(r.acc)} |`,
  ),
  "",
  "**Reglas escalonadas** (condiciones obligatorias y luego los pasos, en orden; si ninguno decide, iguales). Umbrales elegidos con los votos; coincidencia dejando cada par fuera, también al elegir los umbrales:",
  "",
  "| Pasos | Umbrales con todos los votos | Dejando cada par fuera | Con todos |",
  "| --- | --- | --- | --- |",
  ...steppedRules.map(
    (r) =>
      `| ${r === steppedBest ? "**" + r.steps.map((f) => STEP_NAMES[f]).join(" → ") + "**" : r.steps.map((f) => STEP_NAMES[f]).join(" → ")} | ${r.t.join(", ")} | ${pct(r.loo)} | ${pct(r.acc)} |`,
  ),
  "",
  `Regla elegida: ${describeSteps(steppedBest)}. Por ronda: ${byRound(stepped).join("; ")}. Por tipo de par: ${byType(stepped).join("; ")}.`,
  "",
  skipped.length
    ? `Pares omitidos porque sus dos dibujos son iguales (mismas medidas): ${skipped.map((k) => k.id).join(", ")}.`
    : "",
  "",
  "| Criterio | Coincidencia |",
  "| --- | --- |",
  `| **Calibrado**, dejando cada par fuera al ajustar (tres opciones: A, B, iguales) | **${pct(threeWay(loo, margin))}** |`,
  `| Calibrado, solo pares con preferencia, dejando cada par fuera | ${pct(decisiveAccuracy(loo))} |`,
  `| Calibrado, 25 % de pares reservados (${heldPairs.length} pares) | ${pct(heldAcc)} |`,
  `| Referencia: gana la letra más grande (el piso anterior) | ${pct(refScale)} |`,
  `| Referencia: gana el más bajo | ${pct(refShort)} |`,
  `| Referencia: pesos iguales, mejor margen | ${pct(refEqual)} |`,
  `| Referencia: siempre \`classic\` (solo pares \`classic\`–\`smart\`) | ${pct(refClassic)} |`,
  `| Referencia: condiciones obligatorias y, si no deciden, \`classic\` (solo pares \`classic\`–\`smart\`) | ${pct(refHardClassic)} |`,
  "",
  "## Pesos",
  "",
  `Regularización λ = ${lambda} (elegida dejando cada par fuera: ${byLambda.map((b) => `${b.l} → ${pct(b.acc)}`).join(", ")}). Margen para «iguales»: ${margin} en la escala estandarizada.`,
  "",
  `Conjunto elegido: ${chosen.name}.`,
  "",
  "| Medida | Usada | Peso (unidades de la medida) | Peso estandarizado |",
  "| --- | --- | --- | --- |",
  ...FEATURES.map(
    (f, j) =>
      `| ${NAMES[f]} | ${use[j] ? "sí" : "no"} | ${use[j] ? wRaw[j]!.toFixed(3) : "—"} | ${use[j] ? wStd[j]!.toFixed(2) : "—"} |`,
  ),
  "",
  dropped.length
    ? `Medidas quitadas porque no mejoran la coincidencia: ${dropped.join("; ")}.`
    : "No se quitó ninguna medida.",
  "",
  "## Pares en que la regla escalonada no coincide",
  "",
  "| Par | Tipo | Diagrama | Voto | Regla |",
  "| --- | --- | --- | --- | --- |",
  ...steppedMisses.map((p) => {
    const k = key.find((k) => k.id === p.id)!;
    const name = (y: number) => (y === 1 ? k.A.candidato : y === -1 ? k.B.candidato : "iguales");
    return `| ${p.id} | ${p.tipo} | ${p.diagrama} | ${name(p.y)} | ${name(stepped(p))} |`;
  }),
  "",
  "## Pares en que el modelo de pesos no coincide",
  "",
  "| Par | Tipo | Diagrama | Voto | Puntuación |",
  "| --- | --- | --- | --- | --- |",
  ...misses.map((p) => {
    const k = key.find((k) => k.id === p.id)!;
    const vote = p.y === 1 ? k.A.candidato : p.y === -1 ? k.B.candidato : "iguales";
    return `| ${p.id} | ${p.tipo} | ${p.diagrama} | ${vote} | ${loo.get(p.id)!.toFixed(2)} |`;
  }),
  "",
];
writeFileSync(join(here, "calibracion.md"), md.join("\n"));
console.log(md.join("\n"));
