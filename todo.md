# À faire

1. ⬜ Tester l'installation d'une plateforme tierce (ESP32) via URL additionnelle (correctif v2026.7.0)
2. ⏳ macOS / Linux : valider la détection du CLI embarqué d'Arduino IDE 2 sur machine réelle (v2026.7.3)
3. ⬜ Téléversement ignoré pendant une analyse (v2026.11.0.46) : confirmer sur un poste avec Kablix, lire les lignes « Analyse IntelliSense automatique (cause : …) » de la sortie Arduino.
4. ⬜ ESP32 3.x IntelliSense (v2026.11.1.48) : sur un poste avec le cœur esp32 3.x, régénérer IntelliSense (Ctrl+Alt+I) et vérifier `includePath` (en-têtes ESP-IDF), `forcedInclude` et `cppStandard` de `c_cpp_properties.json`. À faire avec l'item 1.
5. ⏳ Avertissement DEP0190 : même correctif à reporter dans `scripts/publier.mjs` (et `package.mjs` s'il existe) des trois autres extensions de Frank (script commun), chacune dans sa propre session.
6. ✅ Signaler un problème (v2026.11.1.52) : envoi testé et fonctionnel par Frank (18/12/2026).
7. ✅ Script de réception partagé avec Kablix : `Code.gs` lit désormais `produit` (Kablix e5b246d, 18/12/2026). Reste à Frank : le redéployer (script.google.com → coller `Code.gs` → Déployer → Gérer les déploiements → crayon → Version « Nouvelle version » ; jamais « Nouveau déploiement »), puis envoi réel → sujet `[Arduino VsCode IDE 2026.11.1] …`. Ensuite, côté Claude : retirer le préfixe `[Arduino]`  de `resume` dans `src/signaler/signaler.ts` (doublon).
8. ✅ Veille du fork communautaire : #99 et #180 repris (v2026.12.0.58).
9. ⬜ Renommer en .ino (v2026.11.1.53) : clic droit sur un `.pde` (explorateur, onglet) → *Arduino : Renommer le croquis en .ino* ; onglet ouvert conservé, Ctrl+Z annule, `arduino.yaml` (`sketch`) mis à jour ; refus si le `.ino` existe déjà.
10. ⬜ Journal des actions (v2026.11.1.54) : *Signaler un problème* → *Voir le journal* ouvre `actions-<date>.log` (ligne « Session ouverte », puis une ligne par commande lancée) ; « Enregistrer une copie… » case décochée → aucun `journaux/actions/` dans le zip, case cochée → présent. Effacement : renommer un fichier en `actions-20261201T000000.log` puis relancer VS Code → disparu.
11. ✅ Même journal dans Kablix : fait par un Claude lancé dans son dossier (Kablix `abe187b`, v2026.12.2.353, recette ⬜ dans son todo).
12. ⬜ Bibliothèques du dossier supplémentaire (v2026.11.1.55) : sur le poste élève, *Gestionnaire de bibliothèques* → filtre *Installées* → les bibliothèques du `arduino.customLibraryPath` apparaissent ; compiler un croquis qui en utilise une (sortie verbeuse : `--libraries <dossier>`).
13. ✅ Case journal cochée par défaut (v2026.11.1.56) : *Signaler un problème* → *Joindre le journal des actions* déjà cochée.
14. ✅ Même chose dans Kablix : fait par un Claude lancé dans son dossier (Kablix `693d836`, v2026.12.2.356, recette dans son todo).
15. ⬜ Analyse en base seule (v2026.12.0.58) : supprimer `.vscode/c_cpp_properties.json`, Ctrl+Alt+I → la sortie Arduino montre `--only-compilation-database`, pas de `--clean`, aucune ligne `avr-g++ … .o`, puis « IntelliSense configuration updated » ; le fichier est recréé (includes des bibliothèques, `cppStandard`). Puis *Vérifier* : la compilation reprend le cache. Sur ESP32 (avec l'item 4) : `ARDUINO_CORE_BUILD` absent des `defines` ; en clangd, `-UARDUINO_CORE_BUILD` dans `.clangd`.
16. ⬜ Thème automatique (v2026.12.0.60) : Paramètres → Interface → décocher *Thème automatique*, choisir un autre thème VS Code, ouvrir un `.ino` → le thème ne change pas ; recocher → le thème Arduino revient à l'ouverture suivante.

# v2026.12.0.60 — Réglage `arduino.autoApplyTheme`

1. ✅ **Nouveau réglage booléen `arduino.autoApplyTheme`** (vrai par défaut, [package.json](package.json)) : faux, `applyConfiguredArduinoTheme` ([extension.ts](src/extension.ts)) ne fait rien, aux cinq points d'appel (activation, changement d'éditeur, ouverture de dossier).
2. ✅ Case dans la page Paramètres, partie Interface ([arduinoHomePanel.ts](src/arduino/arduinoHomePanel.ts)), portée globale.
3. ✅ Traductions FR : `package.nls.fr.json`, `bundle.l10n.fr.json`.

# v2026.12.0.59 — Flux de publication : `npm ci` sans scripts

1. ✅ **Échec de `npm ci` dans [publier.yml](.github/workflows/publier.yml)** (travail 50315740377) : usb-detection, sans binaire précompilé pour Node 22, se recompilait avec node-gyp 6.1.0, qui plante sous Python 3.14 (`Cannot assign to read only property 'cflags'`). Installation désormais en `--ignore-scripts`, comme `build.yml`, puis `npm ci --prefix src/views` pour remplacer le postinstall sauté. Binaire usb-detection inutile : `usbDetectionLoader` ne le charge que sur l'ABI 93.
2. ✅ Lot IntelliSense (.58) publié avec 2026.12.0 (non parue après l'échec) : section 2026.12.1 du CHANGELOG fusionnée dans 2026.12.0, parties remises dans l'ordre (Retiré avant Correction). Étiquette `v2026.12.0` reposée.
3. ✅ Publication 2026.12.0 (travail 50319908769) : Marketplace et Open VSX en ligne. Open VSX avait d'abord refusé (« No trusted publisher matches the presented token ») ; passé après réglage par Frank du trusted publisher et relance de la partie en échec.
4. ℹ️ Branche Copilot `copilot/fix-publier-github-actions-job` non fusionnée : partie d'un état antérieur, elle annulait le lot .58.

# v2026.12.0.58 — Analyse IntelliSense sans compiler (fork communautaire #99 et #180)

1. ✅ **Base seule pour les deux moteurs** ([arduino.ts](src/arduino/arduino.ts)) : l'analyse passe `--only-compilation-database` aussi pour l'extension C/C++ (avant : clangd seul). arduino-cli détecte les bibliothèques et écrit `compile_commands.json` sans compiler ni lier.
2. ✅ **Plus de `--clean` automatique** à la première analyse : il ne servait qu'à forcer l'affichage des lignes de compilateur et vidait le cache du Verify suivant. Reste sur reconstruction explicite (`forceClean`).
3. ✅ **`readSketchCompileCommand`** ([compilerCommandParser.ts](src/arduino/compilerCommandParser.ts), PR #99) : relit l'entrée `sketch/<croquis>.ino.cpp` de la base et la rend sous forme de ligne pour `ArduinoGccParser` (fichiers de réponse et `-iprefix` compris).
4. ✅ **Repli quand la sortie ne contient aucune commande** (PR #180) : dans `cleanup`, si cocopa n'a rien capté (`hasResult()` ajouté à `ICoCoPaContext`, [intellisense.ts](src/arduino/intellisense.ts)), la ligne est relue dans la base du dossier de construction. Vaut aussi pour Verify/Upload quand l'objet du croquis vient du cache. Le relevé du dossier depuis « Using previously compiled file » du fork est inutile ici : `--build-path` est toujours fourni.
5. ✅ **`ARDUINO_CORE_BUILD` écarté** : les cœurs ESP32 l'écrivent dans `file_opts` au prebuild et l'effacent au postbuild, que la base seule saute. Filtré des defines cpptools (`removeDefines` de `makeCompilerParserContext`) ; pour clangd, `-UARDUINO_CORE_BUILD` ajouté au `.clangd` ([cppSupport.ts](src/arduino/cppSupport.ts)).
6. ✅ **Effet de bord favorable en clangd** : la ligne relue nourrit cocopa, qui trouve `Arduino.h` ; le `-include Arduino.h` du `.clangd` est désormais posé aussi en base seule.
7. ✅ Traduction FR : « No compile command for the sketch in {0}. ».
8. ✅ Tests : 2 ajoutés (repris du fork), parseur 8/8, suite complète 89 réussis. `tsc` et `npm run lint` passent. Essai réel arduino-cli (Uno + Wire) : base seule en 2,4 s, aucun `.hex`, includes cœur + Wire, `F_CPU`, `ARDUINO_AVR_UNO`, `gnu++11`.

# v2026.12.0.57 — Publication 2026.12.0

1. ✅ **Version publique passée à `2026.12.0`** (package.json et lock), `buildNumber` à `2026.12.0.57`. Mois changé depuis la 2026.11.1 (date du jour : 18 décembre 2026) : incrément remis à 0.
2. ✅ **CHANGELOG daté** : `Date de publication : 18 décembre 2026`.
3. ℹ️ **Traductions** : seul le français existe (`bundle.l10n.fr.json`), déjà à jour au fil des lots.
4. ✅ `npm run build:ext` et `npm run lint` passent. Publication lancée par `npm run publier` (étiquette `v2026.12.0`).
5. ✅ **Premier essai refusé par `npm ci`** (Node 22 / npm 10 du flux `publier.yml`) : lock écrit par npm 11, sans les `@types/node` facultatifs imbriqués sous `ovsx` et `cross-keychain`. Lock régénéré par `npx npm@10 install --package-lock-only` ; `ci --dry-run` passe sous npm 10 et npm 11. Étiquette retirée puis reposée.

# v2026.11.1.56 — Journal des actions joint par défaut

1. ✅ [signaler.ts](src/signaler/signaler.ts) : case *Joindre le journal des actions (24 dernières heures)* cochée par défaut (demande de Frank, 18/12/2026). CHANGELOG ajusté.

# v2026.11.1.55 — Filtre « Installées » vide avec un dossier de bibliothèques personnalisé

1. ✅ **Cause** : [libraryManager.ts](src/arduino/libraryManager.ts) ne parcourait que `<carnet>/libraries` et les bibliothèques des cartes, jamais `arduino.customLibraryPath`. Les bibliothèques rangées là n'étaient pas marquées `installed` → filtre vide.
2. ✅ **`resolveCustomLibraries`** (export de [libraryManager.ts](src/arduino/libraryManager.ts)) : bibliothèque seule (`library.properties` ou `.h` à la racine ou dans `src`), carnet (sous-dossier `libraries`) ou dossier de bibliothèques. Parcours sauté s'il désigne déjà `<carnet>/libraries`.
3. ✅ **Accesseur `customLibraryPath`** dans [arduinoSettings.ts](src/arduino/arduinoSettings.ts) : chemin relatif résolu depuis la racine de l'espace de travail.
4. ✅ **Compilation** ([arduino.ts](src/arduino/arduino.ts)) : `--libraries` pour un dossier, `--library` pour une bibliothèque seule (l'ancien `--library` systématique ignorait un dossier de bibliothèques).
5. ✅ `tsc --noEmit` et `npm run lint` passent.

# v2026.11.1.54 — Journal des actions tenu à chaque session, joint sur demande

1. ✅ **[suivi.ts](src/signaler/suivi.ts) réécrit** : le journal ne s'allume plus après un envoi. Il est tenu à chaque session, un fichier `actions-AAAAMMJJTHHMMSS.log` dans `globalStorage/actions/`, hors des journaux VS Code (donc jamais joint d'office). Plus rien n'est écrit 24 h après l'ouverture de la session ; au lancement suivant, `purgerActions` ([rapport.ts](src/signaler/rapport.ts), module pur) efface tout fichier de session de 24 h ou plus. Contenu : ligne d'ouverture (versions), chaque commande enregistrée par `commande()` (▶ ✓ ✗, durée, pile d'appels), et chaque `traceError`/`traceWarning` du [logger.ts](src/logger/logger.ts).
2. ✅ **Fenêtre de signalement** ([signaler.ts](src/signaler/signaler.ts)) : case *Joindre le journal des actions (24 dernières heures)*, décochée par défaut, bouton *Voir le journal*, texte qui dit ce qui est noté, ce qui ne l'est pas, la durée, l'effacement et l'envoi sur demande. Journaux joints sous `journaux/actions/`, anonymisés comme le reste ; la fiche `rapport.txt` dit s'ils sont joints. Message après envoi ramené à « Rapport envoyé. Merci ! ».
3. ✅ Traductions FR ([bundle.l10n.fr.json](l10n/bundle.l10n.fr.json)) : 3 chaînes ajoutées, 2 retirées.
4. ✅ Test de purge ajouté : 9/9 (`npx mocha --ui tdd out/test/signaler.test.js`). `npm run build:ext` et `npm run lint` passent.

# v2026.11.1.53 — Renommage .pde → .ino à la demande, réglage mort retiré

1. ✅ **Retiré** le réglage `arduino.openPDEFiletype` ([package.json](package.json), deux `package.nls`), sa case dans le panneau d'accueil ([arduinoHomePanel.ts](src/arduino/arduinoHomePanel.ts), libellés et clé de la liste) et la clé lue à tort `allowPDEFiletype` ([vscodeSettings.ts](src/arduino/vscodeSettings.ts)). Le renommage automatique d'[extension.ts](src/extension.ts) ne se déclenchait jamais (nom de clé différent) et aurait aussi renommé les `.pde` Processing.
2. ✅ **Nouvelle commande `arduino.renameSketchToIno`** : `WorkspaceEdit.renameFile` (onglets gardés, annulable), refus si la cible existe, `deviceContext.sketch` suivi si `arduino.yaml` désignait ce fichier. Menus : `explorer/context`, `editor/title/context`, palette, tous limités à `resourceExtname == .pde`.
3. ✅ Traductions FR : titre dans [package.nls.fr.json](package.nls.fr.json), 3 messages dans [bundle.l10n.fr.json](l10n/bundle.l10n.fr.json) (2 anciennes chaînes retirées).
4. ✅ `npm run build:ext` et `npm run lint` passent.

# v2026.11.1.52 — Bouton « Signaler un problème » repris de Kablix

1. ✅ **Nouveau dossier [src/signaler/](src/signaler/)**, repris de Kablix et mis au style du projet : [anonymiser.ts](src/signaler/anonymiser.ts) (identifiants du poste + motifs génériques, marqueurs neutres), [rapport.ts](src/signaler/rapport.ts) (session de journaux courante et précédente, zip écrit avec zlib, sans dépendance), [suivi.ts](src/signaler/suivi.ts) (journal « Arduino — suivi » 24 h après un envoi), [signaler.ts](src/signaler/signaler.ts) (fenêtre, envoi, enregistrement).
2. ✅ **Dépersonnalisation** : compte, machine, domaine, `machineId`/`sessionId`, nom et mail git, dossiers du projet et du croquis, et en plus de Kablix les **noms donnés aux ports** (`getUserPortNames`). Dossiers Arduino techniques (`arduino15`, `packages`, `hardware`, `sketchbook`…) gardés pour le diagnostic.
3. ✅ **Pièces jointes** (case cochée) : `.vscode/arduino.yaml` et les sources du dossier du croquis (`.ino .pde .h .hpp .c .cpp .s`, sans sous-dossiers, 40 fichiers / 2 Mo au plus), modifications non enregistrées comprises. Fiche : versions, système, Kablix présent ou non, carte et port.
4. ✅ **Suivi des actions** : les 11 `registerCommand` d'[extension.ts](src/extension.ts) passent par `commande()` (▶/✓/✗, durée, erreur, seulement pendant les 24 h). `initialiserSuivi` en tête d'`activate`.
5. ✅ **Envoi** au script Apps Script de Kablix (même URL) : champ `produit: "Arduino VsCode IDE"`, résumé préfixé `[Arduino]`. Le script n'accepte qu'un zip contenant `rapport.txt` sans exécutable : nos noms passent.
6. ✅ **Bouton** en tête de la page Paramètres du panneau d'accueil ([arduinoHomePanel.ts](src/arduino/arduinoHomePanel.ts)), style bouton principal ; commande `arduino.reportProblem` aussi dans la palette. Traductions FR dans [bundle.l10n.fr.json](l10n/bundle.l10n.fr.json) et [package.nls.fr.json](package.nls.fr.json).
7. ✅ **Tests [signaler.test.ts](test/signaler.test.ts)** : 8/8 (`npx mocha --ui tdd out/test/signaler.test.js`), zip relu octet par octet. Essai réel sur les journaux VS Code du poste : 171 journaux, 506 Ko, 0 identifiant en clair, zip validé par `zipfile` de Python.
8. ✅ `npm run build:ext` et `npm run lint` passent.

# v2026.11.1.51 — Fichiers .pde traités comme les .ino

1. ✅ **[package.json](package.json)** : `.pde` ajouté au langage `cpp` (grammaire Arduino), aux conditions des boutons `editor/title` et aux `activationEvents` (`workspaceContains:**/*.pde`).
2. ✅ **[util.ts](src/common/util.ts)** : nouvelle `isSketchFileName` (`/\.(ino|pde)$/i`, sans accès disque) ; `isArduinoFile` s'en sert. Remplace les `endsWith(".ino")` de [extension.ts](src/extension.ts) (avertissement hors espace de travail, activation, changement d'éditeur) et de [usbDetector.ts](src/serialmonitor/usbDetector.ts).
3. ✅ **Recherche du croquis** : `**/*.{ino,pde}` dans `resolveMainSketch` ([deviceContext.ts](src/deviceContext.ts)) et `openPrimarySketch` ([extension.ts](src/extension.ts)).
4. ✅ **clangd** ([cppSupport.ts](src/arduino/cppSupport.ts)) : entrée générée `.ino.cpp` ou `.pde.cpp`, sources `.ino` et `.pde` du croquis reprises.
5. ℹ️ Le renommage automatique `.pde` → `.ino` (réglage `arduino.allowPDEFiletype`) reste inerte : package.json déclare `arduino.openPDEFiletype`, le code lit `allowPDEFiletype`, la clé n'existe donc jamais. Non touché.
6. ✅ `npm run build:ext` et `npm run lint` passent.

# v2026.11.1.50 — Publication par Trusted Publishing, plus aucun PAT

1. ✅ **PAT supprimés** (consigne de la session Kablix, 02/12/2026) : la publication passe par [publier.yml](.github/workflows/publier.yml) (GitHub Actions, OIDC, environnement `marketplace`), déclenché par une étiquette `v<version>`. Marketplace puis Open VSX, `--skip-duplicate`, garde-fous étiquette = version et tête du CHANGELOG datée.
2. ✅ **[publier.mjs](scripts/publier.mjs)** repris de Kablix : ne publie plus, vérifie puis pose et envoie l'étiquette ; `--dry-run` construit le `.vsix`. `OPTIONS_PAQUET = []`. Correctif DEP0190 (`enLigne`) gardé pour l'essai.
3. ✅ **`@vscode/vsce` 4.1.1** et **`ovsx` 1.3.0** en devDependencies exactes (OIDC vérifié dans `oidc.js` : `api-version=7.2-preview.1`). Commentaire de [package.mjs](scripts/package.mjs) corrigé (vsce désormais locale).
4. ✅ **[CLAUDE.md](CLAUDE.md)** créé : section « Publication — Trusted Publishing, AUCUN PAT ».
5. ℹ️ Aucun flux existant ne publiait par PAT : `build.yml` construit seulement, rien à neutraliser.
6. ✅ **[webpack.config.js](webpack.config.js)** : l'ajout de vsce/ovsx a mis dans le lock `undici-types` (optionnel de développement, réclamé par personne) ; `npm list -only prod` le liste « extraneous » et `node_modules-webpack` tentait de l'empaqueter (échec « Entry module not found »). Les modules `extraneous` sont désormais ignorés. Essai `npm run publier -- --dry-run` : `.vsix` construit (190 fichiers, 2,09 Mo).
7. ⏳ **À faire par Frank sur les sites** : politique Trusted Publishing Marketplace (éditeur electropol-fr) et open-vsx.org — dépôt `FrankSAURET/Arduino-VsCode-IDE`, flux `publier.yml`, environnement `marketplace`.

# v2026.11.1.49 — Publication 2026.11.1 faite, avertissement DEP0190

1. ✅ **2026.11.1 publiée** le 21/11/2026 sur le Marketplace et sur Open VSX (`npm run publier`, lancé par Frank). Lots .46 à .48 en ligne.
2. ✅ **DEP0190** (« Passing args to a child process with shell option true ») affiché par Node 24 pendant la publication : [publier.mjs](scripts/publier.mjs) et [package.mjs](scripts/package.mjs) passent maintenant une seule chaîne de commande à `spawnSync` (`enLigne` : argument à espace ou guillemet mis entre guillemets), plus de tableau d'arguments avec `shell: true`.
3. ℹ️ Rien côté utilisateur : pas d'entrée au CHANGELOG, pas de section `prochaine publication` ouverte tant qu'aucun lot ne change l'extension.

# v2026.11.1.48 — Reprise du #89 du fork communautaire (fichiers de réponse GCC)

1. ✅ **Nouveau [compilerCommandParser.ts](src/arduino/compilerCommandParser.ts)**, repris tel quel du fork (3dc8998), en-tête de provenance ajouté. `ArduinoGccParser` hérite de `ccp.ParserGcc` : développe les `@fichier` (récursif, 16 niveaux, boucles évitées, fichier illisible conservé), résout `-iprefix`/`-iwithprefixbefore`/`-isystem`/`-iquote` en `-I`, extrait les `-include` (`forcedIncludes`) et la dernière `-std=` (`effectiveCppStandard`, alias `2a`→`20` etc.).
2. ✅ **[intellisense.ts](src/arduino/intellisense.ts)** : `makeCompilerParserEngines` prend `ArduinoGccParser`. Chemin cpptools : `forcedInclude` = `-include` de la commande + Arduino.h, sans doublon ; `cppStandard` remplacé par la norme effective (cocopa garde la première `-std=` et ignore les alias). Chemin clangd inchangé : clang développe lui-même les `@fichier` de `compile_commands.json`.
3. ℹ️ Parties du #89 non reprises : retrait de `-MMD` (déjà fait par `sanitizeCompilerOptions`), `USBCON` (déjà présent).
4. ✅ **Tests [compilerCommandParser.test.ts](test/compilerCommandParser.test.ts)** : les 5 du fork + 1 local (ligne AVR Windows réelle, résultat identique à cocopa seul). 6/6 via `npx mocha --ui tdd out/test/compilerCommandParser.test.js` (pas besoin de l'hôte VS Code).
5. ✅ **CHANGELOG** : entrée ajoutée à la section 2026.11.1, préparée mais pas encore en ligne (Marketplace vérifié : dernière 2026.11.0).
6. ℹ️ `npm run build:ext` et `npm run lint` passent. Pas de cœur ESP32 sur ce poste : test réel en item 4.

# v2026.11.1.47 — Préparation de la publication 2026.11.1

1. ✅ **Version publique passée à `2026.11.1`**, `buildNumber` à `2026.11.1.47`. Même mois que la 2026.11.0 (vérifié : 21 novembre 2026) : incrément +1.
2. ✅ **CHANGELOG daté** : `prochaine publication` remplacé par `Date de publication : 21 novembre 2026`.
3. ℹ️ **Traductions** : seul le français existe, déjà à jour au lot .46. Aucune autre langue à traiter.
4. ℹ️ **Veille du fork communautaire** (vscode-arduino/vscode-arduino) : #84 déjà repris ; #91 (liste blanche de commandes du serveur web local) sans objet, la route n'existe plus ; #93 (dossiers personnalisés du CLI) couvert par notre lecture de `arduino-cli config` ; #89 non repris (item 4 de la liste).
5. ✅ **Publication** faite le 21/11/2026 (voir v2026.11.1.49).

# v2026.11.0.46 — Téléversement ignoré pendant une analyse IntelliSense

1. ✅ **Constat** : `arduino.verify`/`arduino.upload` sortaient sans rien dire si `arduinoApp.building` était vrai. Une analyse de fond (`BuildMode.Analyze`, compilation `--clean --verbose`) tournait souvent à ce moment : sauvegarde d'un `.ino`, `arduino.yaml` modifié, ou `arduino.rebuildIntelliSenseConfig` appelée par Kablix au changement de carte (`intellisense.ts` de Kablix, `syncArduinoIdeBoard` réécrit aussi `arduino.yaml`). L'utilisateur ne voyait que la compilation de l'analyse.
2. ✅ **Correctif [arduino.ts](src/arduino/arduino.ts)** : `build()` mémorise le mode en cours (`_buildingMode`) et sa promesse (`_buildingDone`). Demande utilisateur pendant une analyse → `SpawnAbort` de l'analyse (`_analyzeAbort`, branché sur `util.spawn`), attente de sa fin, puis lancement ; analyse redemandée ensuite. Analyse tuée : pas de `cocopa.conclude()` (configuration partielle évitée). Autre compilation utilisateur en cours → message d'information au lieu du silence.
3. ✅ **[extension.ts](src/extension.ts)** : gardes `if (!building)` retirées des 5 commandes vérifier/téléverser. `rebuildIntelliSenseConfig` écrit une trace dans la sortie et n'affiche plus d'avertissement d'échec quand elle a été interrompue (`lastAnalysisInterrupted`).
4. ✅ **Traces [intellisense.ts](src/arduino/intellisense.ts)** : `requestAnalysis(origin)` ; les causes en attente sont écrites au lancement (« Analyse IntelliSense automatique (cause : …) »).
5. ✅ **Traductions FR** : 10 chaînes dans [bundle.l10n.fr.json](l10n/bundle.l10n.fr.json).
6. ✅ **CHANGELOG** : section `2026.11.1 (prochaine publication)` ouverte (2026.11.0 publiée, vérifié sur le Marketplace).
7. ℹ️ `npm run build:ext` et `npm run lint` passent. Pas de test automatique couvrant `build()`.

# v2026.11.0.45 — Préparation de la publication 2026.11.0

1. ✅ **Version publique passée à `2026.11.0`**, `buildNumber` à `2026.11.0.45`. Mois changé depuis la 2026.10.0 (vérifié : 14 novembre 2026) : l'incrément repart à 0 ; le compteur interne avance d'un cran.
2. ✅ **CHANGELOG daté** : `prochaine publication` remplacé par `Date de publication : 14 novembre 2026`.
3. ℹ️ **Traductions** : seul le français existe (`bundle.l10n.fr.json`, `package.nls.fr.json`), déjà à jour au lot .42. Aucune autre langue à traiter.
4. ⏳ **Publication non lancée** : `npm run publier` sur demande de Frank.

# v2026.10.0.44 — CI GitHub en échec (tslint)

1. ✅ **Constat** : CI rouge sur les 3 systèmes depuis v2026.10.0.42. Règle tslint `interface-name` : `BibliothequeIndex` et `Candidat` ([arduinoLibs.ts](src/arduino/arduinoLibs.ts)) sans préfixe `I`.
2. ✅ **Correctif** : renommées `IBibliothequeIndex` / `ICandidat` (import réordonné dans [arduino.ts](src/arduino/arduino.ts)). `npm run lint` et `npm run build:ext` passent.
3. ℹ️ `buildNumber` passé à `2026.10.0.44`.

# v2026.10.0.43 — Faux « Arduino CLI introuvable » après une mise à jour interrompue

1. ✅ **Constat** : `.vsix` installé pendant que l'extension tournait → ancien dossier supprimé, nouveau resté en `…vsctmp` (sans `node_modules`). `util.spawn` prenait pour `cwd` le dossier de l'extension, disparu : `spawn` échoue en `ENOENT`, traduit en « Arduino CLI introuvable ». Le parcours d'installation ([environmentSetup.ts](src/arduino/environmentSetup.ts)) passait, lui : `spawn` sans `cwd`.
2. ✅ **Correctif** [util.ts](src/common/util.ts) : `cwd` par défaut = dossier de l'extension s'il existe, sinon `os.homedir()`.
3. ℹ️ `buildNumber` passé à `2026.10.0.43`.

# v2026.10.0.42 — Bibliothèques de base Arduino : sécurités

1. ✅ **Nouveau module [arduinoLibs.ts](src/arduino/arduinoLibs.ts)** : porté de Kablix (v2026.11.2.310), adapté au style du projet (indentation 4 espaces, `cliEnv()` pour l'environnement du CLI). Fonctions pures de reconnaissance (`enTeteManquant`, `termeDeRecherche`, `classerCandidats`, `candidatEvident`, `fourniParLaBase`, `lotDeBaseComplet`) + trois fonctions CLI (`chercherBibliotheques`, `installerBibliotheque`, `listeInstallees`).
2. ✅ **Installation du lot `Arduino_BuiltIn` au parcours initial** ([environmentSetup.ts](src/arduino/environmentSetup.ts)) : nouvelle étape 5 après l'index des bibliothèques. Détection via `listeInstallees` + `lotDeBaseComplet`. `IEnvironmentStatus` gagne un champ `hasBuiltInLibraries: boolean | null` (null = CLI muet). `promptSetupEnvironment` propose le parcours si le lot manque, même quand CLI + cœur sont déjà là.
3. ✅ **Bouton *Installer la bibliothèque* après un échec de compilation** ([arduino.ts](src/arduino/arduino.ts)) : sortie de compilation captée (`_captureCompileLine`, plafonnée à 256 Ko). En-tête extrait au premier `fatal error`. En-tête du lot de base → tout le lot `Arduino_BuiltIn`. Sinon → `chercherBibliotheques`, `candidatEvident` ou choix rapide. Relance automatique du build via `_libraryRetryRequested`, modèle identique à `_uploadRetryRequested`.
4. ✅ **Banc d'essai** [scripts/verify-arduinolibs.mjs](scripts/verify-arduinolibs.mjs) : 45 contrôles, 5 parties (reconnaissance, classement, vraie recherche dans l'index Arduino avec sandbox `ARDUINO_DIRECTORIES_USER`, câblage source, traductions FR). Transpilation à la volée via `typescript.transpileModule` (pas d'`esbuild` dans ce projet).
5. ✅ **Traductions FR** ([bundle.l10n.fr.json](l10n/bundle.l10n.fr.json)) : 12 chaînes nouvelles — bouton, message d'avertissement, titres de progression, question du choix rapide, avis d'échec.
6. ✅ **CHANGELOG** : nouvelle section `## Version 2026.11.0` (mois changé depuis la 2026.10.0 publiée le 18/10/2026).
7. ℹ️ `buildNumber` passé à `2026.10.0.42` ; version publique inchangée (`2026.10.0`).

# v2026.10.0.41 — Publication en une commande

1. ✅ **`npm run publier`** : nouveau [publier.mjs](scripts/publier.mjs). Construit un seul `.vsix`, l'envoie au Marketplace puis à Open VSX. Garde-fou CHANGELOG (« prochaine publication » → arrêt, sauf `--force`), `OVSX_PAT` exigé avant tout envoi, `--dry-run` pour l'essai. Script identique dans Kablix, drawio-diagrams-editor, colored-theme (seule `OPTIONS_PAQUET` change).
2. ✅ **Nom `publier` et non `publish`** : npm exécute un script `publish` même sous `npm publish --dry-run` (un essai a publié 2026.10.0 sur le Marketplace par erreur). `"private": true` ajouté : un vrai `npm publish` est refusé.
3. ℹ️ Aucun changement visible pour l'utilisateur : pas d'entrée CHANGELOG.

# v2026.10.0.40 — Préparation de la publication 2026.10.0

1. ✅ **Version publique passée à `2026.10.0`**, `buildNumber` à `2026.10.0.40`. Mois changé depuis la 2026.9.5 (vérifié : 18 octobre 2026) : l'incrément repart à 0 ; le compteur interne avance d'un cran sans repartir à zéro.
2. ✅ **CHANGELOG daté** : `(prochaine publication)` remplacé par `- Date de publication : 18 octobre 2026`. Entrées ajoutées : section *Privacy* du README (Nouveauté), CLI sans mesures d'usage ni recherche de mise à jour (Modification).
3. ✅ **Arduino CLI sans sortie facultative** : nouveau [cliEnv.ts](src/common/cliEnv.ts) (`ARDUINO_METRICS_ENABLED=false`, `ARDUINO_UPDATER_ENABLE_NOTIFICATION=false`), appliqué à `util.spawn` et aux six appels `execFile`/`spawn` directs du CLI. Un `env` explicite (commandes avant/après compilation) reste intact. Noms des variables vérifiés sur arduino-cli 1.5.1 : `config dump` reflète les deux valeurs. Fichier `arduino-cli.yaml` de l'utilisateur non touché.
4. ✅ **Renommages** : `traceUserData` → `traceInfo` ([logger.ts](src/logger/logger.ts) et 4 appels), `telemetryKey` → `logKey` ([extensionRecommendation.ts](src/arduino/extensionRecommendation.ts)). Constat : le journal fichier est réglé sur Warn, donc ces événements Info n'étaient écrits nulle part.
5. ✅ **README** : section *Privacy* (tableau des requêtes réseau) et ligne `arduino.checkCliUpdate` dans les options.
6. ✅ **Traductions FR** : 2 chaînes de l'interface dans [bundle.l10n.fr.json](l10n/bundle.l10n.fr.json) et la description du réglage dans `package.nls.fr.json`. README (anglais) inchangé côté traduction : pas de README localisé dans le dépôt.
7. ⏳ **Paquet non construit** : pas de `.vsix`, faute de demande expresse. Publication non lancée.

# v2026.9.5.39 — Audit télémétrie : réglage de la vérification de mise à jour du CLI

1. ✅ **Audit des sorties réseau** : aucune télémétrie propre à l'extension. Appels restants : index de cartes/bibliothèques (arduino-cli), api.github.com (version du CLI), github.com (téléchargement du CLI, sur demande).
2. ✅ **Nouveau réglage `arduino.checkCliUpdate`** (booléen, **vrai par défaut**) : coupe l'appel à api.github.com du démarrage ([extension.ts](src/extension.ts)). Lu au déclenchement du délai, pas à l'activation. Absent de la configuration = actif.
3. ✅ Case ajoutée dans la page d'accueil ([arduinoHomePanel.ts](src/arduino/arduinoHomePanel.ts)), après la détection USB.
4. ✅ CHANGELOG : section `2026.10.0 (prochaine publication)` ouverte (mois changé depuis la 2026.9.5, datée donc close).
5. ✅ **Traductions FR** faites au lot .40 : « Check for Arduino CLI updates », « Query GitHub at startup… », clef `arduino.configuration.checkCliUpdate.description`.
6. ✅ Autres pistes de l'audit (métriques et mise à jour du CLI, renommages, section Privacy du README) : faites au lot .40.
7. ℹ️ `buildNumber` passé à `2026.9.5.39` ; version publique inchangée (`2026.9.5`).

# v2026.9.5.38 — Préparation de la publication 2026.9.5

1. ✅ **Version publique passée à `2026.9.5`**, `buildNumber` à `2026.9.5.38`. Mois du jour (septembre 2026) identique à celui de la version courante : l'incrément suit sa série, le compteur interne avance d'un cran sans repartir à zéro.
2. ✅ **CHANGELOG daté** : `- prochaine publication` remplacé par `- Date de publication : 26 septembre 2026`. Le numéro était déjà le bon, il n'a pas bougé. Contenu de la section relu : aucune entrée tronquée.
3. ✅ **Traductions FR du lot `.37`** ajoutées à [bundle.l10n.fr.json](l10n/bundle.l10n.fr.json), alignées sur le vocabulaire du CHANGELOG : « Téléversement annulé. », « La carte ne répond pas sur {0} : vérifier le port et la carte choisie. », « Aucun port », « Port série du téléversement », « Aucun port série choisi pour le téléversement. », « Le port {0} n'est pas connecté. », « Choisir un port », « Téléverser sur {0} ».
4. ✅ **Traductions contrôlées** : 281 chaînes `l10n.t()` dans le code, **0 manquante** dans le bundle FR ; `package.nls.json` et `package.nls.fr.json` à 56 clefs chacun, **aucun écart**, aucune clef `%…%` du manifeste sans texte. 35 clefs orphelines dans le bundle (chaînes retirées du code) — sans effet, non nettoyées. `arduino.view.container.title` identique en FR : nom propre.
5. ✅ **README** (page de la place de marché) : puce « Safer uploads » dans *What's new in this fork* (port dans la barre d'état, contrôle avant téléversement, arrêt à la première tentative sans réponse, annulation) ; description du champ `port` complétée par le clic sur la barre d'état.
6. ✅ `tsc --noEmit`, `tslint`, `gulp build --mode=production` : propres. Suite complète : 72 réussis. Aucune version écrite en dur dans `src/`, le README ou les fichiers de traduction.
7. ℹ️ **Liste « à faire »** : l'essai sur carte réelle du lot `.37` en a été retiré par Frank ; l'item 14 de la section `.37` reste ⏳, faute de résultat consigné.
8. ℹ️ **Suppressions de Frank dans `A Examiner/`** (profil de test, `arduino-cli-1.4.1`, résidus d'extensions) : laissées hors de cet enregistrement, à valider par lui.
9. ⏳ **Paquet non construit** : pas de `.vsix` pour ce lot, faute de demande expresse.

# v2026.9.4.37 — Téléversement sans port : fenêtre claire et annulation

1. ✅ **Port contrôlé avant de lancer arduino-cli** ([uploadPort.ts](src/arduino/uploadPort.ts)) : vide → fenêtre modale « No serial port selected for upload. » ; renseigné mais absent de la liste des ports (même source que le sélecteur, `listSerialPorts`) → « Port COMx is not connected. ». Bouton « Select a port » : sélecteur, puis nouveau contrôle et téléversement dans la foulée. Rien n'est lancé si l'utilisateur renonce.
2. ✅ **Seule carte USB proposée d'office** : un unique port muni de VID/PID → bouton « Upload to COM5 » en tête, port inscrit dans `arduino.yaml`. Ports sans VID/PID (COM1 de la carte mère, Bluetooth) écartés.
3. ✅ **Faux positifs évités** : adresse réseau (OTA ESP32) et liste de ports illisible laissées à arduino-cli ; COM comparé sans casse ; liens `/dev/serial/by-id` résolus ; ST-Link exempté.
4. ✅ **Port dans la barre d'état** ([portStatusBar.ts](src/arduino/portStatusBar.ts)) : `$(plug) COMx`, ou `$(warning) No port` sur fond `statusBarItem.warningBackground` tant que le port est vide ou débranché. Relevé toutes les 4 s, fenêtre active et hors téléversement (serialport n'émet aucun événement de débranchement fiable) ; minuteur `unref`, libéré dans `deactivate`.
5. ✅ **Téléversement annulable** : notification `withProgress` `cancellable` autour du seul lancement d'arduino-cli ([arduino.ts](src/arduino/arduino.ts)). Les commandes de téléversement d'[extension.ts](src/extension.ts) ne l'enveloppent plus dans une progression de fenêtre.
6. ✅ **Arrêt de l'arbre de processus** ([util.ts](src/common/util.ts)) : `SpawnAbort` + `killProcessTree`. Windows : `taskkill /PID <pid> /T /F`. Ailleurs : lancement `detached`, `process.kill(-pid)`, puis SIGKILL du groupe 3 s plus tard (le minuteur survit à la sortie d'arduino-cli : c'est le fils qu'il vise). Le rejet attend la fin de `taskkill`, pour qu'une relance trouve le port libéré. Un processus interrompu est toujours rejeté, même sorti avec 0.
7. ✅ **Premier « not in sync » ou « programmer is not responding » → arrêt immédiat** : « The board is not responding on COMx: check the port and the selected board. » dans le journal, puis en fenêtre modale avec « Select a port ». Port choisi → `build()` relance le téléversement (drapeau `_uploadRetryRequested`, `_building` jamais relâché entre-temps).
8. ✅ **Échafaudage des exemples** : plus de port par défaut (`COM1`, `/dev/cu.usbmodem1`, `/dev/ttyUSB0`) écrit dans `arduino.yaml`.
9. ✅ **Modes programmateur** : ni contrôle ni port exigé. Un USBasp sur carte nue n'a souvent aucun port série : avec le retrait du COM1 inventé, l'ancienne exigence l'aurait bloqué pour de bon. Le port est transmis s'il est renseigné ; un programmateur série (Arduino as ISP) reste couvert par la détection du « not in sync ». Sans port, le message nomme le programmateur.
10. ✅ **Bancs d'essai** ([uploadPort.test.ts](test/uploadPort.test.ts)), 17 cas : port vide, port absent, port unique, choix puis relance, abandon, port déjà branché, adresse réseau, lignes d'avrdude, annulation et « not in sync » sur un faux arduino-cli dont le fils endormi doit mourir aussi.
11. ℹ️ **Piège du banc d'annulation** : sous Windows, node range ses fils dans un objet job qui les tue avec lui — le banc passait même en ne tuant que le parent. Contre-épreuve faite : fils `detached` dans le faux CLI (comme le vrai arduino-cli, écrit en Go, qui n'utilise pas d'objet job) ; parent seul tué → fils vivant, `taskkill /T` → fils mort.
12. ✅ `tsc`, `tslint`, construction `build_without_view` propres ; suite complète : 72 réussis, sur trois passages. Crochets du banc portés à 20 s : l'écriture du faux CLI attendait l'antivirus en suite complète.
13. ⏳ **Traductions FR** des 8 chaînes nouvelles, au lot de publication : « No serial port selected for upload. », « Port {0} is not connected. », « Select a port », « Upload to {0} », « The board is not responding on {0}: check the port and the selected board. », « Upload cancelled. », « No port », « Serial port for upload ». D'ici là, la barre d'état affiche « No port » en anglais.
14. ✅ **Essai sur carte réelle** : Uno sur mauvais port (arrêt en moins de 2 s + fenêtre), carte débranchée pendant l'édition (barre d'état en avertissement sous 4 s), annulation en plein téléversement (port libéré, relance immédiate possible), USBasp sans port série.
15. ℹ️ **Arrêt au PREMIER « not in sync »** : un chargeur d'amorçage lent qui aurait répondu à la 2e tentative est désormais interrompu. Comportement demandé ; à surveiller sur les cartes à réinitialisation lente (Pro Mini sans DTR, certains clones).
16. ℹ️ Chaînes devenues orphelines dans le bundle FR (« Serial port is not specified… », anciens libellés de progression du téléversement) : laissées en place, sans effet.
17. ℹ️ `buildNumber` passé à `2026.9.4.37` ; version publique inchangée (`2026.9.4`). CHANGELOG : nouvelle section `2026.9.5`, la `2026.9.4` étant datée donc close.

# v2026.9.4.36 — Publication 2026.9.4 (en ligne le 19 septembre 2026)

1. ✅ **Version publique passée à `2026.9.4`**, `buildNumber` à `2026.9.4.36`. Mois du jour (septembre 2026) identique à celui de la version courante : l'incrément suit sa série, le compteur interne avance d'un cran sans repartir à zéro.
2. ✅ **CHANGELOG daté** : `- prochaine publication` remplacé par `- Date de publication : 19 septembre 2026`. Le numéro était déjà le bon, il n'a pas bougé.
3. ✅ **Trois entrées de correction complétées** : elles avaient été tronquées en cours de route (phrases coupées, espace en fin de ligne). Marche à suivre du dossier orphelin rétablie côté utilisateur.
4. ✅ **Coquille corrigée** dans l'historique anglais de la `2026.8.0` : `C/C++extension` → `C/C++ extension`.
5. ✅ **Traductions contrôlées avant publication**, comme le veut la règle du lot unique : 278 chaînes `l10n.t()` du code, **0 manquante** dans `l10n/bundle.l10n.fr.json` ; `package.nls.json` et `package.nls.fr.json` à 56 clefs chacun, **aucun écart**. Restent 30 clefs orphelines dans le bundle (chaînes retirées du code au fil des lots) — sans effet, non nettoyées. `arduino.view.container.title` volontairement identique en FR : c'est un nom propre.
6. ✅ **Coupes du CHANGELOG arbitrées par Frank** : les entrées « numéro de lot affiché » et « description revue » avaient disparu des modifications locales. Frank les a confirmées volontaires — le texte local est conservé tel quel.
7. ✅ `tsc --noEmit`, `tslint`, `gulp build --mode=production` : propres. Aucune version écrite en dur dans `src/`, le README ou les fichiers de traduction.
8. ✅ **Publication faite par Frank** le 19 septembre 2026, hors de cette session. La `2026.9.4` est en ligne : sa section du CHANGELOG est datée, donc close — les prochains lots iront sous une nouvelle section.
9. ✅ **Essais du lot `.35` validés par Frank** : numéro de lot affiché sur la page d'accueil, et désinstallation qui efface bien le dossier de l'extension. Le correctif du journal ([logger.ts](src/logger/logger.ts)) est confirmé à l'exécution.
10. ℹ️ **`buildNumber` laissé à `2026.9.4.36`** : son préfixe doit reprendre la version **déjà publiée**, ce qui est désormais le cas. Le prochain lot livré passera à `2026.9.4.37`.

# v2026.9.3.35 — Le journal bloquait la désinstallation sous Windows

1. ✅ **Défaut signalé par Frank** : F5 affiche bien le numéro de lot, mais « Installer le VSIX de l'extension » tourne longuement et ne pose rien. Désinstallation faite au préalable, sans effet.
2. ✅ **État constaté** : plus aucune entrée `electropol-fr.arduino-vscode-ide` dans `extensions.json`, mais le dossier `-2026.9.3` toujours présent, 6,1 Mo, contenant le `.30`. Désinstallation **à moitié faite** : registre nettoyé, dossier orphelin. Toute réinstallation butait dessus.
3. ✅ **Cause** ([logger.ts](src/logger/logger.ts)) : le journal était écrit dans le dossier de l'extension via `context.asAbsolutePath("arduino.log")`. Winston garde le descripteur ouvert tant que l'extension vit ; sous Windows un fichier ouvert ne s'efface pas, donc VS Code ne pouvait pas supprimer le dossier. **Vérifié sur pièce** : `File.Open(…, 'None')` sur `arduino.log` échouait tant qu'une fenêtre tournait, réussissait une fois toutes fermées.
4. ✅ **Pourquoi F5 marchait** : l'hôte de développement charge le code depuis le dossier du projet, sans jamais passer par le dossier d'extensions installées.
5. ✅ **Correctif** : `resolveLogFile()` place le journal dans le dossier de données de l'extension (`globalStorageUri`), comme l'arduino-cli depuis le lot `.30`. Repli sur l'ancien emplacement si ce dossier est indisponible — mieux vaut le défaut d'origine qu'aucun journal. Le dossier de l'extension redevient purement en lecture.
6. ✅ **Reste du code audité** : aucune autre écriture dans le dossier de l'extension. `cliDownloader` ne l'utilise plus qu'en **lecture**, pour retrouver une installation antérieure.
7. ✅ **Dossier orphelin traité** : déplacé (jamais supprimé) vers `A Examiner/vscode-extensions-residus/electropol-fr.arduino-vscode-ide-2026.9.3-bloque`, une fois le verrou tombé. `.vscode\extensions` est propre.
8. ✅ **CHANGELOG** : correction décrite côté utilisateur, avec la marche à suivre si le cas s'est déjà produit chez lui.
9. ✅ `tsc --noEmit`, `tslint`, construction : propres.
10. ⏳ **Non vérifié à l'exécution** : à confirmer par Frank — installer le `.vsix` du lot `.35`, vérifier `Build : 35` sur la page d'accueil, puis vérifier qu'une désinstallation efface bien le dossier cette fois.

# v2026.9.3.34 — Le `buildNumber` était invisible à l'exécution

1. ✅ **Défaut signalé par Frank** : paquet `.33` construit et installé au clic droit, mais toujours pas de numéro de lot sur la page d'accueil.
2. ✅ **Deux causes distinctes, aucune dans le rendu lui-même** — le `.vsix` a été décompressé et contrôlé : `buildNumber` correct, `welcome-build` et `_getDisplayedBuild` bien présents dans le `out/` empaqueté.
3. ✅ **Cause 1 — l'installation n'a pas eu lieu.** Le dossier `electropol-fr.arduino-vscode-ide-2026.9.3` contenait toujours le `.30` du 16 septembre. VS Code nomme le dossier d'après la seule `version` du manifeste, qui ne bouge plus entre deux publications (règle actée au lot `.32`) : voyant le même numéro déjà installé, il considère qu'il n'y a rien à faire et se termine sans erreur. **Deux paquets locaux successifs sont indistinguables pour lui.**
4. ✅ **Parade retenue par Frank** : désinstaller avant d'installer, ou `code --install-extension <vsix> --force`. La règle de numérotation reste inchangée.
5. ✅ **Cause 2 — `buildNumber` absent à l'exécution** ([extensionInfo.ts](src/extensionInfo.ts)) : `context.extension.packageJSON` est **toujours** défini, donc le repli lisant le manifeste sur le disque n'était jamais atteint. Or VS Code ne conserve dans cet objet que les champs de son schéma officiel — `buildNumber`, champ maison, en est écarté. Même correctement installée, la ligne serait restée vide.
6. ✅ **Correctif** : le manifeste du disque est désormais lu systématiquement et fusionné **par dessous** (`{ ...onDisk, ...provided }`). L'objet de VS Code reste prioritaire — il porte les valeurs effectivement retenues par l'hôte — le disque ne comble que ce qui manque.
7. ✅ **Essais hors éditeur** (scratchpad) : 8/8 — manifeste filtré + disque, disque illisible, ancienne API, rien du tout, `buildNumber` à 3 segments, champ absent, compteur à plusieurs chiffres, priorité de la version de l'hôte.
8. ✅ `tsc --noEmit`, `tslint`, construction : propres.
9. ⏳ **Non vérifié à l'exécution** : à confirmer par Frank — **désinstaller** l'extension, puis installer le `.vsix` du lot `.34`.

# v2026.9.3.33 — Numéro de lot affiché sur la page d'accueil

1. ✅ **Demande de Frank** : afficher `Build : 33` sous la version, sur la page d'accueil, **quel que soit le mode** — F5, `.vsix` posé à la main, ou version installée depuis une place de marché.
2. ✅ **`_getDisplayedVersion()` scindé en deux** ([arduinoHomePanel.ts](src/arduino/arduinoHomePanel.ts)) : la version publique d'un côté, `_getDisplayedBuild()` de l'autre, qui ne renvoie que le **dernier segment** du `buildNumber`. Le test `isProductionMode()` disparaît — c'était lui qui masquait le numéro sur une version installée. Importation devenue morte retirée.
3. ✅ **Disponible dans les trois cas** : `getExtensionPackageJSON()` lit le manifeste fourni par le contexte d'activation, qui porte le `buildNumber` aussi bien en développement que dans un paquet installé. Aucune plomberie supplémentaire nécessaire.
4. ✅ Ligne `<p class="welcome-build">` sous la version, même aspect (11 px, opacité 0,55), collée dessus (`margin-top: 2px`). Libellé non localisé, comme « Version » juste au-dessus : une clef l10n manquante rendrait la ligne invisible.
5. ✅ **Absence de `buildNumber` gérée** : chaîne vide, la ligne n'est simplement pas produite.
6. ✅ **Description de l'extension** changée sur demande de Frank : `CLI-based Arduino IDE with a user-friendly interface and full translation`.
7. ✅ Construction propre, rendu vérifié dans le `out/` compilé.
8. ℹ️ **Diagnostic du « mode automatique ne marche pas » signalé par Frank** : le défaut n'était pas dans le code. L'extension installée dans son VS Code était le **`.30`** (posée le 16 septembre), antérieure à la fonction — aucune trace de `computeIncludeFingerprint` ni du déclencheur dans le paquet installé, et pas de `.vscode/.arduino-includes` dans `testkablix`. Les lots `.31` et `.32` n'ont jamais tourné chez lui. Rien à corriger de ce côté ; reste à installer un paquet à jour pour valider pour de bon.
9. ⬜ **Défaut réel repéré au passage, non corrigé** : `isConfigUpToDate()` ([intellisense.ts](src/arduino/intellisense.ts)) considère « à jour » l'absence d'empreinte, mais l'empreinte n'est écrite qu'**après** une analyse. Sur un projet ancien (configuration présente, empreinte absente), le déclencheur sur sauvegarde sort donc sans rien faire au premier `#include` ajouté ; il faut une reconstruction manuelle pour amorcer, une fois par projet. Correctif à arbitrer avec Frank.

# v2026.9.3.32 — Analyse IntelliSense automatique sur changement des `#include`

1. ✅ **Demande de Frank** : rendre la reconstruction automatique. Option retenue après arbitrage : déclencher **seulement sur ajout/retrait d'un `#include`**, pas à chaque sauvegarde.
2. ✅ **Coût mesuré** (arduino-cli 1.5.1, croquis ds18b20-uno, Uno) : compilation propre **4,9 s / 26 lignes avr-g++** ; cache chaud **2,0 s / 0 ligne**, y compris après modification du `.ino`. Surcoût réel d'une analyse : ~2,9 s. Confirme que le cache chaud ne produit **jamais** de données exploitables.
3. ✅ **`computeIncludeFingerprint()`** ([intellisense.ts](src/arduino/intellisense.ts)) : liste triée et dédoublonnée des `#include` de tous les fichiers source du dossier du croquis (`.ino`, `.pde`, `.h`, `.hpp`, `.c`, `.cpp`). Commentaires retirés avant analyse, sinon mettre un `#include` en commentaire déclencherait une analyse pour rien.
4. ✅ **Empreinte mémorisée** dans `.vscode/.arduino-includes` (nouvelle constante `INTELLISENSE_INCLUDES_FILE`). Sur disque et non en mémoire : sinon chaque réouverture de l'éditeur relancerait une compilation propre.
5. ✅ **`isConfigUpToDate()` réécrit** : la date du croquis ne sert plus de critère (réécrire un corps de fonction ne change aucun chemin d'en-tête). Reste la date d'`arduino.yaml` (changement de carte) et désormais la comparaison d'empreintes.
6. ✅ **Anti-boucle** : une empreinte absente compte comme « à jour ». Sans ce garde, un dossier en lecture seule — ou toute configuration créée par une version antérieure — aurait relancé une compilation propre à **chaque** sauvegarde, sans jamais pouvoir s'arrêter.
7. ✅ **`_conclude` enveloppé** : l'empreinte n'est enregistrée qu'après vérification qu'un fichier de configuration existe réellement. Couvre les quatre sorties en succès (cpptools écrit / déjà à jour, clangd synchronisé / base conservée) sans les traiter une à une.
8. ✅ **Déclencheur sur sauvegarde** ([arduino.ts](src/arduino/arduino.ts)) : `onDidSaveTextDocument` filtré sur l'extension **et** sur l'appartenance au dossier du croquis courant. Passe par `AnalysisManager`, donc temporisation de 5 s et garde-fou anti-surchauffe déjà en place.
9. ✅ **`--clean` ajouté à l'analyse automatique** : sans lui, tous les déclencheurs existants (ouverture, changement de carte) restaient inopérants — ils repartaient d'un cache chaud. C'était le défaut de fond, le lot `.31` ne l'avait corrigé que pour la commande manuelle.
10. ✅ **Tests hors éditeur** (scratchpad, `vscode` bouché) : 8/8 sur l'empreinte (croquis réel de Frank, includes commentés, corps modifié, fichier annexe, guillemets, doublons, dossier absent) ; 8/8 sur le cycle de décision, rejoués pour **cpptools et clangd** (migration sans empreinte, corps modifié, ajout, retrait, changement de carte, absence de boucle).
11. ✅ `tsc --noEmit`, `tslint`, construction : propres.
12. ✅ **Contrôle du `buildNumber` assoupli** ([scripts/package.mjs](scripts/package.mjs)) : il exigeait que `buildNumber` commence exactement par `version`. Il valide désormais la forme `ANNÉE.MOIS.incrément.compteur` et ne refuse qu'un vrai retour en arrière, comparé segment par segment au premier qui diffère (sinon `2026.10.0` face à `2026.9.9` passait pour un recul). Le cas normal reste l'égalité des préfixes. 10/10 aux essais.
13. ✅ **Règle de numérotation confirmée par Frank** : le `buildNumber` se préfixe de la version **déjà publiée** (`version`), pas de la prochaine. Les deux n'avancent qu'à la publication, pour que le paquet installé en local se fasse bien remplacer par la mise à jour en ligne. Lot renuméroté `2026.9.3.32` (et `.31` pour le précédent).
14. ✅ **Paquet construit et vérifié** : `arduino-vscode-ide-2026.9.3.32.vsix`. Contenu contrôlé après décompression — empreinte des `#include`, déclencheur `onDidSaveTextDocument`, `build(BuildMode.Analyze, undefined, true)` dans l'analyse automatique **et** dans la commande manuelle, avertissement d'échec, traduction FR.
15. ⏳ **Non vérifié à l'exécution** : pas d'essai dans un éditeur réel. À confirmer par Frank — installer le `.vsix`, lancer une fois Ctrl+Alt+I (amorçage de l'empreinte), puis ajouter un `#include` dans ds18b20-uno, enregistrer, attendre ~5 s.

# v2026.9.3.31 — Reconstruire IntelliSense ne reconstruisait plus rien

1. ✅ **Défaut signalé par Frank** : `#include <OneWire.h>` et `<DallasTemperature.h>` soulignés en rouge, bibliothèques pourtant installées. *Arduino : Reconstruire IntelliSense* semblait ne rien faire. Sortie Arduino : « Aucune nouvelle donnée IntelliSense capturée (cache de build réutilisé). Configuration existante conservée. »
2. ✅ **Cause** ([arduino.ts:681](src/arduino/arduino.ts#L681)) : `--clean` n'était ajouté **que si aucune configuration n'existait encore**. Une fois `c_cpp_properties.json` écrit, toute reconstruction repartait d'un dossier de construction chaud ; arduino-cli n'émettait alors aucune ligne de compilateur et cocopa n'avait rien à analyser. La commande était donc inopérante à vie après sa première réussite — exactement le cas d'une bibliothèque ajoutée après coup.
3. ✅ **Correctif** : `build()` / `_build()` prennent un paramètre `forceClean`. La commande `arduino.rebuildIntelliSenseConfig` le passe à `true` ; l'analyse automatique de fond garde le comportement d'origine et continue de profiter du cache.
4. ✅ **Second défaut, même commande** ([extension.ts:455](src/extension.ts#L455)) : le mode Analyze étant non interactif, un échec de prérequis (carte non sélectionnée, croquis introuvable) sortait en silence — aucun message nulle part. Le retour de `build()` est désormais testé et un avertissement s'affiche.
5. ✅ Chaîne FR du nouvel avertissement ajoutée au catalogue.
6. ✅ **Vérifié sur le cas de Frank** : `c_cpp_properties.json` de `testkablix` ne contenait que le cœur Arduino et avr-gcc, aucune entrée `libraries\`. Bibliothèques bien présentes dans le carnet de croquis (`h:\Nuage\Documents\Arduino\libraries\`) — seul le cache était en cause.
7. ✅ `tsc --noEmit` et construction : propres.
8. ⏳ **Non vérifié à l'exécution** : le correctif n'a pas encore été essayé dans un éditeur réel. À confirmer par Frank sur le croquis ds18b20-uno.

# v2026.9.3.30 — Préparation de la publication 2026.9.3 + audit VSCodium

1. ✅ **Audit de compatibilité VSCodium demandé avant publication.** Passés en revue : détection de l'hôte, API employées, extensions installées automatiquement, `engines`, modules natifs.
2. ✅ **Défaut trouvé — Teleplot** ([extension.ts:81](src/extension.ts#L81)) : `alexnesnes.teleplot` n'existe **pas sur Open VSX** (vérifié par l'API : 404, et absent de la recherche). `workbench.extensions.installExtension` échouait donc sur tout éditeur sans place de marché Microsoft, et le traceur série restait inerte sans explication. Hors VS Code officiel (`isOfficialVSCode()`, déjà écrit pour clangd), un message dit la cause et propose d'ouvrir la page de téléchargement pour une pose manuelle du VSIX.
3. ✅ **« Rechargez VS Code » → « Rechargez la fenêtre »** dans le même flux : le nom du produit était écrit en dur alors que l'extension tourne aussi ailleurs. Clef FR reprise en conséquence.
4. ✅ **`electropol-fr.coloredtheme` vérifié présent sur Open VSX** (2026.8.2) : l'installation automatique du thème fonctionne sur VSCodium, rien à changer.
5. ✅ **`llvm-vs-code-extensions.vscode-clangd` vérifié présent sur Open VSX** (0.6.0) : la bascule IntelliSense du lot `.24` aboutit bien.
6. ✅ **`engines: ^1.105.0` compatible** : VSCodium en est à 1.135, l'extension s'installe donc. Aucune API proposée (`enabledApiProposals`), aucune commande `workbench.*` propre à VS Code — toutes celles employées existent dans Code - OSS.
7. ℹ️ **Modules natifs** (`serialport`, `usb-de
1. tection`) : même ABI Electron que VS Code à version égale, VSCodium étant construit depuis les mêmes sources. Rien à prévoir.
1. ✅ **Version publique 2026.9.2 → 2026.9.3**. 2026.9.2 publiée le 12/09/2026, même mois donc incrément +1. `buildNumber` : `2026.9.3.30`.
1. ✅ **CHANGELOG** : section `2026.9.3` datée du 15 septembre 2026, entrée Teleplot ajoutée en *Correction*.
1. ✅ **Traductions FR d'avant publication** : 277 chaînes du code, 277 traduites, 0 manquante (script de contrôle). Les 30 orphelines du catalogue viennent des gabarits de la page d'accueil et du manifeste, comme au lot `.25` — hors périmètre.
1. ✅ Construction, `tsc --noEmit`, `tslint` et validation des quatre JSON : propres.
1. ⏳ **Non vérifié à l'exécution** : aucun essai réel sur VSCodium. L'audit est statique.
1. ⏳ **Publication non faite** : attend l'accord explicite de Frank. Paquet `.vsix` non construit non plus.

# v2026.9.2.29 — CLI téléchargé rangé dans le stockage global

1. ✅ **Défaut** : le CLI était installé dans `<extension>/arduino-cli`, dossier recréé à chaque mise à jour de l'extension. Il disparaissait donc à chaque nouvelle version — exactement ce qui est arrivé à Frank en réinstallant le `.vsix` au lot `.27`.
2. ✅ **`getGlobalStoragePath()`** ajouté à [extensionInfo.ts](src/extensionInfo.ts) : mémorise `context.globalStorageUri.fsPath` à l'activation, comme le mode et le manifeste. Pas de nouveau passage de paramètre à travers toute la chaîne d'appel.
3. ✅ **[cliDownloader.ts](src/arduino/cliDownloader.ts) : `cliSearchDirs()` / `cliInstallDir()`**. La recherche essaie le stockage global **puis** le dossier de l'extension — une installation existante reste utilisée là où elle est, aucune réinstallation forcée. L'installation, elle, vise toujours le stockage global : un retéléchargement vaut donc migration.
4. ✅ **`checkForCliUpdate()`** suit le dossier réellement utilisé (`getDownloadedCliPath()`), au lieu de supposer celui de l'extension — sinon le fichier `VERSION` d'une installation migrée n'était plus trouvé et la mise à jour ne se proposait jamais.
5. ✅ **[environmentSetup.ts:261](src/arduino/environmentSetup.ts#L261)** : le chemin de repli était construit en dur sur `extensionPath`. Il utilise maintenant le dossier renvoyé par `downloadArduinoCli()`.
6. ℹ️ **Portée du stockage global** : propre à l'utilisateur **et** à l'éditeur (VS Code ≠ VSCodium). Pas de partage entre comptes — un emplacement machine (`%PROGRAMDATA%`) exigerait les droits administrateur, qu'une extension n'a pas. Pour un poste partagé, la bonne réponse reste une installation système détectée via le PATH, déjà gérée.
7. ℹ️ `.vscodeignore` (`arduino-cli/**`) et `.gitignore` laissés tels quels : encore utiles tant que d'anciennes installations vivent dans le dossier de l'extension.
8. ✅ `tsc --noEmit` et `tslint` : propres.
9. ⏳ **Non vérifié à l'exécution** : migration réelle d'une installation existante, et comportement sur machine sans stockage global accessible. À valider au prochain essai de Frank.

# v2026.9.2.28 — « Raison inconnue » masquait un ENOENT

1. ✅ **Défaut d'emballage** — [arduino.ts:63](src/arduino/arduino.ts#L63) : `util.spawn` rejette **enveloppé** (`{ error }` si le processus n'a pas démarré, `{ code }` pour une sortie non nulle), or `describeCliFailure()` lisait `rejection.code` directement. Un ENOENT arrivait donc en `{ error: { code: "ENOENT" } }` : `error.code` valait `undefined`, aucune branche ne correspondait, et le message tombait sur « raison inconnue ». La branche ENOENT écrite au lot `.22` n'a donc **jamais** pu se déclencher. Déballage `rejection.error || rejection`.
2. ✅ **Cascade d'erreurs sans CLI** — [arduinoActivator.ts:92](src/arduinoActivator.ts#L92) : `reloadAfterEnvironmentChange()` rechargeait les index même sans CLI invocable — trois appels voués à l'échec, canal rempli d'erreurs. Sortie anticipée sur `usableCli` (accesseur qui existait déjà).
3. ✅ **Bilan de la redétection court-circuité** — [extension.ts:535](src/extension.ts#L535) : les index en échec relançaient l'erreur, `commandExecution` l'attrapait, et la proposition d'installer n'était jamais atteinte. Le rechargement est désormais tenté sous `try` : seul le bilan décide de la suite.
4. ℹ️ **Cause du signalement de Frank** : plus aucun `arduino-cli.exe` sur la machine. Le dossier `arduino-cli/` vivait dans le dossier de l'extension, détruit par la réinstallation du `.vsix`. Aucun réglage `arduino.path`/`commandPath`, rien dans le PATH, pas d'Arduino IDE 2. Rien à corriger là-dessus — mais les trois défauts ci-dessus rendaient la situation illisible.
5. ⏳ **À surveiller** : le CLI téléchargé est perdu à chaque mise à jour de l'extension. Le stocker dans `globalStorageUri` le rendrait persistant — hors périmètre de ce lot, à trancher par Frank.
6. ✅ `tsc --noEmit` et `tslint` : propres.

# v2026.9.2.27 — Commande de redétection du CLI

1. ✅ **Manque** : aucune commande ne forçait une redétection. `arduino.setupEnvironment` refait la recherche mais ne recharge les réglages que si elle installe quelque chose ([extension.ts:517](src/extension.ts#L517)) — CLI déjà présent, donc aucun effet. Seul un *Developer: Reload Window* marchait.
2. ✅ **Nouvelle commande `arduino.reloadEnvironment`** — *Arduino : Redétecter l'arduino-cli* ([extension.ts:532](src/extension.ts#L532)) : appelle `reloadAfterEnvironmentChange()` sans condition, sous une barre de progression.
3. ✅ **Cas activation jamais aboutie** (CLI absent au démarrage) : `_arduinoSettings` est alors indéfini et `reloadAfterEnvironmentChange()` ne ferait rien. La commande appelle `activate()` à la place quand le contexte n'est pas initialisé.
4. ✅ **Retour visible** : chemin trouvé annoncé, sinon proposition d'installer — une commande qui ne dit rien passe pour cassée.
5. ✅ Manifeste + `package.nls.json` / `package.nls.fr.json` (56 clefs chacun, 0 écart). Deux chaînes ajoutées au catalogue `bundle.l10n.fr.json` pour ne pas rouvrir d'écart FR.
6. ✅ Quatre JSON valides, `tsc --noEmit` et `tslint` : propres.

# v2026.9.2.26 — Chemin du CLI non réécrit après installation

1. ✅ **Défaut** : après un téléchargement de l'arduino-cli par l'extension, le chemin n'était pas repris si `arduino.path` était déjà renseigné. Le repli sur le CLI téléchargé était enfermé dans la branche `if (!configValue)` de `tryResolveArduinoPath()` — un réglage périmé, un dossier supprimé ou un Arduino IDE 1.x (pas d'arduino-cli dedans) court-circuitait donc définitivement la copie installée.
2. ✅ **Correction 1** — [arduinoSettings.ts:253](src/arduino/arduinoSettings.ts#L253) : le repli `getDownloadedCliPath()` est sorti de la branche. Il s'applique maintenant à tout `_arduinoPath`, réglage explicite compris, dès qu'aucun `arduino-cli` n'y existe. La condition de validité était déjà écrite (`fileExistsSync`), elle n'était simplement jamais atteinte dans ce cas.
3. ✅ **Correction 2** — [arduinoSettings.ts:50](src/arduino/arduinoSettings.ts#L50) : un `arduino.commandPath` **absolu** et mort masquait aussi la copie téléchargée, la correction 1 ne pouvant rien pour lui (`commandPath` absolu ne passe pas par `_arduinoPath`). Il est neutralisé avant résolution, ce qui rebascule sur le nom relatif par défaut et donc sur le CLI trouvé.
4. ℹ️ Aucun réglage n'est écrit dans `settings.json` : la résolution se fait à chaque `initialize()`, et `reloadAfterEnvironmentChange()` la rappelle déjà après installation. Écrire le chemin en dur figerait le réglage et rendrait le même défaut possible au prochain déplacement de l'extension.
5. ✅ Types (`tsc --noEmit`) et `tslint` : propres.

# v2026.9.2.25 — Préparation de la publication 2026.9.2

1. ✅ **Version publique 2026.9.1 → 2026.9.2**. 2026.9.1 publiée le 09/09/2026, même mois donc incrément +1. `buildNumber` : `2026.9.2.25`, compteur jamais remis à zéro.
2. ✅ **CHANGELOG : section `2026.9.1` laissée intacte** — elle est datée, donc publiée. Nouvelle section `2026.9.2` ouverte pour les lots `.19` à `.24`, qui n'étaient couverts nulle part.
3. ✅ **CHANGELOG en français** à partir de cette section (les précédentes restent en anglais, on ne réécrit pas l'historique), structure imposée Nouveauté / Modification / Correction — la partie *Modification*, vide, est omise.
4. ✅ **Lot de traductions FR d'avant publication** : 14 chaînes `vscode.l10n.t` manquantes traduites — les quatre messages de `describeCliFailure()`, l'index de paquets inexploitable, les deux échecs d'écriture/recopie de `cppSupport.ts`, la configuration clangd, la proposition d'installation sans CLI.
5. ✅ **Trois chaînes devenues paramétrées** (`{0}` au lieu de « C/C++ » écrit en dur, le moteur pouvant être clangd) : clefs renommées dans `bundle.l10n.fr.json`, traductions reprises. Plus aucune orpheline correspondante.
6. ✅ Au passage, « sketches » remplacé par « croquis » dans la recommandation d'extension — le reste du catalogue dit déjà « croquis ».
7. ✅ **Manifeste** : 4 clefs `arduino.configuration.intelliSenseEngine.*` traduites. Vérification : 55 clefs dans `package.nls.json`, 55 dans `package.nls.fr.json`, 0 écart.
8. ✅ **Vérification par script** : 273 chaînes du code, 273 traduites, 0 manquante. Les 30 orphelines restantes du catalogue viennent des gabarits de la page d'accueil et du manifeste, pas du code — hors périmètre.
9. ✅ Construction, `tslint` et validation des quatre JSON : propres.
10. ⏳ **Publication non faite** : attend l'accord explicite de Frank. Paquet `.vsix` non construit non plus.

# v2026.9.1.24 — IntelliSense sur VSCodium : bascule automatique vers clangd

1. ✅ **Defaut** : sur VSCodium (et toute construction non officielle), l'extension C/C++ de Microsoft `ms-vscode.cpptools` est **inutilisable** — absente d'Open VSX car sa licence en interdit la redistribution, et son serveur refuse de demarrer meme installee a la main. Les utilisateurs installant l'extension depuis Open VSX se retrouvaient donc **sans IntelliSense du tout**, avec une proposition d'installation qui ne pouvait pas aboutir.
2. ✅ **Nouveau module** [cppSupport.ts](src/arduino/cppSupport.ts) : detecte l'hote via `vscode.env.uriScheme` (seul discriminant fiable, `appName` etant personnalisable par le distributeur) et choisit le moteur — cpptools sur VS Code officiel, **clangd** partout ailleurs. Reglage `arduino.intelliSenseEngine` (`auto` / `cpptools` / `clangd`) pour forcer l'un ou l'autre.
3. ✅ **Generation de la configuration clangd** : `compile_commands.json` produit par arduino-cli (`--only-compilation-database`, ajoute au seul mode `Analyze` — ce drapeau arrete la construction avant l'edition de liens, un Verify n'aurait plus produit de binaire) puis recopie a la racine du projet, ou clangd le cherche.
4. ✅ **Defaut trouve au banc d'essai n°1** : arduino-cli ne compile jamais le `.ino` mais sa recopie `<build>/sketch/<nom>.ino.cpp`. La base ne contenait donc **aucune entree pour le fichier ouvert par l'utilisateur**, et clangd le laissait sans IntelliSense. `addSketchEntries()` duplique l'entree vers chaque `.ino` du croquis.
5. ✅ **Defaut trouve au banc d'essai n°2** : clang ne reconnait pas l'extension `.ino`, il la prend pour un fichier objet destine a l'editeur de liens — clangd abandonnait sur `expected exactly one compiler job`. `-x c++` insere **avant** le nom du fichier dans chaque entree ajoutee.
6. ✅ **Defaut trouve au banc d'essai n°3** : la premiere version du `.clangd` retirait `-mmcu`, ce qui etait l'inverse de ce qu'il fallait faire. Sans cible AVR, clang analyse pour x86 et rejette tout l'assembleur en ligne d'avr-libc (`invalid output constraint '=w' in asm` des `<util/delay.h>`). `-mmcu` est **conserve** et `--target=avr` ajoute, deduit du compilateur lu dans la base (avr / arm-none-eabi / riscv32).
7. ✅ **Defaut trouve au banc d'essai n°4** : avr-gcc connait implicitement ses en-tetes (`<avr/pgmspace.h>`), clang non — erreur fatale des la premiere ligne d'`Arduino.h`. `toolchainIncludePaths()` reconstitue `<racine>/<cible>/include` et `<racine>/lib/gcc/<cible>/<ver>/include` a partir du chemin du compilateur, ajoutes en `-isystem`.
8. ✅ **`.clangd`** genere aussi : `-Wno-unknown-attributes` (PROGMEM se resout en `__attribute__((__progmem__))`, propre a avr-gcc) et `-include<Arduino.h>`, equivalent du `forcedInclude` de cpptools sans lequel un `.ino` n'a aucun symbole Arduino.
9. ✅ **Banc d'essai reel** (arduino-cli 1.5.1, arduino:avr 1.8.8, clangd 22, croquis Uno) : `clangd --check` → **0 erreur** sur le `.ino` principal et sur un `.ino` secondaire ; croquis fautif → **exactement les 2 erreurs introduites** detectees, `Serial.methodeInexistante()` comprise (donc le type de `Serial` est bien resolu, pas seulement l'AST construit).
10. ✅ **Recommandation et parcours d'installation** adaptes : [extensionRecommendation.ts](src/arduino/extensionRecommendation.ts) et [environmentSetup.ts](src/arduino/environmentSetup.ts) proposent l'extension du moteur retenu, avec un etat memorise distinct par moteur. `isConfigUpToDate()` et le `--clean` d'`Analyze` regardent desormais le bon fichier temoin selon le moteur.
11. ⏳ **Debogage sur VSCodium** : `cpptools` fournit aussi le debogueur. `cortex-debug` (Open VSX, MIT) couvre l'ARM — Pico, SAMD, ESP32 via openocd. Rien d'equivalent pour l'AVR. Hors perimetre de ce lot.
12. ⏳ **Traduction FR** des chaines nouvelles (`arduino.configuration.intelliSenseEngine.*`, messages clangd) — avec le lot de traductions d'avant publication.

# v2026.9.1.23 — Sans CLI, les parametres s'ouvraient au lieu de proposer l'installation

1. ✅ **Defaut** : sur un poste ou l'environnement est refuse ou incomplet, cliquer sur « Verifier » (ou toute autre commande Arduino) ouvrait d'office les parametres de VS Code avec « Cannot find Arduino CLI ». L'utilisateur se retrouvait devant un champ a remplir sans savoir quoi y mettre, et le parcours d'installation automatique n'etait plus atteignable — seul le redemarrage de VS Code le reproposait.
2. ✅ **Correctif** dans `registerArduinoCommand` ([extension.ts:275](src/extension.ts#L275)) : une notification propose d'abord **Installer** (parcours complet : CLI, index, coeur, extension C/C++), sinon **Configurer manuellement** qui ouvre les parametres comme avant. Ne rien choisir ne fait rien — plus d'ouverture imposee.
3. ✅ **Enchainement** : apres une installation reussie, la commande demandee est rejouee automatiquement. Cliquer « Verifier » sur un poste nu compile donc vraiment, sans avoir a recliquer.
4. ✅ `Logger.notifyUserError` remplace par `Logger.traceError` sur ce chemin : la trace reste, mais la notification d'erreur ne double plus la question posee.
5. ⏳ **Traduction FR** de la chaine `Arduino CLI not found: it is needed to compile and upload. Install everything now?` — avec le lot de traductions d'avant publication.

# v2026.9.1.22 — Message d'erreur casse, et IntelliSense jamais configuree

1. ✅ **Defaut n°1 — `[Error] Exit with code={0}`**, marqueur affiche en clair. Les quatre `catch` de [arduino.ts](src/arduino/arduino.ts) formataient `error.code`, or un `spawn` qui n'a pas pu **demarrer** (executable absent) n'a pas de code de sortie : `error.code` vaut `"ENOENT"` ou rien, et `l10n.t` laissait `{0}` tel quel. Observe sur poste nu, avant tout telechargement du CLI.
2. ✅ **Correctif** : `describeCliFailure()` distingue les cas et nomme la cause — CLI introuvable (avec le reglage a verifier), droits refuses, code de sortie numerique, sinon le message de l'erreur.
3. ✅ **Defaut n°2 — « Failed to generate IntelliSense configuration » a chaque compilation.** `cocopa` analyse la sortie pour y lire les lignes `avr-g++`. Or arduino-cli ne les emet que s'il compile reellement : avec un dossier de construction deja chaud il reutilise le cache et n'ecrit rien, **meme avec `--verbose`**. Mesure du 11/09/2026 sur arduino-cli 1.5.1 : cache froid 20 lignes, cache chaud 0. Le mode `Analyze` forcait bien `--verbose` mais reutilisait le meme `.build` : il ne pouvait jamais aboutir.
4. ✅ **Correctif** : `--clean` ajoute en mode `Analyze` **uniquement quand aucun `c_cpp_properties.json` n'existe encore**. Le surcout (~2 s mesurees) ne se paie qu'une fois ; les compilations suivantes gardent le cache.
5. ✅ **Banc d'essai — `-OublierReponses` / `-Restaurer`** : rejoue la proposition d'installation apres l'avoir acceptee, pour essayer « Plus tard » et « Ne plus afficher », sans retelecharger les ~50 Mo de chaine de compilation. La proposition n'apparaissant que si l'environnement est incomplet, oublier la reponse ne suffit pas : CLI et coeurs sont mis de cote, puis rendus. Aller-retour verifie.
6. ✅ Construction et `tslint` propres.
7. ⏳ **Traduction FR** des trois chaines de `describeCliFailure()` — avec le lot de traductions d'avant publication.

# v2026.9.1.21 — Banc d'essai « poste nu » : aucun outil Arduino installe

1. ✅ **Scenario `Nu`** ajoute a [test-machine-neuve.ps1](misc/test-machine-neuve.ps1) : demarre comme un poste ou ni arduino-cli ni aucun coeur n'existe. Verifie le parcours d'installation guidee de bout en bout, que les autres scenarios ne couvraient pas (ils partent tous d'un CLI disponible).
2. ✅ **Chaine de resolution du CLI cartographiee** (`findUsableCli`, [environmentSetup.ts:162](src/arduino/environmentSetup.ts#L162)) : les candidats sont **cumules, pas exclusifs** — fournir un mauvais chemin ne suffit pas, il faut que tous echouent. Quatre pistes : reglages `arduino.commandPath`/`arduino.path`, CLI telecharge dans le dossier de l'extension, `where arduino-cli`, Arduino IDE 2.
3. ✅ **Neutralisation**. Reglages et CLI telecharge : le profil et le dossier d'extensions neufs sont vides par construction. PATH : toute entree exposant `arduino-cli.exe` est retiree. `LOCALAPPDATA` : redirige vers un dossier vide, sinon `hasCoreOnDisk()` trouverait le vrai `Arduino15`.
4. ✅ **Mesure : `ProgramFiles` n'est pas masquable.** Windows la reinjecte dans tout processus fils, y compris avec un bloc d'environnement explicite (verifie en PowerShell et en node). Un Arduino IDE 2 installe est donc toujours trouve par `resolveArduinoPath()`.
5. ✅ **Consequence : le script refuse de mentir.** Si Arduino IDE 2 est present, le scenario `Nu` s'arrete avec la marche a suivre pour le desinstaller, au lieu de lancer un test qui ne teste rien. Constat verifie : un CLI d'Arduino IDE avait bien rempli le dossier de donnees du banc d'essai lors du premier essai.
6. ✅ **Isolation confirmee** : le vrai `%LOCALAPPDATA%\Arduino15` n'a pas ete touche (horodatage inchange), VS Code ayant ecrit ses caches dans le dossier leurre.
7. ✅ **Verifie que le `.vsix` n'embarque pas de CLI** (`arduino-cli/**` est dans `.vscodeignore`) : seul `NOTICE-ARDUINO-CLI.md` y figure. Le scenario force donc un vrai telechargement.
8. ✅ **Execution complete du scenario**, apres desinstallation d'Arduino IDE 2 : CLI v1.5.1 telecharge, outils integres et `arduino:avr@1.8.8` installes, carte Uno selectionnable, croquis compile. Deux defauts reels mis au jour au passage, corriges en `.22`.

# v2026.9.1.20 — Coeur installe ignore : mauvaise version choisie, index illisible abandonne

1. ✅ **Defaut n°1 — version choisie par ordre alphabetique.** `getManuallyInstalledPlatforms()` et `updateInstalledPlatforms()` dans [boardManager.ts](src/arduino/boardManager.ts) prenaient `allVersion[0]`, c'est-a-dire le premier dossier rendu par le systeme de fichiers, qui trie par nom. Avec `avr/1.8.7` et `avr/1.8.8` cote a cote, « 1.8.7 » passe avant « 1.8.8 » : l'extension pointait sur 1.8.7 pendant que le CLI compilait avec 1.8.8. Chemins d'outils divergents, rien ne fonctionne. Explique le lycee : installer 1.8.7 puis reinstaller 1.8.8 laissait les deux dossiers en place.
2. ✅ **Correctif** : `BoardManager.latestVersion()` trie avec `versionCompare` (comparaison numerique segment par segment) et retient la plus recente. Couvre aussi `1.8.10` vs `1.8.9` et `1.10.0` vs `1.9.0`, que l'ordre alphabetique inversait egalement.
3. ✅ **Defaut n°2 — index inexploitable abandonne en silence.** Un `package_index.json` present mais vide, tronque, ou remplace par la page d'un portail captif etait rejete par un `catch` sans consequence : `_platforms` restait vide et plus aucune carte n'etait proposee. [arduino.ts:100](src/arduino/arduino.ts#L100) ne reconstruit l'index que s'il est **totalement absent** — un fichier present mais illisible n'etait jamais retelecharge.
4. ✅ **Correctif** : `loadPackageContent()` renvoie desormais un booleen ; `loadPackages()` force une reconstruction unique (`indexRebuilt`) quand un index est refuse, puis recharge. Un index sain ne declenche aucun telechargement.
5. ✅ **Coeur present mais absent de l'index** : la branche de repli de `loadInstalledPlatforms()` completait `installedVersion` seul, laissant `name`/`versions`/`boards` indefinis. Champs desormais renseignes — le coeur reste utilisable, ses cartes se lisent dans `boards.txt` meme sans index.
6. ✅ **Recherche de plateforme robuste** : `BoardManager.platformPackageName()` accepte `package.name` (venu de l'index) comme `packageName` (disque seul), au lieu de dereferencer `_plat.package.name` sans garde.
7. ✅ **Verifie sur banc d'essai** (fixture deux versions + bouchon `vscode`, hors machine de Frank) : ancien code → 1.8.7 retenue, code corrige → 1.8.8. Matrice d'index (sain / vide / page HTML / tronque / absent) : cartes detectees dans les cinq cas, 0 reconstruction sur index sain, 1 au plus sinon, aucun plantage.
8. ✅ Construction et `tslint` propres.
9. ⏳ **Traduction FR** de la chaine `Unusable package index "{0}": downloading it again.` — a faire avec le lot de traductions d'avant publication.

# v2026.9.1.19 — Fausse alerte « environnement Arduino manquant » au demarrage

1. ✅ **Cause** : la notification part d'un minuteur de 12 s dans [extension.ts:754](src/extension.ts#L754) qui lit `arduinoApp.settings`. Or `ArduinoActivator.activate()` n'est appele qu'a la premiere commande ou a l'ouverture d'un panneau : au lancement de VS Code sans croquis, `initialized` est faux, `commandPath` vaut `""`, donc `hasCli` est faux et l'alerte s'affiche alors que l'environnement est complet.
2. ✅ **`findUsableCli()` ajoute** dans [environmentSetup.ts](src/arduino/environmentSetup.ts) : quand le chemin fourni est vide ou muet, le CLI est recherche seul — reglages `arduino.commandPath`/`arduino.path`, CLI telecharge par l'extension, puis resolution systeme (PATH, Arduino IDE 2). `getEnvironmentStatus` prend un `extensionPath` optionnel pour cela.
3. ✅ **Detection des coeurs** : repli sur le dossier de donnees par defaut (`%LOCALAPPDATA%\Arduino15`, `~/Library/Arduino15`, `~/.arduino15`) quand `packagePath` est vide pour la meme raison.
4. ✅ **`setupEnvironment` utilise le meme reperage** : un CLI deja present (Arduino IDE 2, PATH) n'est plus retelecharge inutilement.
5. ✅ **Verifie sur la machine de Frank** : CLI resolu dans `C:\Program Files\Arduino IDE\...`, `version` repond, 2 coeurs detectes (`arduino:avr`, `MiniCore:avr`) — plus d'alerte.
6. ✅ Compilation et `tslint` propres.

# v2026.9.1.18 — Préparation de la publication 2026.9.1

1. ✅ **Version publique 2026.9.0 → 2026.9.1** (2026.9.0 déjà publiée, même mois donc incrément +1). `buildNumber` : `2026.9.1.18`, compteur jamais remis à zéro.
2. ✅ **Traductions françaises complétées** — 24 chaînes `vscode.l10n.t` manquaient dans `l10n/bundle.l10n.fr.json` : tout `environmentSetup.ts` (installation guidée), « Voir les versions » du téléchargement du CLI, trois messages du moniteur série, le chemin de sortie invalide d'`arduino.yaml`, l'ouverture de l'accueil. Vérification par script : 264 chaînes du code, 264 traduites, 0 manquante.
3. ✅ **Manifeste déjà complet** : 51 clefs dans `package.nls.json`, 51 dans `package.nls.fr.json`, aucun écart.
4. ✅ **CHANGELOG.md** : section `Version 2026.9.1` rédigée (Added / Fixed / Changed) couvrant les lots .12 à .17. Le lot .11 (configuration de mise au point F5) est interne, volontairement absent.
5. ✅ Libellés de commandes cités dans le CHANGELOG vérifiés contre `package.nls.json` : « Arduino: Install the Arduino Environment » et « Arduino: Rename a Serial Port ».
6. ✅ Construction, `tslint` et validation JSON des quatre manifestes/paquets : propres.
7. ⏳ **Publication non faite** : attend l'accord explicite de Frank. Paquet `.vsix` non construit non plus.

# v2026.9.0.17 — Ligne de version invisible en extension installee

1. ✅ **Cause trouvee** : la chaine passait par `vscode.l10n.t("Version {0}", …)`, mais la clef n'existait pas dans `l10n/bundle.l10n.fr.json`. En F5, VS Code retombe sur la chaine anglaise du code et la ligne s'affiche ; avec le paquet `l10n` charge (extension installee, interface en francais), la clef absente sort vide — paragraphe vide, donc invisible. Rien a voir avec le mode production.
2. ✅ **Libelle sorti du catalogue** : `` `Version ${displayedVersion}` `` en clair dans [arduinoHomePanel.ts:346](src/arduino/arduinoHomePanel.ts#L346). « Version » s'ecrit de la meme facon en francais et en anglais ; un numero n'est pas une phrase a traduire. Plus aucune dependance a un paquet de traduction pour cette ligne.
3. ℹ️ **Comportement attendu des deux numeros** confirme : F5 (mode developpement) affiche `2026.9.0.17`, vsix installe (mode production) affiche `2026.9.0`. Voir un numero a 3 segments apres installation est correct.
4. ⏳ Entree 5 de la v2026.9.0.15 (traduction de « Version {0} ») devient sans objet.
5. ✅ Compilation, `tslint` et `npm run build:ext` propres.

# v2026.9.0.16 — Lecture fiable du manifeste

1. ✅ **`getExtension(ID)` abandonne** comme source du manifeste : la recherche par identifiant échoue dès que l'extension tourne sous un autre nom d'éditeur, et la ligne de version serait alors vide donc invisible. Le contexte passé à `activate` est la seule source sûre.
2. ✅ `setExtensionMode` remplacé par `setExtensionContext(context)` dans [extensionInfo.ts](src/extensionInfo.ts) : mémorise le mode **et** `context.extension.packageJSON`, avec repli par lecture disque de `package.json` via `context.extensionPath`. `getExtension` ne sert plus que d'ultime recours.
3. ℹ️ Le HTML du panneau d'accueil n'est posé qu'à sa création : un panneau resté ouvert conserve l'ancien rendu. Fermer l'onglet et recharger la fenêtre pour voir la ligne apparaître.
4. ✅ Compilation, `tslint` et `npm run build:ext` propres.

# v2026.9.0.15 — Numéro de version sur la page d'accueil

1. ✅ **Ligne de version en bas de l'accueil** du panneau « VsCode Arduino » (`src/arduino/arduinoHomePanel.ts`) : nouveau paragraphe `.welcome-version`, sous l'astuce, discret (11 px, opacité 0,55).
2. ✅ **Deux numéros selon le mode** : en production, la version publique du manifeste (`2026.9.0`) ; hors production, le numéro interne à 4 segments (`buildNumber`, `2026.9.0.15`). Conforme à la règle « l'utilisateur ne voit jamais le 4e segment ».
3. ✅ Nouveau `src/extensionInfo.ts` : le mode d'exécution n'était mémorisé nulle part. `setExtensionMode(context.extensionMode)` est appelé en tête d'`activate`, `isProductionMode()` et `getExtensionPackageJSON()` servent de point d'accès unique. Sans information de mode, on suppose la production — un doute ne doit rien divulguer d'interne.
4. ✅ Chaîne « Version {0} » passée par `vscode.l10n.t`, langue de base seulement.
5. ✅ Sans objet : le libellé est sorti du catalogue au lot v2026.9.0.17.
6. ✅ Compilation TypeScript propre.

# v2026.9.0.14 — Installation guidée de l'environnement Arduino (machine sans Arduino IDE)

1. ✅ **Cause du « ça ne fonctionne pas sur une machine neuve »** : le téléchargement d'`arduino-cli` existait déjà, mais le CLI seul n'embarque **aucun compilateur**. Sans cœur installé : liste de cartes vide, `Vérifier` en échec, IntelliSense sans chemins d'en-têtes. Rien ne proposait d'installer un cœur.
2. ✅ Nouveau `src/arduino/environmentSetup.ts` : parcours complet en une barre de progression — `arduino-cli` (téléchargé si absent) → `core update-index` → `core install arduino:avr` (avr-gcc + avrdude) → `lib update-index` → extension C/C++. Chaque étape est sautée si déjà satisfaite.
3. ✅ **Détection de l'état réel** (`getEnvironmentStatus`) : le CLI doit *répondre* (`arduino-cli version`), pas seulement exister — un binaire tronqué ou d'architecture étrangère existe sans fonctionner. Cœurs lus par `core list --json`, filtrés sur `installed_version` pour ne jamais compter une simple entrée d'index.
4. ✅ **Repli hors CLI** (`hasCoreOnDisk`) : un cœur se voit au dossier `packages/<éditeur>/hardware/<arch>/<version>/boards.txt`. Sert quand le CLI ne répond pas.
5. ✅ **Une seule notification** au lieu de trois : « environnement Arduino incomplet — Installer / Plus tard / Ne plus proposer » (état dans `globalState`, clé `arduino.environmentSetupPrompt`). Remplace l'ancien prompt qui ne parlait que du CLI. La recommandation C/C++ isolée ne s'affiche plus que si l'environnement est déjà complet — les deux ne se superposent jamais.
6. ✅ Commande `arduino.setupEnvironment` (« Arduino : Installer l'environnement Arduino ») pour relancer le parcours à la main. Enregistrée hors de `registerArduinoCommand` : celui-ci exige un CLI valide, ce que la commande a précisément pour rôle de fournir.
7. ✅ `arduinoActivator` : `promptAndReloadCli` remplacé par `reloadAfterEnvironmentChange()` publique — réinit des réglages + rechargement cartes/bibliothèques après installation d'un CLI ou d'un cœur. Toujours hors du chemin critique d'activation (un `await` sur un clic y ferait annuler l'activation par VS Code).
8. ✅ Après installation d'un cœur, `arduino.rebuildIntelliSenseConfig` est relancé : le `c_cpp_properties.json` généré sans cœur ne pouvait pas contenir de chemins d'en-têtes valides.
9. ✅ Un seul cœur installé d'office (`arduino:avr`), choix assumé : c'est celui des Uno/Nano/Mega. Les autres passent par le gestionnaire de cartes.
10. ⏳ À valider sur une machine réellement vierge (sans Arduino IDE ni arduino-cli) : affichage de la notification et déroulé complet du parcours.
11. ✅ Traductions : manifeste et chaînes `vscode.l10n.t` de `environmentSetup.ts` faites (lot v2026.9.1.18).
12. ✅ Compilation TypeScript et tslint propres. Détection vérifiée à l'exécution sur code compilé (CLI présent → cœurs vus ; CLI absent + disque → repli ; rien → environnement incomplet).

# v2026.9.0.13 — MiniCore ajouté aux URLs de cartes par défaut

1. ✅ **URL MiniCore par défaut** : `https://mcudude.github.io/MiniCore/package_MCUdude_MiniCore_index.json` ajoutée en `default` du réglage `arduino.additionalUrls` dans le manifeste. Les nouvelles installations voient MiniCore sans rien configurer — utile pour l'ATmega328PB de la Joy-IT ARD-One-C (v2026.9.0.12).
2. ✅ **Réglages déjà personnalisés couverts** : un `default` de manifeste est ignoré dès que l'utilisateur a enregistré sa propre liste. `VscodeSettings.additionalUrls` complète donc la valeur lue avec les URLs par défaut manquantes, sans réécrire les réglages de l'utilisateur (constante `defaultAdditionalUrls` dans `src/arduino/vscodeSettings.ts`).
3. ℹ️ Le complément est fait à la lecture : l'URL part au CLI (`--additional-urls`) et alimente le gestionnaire de cartes, mais n'apparaît pas ajoutée de force dans le fichier de réglages. L'utilisateur qui la retire la reverra revenir — comportement voulu pour une URL « par défaut ».
4. ✅ Construction (`npm run build:ext`) propre.

# v2026.9.0.12 — Identification des ports série

1. ✅ **Carte Joy-IT ARD-One-C diagnostiquée.** Échec de téléversement : la carte porte un **ATmega328PB** (`1E 95 16`) et non un ATmega328P (`1E 95 0F`). Cause extérieure à l'extension, message d'avrdude. Solution : MiniCore, carte ATmega328 / variante 328PB / bootloader UNO / 16 MHz externe. Le message « Aucune nouvelle donnée IntelliSense capturée » qui suivait est indépendant et normal (cache de compilation réutilisé).
2. ✅ **Ports non reconnus mieux nommés.** Les cartes à pont USB-série générique portent le VID/PID du fabricant du pont, partagé par des milliers de modèles : `arduino-cli` ne peut rien affirmer et laissait « Unknown ». Nouveau `src/arduino/portIdentification.ts` : échelle de replis à six rangs — nom attribué par l'utilisateur, carte reconnue par le CLI, `product`, `manufacturer`, table VID/PID interne, port sans propriété USB.
3. ✅ **Table des ponts série courants** : CH340/CH341/CH9102 (WCH), CP2102/CP2105/CP2108 (Silicon Labs), FTDI, PL2303 (Prolific), USB natif Espressif et Raspberry Pi.
4. ✅ **Ports de la machine distingués des cartes.** Un port sans aucun identifiant USB (COM1, port de carte mère) s'affiche « Port série » et non plus « Unknown » — il n'était pas distinguable d'une carte non reconnue.
5. ✅ **Commande `arduino.renamePort`** (« Arduino : Renommer un port série ») : nom mémorisé par port dans le réglage global `arduino.portNames`. Saisie vide = retour à la détection automatique. Seul moyen d'obtenir « Joy-IT ARD-One-C — COM5 », aucun outil ne pouvant deviner le modèle.
6. ✅ `ArduinoHomePanel.refreshConnectedBoards()` ajouté : le sélecteur se rafraîchit aussitôt après un renommage, sans attendre la scrutation suivante.
7. ✅ Résolution vérifiée sur les trois ports réels de la machine plus quatre cas de repli : les six rangs sortent le libellé attendu. Construction et `tslint` propres.
8. ℹ️ **La signature de la puce ne peut pas servir à remplir la liste** : la lire impose d'ouvrir le port et de réinitialiser la carte, ce qui couperait un croquis en cours ou un moniteur série ouvert. Elle identifie de plus le microcontrôleur, jamais le modèle de carte.
9. ✅ Traduction : français completé au lot v2026.9.1.18. Aucune autre langue n'est fournie par le projet.

# v2026.9.0.11 — F5 : retour au fonctionnement d'origine

1. ✅ **Extensions réactivées au F5.** `--disable-extensions` retiré des trois configurations de `.vscode/launch.json` : la fenêtre de mise au point recharge les extensions de Frank comme avant la séance de diagnostic.
2. ✅ Configuration de diagnostic `Launch Extension (sans debogueur)` (`noDebug: true`) retirée. `Launch Extension` redevient la première, donc celle lancée par défaut au F5.
3. ✅ `"trace": true` retiré : journal de l'adaptateur de mise au point, posé pour capturer un échec d'attachement qui n'a jamais été démontré.
4. ✅ Reliquats de diagnostic vérifiés absents : `--sync=off`, `--verbose`, `--log=trace`, `--user-data-dir`, `env`/`NODE_OPTIONS`, `runtimeArgs`. `launch.json` revenu à **3 configurations**, JSON validé.
5. ✅ **Seul acquis conservé** : `runtimeExecutable: "${execPath}"` et `stopOnEntry` restés retirés. Le champ faisait relancer VS Code comme un simple programme node, l'hôte démarrait en pause (`STOPPED on first line for debugging`). Kablix, sans ce champ, ne plante pas.
6. ℹ️ **Le plantage 134 se reproduit avec une autre extension que celles de Frank** : la cause est extérieure au code du projet. Recherche mise en pause à sa demande.
7. ℹ️ Modifications système de la séance toutes annulées : `argv.json` (créé puis supprimé, n'existait pas), clé de registre `LocalDumps\Code.exe` (créée puis retirée avec son parent vide).
8. ⏳ À faire par Frank : **réactiver la synchronisation des réglages** (palette → « Synchronisation des paramètres : activer »), coupée par lui pour une contre-épreuve.

# v2026.9.0.10 — Plantage 134 : trois hypothèses infirmées, corrections conservées ; préparation de la publication

1. ℹ️ **Le plantage 134 n'est toujours pas expliqué.** Trois hypothèses successives ont été formulées puis **infirmées par contre-épreuve**. Aucune correction du jour ne le traite. À dire tel quel : ne pas créditer ces changements du correctif.
2. ❌ **Hypothèse « ressources non libérées à l'arrêt » (v2026.8.0.8) : fausse.** L'hôte meurt 1,2 s après *son propre* démarrage, pas à la fermeture du précédent.
3. ❌ **Hypothèse « corps de `activate()` » : fausse.** Les fenêtres mortes n'ont **aucun dossier `exthost/`** et s'arrêtent toutes à la même ligne (manifeste de `idleberg.nsis`). L'hôte meurt pendant *son démarrage*, avant d'ouvrir son journal, donc avant que le moindre code d'extension soit chargé. Bissection menée sur 44 lancements : elle n'a jamais rien testé du code d'`activate()`.
4. ❌ **Hypothèse « `activationEvents` » : fausse.** Contre-épreuve décisive exigée par Frank : code d'origine restauré, **10 lancements, 0 plantage**. Au passage, `workspaceContains:**/*.ino` **se déclenche bel et bien** en F5 — VS Code applique le motif au dossier de développement lui-même, qui contient des `.ino` de test. L'affirmation inverse, tenue plus tôt dans la journée, était fausse.
5. ℹ️ **Piste non tranchée — le rythme des lancements.** Sur les 152 lancements journalisés du jour : **83 % de plantages** quand le lancement suit le précédent de 19 à 25 s (10 sur 12), contre **6 %** pour tout autre écart (8 sur 140). Échantillon trop mince (12 cas) et non reproduit : le test de confirmation a échoué à viser la bande (écarts réels de 29 à 39 s, la mesure portant sur les *sorties* d'hôte et non sur les F5). À reprendre avec un script qui contrôle le rythme.
6. ℹ️ **Fait solide, invariant sur toutes les sessions** : dans une fenêtre morte l'hôte meurt pendant son démarrage, à 1,20–1,25 s, avec une régularité de métronome, sans jamais créer `exthost/`. Les fenêtres saines atteignent leur `exthost.log` à 1,80–1,93 s.
7. ℹ️ Le défaut ne s'est plus manifesté après 16:23:47, sur ~80 lancements et près de deux heures, toutes configurations confondues. Il ne touche que le F5 de développement, jamais les utilisateurs.
8. ✅ **Corrections conservées, sur leur seul mérite** : libération des ressources à la désactivation (serveur HTTP local, minuteur du panneau d'accueil, minuteurs différés, `deactivate()` en `try/catch` isolés).
9. ✅ **Vrai trou bouché** : `debuggerManager.ts` chargeait `usb-detection` **sans garde-fou ABI** alors que `onDebug` est un événement d'activation. Nouveau `src/common/usbDetectionLoader.ts` — chargeur unique, garde-fou ABI, cache ; les deux appelants y passent.
10. ✅ Dépôt nettoyé : 64 artefacts de construction (`test/resources/blink/.build/`) sortis du suivi git, fichiers **conservés sur disque**, dossier ajouté à `.gitignore`.
11. ✅ Version publique passée en **2026.9.0** (calver : mois de septembre, incrément reparti à 0), interne **2026.9.0.10**.
12. ✅ README et CHANGELOG mis à jour pour la publication.
13. ⏳ **À trancher par Frank** : reprendre la piste du rythme avec un script de reproduction automatisée, ou classer le défaut (il ne gêne que la mise au point).
14. ⏳ Branche `diag/plantage-134-sonde` conservée, **à ne pas fusionner** : elle ne contient que l'instrumentation de bissection.

# v2026.8.0.9 — Plantage 134 : un délai fixe mesuré, le code de l'extension est hors de cause

1. ℹ️ **Correction du diagnostic v2026.8.0.8.** « Le 134 tombe à la fermeture d'un hôte » était faux. La coïncidence avec la fermeture de la fenêtre précédente venait simplement de l'enchaînement rapide des F5.
2. ✅ Mesure sur les 18 fenêtres de la session 15:16:47, entre `Started local extension host` et soit la 1re ligne de `exthost.log`, soit la mort : **11 vivantes à 1,80–1,93 s**, **7 mortes à 1,20–1,25 s**. Sept plantages dans 50 ms d'écart.
3. ✅ Conclusion : un **délai d'attente qui expire**, pas une pénurie de ressources ni un aléa. L'hôte est abattu **avant d'ouvrir son propre `exthost.log`**, donc avant tout code d'extension, `activate()` compris — d'où l'absence systématique du dossier `exthost/` chez les fenêtres mortes.
4. ℹ️ **Le code de l'extension est hors de cause.** Toutes les hypothèses qui le visaient tombent : `execSync` (v2026.8.0.x), ABI de `usb-detection`, ressources non libérées (v2026.8.0.8). Les correctifs de la .8 restent justes en soi et sont conservés, mais ils ne traitent pas le plantage.
5. ℹ️ La v2026.8.0.7 concluait « cause : mémoire ». Écarté : une pénurie ne produit pas sept morts à 50 ms d'écart.
6. ✅ Suspect restant : l'**attachement du débogueur** — seul mécanisme imposant un délai fixe à cet instant, et cohérent avec le seul gain déjà obtenu (retrait de `runtimeExecutable`).
7. ✅ Configuration **« Launch Extension (sans debogueur) »** ajoutée (`noDebug: true`) et `"trace": true` posé sur la configuration normale pour capturer le journal js-debug.
8. ⏳ **À faire par Frank — test discriminant** : lancer « Launch Extension (sans debogueur) » une dizaine de fois d'affilée. Aucun plantage → l'attachement du débogueur est la cause. Plantages identiques → chercher dans l'initialisation de l'hôte (verrou `workspaceStorage`, chargement des ~40 extensions installées).
9. ℹ️ `--disable-extensions`, ajouté en v2026.8.0.7, ne figure plus dans `launch.json` ; les journaux montrent de toute façon cortex-debug et consorts toujours chargés.

# v2026.8.0.8 — Plantage 134 : cause trouvée, ressources non libérées à l'arrêt

1. ✅ Corrélation établie sur cinq sessions de `main.log` : le code 134 tombe **à la fermeture** d'un hôte d'extensions, jamais pendant son fonctionnement. Les fermetures propres sortent en `code: 0`. Exemple net (session 15:50:52) : l'hôte 24072 sort en 0 et l'hôte 30524, démarré 1,2 s plus tôt, sort en 134 **à la même milliseconde**.
2. ℹ️ **Correction des diagnostics précédents.** La v2026.8.0.7 concluait « cause : mémoire, l'hôte s'avorte faute de tas ». Faux : `abort()` sans le moindre vidage mémoire n'est pas une pénurie, c'est VS Code qui abat un hôte qui refuse de se terminer. Les ~1,2 s observées sont le délai d'arrêt accordé, pas un délai de démarrage.
3. ✅ Trois ressources empêchaient la boucle d'événements de se vider : le serveur HTTP local (`localWebServer.ts`) **jamais fermé**, le `setInterval` de 5 s du panneau d'accueil, et les quatre `setTimeout` de démarrage différé de `extension.ts` (200 ms, 5 s, 8 s, 20 s). `deactivate()` n'appelait que `stopListening()`.
4. ✅ `LocalWebServer.stop()` ajouté : `closeAllConnections()` puis `close()`. Sans la coupure des sockets maintenues ouvertes par les vues, `close()` attend indéfiniment.
5. ✅ `ArduinoContentProvider.dispose()` ajouté : ferme le serveur, élimine l'émetteur d'événements.
6. ✅ `ArduinoHomePanel.disposeCurrent()` ajouté : élimine le panneau resté ouvert, donc son minuteur.
7. ✅ `extension.ts` : le fournisseur de contenu est remonté au niveau module (il était local à `activate()`, donc hors de portée de `deactivate()`), les minuteurs différés sont enregistrés et annulables, et `deactivate()` libère tout avec chaque étape isolée en `try/catch`.
8. ✅ Trou réel bouché : `debuggerManager.ts` appelait `require("usb-detection")` **sans le garde-fou ABI** ajouté en v2026.8.0.7 dans `usbDetector.ts`. Or `activationEvents` contient `onDebug`, donc ce chemin s'exécute. Nouveau module `src/common/usbDetectionLoader.ts` : chargeur unique, garde-fou ABI, cache ; les deux appelants y passent désormais.
9. ✅ `startListening()` était appelé sans `.catch()` dans un `setTimeout` — un rejet non géré. Corrigé.
10. ✅ Construction et `tslint` propres.
11. ⏳ À valider par Frank : plusieurs F5 d'affilée, en fermant chaque fenêtre de test, sans plantage.

# v2026.8.0.7 — F5 : `--disable-extensions` enfin appliqué

1. ✅ Journaux frais capturés sur deux plantages consécutifs (14:03:58 et 14:05:07) : signature identique aux précédents — 60 lignes de `renderer.log`, aucun `exthost.log`, `crashed with code 134`.
2. ✅ L'hôte d'extensions meurt à **1,2 s** du démarrage, **avant d'avoir écrit une seule ligne**. Chez une fenêtre qui survit, la ligne suivante est toujours le `[DEP0040] punycode` émis par l'hôte lui-même ; chez une fenêtre qui plante, elle n'arrive jamais.
3. ✅ Cause : mémoire. L'hôte réserve son tas d'un coup pour charger les ~40 extensions ; s'il n'obtient pas la place il s'avorte lui-même (134 = SIGABRT, pas un processus tué de l'extérieur). Relevé au moment des plantages : 4,2 Go libres sur 15,9, VS Code seul à 5,3 Go sur 30 processus. Cela explique l'intermittence que rien d'autre n'expliquait — même configuration, 5 plantages contre 4 réussites le matin, 2 contre 1 l'après-midi.
4. ✅ Correction : `--disable-extensions` placé dans `args`, où VS Code le **reconnaît** et le transmet, sur les trois configurations de `.vscode/launch.json`.
5. ✅ `runtimeArgs` et `--user-data-dir` retirés : ni l'un ni l'autre n'était appliqué. Preuve : la fenêtre plantée de 14:03 chargeait toujours cortex-debug, docsmsft, twxs.cmake, pythonsnippets3 et nsis, et écrivait dans le profil principal.
6. ℹ️ **Correction des diagnostics précédents.** La v2026.8.0.6 affirmait que `runtimeArgs` réglait le problème : c'est faux, il est ignoré lui aussi. Les v2026.8.0.2 (« mutex coincé ») et v2026.8.0.4 (« profil trop lent à recréer ») étaient fausses également. Seul le constat du plantage lui-même tenait.
7. ℹ️ Piste du doublon **abandonnée** : `extensions.json` (le registre que VS Code lit réellement) liste 91 extensions, aucune Arduino. Les deux dossiers `electropol-fr.arduino-vscode-ide-2026.7.5` et `electropol-fr.vscode-arduino-ide-2026.4.1` sont des résidus de désinstallation sans `package.json` : VS Code ne les voit pas. Non supprimés.
8. ⏳ À valider par Frank : plusieurs F5 d'affilée, mémoire basse, sans plantage.

# v2026.8.0.6 — F5 : la vraie cause, l'hôte d'extensions qui plante

1. ✅ Le correctif de la v2026.8.0.4 n'a rien changé : la fenêtre continuait à s'ouvrir puis à se refermer.
2. ✅ Preuve dans les journaux : les fenêtres de débogage écrivaient dans le profil **principal** `%APPDATA%\Code\logs` et chargeaient les ~40 extensions installées (Copilot, Pylance, cortex-debug, Vue, .NET…). Le profil isolé n'était jamais utilisé — sa dernière session de journal datait d'un test, pas d'un F5.
3. ❌ **Faux** (voir v2026.8.0.7) — `runtimeArgs` est ignoré lui aussi. Affirmait : cause réelle = `--user-data-dir` placé dans `args` est **jeté en silence**. Pour le type `extensionHost`, VS Code filtre `args` et ne garde que les arguments qu'il reconnaît. Le profil isolé des v2026.8.0.2 et .4 n'a donc jamais été appliqué.
4. ✅ Conséquence : la fenêtre repartait sur le profil principal, empilait toutes les extensions, et l'hôte d'extensions tombait **une seconde après le démarrage** — `crashed with code 134` (SIGABRT), 8 fois dans le journal du jour. Le renderer démarrait, mais aucun `exthost.log` n'était créé.
5. ❌ **Faux** (voir v2026.8.0.7) — correctif jamais appliqué. Affirmait : `--user-data-dir` et `--disable-extensions` déplacés dans `runtimeArgs`, qui est transmis tel quel à l'exécutable, sur les trois configurations de `.vscode/launch.json`.
6. ✅ Vérifié que `--disable-extensions` ne casse rien : aucun `extensionDependencies` au manifeste, `ms-vscode.cpptools` n'est qu'une recommandation depuis la v2026.8.0.
7. ❌ **Non probant** (voir v2026.8.0.7) — testé : fenêtre ouverte, toujours vivante 28 s plus tard, journal créé dans le profil isolé, **0 plantage** — contre une mort en ~1 s auparavant.
8. ℹ️ Les diagnostics des v2026.8.0.2 (« mutex coincé ») et v2026.8.0.4 (« profil trop lent à recréer ») étaient tous deux faux. Le profil hors dépôt de la .4 reste utile, mais il ne servait à rien tant que l'argument était ignoré.

# v2026.8.0.5 — Arduino CLI mis a jour en 1.5.1

1. ✅ Verification : le binaire embarque dans `arduino-cli/` etait en **1.4.1**, la derniere version publiee par Arduino est la **1.5.1** (5 juin 2026).
2. ✅ Aucun changement de code necessaire : `src/arduino/cliDownloader.ts` n'ecrit aucun numero en dur, il interroge l'API GitHub « derniere version » a chaque fois. Le retard venait seulement du fichier livre avec le projet.
3. ✅ Ancien binaire 1.4.1 conserve dans `A Examiner/arduino-cli-1.4.1/` (executable + VERSION + licence), rien d'efface.
4. ✅ Binaire 1.5.1 installe dans `arduino-cli/`, fichier `VERSION` mis a jour.
5. ✅ Nouveautes recuperees : le croquis ne se recompile plus quand rien n'a bouge (et le defaut inverse, « croquis cru a jour alors qu'il ne l'est pas », corrige en 1.5.1) ; les bibliotheques listees dans un profil mais non utilisees ne sont plus compilees ; une plateforme peut declarer ses bibliotheques requises ; messages parasites d'installation supprimes.
6. ✅ Aucune rupture pour l'extension : les deux commandes dont la sortie est relue (`board list --format json` et `config dump --json`) rendent exactement la meme structure qu'avant.
7. ✅ Verifie : construction (`npm run build:ext`) OK, **47 tests passent**, compilation reelle d'un croquis Blink pour Arduino UNO reussie avec le nouveau binaire.

# v2026.8.0.4 — F5 : le profil de débogage sort du projet

1. ✅ Symptôme revenu : la fenêtre « Extension Development Host » s'ouvrait puis se refermait aussitôt.
2. ✅ Vraie cause (le diagnostic « mutex coincé » de la v2026.8.0.2 était faux) : le dossier de profil `.vscode-test-profile` avait disparu. Quand il manque, VS Code doit le reconstruire de zéro — **environ 40 secondes**. Le débogueur attend la fenêtre bien moins longtemps, conclut à un échec, et ferme tout.
3. ✅ Mesuré : lancement avec profil existant → fenêtre en quelques secondes. Lancement avec profil absent → première fenêtre à ~40 s (journal détaillé capturé, aucune erreur dedans, juste la lenteur).
4. ✅ Piège de fond : le profil était **dans** le projet et listé au `.gitignore`. Chaque `git clean`, changement de machine ou nettoyage de disque l'effaçait — et le F5 suivant échouait à nouveau. Le remède de la v2026.8.0.2 s'auto-détruisait.
5. ✅ Correction : les trois configurations de `.vscode/launch.json` pointent désormais vers `${env:LOCALAPPDATA}/Arduino-VsCode-IDE-debug-profile`, hors du dépôt. Plus aucun nettoyage du projet ne peut l'effacer.
6. ✅ `.gitignore` : ligne `.vscode-test-profile` retirée, l'ancien dossier n'existe plus dans le projet.
7. ✅ Profil pré-créé sur la machine : le premier F5 de la journée démarre déjà vite.
8. ℹ️ Rappel : ce profil démarre sans les extensions ni les réglages de l'instance principale — c'est l'environnement propre voulu pour mettre au point une extension.

# v2026.8.0.3 — Panneau de sortie : messages entre crochets colorises

1. ✅ Demande : coloriser `[Démarrage]`, `[Terminé]`, `[Avertissement]`, `[Erreur]` selon leur sens, dans toutes les langues, avec des couleurs qui suivent le thème clair ou foncé.
2. ✅ Défaut trouvé : `syntaxes/arduino.output.tmLanguage` existait déjà et était bien déclaré dans `package.json`, mais **ne s'appliquait jamais** — `createOutputChannel("Arduino")` ne rattachait le panneau à aucun langage. Second argument `"arduino-output"` ajouté : la coloration s'active enfin.
3. ✅ Deuxième défaut : l'ancienne grammaire reconnaissait les mots traduits **en dur** (`Erreur|Fehler|エラー`…). Toute langue non prévue perdait sa couleur.
4. ✅ Correction : `src/common/outputChannel.ts` ajoute en fin de ligne un caractère **invisible** propre à chaque catégorie (`U+200B` démarrage, `U+200C` terminé, `U+200D` avertissement, `U+2060` erreur). La grammaire reconnaît ce repère, plus le mot — donc n'importe quelle langue, y compris celles ajoutées plus tard.
5. ✅ Couleurs (jetons du thème, donc adaptées clair/foncé automatiquement) : `[Démarrage]` et `[Terminé]` → `token.info-token` (bleu), `[Avertissement]` → `token.warn-token` (jaune-orange), `[Erreur]` → `token.error-token` (rouge).
6. ✅ Le texte du message derrière le crochet reste en couleur normale — l'ancienne grammaire le peignait en `string` (orange), ce qui saturait le panneau.
7. ✅ Règle de repli conservée : une ligne `[Quelque chose]` sans repère (sortie d'un outil externe) garde le bleu d'information.
8. ✅ Transtypage sur `createOutputChannel` : les typages `@types/vscode` du projet sont figés en 1.56 et ignorent cette surcharge, disponible depuis la 1.57. Les monter exigerait aussi de monter TypeScript (3.9 aujourd'hui, incapable de lire les typages récents) — hors périmètre, donc contourné localement avec un commentaire explicatif.
9. ✅ Vérifié : `tsc --noEmit` sans erreur, `npm run lint` propre, `npm run build:ext` OK, simulation des expressions sur 9 lignes types (fr, en, de, ja, sans repère) toutes correctement classées.
10. ⏳ À vérifier sur une instance VS Code réelle : rendu des couleurs sur un thème clair et un thème foncé, après un Vérifier et un Téléverser.
# v2026.8.0.2 — F5 : la fenêtre de débogage ne se referme plus toute seule

1. ✅ Symptôme : à chaque F5, la fenêtre « Extension Development Host » s'ouvrait puis disparaissait aussitôt.
2. ✅ Cause (hors code de l'extension) : VS Code pose un jeton unique (« mutex ») pour signaler qu'une instance tourne. Ce jeton restait coincé (`Error: Error mutex already exists` dans le journal, plus de 40 processus `Code` résiduels). La nouvelle fenêtre était alors renvoyée vers l'instance existante et fermée immédiatement.
3. ✅ Vérifié : une fenêtre lancée **sans** `--extensionDevelopmentPath` mourait pareil — l'extension était hors de cause. Avec un profil isolé (`--user-data-dir`), la fenêtre survit.
4. ✅ `.vscode/launch.json` : `--user-data-dir=${workspaceRoot}/.vscode-test-profile` ajouté aux trois configurations (Launch Extension, Launch Tests, Launch Extension in Development). Le débogage utilise désormais son propre profil, séparé de l'instance de travail.
5. ✅ `.gitignore` : `.vscode-test-profile` ajouté. Le paquet publié n'est pas concerné, `.vscode/**` étant déjà exclu par `.vscodeignore`.
6. ✅ Testé en conditions réelles : la fenêtre de développement reste ouverte. Suite de tests **47 passing**.
7. ℹ️ Effet de bord voulu : ce profil démarre vierge (pas les extensions ni les réglages de l'instance principale) — c'est l'environnement propre recommandé pour mettre au point une extension.

# v2026.8.0.1 — Panneau de sortie : plus d'ouverture pendant l'analyse IntelliSense

1. ✅ Cause : `src/arduino/arduino.ts` appelait `arduinoChannel.show()` pour **tous** les modes de construction, y compris `BuildMode.Analyze` — la compilation de fond qui sert uniquement à générer la configuration IntelliSense. Le panneau « Arduino » s'ouvrait donc tout seul à chaque analyse (ouverture de croquis, changement de carte, enregistrement).
2. ✅ `show()` désormais conditionné à `buildMode !== BuildMode.Analyze` : seules les vraies compilations (Vérifier, Téléverser, Téléverser via programmateur) affichent le panneau.
3. ✅ `clearOutputOnBuild` (effacement du panneau) déplacé dans le même test : une analyse de fond n'efface plus le journal de la compilation précédente.
4. ✅ Les messages de l'analyse continuent d'être écrits dans le panneau — ils sont simplement consultables sans être imposés.
5. ✅ Vérification des types (`tsc --noEmit`) : aucune erreur.

# v2026.8.0 — `ms-vscode.cpptools` : dépendance dure → recommandation

1. ✅ Cause : `extensionDependencies: ["ms-vscode.cpptools"]` forçait l'installation de C/C++ alors que l'extension n'appelle **aucune** de ses API — le seul lien est le fichier `.vscode/c_cpp_properties.json` généré par `src/arduino/intellisense.ts`, que cpptools lit pour l'IntelliSense.
2. ✅ Blocage Open VSX : `ms-vscode.cpptools` n'y est pas publié (licence Microsoft, non redistribuable) → sur VSCodium/Gitpod l'installation échouait avec « dépendance introuvable », rendant la publication Open VSX inutilisable.
3. ✅ `package.json` : bloc `extensionDependencies` supprimé. Compilation, téléversement, moniteur série, gestionnaires de cartes/bibliothèques : aucun impact (aucun appel à cpptools dans `src/`).
4. ✅ Coloration syntaxique préservée : elle vient de `syntaxes/arduino.tmLanguage` + la grammaire `cpp` native de VS Code, pas de cpptools.
5. ✅ `src/arduino/extensionRecommendation.ts` : logique factorisée (`shouldRecommend` + `promptRecommendation`) et nouvelle `recommendCppTools()` — notification douce proposant d'installer C/C++, affichée **uniquement** si cpptools est absent **et** que la génération IntelliSense est active (`isCompilerParserEnabled()`).
6. ✅ Même cadence que Kablix : premier lancement + après chaque mise à jour, état dans `globalState` (`arduino.cppToolsRecommendation`), boutons « Installer C/C++ » / « Plus tard » / « Ne plus proposer ». Repli sur la recherche du Marketplace si l'installation automatique échoue (cas Open VSX).
7. ✅ Appel non bloquant dans `extension.ts` à 20 s (après Kablix à 8 s) pour ne jamais empiler deux notifications.
8. ✅ `gulpfile.js` : suppression du hack qui vidait puis restaurait `extensionDependencies` autour de `npm test` (et de l'import `fs` devenu inutile) — devenu sans objet.
9. ✅ Traductions FR ajoutées à `l10n/bundle.l10n.fr.json` (3 chaînes).
10. ✅ README : nouvelle section « C/C++ extension (optional) » sous *Prerequisites*, mentionnant clangd comme solution de repli sur les éditeurs sans Marketplace Microsoft.
11. ✅ Build + lint OK, suite de tests **47 passing** — dont la suite exécutée pour la première fois sans le contournement du gulpfile.
12. ℹ️ `shouldRecommendKablix` conservé comme alias de `shouldRecommend` (compatibilité des tests existants).

# v2026.7.5 — Recommandation de l'extension Kablix

1. ✅ `src/arduino/extensionRecommendation.ts` : notification recommandant `electropol-fr.kablix` (simulateur Arduino et Pico pi, C/C++ et MicroPython).
2. ✅ Déclenchement au **premier lancement** et **après chaque mise à jour** : la version de l'extension du dernier affichage est mémorisée dans `globalState` (`arduino.kablixRecommendation`) ; un numéro de version différent rejoue la proposition.
3. ✅ Pas de notification si Kablix est déjà installée. Boutons : « Installer Kablix » (installe via `workbench.extensions.installExtension`), « Plus tard », « Ne plus proposer » (silence définitif).
4. ✅ Marquage « affiché » **avant** l'attente de la réponse : fermer la notification sans répondre ne la fait pas revenir à l'activation suivante.
5. ✅ Appel non bloquant dans `extension.ts` (`setTimeout` 8 s, après le contrôle de mise à jour du CLI) — aucun impact sur le chemin critique d'activation.
6. ✅ Repli si l'installation automatique échoue : avertissement + ouverture du Marketplace filtré sur `@id:electropol-fr.kablix`.
7. ✅ Traductions FR ajoutées à `l10n/bundle.l10n.fr.json` (texte exact demandé, avec guillemets français).
8. ✅ 8 assertions vérifiées sur `shouldRecommendKablix` (premier lancement, mise à jour, même version, déjà installée, refus définitif, version inconnue) + `test/extensionRecommendation.test.ts` ajouté à la suite.

# v2026.7.4 — Traduction française du Marketplace + fuites de ressources

1. ✅ `package.nls.fr.json` créé : 48 clés traduites (titres de commandes, noms de vues, descriptions des réglages). Parité vérifiée par script — aucune clé manquante ni en trop, toutes les clés `%…%` de `package.json` résolues.
2. ✅ Terminologie alignée sur Arduino IDE 2 en français : « Vérifier », « Téléverser », « Croquis », « Gestionnaire de bibliothèques », « programmateur ».
3. ✅ `deviceContext.dispose()` : `_sketchStatusBar` désormais libéré (l'instance est déjà dans `context.subscriptions`, donc réellement appelé).
4. ✅ `completionProvider` : ajout d'un `dispose()` libérant son `FileSystemWatcher`, **et** enregistrement de l'instance dans `context.subscriptions` — le disposable de `registerCompletionItemProvider` ne libère que l'enregistrement, pas l'instance, donc le watcher fuyait à chaque désactivation.
5. ℹ️ `arduino.view.container.title` reste « Arduino » en français (nom propre) ; 4 clés définies mais non référencées dans `package.json` (`view.launcher`, `view.boardManager`, `view.libraryManager`, `view.examples`) — préexistant, hors périmètre.
6. ⬜ Non vérifié : rendu réel des chaînes traduites dans une instance VS Code configurée en français.

# v2026.7.3 — Détection de l'arduino-cli embarqué dans Arduino IDE 2

1. ✅ Cause : Arduino IDE 2 embarque son propre `arduino-cli` dans ses ressources internes (`resources/app/lib/backend/resources`) **sans l'exposer au PATH**. Les 3 étapes de résolution échouaient toutes (réglage `arduino.path` non défini, `where arduino-cli` négatif, dossier `arduino-cli/` exclu du VSIX) → prompt de téléchargement affiché alors qu'un CLI valide était installé.
2. ✅ `win32.ts` : repli sur `%ProgramFiles%`, `%ProgramFiles(x86)%` et `%LOCALAPPDATA%\Programs` + `Arduino IDE\resources\app\lib\backend\resources`.
3. ✅ `darwin.ts` : repli sur `/Applications` et `~/Applications` + `Arduino IDE.app/Contents/Resources/app/lib/backend/resources`.
4. ✅ `linux.ts` : repli sur `/opt`, `/usr/local/share`, `/usr/share`, `~/.local/share`, `~` (dossiers `arduino-ide` / `Arduino IDE`).
5. ✅ Le repli ne s'active que si le PATH n'a rien donné : aucun changement de comportement pour un CLI déjà dans le PATH.
6. ✅ Effet de bord bénéfique : `applyCliConfigDirectories()` interroge ce CLI et récupère les dossiers réels de l'IDE 2 (`arduino-cli.yaml`) → cartes et sketchbook partagés avec l'IDE, sans duplication.
7. ✅ Vérifié à l'exécution sous Windows (vrai code compilé) : `resolveArduinoPath()` → `C:\Program Files\Arduino IDE\resources\app\lib\backend\resources`, `usableCli` = true.
8. ⏳ macOS et Linux non testés sur machine réelle (chemins déduits du packaging Electron).
9. ⏳ AppImage Linux non couvert : ressources montées dans un dossier temporaire imprévisible → `arduino.path` reste nécessaire pour ce format.

# v2026.7.1 — Régression 2026.7.0 : plus aucune carte ni bibliothèque

1. ✅ Cause : sans `arduino-cli` présent, le prompt de téléchargement était `await` dans le chemin critique d'activation → VS Code annulait l'activation (« Canceled ») → `boardManager` jamais créé → tous les handlers du webview en échec (cartes, bibliothèques, exemples, config vides).
2. ✅ `arduinoActivator` : le prompt de téléchargement du CLI passe **hors du chemin critique** (non bloquant). Les cartes/bibliothèques déjà installées se chargent depuis les fichiers d'index sans CLI. Après téléchargement, réinit des réglages + rechargement cartes/bibliothèques.
3. ✅ `arduinoSettings.usableCli` : détection d'un `arduino-cli` réellement invocable (le binaire existe), au lieu de se fier à `arduinoPath` (qui peut désigner un IDE Arduino 1.x sans CLI).
4. ✅ `tryResolveArduinoPath` : un `arduino-cli` téléchargé par l'extension prime sur un chemin Arduino résolu qui ne fournit pas de CLI.

# v2026.7.0 — Audit complet : 25 bugs corrigés + réduction du VSIX

## Bugs critiques
1. ✅ `libraryManager`/`arduinoSettings` : les bibliothèques installées n'étaient pas détectées — l'extension lisait le sketchbook depuis le registre Windows (`H:\OneDrive\Documents\Arduino`) au lieu de la config réelle du CLI (`arduino-cli config dump` → `directories.user` = `h:\Nuage\Documents\Arduino`). Idem pour `directories.data` (packages). **Bug n°1 du todo résolu.**
2. ✅ `util.ts cp()` : condition inversée — la copie de fichier ne copiait jamais (et pouvait tronquer un fichier copié sur lui-même). « Ouvrir un exemple » mono-fichier créait un dossier vide.
3. ✅ `arduino.ts setPref()` : commande CLI invalide (`--build-property` en flag racine) — les URLs additionnelles (ESP32, STM32…) n'étaient jamais transmises au CLI → plateformes tierces invisibles. Remplacé par `--additional-urls` passé à `core install` / `update-index`.
4. ✅ `arduinoActivator` : une activation échouée (réseau coupé…) restait en cache pour toute la session — toutes les commandes mortes jusqu'au reload. Le cache est maintenant purgé pour permettre un nouvel essai.

## Bugs majeurs
5. ✅ « Refresh index » n'exécutait rien (`core/lib install dummy` au lieu de `update-index`) — nouvelles libs/versions invisibles à jamais.
6. ✅ Exit code 1 du CLI traité comme succès : tout échec d'installation (réseau, nom introuvable) affichait « Installed » — l'erreur remonte maintenant au webview (HTTP 500).
7. ✅ `configurationProvider` : `output: "."` dans arduino.yaml + F5 supprimait récursivement **tout le workspace** — garde-fou ajouté (le dossier de sortie doit être un sous-dossier strict).
8. ✅ `debuggerManager` : chemin OpenOCD non quoté — debug impossible si nom d'utilisateur Windows avec espace.
9. ✅ `boardManager` : fuite de listeners à chaque ouverture du Board Manager (analyses IntelliSense et rechargements en cascade).
10. ✅ `arduino.ts includeLibrary()` : glob avec backslashes Windows — « Include Library » n'insérait aucun `#include`.
11. ✅ Flags de compilation (`--library`, `--build-property`) passés à `arduino-cli upload` → « Upload using CLI » échouait si customLibraryPath défini.
12. ✅ `libraryManager` : index JSON corrompu ou `library.properties` sans `name` → vue bloquée sur « Loading... » pour toujours (+ réponse HTTP 500 systématique dans `arduinoContentProvider`).
13. ✅ `extension.ts` : activation au démarrage sans `.catch` → échec silencieux, extension morte sans message.
14. ✅ `extension.ts selectSketch` : `replace("\\", "/")` ne convertissait que le premier backslash → exclusions de recherche inopérantes.
15. ✅ Ouverture d'un `.pde` : double renommage (2 listeners) → exception ENOENT + fermeture d'éditeur intempestive.

## Bugs mineurs
16. ✅ `win32.ts` : `where arduino-cli` multi-résultats (choco + winget) → chemin poubelle multi-lignes.
17. ✅ `configurationProvider` : `indexOf > 0` ratait `${file}` en début de commande gdb + replace non global.
18. ✅ `usbDetector` : promesses flottantes sans `.catch` (update index, install board) → unhandled rejections.
19. ✅ `extension.ts commandExecution` : erreurs avalées sans notification — l'utilisateur voyait des commandes « qui ne font rien ».
20. ✅ `cliDownloader` : coupure réseau pendant le téléchargement du CLI → notification de progression bloquée à l'infini.
21. ✅ `boardManager updatePackageIndex` : écriture de config non attendue (race avec relecture immédiate).
22. ✅ `programmer.ts` : regex de split `[\r|\r\n|\n]` splittait aussi sur `|`.
23. ✅ `arduino.ts installBoard` : nettoyage pré-install sur un chemin qui n'existe jamais — supprimé (le CLI gère le remplacement).
24. ✅ `arduinoHomePanel` : traductions injectées dans du JS entre quotes simples (cassait si apostrophe) + variables inutilisées nettoyées.
25. ✅ README : lien image `<images/Doc-Page 1.png>` mal réécrit par vsce → **image cassée sur le Marketplace** ; remplacé par `%20`.

## Réduction du VSIX (.vscodeignore)
1. ✅ Bug corrigé : `images/examples/**` était exclu alors que l'arbre d'exemples l'utilise à l'exécution (icônes manquantes en prod)
2. ✅ Exclus en plus : `todo.md` (était publié !), `images/Doc-Page 1.png` (243 Ko, servie par GitHub via le README réécrit), prebuilds serialport Android (228 Ko), sources C++ de serialport/usb-detection (~110 Ko), polices .eot/.ttf des webviews (64 Ko), libs uuid navigateur
3. ✅ ~650 Ko de moins dans le VSIX décompressé (~10 %)

## Fichiers supprimables du repo (RIEN n'a été supprimé)
- `images/serialMonitor - Copie.svg`, `images/serialTracer-V1.svg`, `images/upload-v1.svg`, `images/verify-V1.svg` (anciennes versions d'icônes, non référencées)
- `images/ArduinoCommunityLogo_Complet.svg`, `images/ArduinoCommunityLogo_Couleur.svg` (non référencées ; seule `_Gris.svg` est utilisée)
- `arduino.log`, `debug.log` (journaux d'exécution)
- `arduino-vscode-ide-2026.06.1.vsix` (artefact régénérable)
- `azure-pipelines.yml`, `build/` (pipeline Azure DevOps de Microsoft ; la CI est sur GitHub Actions et ne les référence pas)
- `.ackrc` (config de l'outil `ack`, obsolète)
- `NEWS.md` (annonces historiques Microsoft)
- `.vscode-test/` (cache de tests, retéléchargé automatiquement)
- ⚠️ NON supprimables : `typings/` (déclare `vscode.l10n` pour la compilation), `tslint.json` (utilisé par `npm run lint`), `misc/` (mappings usb/débogueur utilisés à l'exécution), `snippets/sample.ino` (utilisé par « nouveau projet »)

# v2026.06.1
1. ✅ les mots de code tels que HIGH, pinMode ou encore millis sont soulignés en rouge
2. ✅ Réouverture de l'onglet VsCode Arduino : suivait le mauvais groupe d'éditeurs / largeur minimale
