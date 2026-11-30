#!/usr/bin/env node
/**
 * Translate the English demo content that older versions persisted into the
 * local JSON store (`.data/store.json`, gitignored) to Portuguese.
 *
 * The demo fixtures (`src/fixtures`, `src/lib/server/demo.ts`) are Portuguese
 * now, but a workspace keeps whatever text it saved the first time it was
 * touched, so existing local stores still show the old English text.
 *
 *   pnpm translate:demo-data           dry run: lists what would change
 *   pnpm translate:demo-data --apply   writes the store (backup first)
 *
 * Stop the dev server before applying, or restart it afterwards: it caches the
 * store in memory and would write the old text back.
 *
 * Only exact matches of the known demo strings, in specific fields, are
 * replaced. Text you typed or edited is never touched.
 */
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const file = path.resolve(process.cwd(), ".data/store.json");

if (!fs.existsSync(file)) {
  console.error(`No store found at ${file}`);
  process.exit(1);
}

const TEXT = {
  // occurrences
  "Leak in bathroom ceiling": "Infiltração no teto da casa de banho",
  "Water dripping from the ceiling in the second-floor bathroom, likely coming from the unit above.":
    "Pingas de água a cair do teto da casa de banho do 2.º andar, provavelmente vindas da fração de cima.",
  "Getting worse since yesterday, please send someone soon.":
    "Piorou desde ontem, peço que enviem alguém o mais depressa possível.",
  "Plumber scheduled for tomorrow morning.": "Canalizador agendado para amanhã de manhã.",
  "Elevator out of service": "Elevador fora de serviço",
  "Main elevator stuck on the ground floor and not responding to calls.":
    "Elevador principal parado no rés-do-chão e sem resposta aos chamamentos.",
  "Loud music after midnight": "Música alta depois da meia-noite",
  "Repeated noise complaints about unit C-302 playing loud music late at night.":
    "Queixas repetidas de ruído da fração C-302, que toca música alta tarde à noite.",
  "Car parked in reserved spot": "Carro estacionado em lugar reservado",
  "An unidentified vehicle is repeatedly parking in the spot assigned to unit D-150.":
    "Um veículo não identificado estaciona repetidamente no lugar atribuído à fração D-150.",
  "Broken light in parking garage": "Luz avariada na garagem",
  "Several lights in the underground garage are out, making it unsafe at night.":
    "Várias luzes da garagem subterrânea estão apagadas, tornando-a insegura à noite.",
  "Front gate not locking": "Portão da entrada não tranca",
  "The main pedestrian gate does not lock properly, leaving the building accessible.":
    "O portão pedonal principal não tranca bem, deixando o edifício acessível.",
  "Trash left in hallway": "Lixo deixado no corredor",
  "Garbage bags repeatedly left in the second-floor hallway outside unit A-205.":
    "Sacos do lixo deixados repetidamente no corredor do 2.º andar, junto à fração A-205.",
  "Dog off-leash in common area": "Cão solto nas zonas comuns",
  "A resident's dog is frequently let loose in the shared garden against the rules.":
    "O cão de um residente anda frequentemente à solta no jardim comum, contra o regulamento.",
  "Plumbing Co.": "Canalizações Lisboa",
  "Building Staff": "Equipa do edifício",
  Security: "Segurança",
  Electrician: "Eletricista",
  Locksmith: "Serralheiro",
  Serralheiro: "Serralheiro",
  Manager: "Gestor",
  Staff: "Colaborador",
  Lobby: "Átrio",
  Garage: "Garagem",
  Entrance: "Entrada",
  // portfolio
  "Metropolitan Avenida": "Edifício Metropolitano",
  // announcements
  "Elevator maintenance — 28 September": "Manutenção do elevador — 28 de setembro",
  "The main elevator will be out of service on 28 September from 09:00 to 17:00 for annual inspection. Please use the service elevator.":
    "O elevador principal estará fora de serviço no dia 28 de setembro, das 09:00 às 17:00, para inspeção anual. Por favor, utilize o elevador de serviço.",
  // operations
  "Monthly inspection + call-out.": "Inspeção mensal e assistência urgente.",
  "Common areas weekdays.": "Zonas comuns em dias úteis.",
  "Competes on capital works quotes.": "Concorre nos orçamentos de obras de capital.",
  elevators: "elevadores",
  cleaning: "limpeza",
  "facade, roof, general works": "fachada, telhado, obras gerais",
  "cleaning, gardens": "limpeza, jardins",
  "Elevator maintenance": "Manutenção de elevadores",
  "Common-area cleaning": "Limpeza das zonas comuns",
  "Cleaning & gardens": "Limpeza e jardins",
  elevator: "elevador",
  "water-pump": "bomba de água",
  "Tower A — main shaft": "Torre A — caixa principal",
  "Basement plant room": "Casa das máquinas da cave",
  "Core B": "Núcleo B",
};

/** [slice, list key in that slice, fields to translate] */
const TARGETS = [
  ["portfolios", "condominiums", ["name"]],
  ["occurrences", "occurrences", ["title", "description", "assignedTo", "unit"]],
  ["announcements", "announcements", ["subject", "body"]],
  ["operations", "vendors", ["services", "notes"]],
  ["operations", "contracts", ["service"]],
  ["operations", "equipment", ["type", "location"]],
];
/** Nested lists inside occurrences: [list, fields] */
const OCCURRENCE_NESTED = [
  ["comments", ["message", "author"]],
  ["history", ["author"]],
];

const store = JSON.parse(fs.readFileSync(file, "utf8"));
const changes = [];

function translate(obj, fields, where) {
  for (const field of fields) {
    const value = obj[field];
    if (typeof value === "string" && Object.hasOwn(TEXT, value) && TEXT[value] !== value) {
      changes.push(`${where}.${field}: "${value.slice(0, 50)}" -> "${TEXT[value].slice(0, 50)}"`);
      obj[field] = TEXT[value];
    }
  }
}

for (const [slice, listKey, fields] of TARGETS) {
  for (const [host, data] of Object.entries(store[slice] ?? {})) {
    for (const item of data?.[listKey] ?? []) {
      const where = `${slice}[${host}].${listKey}[${item.id}]`;
      translate(item, fields, where);
      if (slice === "occurrences") {
        for (const [nested, nestedFields] of OCCURRENCE_NESTED) {
          for (const entry of item[nested] ?? []) {
            translate(entry, nestedFields, `${where}.${nested}`);
          }
        }
      }
    }
  }
}

if (changes.length === 0) {
  console.log("Nothing to translate.");
  process.exit(0);
}
console.log(changes.join("\n"));
console.log(`\n${changes.length} field(s) to translate.`);

if (!apply) {
  console.log("Dry run. Re-run with --apply to write the changes.");
  process.exit(0);
}

const backup = file.replace("store.json", `store.backup-${Date.now()}.json`);
fs.copyFileSync(file, backup);
fs.writeFileSync(file, JSON.stringify(store));
console.log(`Applied. Backup: ${backup}`);
console.log("Restart the dev server (it caches the store in memory).");
