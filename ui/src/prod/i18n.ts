/*
  The production page's text, in English and French. It shares the language switch with the demo
  (src/lib/lang.ts): the same saved pick and the same <html lang>.
*/
import { useSyncExternalStore } from "react";
import { currentLang, type Lang, subscribeLang } from "../lib/lang";

const en = {
  "brand.second": "data protection on Midnight",
  "nav.label": "Pages",
  "network.label": "Network:",
  "network.preprod": "Preprod, a public test network",
  "network.preview": "Preview, a public test network",
  "network.undeployed": "a local devnet, for testing",
  "network.synthetic":
    "Synthetic data only: everything written to the ledger stays public, so never enter a real patient's data.",
  "network.contract": "Contract:",

  "settings.title": "This page was built with wrong settings",
  "settings.intro":
    "It stops here, so it can't read or write the wrong ledger. Whoever built it must correct these settings and build it again:",
  "settings.problem.missing": "missing.",
  "settings.problem.contract": "not a contract address (64 hexadecimal characters).",
  "settings.problem.network": "not one of: preprod, preview, undeployed.",
  "settings.problem.unknown option": "an option isn't known.",
  "settings.problem.repeated option": "an option is repeated.",
  "settings.problem.empty list": "lists no option.",
  "settings.problem.url": "not a web address.",
  "settings.problem.insecure url": "must use HTTPS, unless the service is on this computer.",

  "wallet.title": "Wallet",
  "wallet.none":
    "No Midnight wallet in this browser. The administrator, the clinics and the researcher need one, such as Lace. A patient needs none.",
  "wallet.choose": "Wallet in this browser:",
  "wallet.connect": "Connect",
  "wallet.connecting": "Waiting for the wallet's approval…",
  "wallet.connected": "Connected:",
  "wallet.forget": "Forget the connection",
  "wallet.forgetHint":
    "The page stops using the wallet. To remove this site's access for good, remove it in the wallet.",
  "wallet.shielded": "Shielded address",
  "wallet.unshielded": "Unshielded address",
  "wallet.dust": "DUST address",
  "wallet.indexer": "Indexer, from the wallet",
  "wallet.problem.none": "The wallet is no longer in this page.",
  "wallet.problem.unsupported":
    "This wallet uses another version of the DApp Connector ({detail}): this page needs version 4.",
  "wallet.problem.rejected": "The connection was declined in the wallet.",
  "wallet.problem.wrong network":
    "The wallet is on another network ({detail}). Switch it to {network}, then connect again.",
  "wallet.problem.disconnected": "The wallet lost its connection. Try again.",
  "wallet.problem.failed": "The wallet couldn't connect: {detail}",

  "vault.title": "This browser's storage",
  "vault.opening": "Opening…",
  "vault.ready":
    "Ready. Secrets and records stay in this browser, encrypted with a key the browser keeps and no script can read. They are never sent anywhere.",
  "vault.count": "{count} entries stored.",
  "vault.count.one": "{count} entry stored.",
  "vault.problem.unavailable":
    "This browser can't store secrets for the page ({detail}). Private browsing can block it, and the page must be served over HTTPS.",
  "vault.problem.unreadable": "An entry couldn't be read: {detail}",

  "parties.title": "Who are you?",
  "parties.admin": "Administrator (HRDF)",
  "parties.clinic": "Clinic",
  "parties.patient": "Patient",
  "parties.researcher": "Researcher (FIU)",
  "parties.public": "Public view",
  "parties.building": "being built.",

  "prover.legend": "Who makes the proof?",
  "prover.device": "This device",
  "prover.device.hint":
    "The private inputs never leave this device. It downloads the circuit's files the first time and can take a minute.",
  "prover.wallet": "My wallet",
  "prover.wallet.hint": "The wallet extension proves. Connect it first.",
  "prover.service": "HRDF's proving service",
  "prover.service.hint":
    "Works on any device, but HRDF's server sees the private inputs: your secret and the values used. Choose it only if this device can't prove.",

  footer: "Telesphoros: Haiti telemedicine data protection on Midnight. Synthetic data only.",
} as const;

export type ProdKey = keyof typeof en;

const fr: Record<ProdKey, string> = {
  "brand.second": "protection des données sur Midnight",
  "nav.label": "Pages",
  "network.label": "Réseau :",
  "network.preprod": "Preprod, un réseau de test public",
  "network.preview": "Preview, un réseau de test public",
  "network.undeployed": "un devnet local, pour les tests",
  "network.synthetic":
    "Données synthétiques uniquement : tout ce qui est écrit dans le registre reste public, n'y saisissez jamais les données d'un vrai patient.",
  "network.contract": "Contrat :",

  "settings.title": "Cette page a été construite avec de mauvais paramètres",
  "settings.intro":
    "Elle s'arrête ici, pour ne pas lire ou écrire le mauvais registre. La personne qui l'a construite doit corriger ces paramètres et la reconstruire :",
  "settings.problem.missing": "absent.",
  "settings.problem.contract": "n'est pas une adresse de contrat (64 caractères hexadécimaux).",
  "settings.problem.network": "n'est pas l'un de : preprod, preview, undeployed.",
  "settings.problem.unknown option": "une option est inconnue.",
  "settings.problem.repeated option": "une option est répétée.",
  "settings.problem.empty list": "ne contient aucune option.",
  "settings.problem.url": "n'est pas une adresse web.",
  "settings.problem.insecure url":
    "doit utiliser HTTPS, sauf si le service est sur cet ordinateur.",

  "wallet.title": "Portefeuille",
  "wallet.none":
    "Aucun portefeuille Midnight dans ce navigateur. L'administrateur, les cliniques et le chercheur en ont besoin, par exemple Lace. Un patient n'en a pas besoin.",
  "wallet.choose": "Portefeuille de ce navigateur :",
  "wallet.connect": "Connecter",
  "wallet.connecting": "En attente de l'accord du portefeuille…",
  "wallet.connected": "Connecté :",
  "wallet.forget": "Oublier la connexion",
  "wallet.forgetHint":
    "La page cesse d'utiliser le portefeuille. Pour retirer définitivement l'accès de ce site, retirez-le dans le portefeuille.",
  "wallet.shielded": "Adresse protégée",
  "wallet.unshielded": "Adresse non protégée",
  "wallet.dust": "Adresse DUST",
  "wallet.indexer": "Indexeur, donné par le portefeuille",
  "wallet.problem.none": "Le portefeuille n'est plus dans cette page.",
  "wallet.problem.unsupported":
    "Ce portefeuille utilise une autre version du DApp Connector ({detail}) : cette page demande la version 4.",
  "wallet.problem.rejected": "La connexion a été refusée dans le portefeuille.",
  "wallet.problem.wrong network":
    "Le portefeuille est sur un autre réseau ({detail}). Passez-le sur {network}, puis connectez-le à nouveau.",
  "wallet.problem.disconnected": "Le portefeuille a perdu sa connexion. Réessayez.",
  "wallet.problem.failed": "Le portefeuille n'a pas pu se connecter : {detail}",

  "vault.title": "Stockage de ce navigateur",
  "vault.opening": "Ouverture…",
  "vault.ready":
    "Prêt. Les secrets et les dossiers restent dans ce navigateur, chiffrés avec une clé que le navigateur garde et qu'aucun script ne peut lire. Ils ne sont jamais envoyés nulle part.",
  "vault.count": "{count} entrées enregistrées.",
  "vault.count.one": "{count} entrée enregistrée.",
  "vault.problem.unavailable":
    "Ce navigateur ne peut pas garder de secrets pour la page ({detail}). La navigation privée peut l'empêcher, et la page doit être servie en HTTPS.",
  "vault.problem.unreadable": "Une entrée n'a pas pu être lue : {detail}",

  "parties.title": "Qui êtes-vous ?",
  "parties.admin": "Administrateur (HRDF)",
  "parties.clinic": "Clinique",
  "parties.patient": "Patient",
  "parties.researcher": "Chercheur (FIU)",
  "parties.public": "Vue publique",
  "parties.building": "en construction.",

  "prover.legend": "Qui fait la preuve ?",
  "prover.device": "Cet appareil",
  "prover.device.hint":
    "Les données privées ne quittent jamais cet appareil. Il télécharge les fichiers du circuit la première fois et peut prendre une minute.",
  "prover.wallet": "Mon portefeuille",
  "prover.wallet.hint": "L'extension du portefeuille fait la preuve. Connectez-la d'abord.",
  "prover.service": "Le service de preuve de HRDF",
  "prover.service.hint":
    "Fonctionne sur tout appareil, mais le serveur de HRDF voit les données privées : votre secret et les valeurs utilisées. Choisissez-le seulement si cet appareil ne peut pas faire la preuve.",

  footer:
    "Telesphoros : protection des données de télémédecine en Haïti sur Midnight. Données synthétiques uniquement.",
};

const CATALOGUE: Record<Lang, Record<ProdKey, string>> = { en, fr };

export const PROD_KEYS = Object.keys(en) as ProdKey[];

export function translateProd(lang: Lang, key: ProdKey, values?: Record<string, string | number>) {
  let text = CATALOGUE[lang][key];
  for (const [name, value] of Object.entries(values ?? {}))
    text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

/** The current language and the production page's translator. */
export function useProdT() {
  const lang = useSyncExternalStore(subscribeLang, currentLang);
  const t = (key: ProdKey, values?: Record<string, string | number>) =>
    translateProd(lang, key, values);
  /** A count: the `.one` form for 1, the plain one otherwise (as in both languages for 0 and 1). */
  const tc = (key: "vault.count", count: number) =>
    translateProd(lang, count === 1 || (lang === "fr" && count === 0) ? `${key}.one` : key, {
      count,
    });
  return { lang, t, tc };
}
