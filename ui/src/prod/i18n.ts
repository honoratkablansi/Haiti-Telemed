/*
  The production page's text, in English and French. It shares the language switch with the demo
  (src/lib/lang.ts): the same saved pick and the same <html lang>.
*/
import { useSyncExternalStore } from "react";
import { currentLang, type Lang, subscribeLang } from "../lib/lang";

const en = {
  "brand.second": "data protection on Midnight",
  "shell.network.undeployed": "Devnet",
  "shell.network.preview": "Preview",
  "shell.network.preprod": "Preprod",
  "shell.wallet.connect": "Connect wallet",
  "shell.wallet.none": "No wallet",
  "shell.wallet.connected": "Wallet connected: {name}",
  "ui.copy": "Copy",
  "ui.copied": "Copied",
  "ui.copyWhat": "Copy {what}",
  "ui.show": "Show {what}",
  "ui.hide": "Hide {what}",
  "ui.toSend": "to send",
  "ui.step.todo": "to do",
  "ui.step.active": "in progress",
  "ui.step.done": "done",
  "ui.step.failed": "failed",
  "ui.step.announce": "{label}: {state}",
  "ui.step.suffix": ": {state}",
  "ui.inspector": "What this action did",
  "ui.public": "Public",
  "ui.private": "Private",
  "ui.transaction": "Transaction",
  "ui.nothingPublic": "Nothing went on the ledger.",
  "ui.nothingPrivate": "Nothing private was used.",
  "ui.txId": "Transaction ID",
  "ui.txSize": "Size",
  "ui.txRaw": "Raw transaction",
  "ui.notSubmitted": "not submitted",
  "ui.bytes": "{count} bytes",
  "ui.failedCount": "{count} failed",
  "ui.retry": "Retry",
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

  "prover.legend": "Who makes the proof?",
  "prover.device": "This device",
  "prover.device.hint":
    "The private inputs never leave this device. It downloads the circuit's files the first time and can take a minute.",
  "prover.wallet": "My wallet",
  "prover.wallet.hint": "The wallet extension proves. Connect it first.",
  "prover.service": "HRDF's proving service",
  "prover.service.hint":
    "Works on any device, but HRDF's server sees the private inputs: your secret and the values used. Choose it only if this device can't prove.",

  "nav.home": "Home",
  "home.lede":
    "Each party uses its own page, in its own browser: secrets stay on the device that made them. Choose who you are.",
  "home.admin": "HRDF: register clinics by their ID and open studies. Needs a wallet.",
  "home.clinic": "Record visits and hand the patient their copy. Needs a wallet.",
  "home.patient":
    "Keep your visits, give or withdraw consent, answer a researcher. No wallet needed.",
  "home.researcher": "FIU: ask whether patients qualify and read the answers. Needs a wallet.",
  "notfound.title": "Page not found",
  "notfound.home": "Back to the home page",
  "common.yes": "yes",
  "common.no": "no",

  "stage.building": "Building the call in this page…",
  "stage.proving": "Making the proof… on this device it can take several minutes.",
  "stage.paying": "The wallet is paying the fee and submitting…",
  "stage.confirming": "Waiting for the ledger to show it…",
  "action.done": "Done: it is on the ledger.",
  "action.timing": "(proof {prove} s, payment {pay} s, ledger {confirm} s)",
  "action.refused": "Refused by the contract: {reason}. Nothing was sent.",
  "action.indexer": "The ledger couldn't be read: {detail}",
  "action.failed": "It didn't work: {detail}",
  "refusal.not the administrator": "this secret isn't the administrator's",
  "refusal.study already exists": "this study already exists",
  "refusal.not a registered clinic": "this clinic isn't registered",
  "refusal.no such study": "there is no such study",
  "refusal.consent already given": "consent is already given for this study",
  "refusal.no active consent for this study": "there is no active consent for this study",
  "refusal.request already answered": "this request is already answered",
  "refusal.no visit on this device": "there is no visit on this device",
  "refusal.the record does not match a recorded visit": "the visit doesn't match a recorded visit",

  "admin.lede":
    "Register each clinic by the ID it gives you, and open studies with their public rule. Your wallet pays the fees.",
  "admin.needWallet":
    "Connect your wallet: it pays the administrator's fees and gives the page the network's addresses.",
  "admin.secret.title": "The administrator's secret",
  "admin.secret.hint":
    "The secret the contract was deployed with. It stays in this browser, encrypted, and is never sent anywhere.",
  "admin.secret.label": "Secret (64 hexadecimal characters)",
  "admin.secret.import": "Keep it in this browser",
  "admin.secret.invalid": "That isn't a secret: 64 hexadecimal characters are expected.",
  "admin.secret.noLedger": "The ledger hasn't been read yet: wait a moment and try again.",
  "admin.secret.wrong": "This isn't the administrator's secret for this contract.",
  "admin.secret.kept": "The administrator's secret is in this browser.",
  "admin.secret.forget": "Remove it from this browser",
  "admin.clinic.title": "Register a clinic",
  "admin.clinic.hint":
    "The clinic shows its ID on its page. Only a hash of the ID goes on the ledger; the name stays in this browser.",
  "admin.clinic.name": "Clinic's name",
  "admin.clinic.id": "Clinic ID",
  "admin.clinic.register": "Register",
  "admin.clinic.nameInvalid": "Give the clinic a name, up to 60 characters.",
  "admin.clinic.idInvalid": "A clinic ID is 64 hexadecimal characters.",
  "admin.clinic.already": "This clinic is already registered.",
  "admin.study.title": "Open a study",
  "admin.study.hint":
    "The study's name and its glucose threshold are public. Patients who consent can then answer whether they meet it.",
  "admin.study.name": "Study's name",
  "admin.study.threshold": "Glucose threshold",
  "admin.study.open": "Open the study",
  "admin.study.nameInvalid": "Give the study a name, up to 32 bytes.",
  "admin.study.thresholdInvalid": "The threshold is a whole number from 1 to 65535.",
  "admin.study.already": "This study already exists.",
  "admin.clinics.title": "Clinics registered from this browser",
  "admin.clinics.none": "None yet.",
  "admin.clinics.private":
    "The ledger keeps only a hash of each ID, in a tree that doesn't list them: anyone who knows an ID can check it is registered, but this list is kept in this browser.",
  "admin.onLedger": "On the ledger",
  "admin.studies.title": "Studies on the ledger",
  "admin.studies.none": "No study yet.",
  "admin.studies.rule": "glucose at or above {threshold} mg/dL",

  "clinic.lede":
    "Record a visit, in the order of the consultation. The full record stays in this browser, encrypted; only a salted commitment goes on the ledger. The patient gets their copy.",
  "clinic.needWallet": "Connect the clinic's wallet: it pays the clinic's fees.",
  "clinic.setup.title": "Set up this clinic",
  "clinic.setup.hint":
    "This browser makes the clinic's secret and keeps it, encrypted. Its ID, computed from the secret, is what the administrator registers.",
  "clinic.setup.site": "Which site is this?",
  "clinic.setup.create": "Create the clinic's secret",
  "clinic.id": "Clinic ID:",
  "clinic.registered": "registered on the ledger.",
  "clinic.notRegistered": "not registered yet: give this ID to the administrator.",
  "clinic.qrLabel": "QR code of the clinic ID",
  "clinic.giveId":
    "Give this ID to the administrator to be registered. It doesn't reveal the clinic's secret.",
  "clinic.checkAgain": "Check again",
  "clinic.newVisit": "New visit",
  "clinic.review": "Check the visit before recording it",
  "clinic.fix": "Fields to correct: {count}.",
  "clinic.toReview": "Check the visit",
  "clinic.public":
    "What becomes public: one salted commitment, hiding the clinic, the patient and every value. Nothing else.",
  "clinic.back": "Correct",
  "clinic.record": "Record the visit",
  "clinic.another": "Enter another visit",
  "clinic.visits": "This clinic's visits",
  "clinic.visitsPrivate": "Kept in this browser only, encrypted.",
  "clinic.noVisits": "No visit recorded from this browser yet.",
  "clinic.commitment": "Commitment",
  "clinic.copy": "Patient's copy",
  "clinic.showCopy": "Show",

  "visit.group.patient": "1. Patient (nurse)",
  "visit.group.triage": "2. Triage",
  "visit.group.labs": "3. Labs",
  "visit.group.doctor": "4. Doctor",
  "visit.pseudonymHint": "From the patient's card: their pseudonym doesn't reveal their name.",
  "visit.pseudonym": "Patient's pseudonym",
  "visit.localId": "Clinic's patient ID",
  "visit.age": "Age",
  "visit.sex": "Sex",
  "visit.sex.F": "Female",
  "visit.sex.M": "Male",
  "visit.language": "Language of the visit",
  "visit.language.ht": "Haitian Creole",
  "visit.language.fr": "French",
  "visit.date": "Visit date",
  "visit.ecg": "ECG (notes)",
  "visit.otoscope": "Otoscope (notes)",
  "visit.warnings": "Values to check",
  "field.heartRate": "Heart rate",
  "field.oxygen": "Oxygen (SpO2)",
  "field.respiratoryRate": "Breathing",
  "field.systolic": "Systolic pressure",
  "field.diastolic": "Diastolic pressure",
  "field.temperatureC": "Temperature",
  "field.bmi": "BMI",
  "field.hematocrit": "Hematocrit",
  "field.glucose": "Glucose",
  "field.hdl": "HDL",
  "field.ldl": "LDL",
  "field.hemoglobin": "Hemoglobin",
  "field.creatinine": "Creatinine",
  "problem.required": "Required.",
  "problem.notANumber": "Enter a number, for example 36.6 or 36,6.",
  "problem.tooManyDecimals": "Too many decimals: at most {decimals}.",
  "problem.outOfRange": "Must be between {min} and {max}.",
  "problem.tooLong": "Too long.",
  "problem.invalid": "Not valid.",
  "problem.future": "Can't be in the future.",
  "warn.unusual":
    "{field} is unusual (usually {min} to {max} {unit}): please check it. You can still record it.",
  "warn.diastolic": "The diastolic pressure isn't below the systolic: please check it.",

  "copy.title": "The patient's copy",
  "copy.hint":
    "Without it the patient can't prove anything about this visit. It is the visit in plain form, with its salt.",
  "copy.how": "How to hand it over",
  "copy.way.qr": "QR code, scanned by the patient's phone",
  "copy.way.file": "File",
  "copy.way.iagon": "Iagon: not available yet",
  "copy.qrLabel": "QR code of the patient's copy of the visit",
  "copy.qrWarning":
    "The code shows the visit in plain form: let the patient scan it face to face, and never photograph or print it.",
  "copy.fileWarning":
    "The file is as sensitive as the medical record: give it only to the patient.",
  "copy.download": "Download the file",
  "action.service": "HRDF's service couldn't pay: {detail}",
  "action.limit":
    "HRDF has paid for all the patients' actions it can today. Try again tomorrow, or choose another payer.",
  "action.file":
    "The proof is ready, and its file was downloaded: give it to the researcher, who pays and submits it.",
  "payer.legend": "Who pays the fee?",
  "payer.hrdf": "HRDF",
  "payer.hrdf.hint": "Suggested: HRDF's service pays for everyone, so nothing links your actions.",
  "payer.researcher": "The researcher",
  "payer.researcher.hint": "You give the researcher a proof file, and their wallet pays.",
  "payer.researcher.how":
    "Answering makes a file to give the researcher. Your answer is on the ledger once they pay for it.",
  "payer.own": "My own wallet",
  "payer.own.hint": "Needs a funded wallet extension.",
  "payer.own.warning":
    "Warning: your wallet's address is public and the same for every transaction, so it links your pseudonyms across studies. Choose HRDF to avoid that.",
  "scan.view": "Camera view",
  "scan.aim": "Point the camera at the QR code.",
  "scan.cancel": "Stop the camera",
  "scan.problem.denied":
    "The camera wasn't allowed. Allow it in the browser, or open a file instead.",
  "scan.problem.none": "No camera here. Open a file instead.",
  "scan.problem.failed": "The camera couldn't be started. Open a file instead.",
  "patient.lede":
    "No wallet needed. Your secret and your visits stay on this device, encrypted, and are never sent anywhere.",
  "patient.noReader":
    "This page can't read the ledger: it was built without HRDF's service, and no wallet is connected.",
  "patient.card.title": "My card",
  "patient.card.hint":
    "Show this to the clinic: it is your pseudonym for visits, and doesn't reveal your name or your secret.",
  "patient.card.qrLabel": "QR code of my pseudonym",
  "patient.receive.title": "Receive a visit",
  "patient.receive.hint":
    "The clinic shows your copy of the visit as a QR code, or gives you a file.",
  "patient.receive.scan": "Scan the QR code",
  "patient.receive.file": "Open a file",
  "patient.received.added": "Visit added to this device.",
  "patient.received.known": "This visit is already on this device.",
  "patient.received.other patient": "This copy is for another patient: it wasn't added.",
  "patient.received.not a copy": "This isn't a copy of a visit.",
  "patient.visits.title": "My visits",
  "patient.visits.none": "No visit on this device yet.",
  "patient.visits.item": "{date}, {clinic}: glucose {glucose} mg/dL.",
  "patient.visits.onLedger": "Recorded on the ledger.",
  "patient.visits.notOnLedger": "Not found on the ledger.",
  "patient.consents.title": "My consents",
  "patient.consents.hint":
    "Agreeing puts a pseudonym for that study only on the ledger. You can withdraw at any time: new requests are then refused.",
  "patient.consents.given": "Consent given.",
  "patient.consents.notGiven": "No consent.",
  "patient.consents.agree": "I agree",
  "patient.consents.withdraw": "I withdraw",
  "patient.answer.title": "Answer a researcher",
  "patient.answer.hint": "The researcher gives you a request code, as a QR code or text.",
  "patient.answer.code": "Request code",
  "patient.answer.scan": "Scan the request's QR code",
  "patient.answer.notACode": "This isn't a request code.",
  "patient.answer.asking": "The study asking: {study}.",
  "patient.answer.learns":
    "What the researcher learns: only yes or no, whether your visit meets the rule. Not your name, your values, or your clinic.",
  "patient.answer.needConsent": "You haven't consented to this study: the answer will be refused.",
  "patient.answer.needVisit": "Receive a visit first.",
  "patient.answer.whichVisit": "Which visit to use?",
  "patient.answer.visitOn": "{date}, {clinic}",
  "patient.answer.send": "Answer",
  "patient.answer.downloadAgain": "Download the proof file again",
  "researcher.lede":
    "Ask whether patients qualify for a study, and read answers you can check yourself. You never learn a patient's name, values, record or clinic.",
  "researcher.needWallet":
    "Connect your wallet: the page reads the ledger through it, and it pays for patients' proof files.",
  "researcher.new.title": "New request",
  "researcher.new.hint":
    "Each request is for one patient. Its secret stays in this browser; only a hash of it goes on the ledger with the answer.",
  "researcher.new.study": "Study",
  "researcher.new.create": "Create a request",
  "researcher.new.qrLabel": "QR code of the request code",
  "researcher.new.give": "Give this code to the patient, as the QR code or the text.",
  "researcher.new.copy": "Copy",
  "researcher.file.title": "Pay for a patient's proof file",
  "researcher.file.hint":
    "A patient who chose you to pay gives you a file. The page checks it holds exactly one answer for this contract and nothing else, then your wallet pays and submits it.",
  "researcher.file.open": "Open a proof file",
  "researcher.file.notAFile": "This isn't a proof file.",
  "researcher.file.otherContract": "This proof is for another contract or network: it wasn't paid.",
  "researcher.file.notAnAnswer":
    "This isn't a patient's answer for this contract ({why}): it wasn't paid.",
  "researcher.file.paid": "Paid and on the ledger.",
  "researcher.answers.title": "Requests and answers",
  "researcher.answers.hint":
    "Read from the ledger. Waiting means not answered yet, or refused on the patient's device: you can't tell which.",
  "researcher.answers.refresh": "Read the ledger again",
  "researcher.answers.none": "No request from this browser yet.",
  "researcher.answers.study": "Study",
  "researcher.answers.made": "Made",
  "researcher.answers.answer": "Answer",
  "researcher.answers.participant": "Participant",
  "researcher.status.waiting": "waiting",
  "researcher.status.yes": "yes",
  "researcher.status.no": "no",
  "researcher.status.other study": "answered for another study",
  "researcher.totals":
    "{study}: {yes} yes, {no} no, {waiting} waiting, {people} distinct participants.",
  footer: "Telesphoros: Haiti telemedicine data protection on Midnight. Synthetic data only.",
} as const;

export type ProdKey = keyof typeof en;

const fr: Record<ProdKey, string> = {
  "brand.second": "protection des données sur Midnight",
  "shell.network.undeployed": "Devnet",
  "shell.network.preview": "Preview",
  "shell.network.preprod": "Preprod",
  "shell.wallet.connect": "Connecter le portefeuille",
  "shell.wallet.none": "Pas de portefeuille",
  "shell.wallet.connected": "Portefeuille connecté : {name}",
  "ui.copy": "Copier",
  "ui.copied": "Copié",
  "ui.copyWhat": "Copier {what}",
  "ui.show": "Afficher {what}",
  "ui.hide": "Masquer {what}",
  "ui.toSend": "pour envoyer",
  "ui.step.todo": "à faire",
  "ui.step.active": "en cours",
  "ui.step.done": "fait",
  "ui.step.failed": "échoué",
  "ui.step.announce": "{label} : {state}",
  "ui.step.suffix": " : {state}",
  "ui.inspector": "Ce que cette action a fait",
  "ui.public": "Public",
  "ui.private": "Privé",
  "ui.transaction": "Transaction",
  "ui.nothingPublic": "Rien n'est allé dans le registre.",
  "ui.nothingPrivate": "Rien de privé n'a été utilisé.",
  "ui.txId": "Identifiant de la transaction",
  "ui.txSize": "Taille",
  "ui.txRaw": "Transaction brute",
  "ui.notSubmitted": "pas soumise",
  "ui.bytes": "{count} octets",
  "ui.failedCount": "{count} en échec",
  "ui.retry": "Réessayer",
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

  "prover.legend": "Qui fait la preuve ?",
  "prover.device": "Cet appareil",
  "prover.device.hint":
    "Les données privées ne quittent jamais cet appareil. Il télécharge les fichiers du circuit la première fois et peut prendre une minute.",
  "prover.wallet": "Mon portefeuille",
  "prover.wallet.hint": "L'extension du portefeuille fait la preuve. Connectez-la d'abord.",
  "prover.service": "Le service de preuve de HRDF",
  "prover.service.hint":
    "Fonctionne sur tout appareil, mais le serveur de HRDF voit les données privées : votre secret et les valeurs utilisées. Choisissez-le seulement si cet appareil ne peut pas faire la preuve.",

  "nav.home": "Accueil",
  "home.lede":
    "Chaque partie utilise sa propre page, dans son propre navigateur : les secrets restent sur l'appareil qui les a créés. Choisissez qui vous êtes.",
  "home.admin":
    "HRDF : enregistrer les cliniques par leur identifiant et ouvrir des études. Demande un portefeuille.",
  "home.clinic":
    "Enregistrer les consultations et remettre sa copie au patient. Demande un portefeuille.",
  "home.patient":
    "Garder vos consultations, donner ou retirer votre consentement, répondre à un chercheur. Sans portefeuille.",
  "home.researcher":
    "FIU : demander si des patients sont éligibles et lire les réponses. Demande un portefeuille.",
  "notfound.title": "Page introuvable",
  "notfound.home": "Retour à l'accueil",
  "common.yes": "oui",
  "common.no": "non",

  "stage.building": "Construction de l'appel dans cette page…",
  "stage.proving": "Création de la preuve… sur cet appareil, cela peut prendre plusieurs minutes.",
  "stage.paying": "Le portefeuille paie les frais et soumet…",
  "stage.confirming": "En attente du registre…",
  "action.done": "C'est fait : c'est dans le registre.",
  "action.timing": "(preuve {prove} s, paiement {pay} s, registre {confirm} s)",
  "action.refused": "Refusé par le contrat : {reason}. Rien n'a été envoyé.",
  "action.indexer": "Le registre n'a pas pu être lu : {detail}",
  "action.failed": "Cela n'a pas fonctionné : {detail}",
  "refusal.not the administrator": "ce secret n'est pas celui de l'administrateur",
  "refusal.study already exists": "cette étude existe déjà",
  "refusal.not a registered clinic": "cette clinique n'est pas enregistrée",
  "refusal.no such study": "cette étude n'existe pas",
  "refusal.consent already given": "le consentement est déjà donné pour cette étude",
  "refusal.no active consent for this study": "il n'y a pas de consentement actif pour cette étude",
  "refusal.request already answered": "cette demande a déjà une réponse",
  "refusal.no visit on this device": "il n'y a pas de consultation sur cet appareil",
  "refusal.the record does not match a recorded visit":
    "la consultation ne correspond à aucune consultation enregistrée",

  "admin.lede":
    "Enregistrez chaque clinique par l'identifiant qu'elle vous donne, et ouvrez des études avec leur règle publique. Votre portefeuille paie les frais.",
  "admin.needWallet":
    "Connectez votre portefeuille : il paie les frais de l'administrateur et donne à la page les adresses du réseau.",
  "admin.secret.title": "Le secret de l'administrateur",
  "admin.secret.hint":
    "Le secret avec lequel le contrat a été déployé. Il reste dans ce navigateur, chiffré, et n'est jamais envoyé nulle part.",
  "admin.secret.label": "Secret (64 caractères hexadécimaux)",
  "admin.secret.import": "Le garder dans ce navigateur",
  "admin.secret.invalid": "Ce n'est pas un secret : 64 caractères hexadécimaux sont attendus.",
  "admin.secret.noLedger": "Le registre n'a pas encore été lu : attendez un instant et réessayez.",
  "admin.secret.wrong": "Ce n'est pas le secret de l'administrateur de ce contrat.",
  "admin.secret.kept": "Le secret de l'administrateur est dans ce navigateur.",
  "admin.secret.forget": "Le retirer de ce navigateur",
  "admin.clinic.title": "Enregistrer une clinique",
  "admin.clinic.hint":
    "La clinique affiche son identifiant sur sa page. Seul un hachage de l'identifiant va dans le registre ; le nom reste dans ce navigateur.",
  "admin.clinic.name": "Nom de la clinique",
  "admin.clinic.id": "Identifiant de la clinique",
  "admin.clinic.register": "Enregistrer",
  "admin.clinic.nameInvalid": "Donnez un nom à la clinique, jusqu'à 60 caractères.",
  "admin.clinic.idInvalid": "Un identifiant de clinique fait 64 caractères hexadécimaux.",
  "admin.clinic.already": "Cette clinique est déjà enregistrée.",
  "admin.study.title": "Ouvrir une étude",
  "admin.study.hint":
    "Le nom de l'étude et son seuil de glycémie sont publics. Les patients qui consentent peuvent ensuite répondre s'ils l'atteignent.",
  "admin.study.name": "Nom de l'étude",
  "admin.study.threshold": "Seuil de glycémie",
  "admin.study.open": "Ouvrir l'étude",
  "admin.study.nameInvalid": "Donnez un nom à l'étude, jusqu'à 32 octets.",
  "admin.study.thresholdInvalid": "Le seuil est un nombre entier de 1 à 65535.",
  "admin.study.already": "Cette étude existe déjà.",
  "admin.clinics.title": "Cliniques enregistrées depuis ce navigateur",
  "admin.clinics.none": "Aucune pour l'instant.",
  "admin.clinics.private":
    "Le registre ne garde qu'un hachage de chaque identifiant, dans un arbre qui ne les liste pas : qui connaît un identifiant peut vérifier qu'il est enregistré, mais cette liste est gardée dans ce navigateur.",
  "admin.onLedger": "Dans le registre",
  "admin.studies.title": "Études dans le registre",
  "admin.studies.none": "Aucune étude pour l'instant.",
  "admin.studies.rule": "glycémie supérieure ou égale à {threshold} mg/dL",

  "clinic.lede":
    "Enregistrez une consultation, dans l'ordre de la consultation. Le dossier complet reste dans ce navigateur, chiffré ; seul un engagement salé va dans le registre. Le patient reçoit sa copie.",
  "clinic.needWallet":
    "Connectez le portefeuille de la clinique : il paie les frais de la clinique.",
  "clinic.setup.title": "Configurer cette clinique",
  "clinic.setup.hint":
    "Ce navigateur crée le secret de la clinique et le garde, chiffré. Son identifiant, calculé à partir du secret, est ce que l'administrateur enregistre.",
  "clinic.setup.site": "Quel site est-ce ?",
  "clinic.setup.create": "Créer le secret de la clinique",
  "clinic.id": "Identifiant de la clinique :",
  "clinic.registered": "enregistrée dans le registre.",
  "clinic.notRegistered": "pas encore enregistrée : donnez cet identifiant à l'administrateur.",
  "clinic.qrLabel": "Code QR de l'identifiant de la clinique",
  "clinic.giveId":
    "Donnez cet identifiant à l'administrateur pour être enregistrée. Il ne révèle pas le secret de la clinique.",
  "clinic.checkAgain": "Vérifier à nouveau",
  "clinic.newVisit": "Nouvelle consultation",
  "clinic.review": "Vérifier la consultation avant de l'enregistrer",
  "clinic.fix": "Champs à corriger : {count}.",
  "clinic.toReview": "Vérifier la consultation",
  "clinic.public":
    "Ce qui devient public : un engagement salé, qui cache la clinique, le patient et chaque valeur. Rien d'autre.",
  "clinic.back": "Corriger",
  "clinic.record": "Enregistrer la consultation",
  "clinic.another": "Saisir une autre consultation",
  "clinic.visits": "Consultations de cette clinique",
  "clinic.visitsPrivate": "Gardées dans ce navigateur seulement, chiffrées.",
  "clinic.noVisits": "Aucune consultation enregistrée depuis ce navigateur pour l'instant.",
  "clinic.commitment": "Engagement",
  "clinic.copy": "Copie du patient",
  "clinic.showCopy": "Afficher",

  "visit.group.patient": "1. Patient (infirmerie)",
  "visit.group.triage": "2. Triage",
  "visit.group.labs": "3. Analyses",
  "visit.group.doctor": "4. Médecin",
  "visit.pseudonymHint": "Depuis la carte du patient : son pseudonyme ne révèle pas son nom.",
  "visit.pseudonym": "Pseudonyme du patient",
  "visit.localId": "Identifiant du patient à la clinique",
  "visit.age": "Âge",
  "visit.sex": "Sexe",
  "visit.sex.F": "Féminin",
  "visit.sex.M": "Masculin",
  "visit.language": "Langue de la consultation",
  "visit.language.ht": "Créole haïtien",
  "visit.language.fr": "Français",
  "visit.date": "Date de la consultation",
  "visit.ecg": "ECG (notes)",
  "visit.otoscope": "Otoscope (notes)",
  "visit.warnings": "Valeurs à vérifier",
  "field.heartRate": "Fréquence cardiaque",
  "field.oxygen": "Oxygène (SpO2)",
  "field.respiratoryRate": "Respiration",
  "field.systolic": "Pression systolique",
  "field.diastolic": "Pression diastolique",
  "field.temperatureC": "Température",
  "field.bmi": "IMC",
  "field.hematocrit": "Hématocrite",
  "field.glucose": "Glycémie",
  "field.hdl": "HDL",
  "field.ldl": "LDL",
  "field.hemoglobin": "Hémoglobine",
  "field.creatinine": "Créatinine",
  "problem.required": "Obligatoire.",
  "problem.notANumber": "Saisissez un nombre, par exemple 36,6 ou 36.6.",
  "problem.tooManyDecimals": "Trop de décimales : au plus {decimals}.",
  "problem.outOfRange": "Doit être entre {min} et {max}.",
  "problem.tooLong": "Trop long.",
  "problem.invalid": "Non valide.",
  "problem.future": "Ne peut pas être dans le futur.",
  "warn.unusual":
    "{field} est inhabituel (habituellement de {min} à {max} {unit}) : vérifiez-le. Vous pouvez quand même l'enregistrer.",
  "warn.diastolic": "La pression diastolique n'est pas inférieure à la systolique : vérifiez-la.",

  "copy.title": "La copie du patient",
  "copy.hint":
    "Sans elle, le patient ne peut rien prouver sur cette consultation. C'est la consultation en clair, avec son sel.",
  "copy.how": "Comment la remettre",
  "copy.way.qr": "Code QR, scanné par le téléphone du patient",
  "copy.way.file": "Fichier",
  "copy.way.iagon": "Iagon : pas encore disponible",
  "copy.qrLabel": "Code QR de la copie de la consultation du patient",
  "copy.qrWarning":
    "Le code montre la consultation en clair : faites-le scanner par le patient en face à face, et ne le photographiez ni ne l'imprimez jamais.",
  "copy.fileWarning":
    "Le fichier est aussi sensible que le dossier médical : ne le donnez qu'au patient.",
  "copy.download": "Télécharger le fichier",
  "action.service": "Le service de HRDF n'a pas pu payer : {detail}",
  "action.limit":
    "HRDF a payé aujourd'hui toutes les actions de patients qu'il peut. Réessayez demain, ou choisissez un autre payeur.",
  "action.file":
    "La preuve est prête, et son fichier a été téléchargé : donnez-le au chercheur, qui le paie et le soumet.",
  "payer.legend": "Qui paie les frais ?",
  "payer.hrdf": "HRDF",
  "payer.hrdf.hint":
    "Suggéré : le service de HRDF paie pour tout le monde, donc rien ne relie vos actions.",
  "payer.researcher": "Le chercheur",
  "payer.researcher.hint":
    "Vous donnez au chercheur un fichier de preuve, et son portefeuille paie.",
  "payer.researcher.how":
    "Répondre crée un fichier à donner au chercheur. Votre réponse est dans le registre une fois qu'il l'a payée.",
  "payer.own": "Mon propre portefeuille",
  "payer.own.hint": "Demande une extension de portefeuille approvisionnée.",
  "payer.own.warning":
    "Attention : l'adresse de votre portefeuille est publique et la même pour chaque transaction, donc elle relie vos pseudonymes d'une étude à l'autre. Choisissez HRDF pour l'éviter.",
  "scan.view": "Vue de la caméra",
  "scan.aim": "Dirigez la caméra vers le code QR.",
  "scan.cancel": "Arrêter la caméra",
  "scan.problem.denied":
    "La caméra n'a pas été autorisée. Autorisez-la dans le navigateur, ou ouvrez plutôt un fichier.",
  "scan.problem.none": "Pas de caméra ici. Ouvrez plutôt un fichier.",
  "scan.problem.failed": "La caméra n'a pas pu démarrer. Ouvrez plutôt un fichier.",
  "patient.lede":
    "Sans portefeuille. Votre secret et vos consultations restent sur cet appareil, chiffrés, et ne sont jamais envoyés nulle part.",
  "patient.noReader":
    "Cette page ne peut pas lire le registre : elle a été construite sans le service de HRDF, et aucun portefeuille n'est connecté.",
  "patient.card.title": "Ma carte",
  "patient.card.hint":
    "Montrez-la à la clinique : c'est votre pseudonyme pour les consultations, il ne révèle ni votre nom ni votre secret.",
  "patient.card.qrLabel": "Code QR de mon pseudonyme",
  "patient.receive.title": "Recevoir une consultation",
  "patient.receive.hint":
    "La clinique affiche votre copie de la consultation en code QR, ou vous donne un fichier.",
  "patient.receive.scan": "Scanner le code QR",
  "patient.receive.file": "Ouvrir un fichier",
  "patient.received.added": "Consultation ajoutée à cet appareil.",
  "patient.received.known": "Cette consultation est déjà sur cet appareil.",
  "patient.received.other patient":
    "Cette copie est pour un autre patient : elle n'a pas été ajoutée.",
  "patient.received.not a copy": "Ce n'est pas une copie de consultation.",
  "patient.visits.title": "Mes consultations",
  "patient.visits.none": "Aucune consultation sur cet appareil pour l'instant.",
  "patient.visits.item": "{date}, {clinic} : glycémie {glucose} mg/dL.",
  "patient.visits.onLedger": "Enregistrée dans le registre.",
  "patient.visits.notOnLedger": "Introuvable dans le registre.",
  "patient.consents.title": "Mes consentements",
  "patient.consents.hint":
    "Accepter met dans le registre un pseudonyme pour cette étude seulement. Vous pouvez le retirer à tout moment : les nouvelles demandes sont alors refusées.",
  "patient.consents.given": "Consentement donné.",
  "patient.consents.notGiven": "Pas de consentement.",
  "patient.consents.agree": "J'accepte",
  "patient.consents.withdraw": "Je retire",
  "patient.answer.title": "Répondre à un chercheur",
  "patient.answer.hint": "Le chercheur vous donne un code de demande, en code QR ou en texte.",
  "patient.answer.code": "Code de demande",
  "patient.answer.scan": "Scanner le code QR de la demande",
  "patient.answer.notACode": "Ce n'est pas un code de demande.",
  "patient.answer.asking": "L'étude qui demande : {study}.",
  "patient.answer.learns":
    "Ce que le chercheur apprend : seulement oui ou non, si votre consultation respecte la règle. Ni votre nom, ni vos valeurs, ni votre clinique.",
  "patient.answer.needConsent": "Vous n'avez pas consenti à cette étude : la réponse sera refusée.",
  "patient.answer.needVisit": "Recevez d'abord une consultation.",
  "patient.answer.whichVisit": "Quelle consultation utiliser ?",
  "patient.answer.visitOn": "{date}, {clinic}",
  "patient.answer.send": "Répondre",
  "patient.answer.downloadAgain": "Télécharger à nouveau le fichier de preuve",
  "researcher.lede":
    "Demandez si des patients sont éligibles à une étude, et lisez des réponses que vous pouvez vérifier vous-même. Vous n'apprenez jamais le nom, les valeurs, le dossier ou la clinique d'un patient.",
  "researcher.needWallet":
    "Connectez votre portefeuille : la page lit le registre à travers lui, et il paie les fichiers de preuve des patients.",
  "researcher.new.title": "Nouvelle demande",
  "researcher.new.hint":
    "Chaque demande est pour un patient. Son secret reste dans ce navigateur ; seul un hachage de celui-ci va dans le registre avec la réponse.",
  "researcher.new.study": "Étude",
  "researcher.new.create": "Créer une demande",
  "researcher.new.qrLabel": "Code QR du code de demande",
  "researcher.new.give": "Donnez ce code au patient, en code QR ou en texte.",
  "researcher.new.copy": "Copier",
  "researcher.file.title": "Payer le fichier de preuve d'un patient",
  "researcher.file.hint":
    "Un patient qui vous a choisi pour payer vous donne un fichier. La page vérifie qu'il contient exactement une réponse pour ce contrat et rien d'autre, puis votre portefeuille le paie et le soumet.",
  "researcher.file.open": "Ouvrir un fichier de preuve",
  "researcher.file.notAFile": "Ce n'est pas un fichier de preuve.",
  "researcher.file.otherContract":
    "Cette preuve est pour un autre contrat ou réseau : elle n'a pas été payée.",
  "researcher.file.notAnAnswer":
    "Ce n'est pas la réponse d'un patient pour ce contrat ({why}) : elle n'a pas été payée.",
  "researcher.file.paid": "Payée et dans le registre.",
  "researcher.answers.title": "Demandes et réponses",
  "researcher.answers.hint":
    "Lues dans le registre. En attente signifie pas encore de réponse, ou refusée sur l'appareil du patient : vous ne pouvez pas savoir lequel.",
  "researcher.answers.refresh": "Relire le registre",
  "researcher.answers.none": "Aucune demande depuis ce navigateur pour l'instant.",
  "researcher.answers.study": "Étude",
  "researcher.answers.made": "Créée",
  "researcher.answers.answer": "Réponse",
  "researcher.answers.participant": "Participant",
  "researcher.status.waiting": "en attente",
  "researcher.status.yes": "oui",
  "researcher.status.no": "non",
  "researcher.status.other study": "réponse pour une autre étude",
  "researcher.totals":
    "{study} : {yes} oui, {no} non, {waiting} en attente, {people} participants distincts.",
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
