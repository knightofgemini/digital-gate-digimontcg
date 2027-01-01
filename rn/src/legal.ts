// Testi di Privacy e Condizioni d'uso, unici per app e sito (1 gennaio 2027, richiesta dell'utente: prima stavano solo nel sito, in tono
// parlato). Forma impersonale; "tu" solo per istruzioni. La traduzione è in en.ts: cambiare sempre tutte e due le lingue e la data.
// Se cambiano i dati raccolti o i servizi usati, aggiornare PRIVACY. Se le condizioni cambiano in modo importante alzare COND
// (community.ts e sito/server/_worker.js). L'app già installata mostra il testo della sua versione: quello che vale è sul sito.
import { tx } from "./i18n";

export type Legal = { lead: string; parts: [string, string[]][] };
export const MAIL = "info@digitalgate.app";
export const UPDATED = tx("Ultimo aggiornamento: 1 gennaio 2027.");
export const PRIVACY: Legal = { lead: tx("Digital Gate è un progetto amatoriale, non affiliato a Bandai. Questa pagina indica quali dati usano il sito e l'app, e perché."), parts: [
  [tx("Senza account"), [
    tx("Il catalogo si usa anche senza account. Nel browser restano solo le impostazioni, come il tema, le immagini scaricate e i file del sito, per aprirlo più in fretta."),
    tx("Nessuna pubblicità e nessuna statistica sulle visite."),
  ]],
  [tx("Dati dell'account"), [
    tx("Con nome utente e password viene salvato il nome utente scelto. Nome, email e altri dati personali non sono richiesti."),
    tx("Vengono salvate anche le copie possedute, le preferite con liste e soglie di prezzo, e i mazzi. Servono solo a ritrovarli su ogni dispositivo: non vengono venduti né usati per altro."),
  ]],
  [tx("Accesso con Google"), [
    tx("Google invia nome, indirizzo email e un codice che identifica l'account, che vengono salvati. Invia anche l'indirizzo della foto del profilo, che non viene conservato."),
    tx("Questi dati servono solo per l'accesso e per mostrare l'account in uso. La password di Google non è visibile e nessun altro dato dell'account viene letto."),
    tx("Scollegando Google, email e codice vengono eliminati subito."),
  ]],
  [tx("Password e sicurezza"), [
    tx("La password non arriva mai al sito: il browser la trasforma in un codice, di cui viene conservata solo un'impronta. Anche del codice di recupero viene conservata solo un'impronta. Per questo nessuno dei due può essere comunicato."),
    tx("L'accesso resta attivo con un cookie tecnico, che dura al massimo 180 giorni dall'ultimo rinnovo e viene eliminato all'uscita."),
    tx("Contro i tentativi di indovinare le password viene annotata per poco tempo un'impronta dell'indirizzo IP di chi tenta l'accesso o si registra."),
  ]],
  [tx("Mazzi pubblici"), [
    tx("I mazzi completi e validi di chi ha un account possono essere visibili a tutti. La scelta viene chiesta la prima volta: senza conferma non viene pubblicato niente."),
    tx("La visibilità si disattiva per tutti i mazzi da Account, o per uno solo da Condividi. Il mazzo smette subito di essere visibile su Digital Gate."),
    tx("Gli altri utenti vedono solo nome del mazzo, lista, formato, data e nome pubblico. Il nome pubblico è il nome utente della registrazione o, con Google, quello scelto al primo accesso. Si modifica da Account."),
    tx("Nome ed email di Google non vengono mai mostrati. Non scrivere dati personali nel nome dei mazzi."),
    tx("L'eliminazione dell'account rimuove anche i mazzi pubblicati."),
    tx("Viene annotato quando le condizioni d'uso sono accettate. I link condivisi contengono il mazzo nell'indirizzo, senza dati dell'account."),
  ]],
  [tx("App Android"), [
    tx("Senza account i dati restano sul telefono e non vengono inviati."),
    tx("Con un account vengono salvati online gli stessi dati del sito, con la data dell'ultima modifica di ogni voce. Tra più dispositivi vale la modifica più recente."),
    tx("L'accesso si fa sul sito. Il codice che lo mantiene attivo resta nella memoria protetta del telefono e viene eliminato all'uscita. Collezione, preferite e mazzi restano sul telefono."),
  ]],
  [tx("Luogo di conservazione"), [
    tx("Sito e database sono su Cloudflare. Il database è conservato nell'Unione Europea."),
    tx("Google interviene solo con l'accesso tramite Google. Da GitHub arrivano i prezzi e alcune immagini; nell'app anche le carte nuove."),
    tx("Come per ogni sito, questi servizi vedono l'indirizzo IP di chi si collega e possono trattare alcuni dati tecnici anche fuori dall'Unione Europea."),
  ]],
  [tx("Durata"), [
    tx("I dati restano finché esiste l'account. Da Account > Elimina account si cancellano subito dati e accesso. Le copie tecniche dei fornitori vengono eliminate nei loro tempi."),
  ]],
  [tx("Diritti sui dati"), [
    tx("I dati si possono vedere, correggere, scaricare ed eliminare dal sito. Per qualsiasi richiesta, scrivi all'indirizzo qui sotto."),
    tx("È possibile rivolgersi anche al Garante per la protezione dei dati personali."),
    tx("Per creare un account servono almeno 14 anni."),
  ]],
]};
export const TERMS: Legal = { lead: tx("L'uso del sito o dell'app comporta l'accettazione di queste condizioni."), parts: [
  [tx("Il servizio"), [
    tx("Digital Gate è un catalogo amatoriale e gratuito del Digimon Card Game, non affiliato a Bandai."),
    tx("Dati e prezzi sono indicativi e possono contenere errori. Il servizio può cambiare o interrompersi."),
  ]],
  ["Account", [
    tx("Per creare un account servono almeno 14 anni."),
    tx("Tieni al sicuro la password e il codice di recupero."),
    tx("L'account si può eliminare in qualsiasi momento."),
  ]],
  [tx("Mazzi e nome pubblico"), [
    tx("Ogni utente è responsabile del nome pubblico e dei nomi dei mazzi che rende visibili."),
    tx("I contenuti restano di chi li ha creati, che permette a Digital Gate di mostrarli nel sito e nell'app finché sono pubblici. Gli altri utenti possono guardare, condividere e copiare le liste."),
  ]],
  [tx("Contenuti non ammessi"), [
    tx("Contenuti offensivi, d'odio, discriminatori, minacciosi, violenti, sessuali o illegali, e qualsiasi contenuto che sfrutti o metta in pericolo i minori."),
    tx("Molestie, dati personali di altre persone, nomi che imitano qualcun altro, spam, pubblicità e tentativi di danneggiare il servizio."),
  ]],
  [tx("Contenuti rimossi"), [
    tx("I contenuti che violano queste condizioni possono essere rimossi. In caso di violazioni gravi o ripetute l'account può essere chiuso."),
    tx("Se pensi che sia un errore, scrivi all'indirizzo qui sotto."),
  ]],
  [tx("Modifiche alle condizioni"), [
    tx("In caso di modifiche importanti viene chiesto di accettare di nuovo le condizioni prima di pubblicare altri mazzi."),
  ]],
]};
