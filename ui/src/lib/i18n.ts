/*
  English and French. Until you pick one with the switch, the page follows the browser's language
  (French if the browser prefers French, otherwise English). Your pick is saved in this browser,
  like the light / night mode, and sets <html lang> so screen readers read the page in the right
  language. A small script in index.html applies it before the page is drawn: keep KEY in sync.

  The page's own text is below. The steps' reports come from the demo backend already translated:
  the page asks for them in its current language.
*/
import { useSyncExternalStore } from "react";

export type Lang = "en" | "fr";

const KEY = "lang";
const listeners = new Set<() => void>();

const en = {
  "brand.second": "data protection demo",
  "nav.label": "Pages",
  "nav.demo": "Guided demo",
  "nav.admin": "Administrator",
  "nav.clinic": "Clinic",
  "nav.patient": "Patient",
  "nav.researcher": "Researcher",
  "nav.public": "Public view",
  "home.lede":
    "Each party in the demo has its own page: choose who you are. The guided demo runs every step in order on one page, with synthetic visits.",
  "home.chooser": "Choose a page",
  "home.demo": "Every step in order, for a presentation.",
  "home.admin": "HRDF: register clinics and open studies.",
  "home.clinic": "Nurse, triage and doctor: enter a visit. Only a salted commitment goes on-chain.",
  "home.patient": "Show your card, see your visits, give or withdraw consent, answer a researcher.",
  "home.researcher": "FIU: ask whether patients qualify, and read answers you can check yourself.",
  "home.public": "Everything anyone can read on the ledger, and what it doesn't contain.",
  "notfound.title": "Page not found",
  "notfound.text": "There is no page at this address.",
  "notfound.home": "Back to the home page",
  "page.building": "This page is being built.",
  "lang.switch": "Passer en français",
  "lang.code": "FR",
  "theme.label": "Night mode",
  "theme.toLight": "Switch to light mode",
  "theme.toNight": "Switch to night mode",

  title: "Prove it, without showing it.",
  lede: "A clinic in Aquin records a visit. A researcher at FIU needs to know one thing: does this patient qualify for the diabetes study, and have they agreed? With Midnight the researcher gets a yes or no it can check for itself, without an account at the clinic, and without ever seeing who the patient is or what the record says.",
  "notice.strong": "Synthetic data only:",
  "notice.text": "generated for the demo, never a real patient.",
  "notice.network": "Network:",
  "notice.real": "(real zero-knowledge proofs)",
  "notice.simulated": "(local simulation, no proofs)",
  "notice.contract": "contract",
  "status.backend": "Backend: {message}",

  "demo.heading": "The demo",
  "demo.patient": "Synthetic patient",
  "demo.glucose": "glucose {value}",
  "demo.study": "The study:",
  "demo.rule": "eligible if glucose ≥ {threshold} mg/dL.",
  "step.setup": "0. Set up",
  "step.visit": "1. Clinic records the visit",
  "step.consent": "2. Patient consents",
  "step.ask": "3. Researcher asks",
  "step.withdraw": "4. Patient withdraws consent",
  "blocked.done": "Done",
  "blocked.setUpFirst": "Set up first",
  "blocked.recorded": "Recorded",
  "blocked.recordFirst": "Record the visit first",
  "running.real": "Generating the proof and waiting for the block…",
  "running.simulated": "Running…",
  "log.latest": "Latest step",
  "log.all": "Every step so far",
  "log.allCount": "Every step so far ({count})",
  "log.refused": "Refused",
  "log.publicLedger": "Public ledger",

  "view.heading": "What an attacker sees",
  "view.lede": "Everything on the public ledger, next to what the researcher and the clinic know.",
  "view.setUpFirst": "Set up the demo first.",
  "view.public.title": "Anyone reading the public ledger",
  "view.public.lede": "The contract's full public state: {bytes} bytes. All of it:",
  "view.public.admin": "Administrator",
  "view.public.adminHash": "a hash of a secret",
  "view.public.clinics": "Clinics",
  "view.public.clinicsText": "{count} registered. Which one recorded a visit is hidden.",
  "view.public.clinicsText.one": "{count} registered. Which one recorded a visit is hidden.",
  "view.public.visits": "Visits",
  "view.public.visitsText": "{count} salted commitments, each hiding clinic, patient and record",
  "view.public.visitsText.one": "{count} salted commitment, hiding clinic, patient and record",
  "view.public.study": "Study",
  "view.public.studyText": '"{name}": glucose ≥ {threshold} mg/dL',
  "view.public.consents": "Consents",
  "view.public.noConsents": "none active",
  "view.public.pseudonym": "pseudonym {id}",
  "view.public.answers": "Answers",
  "view.public.noAnswers": "none yet",
  "view.public.yes": "YES",
  "view.public.no": "NO",
  "view.public.notIn":
    "Not in it: names, IDs, glucose or any other value, which clinic, any secret or salt.",
  "view.public.raw": "Raw state",
  "view.researcher.title": "The FIU researcher",
  "view.researcher.for": "For {patient}:",
  "view.researcher.none": "No request yet.",
  "view.researcher.yes": "Yes, eligible",
  "view.researcher.no": "No, not eligible",
  "view.researcher.refused": "No answer: {reason}",
  "view.researcher.request": "request {key}",
  "view.researcher.foot":
    "One yes or no per request, checked by the network. No account at the clinic, no trust in anyone's server, nothing else about the patient.",
  "view.clinic.title": "The clinic",
  "view.clinic.titleNamed": "The clinic: {name}",
  "view.clinic.record": "Full record of {id}, decrypted with the clinic's key:",
  "view.clinic.noVisit": "No visit recorded for this patient yet.",
  "view.clinic.disk": "On disk: {bytes} encrypted bytes,",
  "field.heartRate": "Heart rate",
  "field.oxygen": "Oxygen (SpO2)",
  "field.respiratoryRate": "Breathing",
  "field.bloodPressure": "Blood pressure",
  "field.temperature": "Temperature",
  "field.bmi": "BMI",
  "field.glucose": "Glucose",
  "field.hematocrit": "Hematocrit",
  "field.hemoglobin": "Hemoglobin",
  "field.hdl": "HDL",
  "field.ldl": "LDL",
  "field.creatinine": "Creatinine",
  "unit.perMinute": "/min",
  "view.tamper.title": "Can the record be changed afterwards?",
  "view.tamper.real": "Real record, glucose {value}:",
  "view.tamper.matches": "matches a commitment on the ledger",
  "view.tamper.notFound": "not found",
  "view.tamper.changed": "Changed to glucose {value}:",
  "view.tamper.unexpected": "matches (unexpected)",
  "view.tamper.nothing": "matches nothing on the ledger, so no proof can use it",

  footer:
    "Haiti Telemedicine × Midnight. Synthetic data only. See doc/DATA_FLOW.md for how it works and its limits.",
} as const;

export type Key = keyof typeof en;

/** French: every key of the English dictionary, checked by the type. */
const fr: Record<Key, string> = {
  "brand.second": "démonstration de protection des données",
  "nav.label": "Pages",
  "nav.demo": "Démonstration guidée",
  "nav.admin": "Administration",
  "nav.clinic": "Clinique",
  "nav.patient": "Patient",
  "nav.researcher": "Recherche",
  "nav.public": "Vue publique",
  "home.lede":
    "Chaque partie de la démonstration a sa propre page : choisissez qui vous êtes. La démonstration guidée enchaîne toutes les étapes sur une seule page, avec des consultations synthétiques.",
  "home.chooser": "Choisir une page",
  "home.demo": "Toutes les étapes dans l'ordre, pour une présentation.",
  "home.admin": "HRDF : enregistrer les cliniques et ouvrir des études.",
  "home.clinic":
    "Infirmerie, triage et médecin : saisir une consultation. Seul un engagement salé est inscrit sur la chaîne.",
  "home.patient":
    "Montrer sa carte, voir ses consultations, donner ou retirer son consentement, répondre à une équipe de recherche.",
  "home.researcher":
    "FIU : demander si des patients remplissent les critères, et lire des réponses vérifiables soi-même.",
  "home.public": "Tout ce que chacun peut lire dans le registre, et ce qu'il ne contient pas.",
  "notfound.title": "Page introuvable",
  "notfound.text": "Il n'y a aucune page à cette adresse.",
  "notfound.home": "Retour à l'accueil",
  "page.building": "Cette page est en cours de construction.",
  "lang.switch": "Switch to English",
  "lang.code": "EN",
  "theme.label": "Mode nuit",
  "theme.toLight": "Passer en mode clair",
  "theme.toNight": "Passer en mode nuit",

  title: "Le prouver, sans le montrer.",
  lede: "Une clinique d'Aquin enregistre une consultation. Une équipe de recherche de la FIU a besoin de savoir une seule chose : ce patient remplit-il les critères de l'étude sur le diabète, et a-t-il donné son accord ? Avec Midnight, l'équipe de recherche obtient un oui ou un non qu'elle peut vérifier elle-même, sans compte à la clinique, et sans jamais voir qui est le patient ni ce que dit son dossier.",
  "notice.strong": "Données synthétiques uniquement :",
  "notice.text": "générées pour la démonstration, jamais un patient réel.",
  "notice.network": "Réseau :",
  "notice.real": "(vraies preuves à divulgation nulle de connaissance)",
  "notice.simulated": "(simulation locale, sans preuves)",
  "notice.contract": "contrat",
  "status.backend": "Serveur : {message}",

  "demo.heading": "La démonstration",
  "demo.patient": "Patient synthétique",
  "demo.glucose": "glycémie {value}",
  "demo.study": "L'étude :",
  "demo.rule": "admissible si la glycémie est ≥ {threshold} mg/dL.",
  "step.setup": "0. Mise en place",
  "step.visit": "1. La clinique enregistre la consultation",
  "step.consent": "2. Le patient donne son consentement",
  "step.ask": "3. L'équipe de recherche pose la question",
  "step.withdraw": "4. Le patient retire son consentement",
  "blocked.done": "Fait",
  "blocked.setUpFirst": "Faire d'abord la mise en place",
  "blocked.recorded": "Enregistrée",
  "blocked.recordFirst": "Enregistrer d'abord la consultation",
  "running.real": "Génération de la preuve et attente du bloc…",
  "running.simulated": "En cours…",
  "log.latest": "Dernière étape",
  "log.all": "Toutes les étapes",
  "log.allCount": "Toutes les étapes ({count})",
  "log.refused": "Refusé",
  "log.publicLedger": "Registre public",

  "view.heading": "Ce que voit un attaquant",
  "view.lede":
    "Tout ce que contient le registre public, à côté de ce que savent l'équipe de recherche et la clinique.",
  "view.setUpFirst": "Faites d'abord la mise en place.",
  "view.public.title": "Ce que tout le monde peut lire dans le registre public",
  "view.public.lede": "L'état public complet du contrat : {bytes} octets. Le voici en entier :",
  "view.public.admin": "Administration",
  "view.public.adminHash": "un hachage d'un secret",
  "view.public.clinics": "Cliniques",
  "view.public.clinicsText":
    "{count} enregistrées. Celle qui a enregistré une consultation reste cachée.",
  "view.public.clinicsText.one":
    "{count} enregistrée. Celle qui a enregistré une consultation reste cachée.",
  "view.public.visits": "Consultations",
  "view.public.visitsText":
    "{count} engagements salés, qui cachent chacun la clinique, le patient et le dossier",
  "view.public.visitsText.one":
    "{count} engagement salé, qui cache la clinique, le patient et le dossier",
  "view.public.study": "Étude",
  "view.public.studyText": "« {name} » : glycémie ≥ {threshold} mg/dL",
  "view.public.consents": "Consentements",
  "view.public.noConsents": "aucun actif",
  "view.public.pseudonym": "pseudonyme {id}",
  "view.public.answers": "Réponses",
  "view.public.noAnswers": "aucune pour l'instant",
  "view.public.yes": "OUI",
  "view.public.no": "NON",
  "view.public.notIn":
    "Absents : noms, identifiants, glycémie ou toute autre valeur, la clinique, tout secret ou sel.",
  "view.public.raw": "État brut",
  "view.researcher.title": "L'équipe de recherche de la FIU",
  "view.researcher.for": "Pour {patient} :",
  "view.researcher.none": "Aucune demande pour l'instant.",
  "view.researcher.yes": "Oui, admissible",
  "view.researcher.no": "Non, non admissible",
  "view.researcher.refused": "Aucune réponse : {reason}",
  "view.researcher.request": "demande {key}",
  "view.researcher.foot":
    "Un oui ou un non par demande, vérifié par le réseau. Sans compte à la clinique, sans faire confiance au serveur de quiconque, rien d'autre sur le patient.",
  "view.clinic.title": "La clinique",
  "view.clinic.titleNamed": "La clinique : {name}",
  "view.clinic.record": "Dossier complet de {id}, déchiffré avec la clé de la clinique :",
  "view.clinic.noVisit": "Aucune consultation enregistrée pour ce patient pour l'instant.",
  "view.clinic.disk": "Sur le disque : {bytes} octets chiffrés,",
  "field.heartRate": "Fréquence cardiaque",
  "field.oxygen": "Oxygène (SpO2)",
  "field.respiratoryRate": "Respiration",
  "field.bloodPressure": "Tension artérielle",
  "field.temperature": "Température",
  "field.bmi": "IMC",
  "field.glucose": "Glycémie",
  "field.hematocrit": "Hématocrite",
  "field.hemoglobin": "Hémoglobine",
  "field.hdl": "HDL",
  "field.ldl": "LDL",
  "field.creatinine": "Créatinine",
  "unit.perMinute": "/min",
  "view.tamper.title": "Peut-on modifier le dossier après coup ?",
  "view.tamper.real": "Dossier réel, glycémie {value} :",
  "view.tamper.matches": "correspond à un engagement dans le registre",
  "view.tamper.notFound": "introuvable",
  "view.tamper.changed": "Glycémie modifiée à {value} :",
  "view.tamper.unexpected": "correspond (inattendu)",
  "view.tamper.nothing": "ne correspond à rien dans le registre, aucune preuve ne peut l'utiliser",

  footer:
    "Télémédecine Haïti × Midnight. Données synthétiques uniquement. Voir doc/DATA_FLOW.md pour le fonctionnement et les limites.",
};

const dictionaries: Record<Lang, Record<Key, string>> = { en, fr };

/** Every key, for tests. */
export const KEYS = Object.keys(en) as Key[];

/** A number the reader's way: "36.1" in English, "36,1" in French. */
export const formatNumber = (value: number, lang: Lang) =>
  new Intl.NumberFormat(lang, { maximumFractionDigits: 2, useGrouping: false }).format(value);

/** The text for `key` in `lang`, with {values} filled in (numbers formatted the reader's way). */
export function translate(lang: Lang, key: Key, values?: Record<string, string | number>): string {
  return dictionaries[lang][key].replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values?.[name];
    if (value === undefined) return match;
    return typeof value === "number" ? formatNumber(value, lang) : value;
  });
}

function savedLang(): Lang | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "en" || value === "fr" ? value : null;
  } catch {
    return null;
  }
}

function browserLang(): Lang {
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

function applyLang(lang: Lang): void {
  document.documentElement.lang = lang;
  for (const listener of listeners) listener();
}

export function currentLang(): Lang {
  return document.documentElement.lang === "fr" ? "fr" : "en";
}

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // storage is blocked: the pick lasts until the page is reloaded
  }
  applyLang(lang);
}

export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// a pick made in another tab of the page applies here too
window.addEventListener("storage", (event) => {
  if (event.key === KEY) applyLang(savedLang() ?? browserLang());
});

/** Keys with a singular form, `<key>.one`, used when the count is 1. */
type Countable = { [K in Key]: K extends `${infer Base}.one` ? Base : never }[Key];

/** The text for `key` with `count`, in its singular form when the count is 1. */
export function translateCount(
  lang: Lang,
  key: Countable,
  count: number,
  values?: Record<string, string | number>,
): string {
  const form = (count === 1 ? `${key}.one` : key) as Key;
  return translate(lang, form, { ...values, count });
}

/** The current language and a translation function bound to it; re-renders when it changes. */
export function useT() {
  const lang = useSyncExternalStore(subscribeLang, currentLang);
  const t = (key: Key, values?: Record<string, string | number>) => translate(lang, key, values);
  const tc = (key: Countable, count: number) => translateCount(lang, key, count);
  return { lang, t, tc };
}
