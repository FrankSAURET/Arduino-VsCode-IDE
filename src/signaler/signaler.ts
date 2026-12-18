// Commande « Arduino : Signaler un problème », reprise de Kablix (src/signaler.ts).
//
// Une fenêtre : zone de description, case « joindre le croquis et les réglages
// du projet », avertissement de ce qui part, bouton Envoyer. Au clic, tout est
// anonymisé (rapport.ts / anonymiser.ts), zippé, puis posté au script Google
// Apps Script de Frank, qui le lui renvoie par mail, zip en pièce jointe. Aucun
// secret dans le paquet : l'adresse de destination ne vit que dans le script.
//
// Le journal des actions (suivi.ts) ne part que si sa case (cochée par défaut) l'est encore.
import { execFile } from "child_process";
import { randomBytes } from "crypto";
import * as fs from "fs";
import { arch, homedir, hostname, platform, release, userInfo } from "os";
import * as path from "path";
import * as vscode from "vscode";
import { getUserPortNames } from "../arduino/portIdentification";
import { ArduinoWorkspace } from "../common/workspace";
import { DeviceContext } from "../deviceContext";
import { getExtensionPackageJSON } from "../extensionInfo";
import { ISecret, preparerSecrets, segmentsNominatifs } from "./anonymiser";
import { construireRapport, IPiece, lireJournaux, sessionsAJoindre } from "./rapport";
import { fichierSession, journauxActions, note } from "./suivi";

const l10n = vscode.l10n;

/**
 * Adresse du script Google Apps Script (déploiement « Application Web »,
 * exécuté en tant que Frank, accessible à tous). C'est celui de Kablix : il
 * accepte tout zip qui contient `rapport.txt` et rien d'exécutable. Le champ
 * `produit` et le préfixe « [Arduino] » du résumé distinguent les rapports.
 * Vide = service pas branché : la fenêtre propose alors d'enregistrer le rapport.
 */
export const URL_RAPPORT = "https://script.google.com/macros/s/AKfycbyAbnar7IJxjrnezrSWeTrb6yi_7a7hQl7txiLi2wd82RVMe6HLy48SpDVutrYpeHwu/exec";

/** Taille au-delà de laquelle le script refuse (pièce jointe Gmail : 25 Mo). */
const MAX_RAPPORT = 18 * 1024 * 1024;

/** Fichiers du croquis joints au rapport : sources du dossier, sans sous-dossiers. */
const SOURCES = /\.(ino|pde|h|hpp|c|cpp|s)$/i;
const MAX_PIECES = 40;
const MAX_OCTETS_PIECES = 2 * 1024 * 1024;

/** Valeur de `git config --global <cle>`, vide s'il n'y en a pas. */
function gitConfig(cle: string): Promise<string> {
    return new Promise((resolve) => {
        execFile("git", ["config", "--global", cle], { timeout: 3000, windowsHide: true }, (err, out) =>
            resolve(err ? "" : String(out).trim()));
    });
}

/** Dossier du projet ouvert et chemin complet du croquis, s'il y en a un. */
function projetOuvert(): { racine?: string; croquis?: string } {
    const racine = ArduinoWorkspace.rootPath;
    let croquis: string | undefined;
    try {
        const sketch = DeviceContext.getInstance().sketch;
        if (racine && sketch) {
            croquis = path.resolve(racine, sketch);
        }
    } catch {
        // DeviceContext pas encore prêt
    }
    return { racine, croquis };
}

/** Tout ce qui, sur ce poste, désigne une personne, une machine ou un lieu. */
async function collecterSecrets(): Promise<ISecret[]> {
    const s: ISecret[] = [];
    const ajouter = (valeur: string | undefined, marqueur: string): void => {
        if (valeur) {
            s.push({ valeur, marqueur });
        }
    };
    try {
        ajouter(userInfo().username, "<utilisateur>");
    } catch {
        // compte sans entrée locale
    }
    ajouter(process.env.USERNAME, "<utilisateur>");
    ajouter(process.env.USER, "<utilisateur>");
    for (const seg of segmentsNominatifs(homedir())) {
        ajouter(seg, "<utilisateur>");
    }
    ajouter(hostname(), "<machine>");
    ajouter(process.env.COMPUTERNAME, "<machine>");
    ajouter(process.env.LOGONSERVER?.replace(/^\\+/, ""), "<machine>");
    ajouter(process.env.USERDOMAIN, "<domaine>");
    ajouter(process.env.USERDNSDOMAIN, "<domaine>");
    ajouter(vscode.env.machineId, "<id-machine>");
    ajouter(vscode.env.sessionId, "<id-session>");
    const nomGit = await gitConfig("user.name");
    ajouter(nomGit, "<utilisateur>");
    for (const mot of nomGit.split(/\s+/)) {
        ajouter(mot, "<utilisateur>");
    }
    ajouter(await gitConfig("user.email"), "<mail>");
    // Noms donnés aux ports série (« Carte de Julie ») : choisis par la personne.
    const nomsPorts = getUserPortNames();
    for (const port of Object.keys(nomsPorts)) {
        ajouter(nomsPorts[port], "<nom-de-port>");
    }
    // Dossiers du projet ouvert et du croquis : leurs noms sont souvent ceux de
    // la personne (« TP Dupont »), on les efface partout.
    const { racine, croquis } = projetOuvert();
    const chemins = [
        ...(vscode.workspace.workspaceFolders || []).map((f) => f.uri.fsPath),
        racine,
        croquis,
    ];
    for (const c of chemins) {
        if (c) {
            for (const seg of segmentsNominatifs(c)) {
                ajouter(seg, "<dossier>");
            }
        }
    }
    return preparerSecrets(s);
}

/** Texte d'un fichier, avec ses modifications non enregistrées s'il est ouvert. */
function lireTexte(fichier: string): string | undefined {
    const ouvert = vscode.workspace.textDocuments.find((d) => d.uri.scheme === "file" &&
        path.normalize(d.uri.fsPath).toLowerCase() === path.normalize(fichier).toLowerCase());
    if (ouvert) {
        return ouvert.getText();
    }
    try {
        return fs.readFileSync(fichier, "utf8");
    } catch {
        return undefined;
    }
}

/** Pièces du projet : sources du dossier du croquis et `.vscode/arduino.yaml`. */
function piecesDuProjet(): IPiece[] {
    const { racine, croquis } = projetOuvert();
    if (!racine) {
        return [];
    }
    const pieces: IPiece[] = [];
    let octets = 0;
    const joindre = (fichier: string): void => {
        if (pieces.length >= MAX_PIECES || octets > MAX_OCTETS_PIECES) {
            return;
        }
        const texte = lireTexte(fichier);
        if (texte === undefined) {
            return;
        }
        octets += texte.length;
        pieces.push({ relatif: path.relative(racine, fichier).replace(/\\/g, "/"), texte });
    };
    joindre(path.join(racine, ".vscode", "arduino.yaml"));
    const dossier = croquis ? path.dirname(croquis) : racine;
    let noms: string[] = [];
    try {
        noms = fs.readdirSync(dossier).filter((n) => SOURCES.test(n)).sort();
    } catch {
        // dossier disparu
    }
    // Croquis principal d'abord : il passe même si le plafond coupe la suite.
    if (croquis && SOURCES.test(croquis)) {
        joindre(croquis);
    }
    for (const n of noms) {
        const f = path.join(dossier, n);
        if (!croquis || path.normalize(f) !== path.normalize(croquis)) {
            joindre(f);
        }
    }
    return pieces;
}

/** Version publique et numéro de lot du manifeste. */
function versions(): { publique: string; build: string } {
    const pkg = getExtensionPackageJSON();
    return { publique: String(pkg.version || "?"), build: String(pkg.buildNumber || "?") };
}

/** Fiche lisible en tête du zip. */
function fiche(description: string, joindre: boolean, pieces: IPiece[], actions: boolean): string {
    const v = versions();
    let carte = "";
    let port = "";
    try {
        const dc = DeviceContext.getInstance();
        carte = dc.board || "";
        port = dc.port || "";
    } catch {
        // DeviceContext pas encore prêt
    }
    const kablix = vscode.extensions.getExtension("electropol-fr.kablix");
    return [
        `Arduino VsCode IDE ${v.publique} (build ${v.build})`,
        `VS Code ${vscode.version} — ${vscode.env.appName} — langue ${vscode.env.language}`,
        `Système ${platform()} ${release()} ${arch()}`,
        `Kablix ${kablix ? kablix.packageJSON?.version || "?" : "absent"}`,
        `Carte ${carte || "aucune"} — port ${port || "aucun"}`,
        `Date ${new Date().toISOString()}`,
        `Projet joint : ${joindre ? (pieces.length ? pieces.map((p) => p.relatif).join(", ") : "aucun projet ouvert") : "non"}`,
        `Journal des actions joint : ${actions ? "oui" : "non"}`,
        "",
        "Description :",
        description,
        "",
    ].join("\n");
}

export class SignalerPanel {
    public static show(context: vscode.ExtensionContext): void {
        if (SignalerPanel.current) {
            SignalerPanel.current.panel.reveal();
            return;
        }
        const panel = vscode.window.createWebviewPanel(
            "arduino.reportProblem",
            l10n.t("Arduino — Report a problem"),
            vscode.ViewColumn.Active,
            { enableScripts: true, localResourceRoots: [] },
        );
        SignalerPanel.current = new SignalerPanel(panel, context);
    }

    private static current: SignalerPanel | undefined;
    private readonly disposables: vscode.Disposable[] = [];
    /** Dernier rapport fabriqué (pour « Enregistrer le rapport » après un échec). */
    private dernier: Buffer | undefined;

    private constructor(
        private readonly panel: vscode.WebviewPanel,
        private readonly context: vscode.ExtensionContext,
    ) {
        this.panel.webview.html = this.html();
        this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
        this.panel.webview.onDidReceiveMessage((m) => void this.recevoir(m), null, this.disposables);
    }

    private dispose(): void {
        SignalerPanel.current = undefined;
        for (const d of this.disposables) {
            d.dispose();
        }
    }

    private etat(texte: string, genre: "info" | "ok" | "erreur", enregistrer = false, envoye = false): void {
        void this.panel.webview.postMessage({ type: "etat", texte, genre, enregistrer, envoye });
    }

    /** Fabrique le zip anonymisé. */
    private async fabriquer(description: string, joindre: boolean, actions: boolean): Promise<Buffer> {
        const secrets = await collecterSecrets();
        const pieces = joindre ? piecesDuProjet() : [];
        const journaux = lireJournaux(sessionsAJoindre(this.context.logUri.fsPath));
        if (actions) {
            for (const j of journauxActions()) {
                journaux.push({ relatif: `actions/${j.nom}`, contenu: j.contenu });
            }
        }
        return construireRapport({
            fiche: fiche(description, joindre, pieces, actions),
            journaux,
            pieces,
            secrets,
        });
    }

    private async recevoir(m: { type?: string; description?: unknown; joindre?: unknown; actions?: unknown }): Promise<void> {
        if (m.type === "enregistrer") {
            return this.enregistrer();
        }
        if (m.type === "voirActions") {
            const f = fichierSession();
            if (f) {
                void vscode.window.showTextDocument(vscode.Uri.file(f), { preview: true, viewColumn: vscode.ViewColumn.Beside });
            }
            return;
        }
        if (m.type !== "envoyer" && m.type !== "apercu") {
            return;
        }
        const description = String(m.description || "").trim();
        const joindre = m.joindre === true;
        const actions = m.actions === true;
        if (m.type === "envoyer" && !description) {
            this.etat(l10n.t("Describe the problem first."), "erreur");
            return;
        }
        this.etat(l10n.t("Anonymizing the logs…"), "info");
        try {
            this.dernier = await this.fabriquer(description, joindre, actions);
        } catch (err) {
            note("Rapport : fabrication impossible", err);
            this.etat(l10n.t("Could not build the report: {0}", String(err)), "erreur");
            return;
        }
        if (m.type === "apercu") {
            return this.enregistrer();
        }
        if (this.dernier.length > MAX_RAPPORT) {
            this.etat(l10n.t("The report is too large to be sent ({0} MB). Save it and send it another way.",
                (this.dernier.length / 1048576).toFixed(1)), "erreur", true);
            return;
        }
        if (!URL_RAPPORT) {
            this.etat(l10n.t("Sending is not available yet in this version. Save the report and send it by mail."), "erreur", true);
            return;
        }
        this.etat(l10n.t("Sending…"), "info");
        try {
            await envoyer(description, this.dernier);
        } catch (err) {
            note("Rapport : envoi impossible", err);
            this.etat(l10n.t("Sending failed ({0}). Save the report and send it by mail.",
                err instanceof Error ? err.message : String(err)), "erreur", true);
            return;
        }
        note(`Rapport envoyé (journal des actions ${actions ? "joint" : "non joint"})`);
        this.etat(l10n.t("Report sent. Thank you!"), "ok", false, true);
    }

    /** Enregistre le dernier rapport sur le disque (aperçu, ou envoi manuel). */
    private async enregistrer(): Promise<void> {
        if (!this.dernier) {
            return;
        }
        const cible = await vscode.window.showSaveDialog({
            defaultUri: vscode.Uri.joinPath(vscode.Uri.file(homedir()), `rapport-arduino-${new Date().toISOString().slice(0, 10)}.zip`),
            filters: { Zip: ["zip"] },
        });
        if (!cible) {
            this.etat("", "info");
            return;
        }
        await vscode.workspace.fs.writeFile(cible, this.dernier);
        this.etat(l10n.t("Report saved."), "ok");
        void vscode.commands.executeCommand("revealFileInOS", cible);
    }

    private html(): string {
        const nonce = randomBytes(16).toString("base64");
        const esc = (s: string): string =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const { croquis } = projetOuvert();
        const t = {
            titre: l10n.t("Report a problem"),
            intro: l10n.t("Describe what you were doing, what you expected and what happened instead."),
            placeholder: l10n.t("Example: I click Upload, the output shows a compilation but the board is not programmed…"),
            joindre: croquis
                ? l10n.t("Attach the sketch and the project settings ({0})", path.basename(croquis))
                : l10n.t("Attach the sketch and the project settings (none open)"),
            avert: l10n.t("What is sent: your description, the VS Code logs of this session and the previous one (including the Arduino output), and, if the box is ticked, the source files of the sketch folder and .vscode/arduino.yaml. Everything is anonymized before leaving: user and computer names, folder names in paths, port names you chose, mail, IP and MAC addresses are replaced. The text of your description and of your sketch is sent as is — do not write your name in it."),
            actions: l10n.t("Attach the action log (last 24 hours)"),
            suivi: l10n.t("At each VS Code start, the extension records its own actions in a log: commands run (compile, upload, serial monitor, board and port choice…), their duration and any errors. Nothing typed in your files, nothing from the serial port. One log per session, never written beyond 24 hours; logs older than 24 hours are erased automatically at the next start. The log stays on this computer and is only sent if this box is ticked, anonymized like the rest."),
            voir: l10n.t("View the log"),
            envoyer: l10n.t("Send"),
            apercu: l10n.t("Save a copy…"),
            enregistrer: l10n.t("Save the report…"),
        };
        return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<style nonce="${nonce}">
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 1rem 1.5rem; max-width: 46rem; }
    h1 { font-size: 1.4em; font-weight: 600; }
    textarea { width: 100%; box-sizing: border-box; min-height: 10rem; resize: vertical; font: inherit;
        color: var(--vscode-input-foreground); background: var(--vscode-input-background);
        border: 1px solid var(--vscode-input-border, transparent); padding: .5rem; }
    textarea:focus { outline: 1px solid var(--vscode-focusBorder); }
    label { display: flex; gap: .5rem; align-items: center; margin: .8rem 0; }
    .avert { border-left: 3px solid var(--vscode-editorWarning-foreground, #c90); padding: .4rem .8rem; margin: .8rem 0;
        background: var(--vscode-textBlockQuote-background); }
    .note { opacity: .8; font-size: .92em; }
    .boutons { display: flex; gap: .6rem; flex-wrap: wrap; margin-top: 1rem; }
    button { font: inherit; padding: .35rem 1rem; border: none; cursor: pointer;
        color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button.second { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
    button:disabled { opacity: .5; cursor: default; }
    button.lien { padding: .1rem .6rem; font-size: .9em; }
    #etat { margin-top: 1rem; min-height: 1.4em; }
    #etat.erreur { color: var(--vscode-errorForeground); }
    #etat.ok { color: var(--vscode-testing-iconPassed, #3a3); }
</style></head>
<body>
<h1>${esc(t.titre)}</h1>
<p>${esc(t.intro)}</p>
<textarea id="description" placeholder="${esc(t.placeholder)}"></textarea>
<label><input type="checkbox" id="joindre" checked> ${esc(t.joindre)}</label>
<div class="avert">${esc(t.avert)}</div>
<label><input type="checkbox" id="actions" checked> ${esc(t.actions)}
    <button id="voirActions" class="second lien">${esc(t.voir)}</button></label>
<p class="note">${esc(t.suivi)}</p>
<div class="boutons">
    <button id="envoyer">${esc(t.envoyer)}</button>
    <button id="apercu" class="second">${esc(t.apercu)}</button>
    <button id="enregistrer" class="second" hidden>${esc(t.enregistrer)}</button>
</div>
<div id="etat"></div>
<script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const $ = (id) => document.getElementById(id);
    const boutons = ['envoyer', 'apercu', 'enregistrer'].map($);
    const occupe = (oui) => boutons.forEach((b) => (b.disabled = oui));
    const demande = (type) => {
        occupe(true);
        vscode.postMessage({ type, description: $('description').value, joindre: $('joindre').checked, actions: $('actions').checked });
    };
    $('voirActions').addEventListener('click', (e) => { e.preventDefault(); vscode.postMessage({ type: 'voirActions' }); });
    $('envoyer').addEventListener('click', () => demande('envoyer'));
    $('apercu').addEventListener('click', () => demande('apercu'));
    $('enregistrer').addEventListener('click', () => { occupe(true); vscode.postMessage({ type: 'enregistrer' }); });
    window.addEventListener('message', (e) => {
        const m = e.data;
        if (m.type !== 'etat') return;
        $('etat').textContent = m.texte;
        $('etat').className = m.genre;
        $('enregistrer').hidden = !m.enregistrer;
        occupe(m.genre === 'info' && m.texte !== '');
        if (m.envoye) $('envoyer').disabled = true;
    });
    $('description').focus();
</script>
</body></html>`;
    }
}

/** Poste le zip au script ; lève une erreur lisible en cas d'échec. */
async function envoyer(description: string, zip: Buffer): Promise<void> {
    // fetch global (Node 18+ de l'hôte VS Code), absent des typages @types/node 16 du projet.
    const fetchGlobal = (globalThis as any).fetch as (url: string, init: any) => Promise<any>;
    const controle = new (globalThis as any).AbortController();
    const minuterie = setTimeout(() => controle.abort(), 60000);
    try {
        const res = await fetchGlobal(URL_RAPPORT, {
            method: "POST",
            // text/plain : évite la requête de pré-vérification, que Apps Script ne sait pas servir.
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                produit: "Arduino VsCode IDE",
                version: versions().publique,
                reference: randomBytes(4).toString("hex"),
                resume: `[Arduino] ${description}`.slice(0, 80),
                zip: zip.toString("base64"),
            }),
            signal: controle.signal,
        });
        const reponse = (await res.json().catch(() => ({}))) as { ok?: boolean; erreur?: string };
        if (!res.ok || !reponse.ok) {
            throw new Error(reponse.erreur || `HTTP ${res.status}`);
        }
    } finally {
        clearTimeout(minuterie);
    }
}
