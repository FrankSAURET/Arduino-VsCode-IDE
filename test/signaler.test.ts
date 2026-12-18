// « Signaler un problème » : anonymisation, choix des journaux, zip.
// Modules purs (sans vscode) : `npx mocha --ui tdd out/test/signaler.test.js`.
import * as assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { inflateRawSync } from "zlib";

import { anonymiserTexte, ISecret, preparerSecrets, segmentsNominatifs } from "../src/signaler/anonymiser";
import { construireRapport, DUREE_SUIVI_MS, horodatage, lireJournaux, purgerActions, sessionsAJoindre } from "../src/signaler/rapport";

const COMPTE = "jdupont";
const MACHINE = "PC-SALLE12-07";
const NOM = "Jeanne Dupont";
const secrets: ISecret[] = preparerSecrets([
    { valeur: COMPTE, marqueur: "<utilisateur>" },
    { valeur: MACHINE, marqueur: "<machine>" },
    { valeur: NOM, marqueur: "<utilisateur>" },
    ...NOM.split(" ").map((v) => ({ valeur: v, marqueur: "<utilisateur>" })),
    ...segmentsNominatifs("C:\\Users\\jdupont\\Documents\\TP Moteur Pont\\pont.ino").map((v) => ({ valeur: v, marqueur: "<dossier>" })),
    { valeur: "Carte de Julie", marqueur: "<nom-de-port>" },
    { valeur: "ab", marqueur: "<x>" },
]);
const anon = (t: string) => anonymiserTexte(t, secrets);
const INTERDITS = [COMPTE, MACHINE, "Jeanne", "Dupont", "TP Moteur Pont", "pont", "Julie"];
const propre = (t: string) => {
    for (const x of INTERDITS) {
        assert.ok(!new RegExp(x, "i").test(t), `« ${x} » subsiste : ${t.slice(0, 200)}`);
    }
};

/** Relit un zip écrit par rapport.ts : nom → contenu, CRC vérifié par zlib. */
function lireZip(zip: Buffer): Map<string, string> {
    const fichiers = new Map<string, string>();
    const fin = zip.length - 22;
    assert.strictEqual(zip.readUInt32LE(fin), 0x06054b50, "fin de zip absente");
    const nombre = zip.readUInt16LE(fin + 10);
    let p = zip.readUInt32LE(fin + 16);
    for (let i = 0; i < nombre; i++) {
        assert.strictEqual(zip.readUInt32LE(p), 0x02014b50, "entrée centrale");
        const taille = zip.readUInt32LE(p + 20);
        const longNom = zip.readUInt16LE(p + 28);
        const local = zip.readUInt32LE(p + 42);
        const nom = zip.toString("utf8", p + 46, p + 46 + longNom);
        const debut = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        fichiers.set(nom, inflateRawSync(zip.slice(debut, debut + taille)).toString("utf8"));
        p += 46 + longNom;
    }
    return fichiers;
}

suite("Arduino: Signaler un problème", () => {

    test("secrets : valeur courte écartée, la plus longue d'abord", () => {
        assert.ok(!secrets.some((s) => s.valeur === "ab"));
        assert.ok(secrets[0].valeur.length >= secrets[secrets.length - 1].valeur.length);
        assert.ok(!segmentsNominatifs("C:\\Users\\x\\Documents\\a.ino").includes("Documents"));
    });

    test("compte, dossier du projet, machine, nom de port", () => {
        const t = anon(`Compiling C:\\Users\\jdupont\\Documents\\TP Moteur Pont\\pont.ino on ${MACHINE} port COM3 « Carte de Julie »`);
        propre(t);
        assert.ok(t.includes("COM3"), t);
        assert.ok(t.endsWith(".ino on <machine> port COM3 « <nom-de-port> »"), t);
    });

    test("URI encodée et comptes inconnus sous Users/home", () => {
        propre(anon("file:///c%3A/Users/jdupont/Documents/TP%20Moteur%20Pont/pont.ino"));
        const t = anonymiserTexte("C:\\Users\\mmartin\\a  /home/bob/x  /Users/alice/y", []);
        assert.ok(!/mmartin|bob|alice/.test(t), t);
    });

    test("sous-dossiers personnels, OneDrive, forge, mails, MAC, IP", () => {
        const t = anonymiserTexte("D:\\Documents\\Classe Martin\\Groupe 3\\essai.ino C:\\x\\OneDrive - Lycée Jean Moulin\\a.ino "
            + "https://github.com/MMartin/robot.git jeanne.d@lycee.fr 3c:22:fb:01:aa:9e 192.168.1.20 fe80::1a2b:3c4d:5e6f", []);
        assert.ok(!/Martin|Groupe 3|Moulin|lycee|3c:22|192\.168|fe80/.test(t), t);
        assert.ok(t.includes("github.com/<compte>/robot.git"), t);
    });

    test("bornes et identifiants collés", () => {
        const s = preparerSecrets([{ valeur: "Frank", marqueur: "<utilisateur>" }]);
        assert.strictEqual(anonymiserTexte("Frankenstein Frank FrankSAURET", s), "Frankenstein <utilisateur> <utilisateur>");
    });

    test("pas de faux positifs : versions, boucle locale, heures, FQBN", () => {
        const s = "Arduino 2026.11.1.52 127.0.0.1 12:34:56.789 std::vector arduino:avr:uno COM3 /dev/ttyACM0";
        assert.strictEqual(anonymiserTexte(s, []), s);
    });

    test("temps linéaire sur 1 Mo", () => {
        for (const motif of ["A", "a1", "ab:", "x.", "\\a"]) {
            const debut = Date.now();
            anon(motif.repeat(Math.ceil(1000000 / motif.length)));
            assert.ok(Date.now() - debut < 2000, motif);
        }
    });

    test("sessions jointes, journaux, zip relisible et sans identifiant", () => {
        const travail = fs.mkdtempSync(path.join(os.tmpdir(), "signaler-"));
        try {
            const logs = path.join(travail, "logs");
            const sessions: Array<[string, string]> = [
                ["20261110T080000", "vieille session"],
                ["20261112T080000", "session précédente C:\\Users\\jdupont"],
                ["20261113T090000", `session courante ${MACHINE}`],
                ["20261113T100000", ""],
            ];
            for (const [s, contenu] of sessions) {
                const d = path.join(logs, s, "window1", "exthost");
                fs.mkdirSync(d, { recursive: true });
                if (contenu) {
                    fs.writeFileSync(path.join(d, "1-Arduino.log"), contenu);
                }
            }
            const courante = path.join(logs, "20261113T100000", "window1", "exthost", "electropol-fr.arduino-vscode-ide");
            // Session courante vide : la précédente non vide est retenue avec elle.
            const choisies = sessionsAJoindre(courante).map((p) => path.basename(p));
            assert.deepStrictEqual(choisies, ["20261113T090000", "20261113T100000"]);
            const journaux = lireJournaux(sessionsAJoindre(path.join(logs, "20261113T090000", "x")));
            assert.strictEqual(journaux.length, 2);

            const zip = construireRapport({
                fiche: `Description : avec ${NOM} sur ${MACHINE}`,
                journaux,
                pieces: [{ relatif: "pont.ino", texte: "// C:\\Users\\jdupont\\Documents\\TP Moteur Pont\nvoid setup() {}" },
                         { relatif: ".vscode/arduino.yaml", texte: "sketch: pont.ino\nboard: arduino:avr:uno\n" }],
                secrets,
            });
            const contenu = lireZip(zip);
            const noms = Array.from(contenu.keys());
            assert.ok(noms.includes("rapport.txt"), noms.join(", "));
            assert.ok(noms.includes("projet/.vscode/arduino.yaml"), noms.join(", "));
            assert.ok(noms.some((n) => /^projet\/_dossier_\.ino$/.test(n)), noms.join(", "));
            assert.strictEqual(noms.filter((n) => n.startsWith("journaux/")).length, 2);
            assert.ok(!noms.some((n) => /[<>]/.test(n)), noms.join(", "));
            contenu.forEach((texte, nom) => {
                propre(nom);
                propre(texte);
            });
            assert.ok(contenu.get("projet/.vscode/arduino.yaml")!.includes("arduino:avr:uno"));
        } finally {
            fs.rmSync(travail, { recursive: true, force: true });
        }
    });

    test("journal des actions : purge des sessions de 24 h et plus", () => {
        const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "actions-"));
        try {
            const maintenant = new Date(2026, 11, 18, 13, 0, 0).getTime();
            const ecrire = (nom: string) => fs.writeFileSync(path.join(dossier, nom), "x\n");
            const nomA = (heuresAvant: number) => `actions-${horodatage(new Date(maintenant - heuresAvant * 3600000))}.log`;
            ecrire(nomA(1));        // gardé
            ecrire(nomA(23.9));     // gardé
            ecrire(nomA(24));       // effacé
            ecrire(nomA(72));       // effacé
            ecrire("autre.log");    // pas un journal d'actions : intouché
            purgerActions(dossier, maintenant);
            const restants = fs.readdirSync(dossier).sort();
            assert.deepStrictEqual(restants, [nomA(1), nomA(23.9), "autre.log"].sort());
            assert.strictEqual(DUREE_SUIVI_MS, 24 * 3600000);
        } finally {
            fs.rmSync(dossier, { recursive: true, force: true });
        }
    });
});
