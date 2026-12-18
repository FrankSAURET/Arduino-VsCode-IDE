// Fabrication du rapport « Signaler un problème » : journaux de VS Code
// (sortie « Arduino » et suivi compris), croquis et réglages du projet, tous
// ANONYMISÉS, rangés dans un zip. Repris de Kablix (src/rapport.ts).
//
// Module sans `vscode` : test/signaler.test.ts le fait tourner sous mocha sur un
// faux dossier de journaux. Le zip est écrit ici même (zlib de Node) : pas de
// dépendance de plus dans le paquet.
import { readdirSync, readFileSync, statSync, unlinkSync } from "fs";
import { basename, dirname, join, relative } from "path";
import { deflateRawSync } from "zlib";
import { anonymiserTexte, ISecret } from "./anonymiser";

/** Plafond par journal : on garde la FIN (le problème vient d'arriver). */
export const MAX_PAR_JOURNAL = 1024 * 1024;
/** Plafond de l'ensemble des journaux, avant compression. */
export const MAX_JOURNAUX = 12 * 1024 * 1024;

/** Un dossier de session VS Code s'appelle `20261113T090512`. */
const SESSION = /^\d{8}T\d{6}$/;

/**
 * Dossiers de session à joindre : celle en cours et la précédente (le problème
 * a souvent provoqué un redémarrage). `logPath` est n'importe quel chemin situé
 * DANS la session courante (le `logUri` de l'extension).
 */
export function sessionsAJoindre(logPath: string): string[] {
    let d = logPath;
    while (d && !SESSION.test(basename(d))) {
        const parent = dirname(d);
        if (parent === d) {
            return [];
        }
        d = parent;
    }
    if (!d) {
        return [];
    }
    const racine = dirname(d);
    let toutes: string[];
    try {
        toutes = readdirSync(racine).filter((n) => SESSION.test(n)).sort();
    } catch {
        return [d];
    }
    // Précédente = la dernière qui contient au moins un journal : chaque `code`
    // lancé en ligne de commande ouvre un dossier de session, souvent vide.
    const i = toutes.indexOf(basename(d));
    for (let j = i - 1; j >= 0; j--) {
        const p = join(racine, toutes[j]);
        if (contientUnJournal(p)) {
            return [p, d];
        }
    }
    return [d];
}

/** Vrai si le dossier contient (à n'importe quelle profondeur) un `.log` non vide. */
function contientUnJournal(d: string): boolean {
    let noms: string[];
    try {
        noms = readdirSync(d);
    } catch {
        return false;
    }
    for (const n of noms) {
        const p = join(d, n);
        try {
            const st = statSync(p);
            if (st.isDirectory() ? contientUnJournal(p) : /\.log$/i.test(n) && st.size > 0) {
                return true;
            }
        } catch {
            // entrée disparue
        }
    }
    return false;
}

// ───── Journal des actions (suivi.ts) : noms de fichiers et purge ─────

/** Durée de vie d'un journal d'actions de session. */
export const DUREE_SUIVI_MS = 24 * 60 * 60 * 1000;

/** Tout journal d'actions ; nom normal : `actions-AAAAMMJJTHHMMSS.log`. */
export const JOURNAL_ACTIONS = /^actions-.*\.log$/;
const NOM_ACTIONS = /^actions-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})\.log$/;

/** Horodatage local compact `20261218T132430`. */
export function horodatage(d: Date): string {
    const p = (n: number): string => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Début de session d'un journal : lu dans son nom, à défaut sa date de modification. */
function debutDe(chemin: string): number {
    const m = NOM_ACTIONS.exec(basename(chemin));
    if (m) {
        return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    }
    try {
        return statSync(chemin).mtimeMs;
    } catch {
        return 0;
    }
}

/** Efface les journaux d'actions de session ouverte depuis 24 h ou plus. */
export function purgerActions(dossier: string, maintenant = Date.now()): void {
    let noms: string[];
    try {
        noms = readdirSync(dossier);
    } catch {
        return;
    }
    for (const n of noms) {
        const p = join(dossier, n);
        if (JOURNAL_ACTIONS.test(n) && maintenant - debutDe(p) >= DUREE_SUIVI_MS) {
            try {
                unlinkSync(p);
            } catch {
                // fichier verrouillé : on réessaiera au prochain lancement
            }
        }
    }
}

/** Journal lu, déjà tronqué. `relatif` : chemin dans le zip. */
export interface IJournal {
    relatif: string;
    contenu: string;
}

/** Lit les `.log` des sessions, la plus récente d'abord pour le budget. */
export function lireJournaux(sessions: string[]): IJournal[] {
    const sortie: IJournal[] = [];
    let budget = MAX_JOURNAUX;
    for (const session of sessions.slice().reverse()) {
        const racine = dirname(session);
        const fichiers: string[] = [];
        const parcourir = (d: string): void => {
            let noms: string[];
            try {
                noms = readdirSync(d);
            } catch {
                return;
            }
            for (const n of noms) {
                const p = join(d, n);
                try {
                    const st = statSync(p);
                    if (st.isDirectory()) {
                        parcourir(p);
                    } else if (/\.log$/i.test(n) && st.size > 0) {
                        fichiers.push(p);
                    }
                } catch {
                    // entrée disparue
                }
            }
        };
        parcourir(session);
        for (const f of fichiers) {
            if (budget <= 0) {
                break;
            }
            let texte: string;
            try {
                texte = readFileSync(f, "utf8");
            } catch {
                continue;
            }
            const max = Math.min(MAX_PAR_JOURNAL, budget);
            if (texte.length > max) {
                texte = "[… début tronqué …]\n" + texte.slice(texte.length - max);
            }
            budget -= texte.length;
            sortie.push({ relatif: relative(racine, f).replace(/\\/g, "/"), contenu: texte });
        }
    }
    return sortie;
}

/**
 * Chemin dans un zip, anonymisé : `<` et `>` des marqueurs sont interdits
 * dans un nom de fichier Windows, d'où `_utilisateur_`.
 */
export function nomDeFichier(chemin: string, secrets: ISecret[]): string {
    return anonymiserTexte(chemin, secrets).replace(/[<>]/g, "_");
}

/** Un fichier texte du projet joint au rapport (croquis, en-tête, arduino.yaml). */
export interface IPiece {
    /** Chemin relatif au dossier du projet, `/` comme séparateur. */
    relatif: string;
    texte: string;
}

/** Contenu du rapport. */
export interface IContenu {
    /** Fiche lisible : description, versions, système. Anonymisée ici aussi. */
    fiche: string;
    journaux: IJournal[];
    pieces: IPiece[];
    secrets: ISecret[];
}

/** Assemble le zip du rapport. Noms de fichiers neutres : rien de nominatif. */
export function construireRapport(c: IContenu): Buffer {
    const zip = new Zip();
    zip.fichier("rapport.txt", anonymiserTexte(c.fiche, c.secrets));
    for (const j of c.journaux) {
        zip.fichier(`journaux/${nomDeFichier(j.relatif, c.secrets)}`, anonymiserTexte(j.contenu, c.secrets));
    }
    for (const p of c.pieces) {
        zip.fichier(`projet/${nomDeFichier(p.relatif, c.secrets)}`, anonymiserTexte(p.texte, c.secrets));
    }
    return zip.fermer();
}

// ───── Écriture d'un zip (PKWARE APPNOTE, sans zip64 : quelques Mo au plus) ─────
// CRC-32 et dates MS-DOS : opérations binaires obligatoires.
/* tslint:disable:no-bitwise */

const TABLE_CRC = (() => {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[n] = c;
    }
    return table;
})();

function crc32(octets: Buffer): number {
    let c = -1;
    for (const octet of octets) {
        c = TABLE_CRC[(c ^ octet) & 0xff] ^ (c >>> 8);
    }
    return (c ^ -1) >>> 0;
}

/** Date et heure au format MS-DOS des en-têtes zip. */
function dateDos(d: Date): { heure: number; jour: number } {
    return {
        heure: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
        jour: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    };
}

export class Zip {
    private readonly locaux: Buffer[] = [];
    private readonly central: Buffer[] = [];
    private decalage = 0;

    /** Ajoute un fichier compressé (deflate). Nom en UTF-8 (bit 11). */
    public fichier(nom: string, contenu: string | Buffer): void {
        const brut = typeof contenu === "string" ? Buffer.from(contenu, "utf8") : contenu;
        const comprime = deflateRawSync(brut, { level: 9 });
        const nomOctets = Buffer.from(nom, "utf8");
        const crc = crc32(brut);
        const { heure, jour } = dateDos(new Date());

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);              // version requise
        local.writeUInt16LE(0x0800, 6);          // noms en UTF-8
        local.writeUInt16LE(8, 8);               // deflate
        local.writeUInt16LE(heure, 10);
        local.writeUInt16LE(jour, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(comprime.length, 18);
        local.writeUInt32LE(brut.length, 22);
        local.writeUInt16LE(nomOctets.length, 26);
        local.writeUInt16LE(0, 28);

        const entree = Buffer.alloc(46);
        entree.writeUInt32LE(0x02014b50, 0);
        entree.writeUInt16LE(20, 4);             // créé par
        entree.writeUInt16LE(20, 6);
        entree.writeUInt16LE(0x0800, 8);
        entree.writeUInt16LE(8, 10);
        entree.writeUInt16LE(heure, 12);
        entree.writeUInt16LE(jour, 14);
        entree.writeUInt32LE(crc, 16);
        entree.writeUInt32LE(comprime.length, 20);
        entree.writeUInt32LE(brut.length, 24);
        entree.writeUInt16LE(nomOctets.length, 28);
        // extra, commentaire, disque, attributs internes/externes : 0
        entree.writeUInt32LE(this.decalage, 42);

        this.locaux.push(local, nomOctets, comprime);
        this.central.push(entree, nomOctets);
        this.decalage += local.length + nomOctets.length + comprime.length;
    }

    /** Répertoire central et fin de zip : renvoie l'archive complète. */
    public fermer(): Buffer {
        const central = Buffer.concat(this.central);
        const nombre = this.central.length / 2;
        const fin = Buffer.alloc(22);
        fin.writeUInt32LE(0x06054b50, 0);
        fin.writeUInt16LE(nombre, 8);
        fin.writeUInt16LE(nombre, 10);
        fin.writeUInt32LE(central.length, 12);
        fin.writeUInt32LE(this.decalage, 16);
        return Buffer.concat([...this.locaux, central, fin]);
    }
}
