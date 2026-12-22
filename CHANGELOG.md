# Change Log

All notable changes to this project will be documented in this file.

## Version 2026.12.1

- Date de publication : prochaine publication

### Nouveauté

- **Réglage *Thème automatique* (`arduino.autoApplyTheme`)**, coché par défaut : décoché, l'ouverture d'un croquis `.ino` ou d'un projet Arduino ne change plus le thème de VS Code. Aussi dans la page Paramètres, partie Interface

## Version 2026.12.0

- Date de publication : 18 décembre 2026

### Nouveauté

- **Les croquis `.pde` (Arduino d'avant 1.0) sont traités comme les `.ino`.** Coloration syntaxique Arduino, boutons *Vérifier*, *Téléverser*, moniteur et traceur série dans la barre de l'éditeur, activation de l'extension à l'ouverture d'un dossier qui en contient, détection du croquis principal et IntelliSense (clangd compris). Pour passer un ancien croquis au format actuel, clic droit sur le fichier (explorateur ou onglet) → *Arduino : Renommer le croquis en .ino* ; `arduino.yaml` suit le nouveau nom
- **Bouton *Signaler un problème* en tête de la page Paramètres** (aussi dans la palette : *Arduino : Signaler un problème*). On décrit le problème ; partent avec la description les journaux de VS Code de la session en cours et de la précédente (sortie Arduino comprise) et, si la case est cochée, les fichiers sources du croquis et `.vscode/arduino.yaml`. Tout est anonymisé avant l'envoi : noms d'utilisateur et d'ordinateur, noms de dossiers, noms donnés aux ports, adresses mail, IP et MAC sont remplacés. *Enregistrer une copie…* permet de voir exactement ce qui part
- **Journal des actions, joint au signalement sur demande.** À chaque démarrage de VS Code, l'extension consigne ses propres actions (commandes lancées, durée, erreurs ; rien du contenu des fichiers ni du port série) dans un journal par session, jamais écrit au-delà de 24 heures. Les journaux de plus de 24 heures sont effacés automatiquement au démarrage suivant. Le journal reste sur l'ordinateur : il ne part avec un signalement que si la case *Joindre le journal des actions* est cochée (elle l'est par défaut, on peut la décocher), et *Voir le journal* l'affiche avant

### Modification

- **L'analyse IntelliSense ne compile plus le croquis.** arduino-cli ne fait que détecter les bibliothèques et écrire la base de compilation (`compile_commands.json`), où l'extension relit la commande du croquis. L'analyse lancée au changement de croquis, de carte ou d'options est plus courte et n'occupe plus le processeur (gain marqué sur ESP32), et elle ne vide plus le cache : la vérification suivante reste rapide. Repris du [fork communautaire](https://github.com/vscode-arduino/vscode-arduino) ([#99](https://github.com/vscode-arduino/vscode-arduino/pull/99))

### Retiré

- **Réglage *Ouvrir les fichiers PDE* (`arduino.openPDEFiletype`)** : il était censé renommer d'office chaque `.pde` ouvert en `.ino`, n'avait jamais d'effet, et n'a plus d'objet puisque les `.pde` sont pris en charge tels quels. Le renommage se fait désormais à la demande (voir plus haut)

### Correction

- **Le filtre *Installées* du gestionnaire de bibliothèques voit le *Répertoire supplémentaire pour les bibliothèques*** (`arduino.customLibraryPath`). Ce dossier n'était pas parcouru : sur un poste où les bibliothèques n'étaient rangées que là (poste élève, dossier partagé), la liste restait vide. Le réglage accepte un dossier de bibliothèques, une bibliothèque seule ou un carnet de croquis contenant `libraries` ; un chemin relatif part du dossier ouvert. À la compilation, un dossier de bibliothèques est désormais transmis comme tel au CLI (auparavant, seule une bibliothèque isolée était reconnue)
- **IntelliSense se met à jour même quand arduino-cli reprend le croquis de son cache.** La compilation n'affichait alors aucune commande et la configuration restait inchangée ; elle est désormais relue dans la base de compilation ([#180](https://github.com/vscode-arduino/vscode-arduino/pull/180))
- **ESP32 : la macro `ARDUINO_CORE_BUILD` n'atteint plus le croquis** dans IntelliSense (extension C/C++ et clangd). Sur la Nano ESP32, elle désactivait la renumérotation des broches

## Version 2026.11.1

- Date de publication : 21 novembre 2026

### Correction

- **Un téléversement n'est plus ignoré quand une analyse IntelliSense tourne.** Après une sauvegarde, un changement de carte ou un appel d'une autre extension (Kablix, par exemple), l'extension lance en fond une compilation pour IntelliSense. Un clic sur *Téléverser* ou *Vérifier* pendant ce temps ne faisait rien : seule la compilation de fond se voyait, d'où l'impression que la demande de programmation devenait une simple vérification. L'analyse est maintenant interrompue et la commande de l'utilisateur passe devant ; l'analyse reprend ensuite si nécessaire. Si une autre vérification ou un autre téléversement est déjà en cours, un message le dit au lieu de rester muet
- **La sortie Arduino indique la cause de chaque analyse IntelliSense** (fichier enregistré, carte ou croquis modifié dans `arduino.yaml`, commande appelée par une autre extension) : une compilation inattendue s'explique d'un coup d'œil
- **IntelliSense trouve les en-têtes des cartes ESP32 récentes (arduino-esp32 3.x).** Ce cœur range ses chemins d'en-têtes, ses définitions et sa norme C++ dans des fichiers d'options séparés (`@fichier`), que l'extension ne lisait pas : la compilation passait, mais l'éditeur soulignait de faux « identifiant non défini ». Ces fichiers sont maintenant lus, les en-têtes inclus d'office par le cœur sont repris, et la norme C++ retenue est la dernière indiquée au compilateur, comme le fait GCC. Correctif repris du fork communautaire vscode-arduino

## Version 2026.11.0

- Date de publication : 14 novembre 2026

### Nouveauté

- **Les bibliothèques de base Arduino s'installent toutes seules.** Avec l'extension seule (sans Arduino IDE 2), un croquis qui utilisait Servo, Stepper, LiquidCrystal, Ethernet, SD, Keyboard, Mouse, TFT ou Firmata s'arrêtait net sur « Servo.h: No such file or directory ». Ces neuf bibliothèques ne sont pas dans le cœur `arduino:avr` — Arduino IDE 2 les installe au premier lancement via le lot `Arduino_BuiltIn`, arduino-cli jamais. L'extension pose maintenant ce lot en même temps que le cœur Arduino : l'erreur disparaît pour les élèves
- **Bouton *Installer la bibliothèque* à la compilation.** Quand une compilation échoue sur `X.h: No such file or directory`, une fenêtre propose d'installer la bibliothèque qui fournit l'en-tête. Un en-tête du lot de base (Servo.h, Stepper.h…) installe tout le lot d'un coup. Sinon, l'index Arduino est interrogé, un candidat évident est installé directement, et à défaut un choix rapide s'affiche. La compilation reprend ensuite toute seule

### Modification

- **Le parcours d'installation initial contrôle aussi les bibliothèques de base.** Leur absence est détectée via `arduino-cli lib list`, et le parcours est proposé même quand Arduino CLI et le cœur sont déjà en place (poste qui vient d'un autre IDE, par exemple)

### Correction

- **Plus de faux « Arduino CLI introuvable » après une mise à jour de l'extension.** Si la mise à jour était interrompue pendant que l'extension tournait, la mise à jour des index et les autres commandes échouaient en annonçant un CLI absent, alors qu'il était bien installé

## Version 2026.10.0

- Date de publication : 18 octobre 2026

### Nouveauté

- **Un réglage coupe la vérification de mise à jour d'Arduino CLI.** Au démarrage, l'extension interroge GitHub pour savoir si un CLI plus récent existe, ce qui expose votre adresse IP à GitHub. La vérification reste active par défaut ; décochez *Rechercher les mises à jour d'Arduino CLI* dans les paramètres (`arduino.checkCliUpdate`) pour qu'aucune requête ne parte
- **Le README contient une section *Privacy*** qui liste toutes les requêtes réseau de l'extension : destinataire, moment, et moyen de les éviter. Aucune télémétrie n'existe, aucun identifiant n'est envoyé

### Modification

- **Arduino CLI ne collecte plus de mesures d'usage et ne cherche plus ses propres mises à jour.** L'extension le lance avec ces deux options coupées, sans toucher à votre fichier `arduino-cli.yaml`. Les index de cartes et de bibliothèques restent téléchargés : le CLI en a besoin

## Version 2026.9.5

- Date de publication : 26 septembre 2026

### Nouveauté

- **Le port série s'affiche dans la barre d'état.** Il passe en avertissement (« Aucun port ») tant qu'aucun port n'est choisi ou que la carte est débranchée ; un clic ouvre le choix du port
- **Un téléversement peut s'annuler.** Il se déroule dans une notification munie d'un bouton *Annuler*, qui arrête aussi l'outil de téléversement (avrdude) et libère le port série aussitôt

### Modification

- **Port manquant ou débranché : une fenêtre le signale avant de téléverser**, au lieu de laisser l'outil de téléversement s'acharner. Le bouton *Choisir un port* ouvre la liste, et le téléversement reprend dès qu'un port est choisi. Si une seule carte USB est branchée, elle est proposée directement (*Téléverser sur COM5*)
- **Téléverser avec un programmateur (USBasp…) ne réclame plus de port série** : une carte programmée de cette façon n'en offre souvent aucun

### Correction

- **Fini les vingt secondes d'attente sur un mauvais port.** Avec un port faux ou absent, avrdude tentait dix synchronisations avant d'échouer sans explication, et rien ne permettait de l'interrompre. Le téléversement s'arrête désormais à la première tentative sans réponse, avec le message « La carte ne répond pas sur COMx : vérifier le port et la carte choisie » et la possibilité de choisir un autre port puis de relancer
- **Les exemples ouverts n'inventent plus de port** : un port par défaut (COM1 sous Windows) était écrit dans la configuration du croquis, alors qu'il ne correspondait presque jamais à la carte

## Version 2026.9.4

- Date de publication : 19 septembre 2026

### Nouveauté

- **IntelliSense se met à jour tout seul quand vous ajoutez un `#include`.** Jusqu'ici, inclure une bibliothèque fraîchement installée laissait la ligne soulignée en rouge jusqu'à une reconstruction manuelle. L'enregistrement d'un fichier du croquis déclenche maintenant la mise à jour, mais seulement si la liste des `#include` a réellement changé : réécrire du code ne relance rien

### Correction

- **L'extension ne pouvait plus être désinstallée ni mise à jour sous Windows.** Si le cas s'est déjà produit, il reste un dossier `electropol-fr.arduino-vscode-ide-*` à supprimer à la main dans `.vscode\extensions`, toutes les fenêtres de l'éditeur étant fermées
- **La commande *Reconstruire la configuration IntelliSense* ne reconstruisait plus rien** dès qu'une configuration existait déjà
- **La même commande ne signalait plus ses échecs** : lancée sans carte sélectionnée ou sur un croquis introuvable, elle s'arrêtait en silence et paraissait ne rien faire. Un avertissement est maintenant affiché

## Version 2026.9.3

- Date de publication : 16 septembre 2026

### Nouveauté

- **Nouvelle commande *Arduino : Redétecter l'arduino-cli*** : relance la recherche du CLI sans rien installer. Jusqu'ici, un arduino-cli installé ou déplacé après le démarrage de l'éditeur n'était vu qu'après un rechargement complet de la fenêtre. Si la recherche échoue encore, l'installation est proposée dans la foulée

### Modification

- **L'arduino-cli installé par l'extension n'est plus perdu à chaque mise à jour.** Il était rangé dans le dossier de l'extension, recréé à chaque nouvelle version : l'environnement paraissait alors cassé sans raison, et il fallait tout réinstaller. Il est désormais rangé dans le dossier de données de l'extension, qui survit aux mises à jour. Une installation existante continue d'être utilisée là où elle est, et migre d'elle-même à sa prochaine mise à jour. À noter : cet emplacement reste propre à chaque compte d'utilisateur et à chaque éditeur — sur un poste partagé, une installation système de l'arduino-cli, détectée automatiquement, reste préférable

### Correction

- **« Échec de l'Arduino CLI pour une raison inconnue » : la vraie cause est enfin nommée.** Quand l'arduino-cli était introuvable, ce message opaque s'affichait à la place de « Arduino CLI introuvable », parce que l'erreur système était examinée à travers son emballage. Tous les échecs de lancement du CLI sont concernés, pas seulement la mise à jour des index
- **Plus de cascade d'erreurs quand aucun arduino-cli n'est installé** : la relecture de l'environnement lançait quand même les mises à jour d'index, qui échouaient une à une et remplissaient le journal, donnant l'impression d'une panne alors que rien n'était installé. Il est maintenant proposé d'installer le CLI
- **L'arduino-cli installé par l'extension est enfin retrouvé après coup** : si le réglage *Arduino : Path* (ou *Command Path*) contenait déjà un chemin — resté d'une installation précédente, d'un dossier depuis supprimé, ou d'un Arduino IDE 1.x qui ne fournit pas d'arduino-cli — l'extension s'y tenait et ignorait la copie qu'elle venait elle-même d'installer. Tout continuait à échouer comme si rien n'avait été installé. Un chemin configuré qui ne mène à aucun arduino-cli utilisable laisse désormais la place à la copie téléchargée
- **Traceur série sur VSCodium et les autres éditeurs** : l'extension Teleplot, dont il dépend, n'existe que sur la place de marché Microsoft. Son installation était quand même lancée, échouait sans rien dire, et le traceur restait muet. Un message explique maintenant la situation et propose d'ouvrir la page de téléchargement, pour une installation manuelle à partir du fichier VSIX. Sur Visual Studio Code officiel, rien ne change

## Version 2026.9.2

- Date de publication : 12 septembre 2026

### Nouveauté

- **IntelliSense sur VSCodium et les autres éditeurs** : l'extension C/C++ de Microsoft ne peut pas y être installée (sa licence en interdit la redistribution sur Open VSX, et son serveur refuse de démarrer même posée à la main). L'extension bascule maintenant toute seule sur **clangd**, qui remplit le même rôle : complétion, navigation dans le code et signalement des erreurs dans les croquis. Sur Visual Studio Code officiel, rien ne change. Le nouveau réglage `arduino.intelliSenseEngine` permet de forcer l'un ou l'autre moteur
- **Le parcours d'installation propose l'extension correspondant au moteur retenu** : C/C++ sur Visual Studio Code, clangd ailleurs

### Correction

- **Plus de fausse alerte « environnement Arduino manquant » au démarrage** : au lancement de l'éditeur sans croquis ouvert, l'extension annonçait un environnement incomplet alors que tout était en place. L'arduino-cli est désormais recherché pour de bon (réglages, copie téléchargée, PATH, Arduino IDE 2), et les cœurs installés sont détectés dans le dossier de données par défaut
- **Le bon cœur est enfin choisi quand plusieurs versions cohabitent** : avec `avr/1.8.7` et `avr/1.8.8` côte à côte, l'extension retenait 1.8.7 (ordre alphabétique) pendant que l'arduino-cli compilait avec 1.8.8 — chemins d'outils incohérents, plus rien ne fonctionnait. La version la plus récente est maintenant comparée nombre par nombre
- **Index des cartes illisible : il est retéléchargé** au lieu d'être abandonné en silence. Un `package_index.json` vide, tronqué ou remplacé par la page d'un portail d'accès wifi vidait la liste des cartes sans aucun message. Un cœur installé mais absent de l'index reste également utilisable, ses cartes étant lues dans ses propres fichiers
- **Sans arduino-cli, l'installation est proposée** : cliquer sur *Vérifier* ouvrait d'office les réglages de l'éditeur sur un champ à remplir, sans indiquer quoi y mettre, et le parcours d'installation automatique devenait inatteignable. Une notification propose désormais **Installer** ou **Configurer manuellement** ; l'installation terminée, la commande demandée s'exécute toute seule
- **Message d'erreur incompréhensible** : un `[Error] Exit with code={0}` s'affichait tel quel quand l'arduino-cli était introuvable. La cause est maintenant nommée — exécutable absent, droits refusés, ou vrai code de sortie
- **« Échec de la génération de la configuration IntelliSense » à chaque compilation** : l'analyse avait besoin d'une compilation complète pour lire les chemins d'en-têtes, or l'arduino-cli réutilisait son cache et n'écrivait rien. Le dossier est désormais reconstruit une seule fois, tant qu'aucune configuration n'existe ; les compilations suivantes gardent le cache
- **IntelliSense dans les croquis avec clangd** : le fichier `.ino` lui-même n'était pas couvert, et le code destiné aux microcontrôleurs AVR était analysé comme du code pour ordinateur de bureau, ce qui produisait des erreurs en cascade dans les bibliothèques Arduino. Corrigé

## Version 2026.9.1

- Release date: September 2026

### Added

- **Guided setup of the Arduino environment**: on a machine with no Arduino IDE, downloading `arduino-cli` was not enough — the CLI ships no compiler, so the board list stayed empty, *Verify* failed and IntelliSense had no header paths, with nothing offering to fix it. A single notification now offers to install everything, and one progress bar runs the whole sequence: `arduino-cli` (downloaded when missing), package index update, `arduino:avr` core (avr-gcc and avrdude), library index update, C/C++ extension. Every step already satisfied is skipped. The `arduino:avr` core is the one behind the Uno, Nano and Mega; other cores go through the Board Manager as before
- **"Arduino: Install the Arduino Environment" command** to run that setup again by hand at any time
- **"Arduino: Rename a Serial Port" command**: boards using a generic USB-to-serial bridge carry the bridge maker's USB identifiers, shared by thousands of different products, so no tool can name the board itself. A name given here is remembered per port in the `arduino.portNames` setting; clearing it returns to automatic detection
- **MiniCore added to the default board URLs**, so ATmega328PB-based boards can be selected without configuring anything first. Existing custom URL lists keep their entries and simply gain the missing defaults
- **Version number at the bottom of the welcome page**

### Fixed

- **Unrecognised serial ports are no longer labelled "Unknown"**: the port name now falls back through user-given name, board recognised by the CLI, USB product name, USB manufacturer, a built-in table of common USB-to-serial bridges (CH340/CH341/CH9102, CP2102/CP2105/CP2108, FTDI, PL2303, native Espressif and Raspberry Pi USB), and finally the port itself
- **Motherboard serial ports are told apart from boards**: a port with no USB identifiers at all (COM1 and the like) now reads "Serial port" instead of "Unknown", which made it indistinguishable from an unrecognised board
- **The board selector refreshes immediately after a rename**, instead of waiting for the next scan
- **Only one setup notification is shown**: the C/C++ recommendation no longer stacks on top of the environment prompt — it appears only once the environment is complete
- **IntelliSense configuration is rebuilt after a core is installed**: the `c_cpp_properties.json` generated without a core could not contain valid header paths

### Changed

- **French translation completed** for the environment setup, the CLI download prompt, the serial monitor messages and the remaining interface strings

## Version 2026.9.0

- Release date: September 2026

### Changed

- **`ms-vscode.cpptools` is no longer a hard dependency**: the extension never called any of its APIs — the only link is the `.vscode/c_cpp_properties.json` file it generates for IntelliSense. Installing Arduino VsCode IDE no longer forces the C/C++ extension to be installed. This also unblocks VSCodium, Gitpod and any Open VSX based editor, where `ms-vscode.cpptools` is not published and the dependency made installation fail outright. Syntax highlighting is unaffected — it comes from the bundled Arduino grammar and VS Code's own C++ grammar
- **Bundled Arduino CLI updated to 1.5.1** (from 1.4.1)

### Added

- **C/C++ extension recommendation**: a non-blocking notification offers to install C/C++, shown only when it is absent *and* IntelliSense generation is enabled. Offers "Install C/C++", "Later" and "Don't show again", and falls back to a Marketplace search when automatic installation is unavailable. Editors without the Microsoft Marketplace can use clangd instead — see the README

### Fixed

- **Output panel no longer steals focus during IntelliSense analysis**: the "Arduino" panel opened on every background compilation, interrupting you when opening a sketch, changing board or saving. It now opens only for real builds (Verify, Upload, Upload via programmer); analysis messages are still written to the panel
- **Output panel colouring now works in every language**: the "Arduino" channel was created without a language, so the bundled grammar never applied, and it matched hard-coded English words. Bracketed prefixes are now classified by an invisible per-line marker and coloured with theme tokens, so they adapt to both light and dark themes in any UI language
- **Resources released on deactivation**: the local HTTP server was never closed, the home panel's 5 s interval survived unless the panel was disposed, and the deferred startup timers could not be cancelled. All are now released, each step isolated so one failure cannot block the others
- **`usb-detection` loaded without an ABI guard on the debug path**: the debugger manager required the native module directly, bypassing the guard used elsewhere, even though `onDebug` triggers that path. Both call sites now go through a single cached loader that checks the ABI first

## Version 2026.7.5

- Release date: July 2026

### Added

- **Kablix recommendation**: a non-blocking notification suggests the [Kablix](https://marketplace.visualstudio.com/items?itemName=electropol-fr.kablix) extension (Arduino and Pico Pi simulator, C/C++ and MicroPython) on first launch and after each update of Arduino VsCode IDE. It is skipped when Kablix is already installed, and "Don't show again" silences it permanently

## Version 2026.7.4

- Release date: July 2026

### Added

- **French localization of the Marketplace strings** (`package.nls.fr.json`): command titles, view names and setting descriptions now appear in French in the command palette and the settings UI. Wording follows the Arduino IDE 2 French conventions ("Vérifier", "Téléverser", "Croquis"). The runtime strings (`l10n/bundle.l10n.fr.json`) were already translated

### Fixed

- Status bar item and the IntelliSense completion provider's file watcher are now disposed when the extension deactivates, instead of leaking

## Version 2026.7.3

- Release date: July 2026

### Fixed

- **"Arduino CLI not found" prompt shown even with Arduino IDE 2 installed**: Arduino IDE 2 bundles its own `arduino-cli` inside its internal resources without adding it to the `PATH`, so none of the lookup steps found it. The usual Arduino IDE 2 install locations are now searched as a fallback on Windows (`%ProgramFiles%`, `%ProgramFiles(x86)%`, `%LOCALAPPDATA%\Programs`), macOS (`/Applications`, `~/Applications`) and Linux (`/opt`, `/usr/local/share`, `/usr/share`, `~/.local/share`, `~`)
- The fallback only kicks in when the `PATH` lookup finds nothing, so setups with an `arduino-cli` already on the `PATH` are unaffected. As a side effect, boards and the sketchbook are now shared with Arduino IDE 2 rather than duplicated, since the extension reads that CLI's own configuration
- Linux AppImage installs are not covered (resources are mounted in an unpredictable temporary directory); the `arduino.path` setting is still required there

## Version 2026.7.2

- Release date: July 2026

### Changed

- **Arduino themes now come from the `electropol-fr.coloredtheme` extension** instead of `oscarewenstudent.arduino-themes-vsc`. The `arduino.theme` setting offers `Arduino light` and `Arduino dark` (note the lowercase `light`/`dark` — the labels must match the ones contributed by Colored Theme)
- Existing setups keep working, no manual change required. The legacy names (`Arduino`, `Arduino Light`, `Arduino Dark`) remain valid values and are resolved as follows: kept as-is when only the old theme pack is installed, mapped to their Colored Theme equivalent when Colored Theme is installed (Colored Theme wins when both are present), and mapped to the Colored Theme equivalent when neither is installed, so the install prompt offers the right extension. `Arduino`, which Colored Theme does not provide, falls back to `Arduino light`

## Version 2026.7.1

- Release date: July 2026

### Fixed

- **No boards or libraries shown at all (regression from 2026.7.0)**: when no `arduino-cli` was available, the download prompt was awaited inside the activation critical path, so VS Code cancelled activation ("Canceled") and the board manager was never created — every webview panel (boards, libraries, examples, config) came up empty. The CLI download prompt now runs off the critical path; already-installed boards and libraries load from the index files without a CLI, and everything reloads after the CLI is downloaded
- CLI presence is now detected by checking that an `arduino-cli` executable actually exists, instead of trusting `arduinoPath` (which may point at an Arduino 1.x IDE that ships no CLI). A CLI downloaded by the extension takes precedence over such a path

## Version 2026.7.0

- Release date: July 2026

### Fixed

- **Installed libraries were not detected as installed**: the extension resolved the sketchbook folder from the Windows registry / `preferences.txt` instead of asking the Arduino CLI for its real configuration. It now reads `arduino-cli config dump` (`directories.user` and `directories.data`), honoring a custom `arduino.arduinoCliConfigFile`
- Additional board manager URLs were never passed to the CLI (invalid `--build-property` root flag): third-party platforms (ESP32, STM32…) never appeared in the Board Manager. URLs are now passed via `--additional-urls` to `core install` and index updates
- "Refresh index" buttons actually refresh now: `core update-index` / `lib update-index` are used instead of a failing dummy install
- CLI exit code 1 is no longer treated as a successful install: real failures (network down, unknown package) are reported to the Board/Library Manager views instead of showing "Installed"
- `util cp()` had an inverted condition and never copied files: "Open example" on single-file examples created an empty folder
- A failed activation (e.g. offline at startup) was cached for the whole session, leaving all `arduino.*` commands dead until reload
- Debugging with `output: "."` in `arduino.yaml` could recursively delete the whole workspace — a strict subfolder guard was added
- OpenOCD scripts path is now quoted: debugging works for Windows user names containing spaces
- "Include Library" inserted no `#include` on Windows (glob with backslashes)
- "Upload using Arduino CLI" failed with `unknown flag: --library` when a custom library path was set (compile-only flags are no longer passed to `upload`)
- Board Manager view no longer leaks DeviceContext listeners on each opening (cascade of IntelliSense analyses)
- Library Manager no longer hangs forever on "Loading..." when the library index is corrupted or a `library.properties` lacks a `name` field; web view API errors now always return HTTP 500
- Command errors are now notified to the user instead of being silently logged
- `.pde` files are renamed to `.ino` only once (double listener caused ENOENT and closed the wrong editor)
- `where arduino-cli` returning several paths (choco + winget) no longer produces a garbage CLI path
- gdb `customLaunchSetupCommands` starting with `${file}` are now substituted (and all occurrences)
- Network interruption while downloading the Arduino CLI no longer leaves the progress notification stuck forever
- Marketplace README image was broken (angle-bracket link not rewritten by vsce)

### Changed

- Smaller VSIX: removed `todo.md`, README-only documentation image, Android serialport prebuilds, C++ sources of native modules, legacy webview fonts (~650 KB uncompressed). Fixed missing example-tree icons (`images/examples/**` was wrongly excluded)
- Removed redundant `onCommand:` / `onView:` activation events (auto-generated by VS Code since 1.75)

## Version 2026.06.1

- Release date: June 2026

### Added

- YAML project configuration support via `.vscode/arduino.yaml` using `js-yaml`

### Changed

- Replaced the legacy `.vscode/arduino.json` project file with `.vscode/arduino.yaml` across project loading, saving, initialization, examples, tests, and user documentation
- Updated IntelliSense and debug error messages, localized strings, and project settings UI labels to reference `arduino.yaml`
- Home Panel reopening now follows the active editor group instead of always forcing the left-most group with a collapsed width
- IntelliSense config staleness detection now forces regeneration when `Arduino.h` is missing from forced includes, preventing Arduino symbols like `HIGH`, `pinMode`, and `millis` from staying unresolved

## Version 2026.5.1

- Release date: May 2026
- **Rebranded as "Arduino VsCode IDE" (publisher: electropol-fr)**
- **This is the first release of the community-maintained fork by [electropol-fr](https://github.com/FrankSAURET/Arduino-VsCode-IDE).**

### Added

- New Home Panel: central webview with navigation rail giving access to Board Manager, Library Manager, Examples, Board Config and Settings; includes a welcome screen with Quick Access buttons
- Quick Access sidebar: Activity Bar TreeView with direct access to common commands (Verify, Upload, Select Board, Serial Monitor, Board Manager…)
- Editor title bar actions: Verify, Upload, Serial Monitor and Serial Tracer buttons in the `.ino` editor title bar
- 3-column layout at startup: Explorer | Home Panel | Code Editor
- Teleplot integration: Serial Tracer button launches Teleplot; `arduino.teleplotOpenMode` setting controls placement (`newTab`, `newPanel`, `splitRight`); Teleplot is automatically installed if absent
- Arduino theme selector in Home Panel Settings: choose between Arduino, Arduino Light and Arduino Dark themes; the Arduino Theme Pack is installed automatically if needed
- `arduino.outputVerbosity` setting: controls build output verbosity (`compact`, `normal`, `verbose`)

### Changed

- Renamed extension: `arduino-vscode-ide` / "Arduino VsCode IDE" to clearly differentiate from the original Microsoft extension and the Community Edition fork
- New extension icon: custom LogoVsCodeArduinoIDE
- Version scheme changed to CalVer (YYYY.MM.patch)
- Updated description and license to reflect fork status
- Create/Open project commands no longer require CLI to be configured first
- Removed legacy Arduino IDE support entirely (CLI-only)

## Version 0.5.0

- Release date: July 2025

### Security

- Fix CVE-2024-43488: added authentication token on the local webserver to prevent unauthorized access
- Removed all telemetry (Application Insights, NSAT survey, UUID tracking)

### Added

- Automatic Arduino CLI download: if the CLI is not found, the extension offers to download it from GitHub Releases with progress notification and automatic update checking
- Multi-root workspace support: commands now operate in the context of the active editor's workspace folder ([#71](https://github.com/vscode-arduino/vscode-arduino/issues/71))
- Custom library path setting `arduino.customLibraryPath` ([#50](https://github.com/vscode-arduino/vscode-arduino/issues/50))
- Custom Arduino CLI config file setting `arduino.arduinoCliConfigFile`
- Wait-for-port logic after upload for USB CDC boards (Leonardo, Micro, etc.) ([#85](https://github.com/vscode-arduino/vscode-arduino/issues/85))
- `ARDUINO=10813` predefined macro for IntelliSense ([#70](https://github.com/vscode-arduino/vscode-arduino/issues/70))
- Support for `boards.local.txt` overrides in board configuration ([#77](https://github.com/vscode-arduino/vscode-arduino/issues/77))

### Changed

- Arduino CLI is now the default backend (`arduino.useArduinoCli` defaults to `true`)
- Build output path now uses `path.normalize()` and creates full directory structure ([#72](https://github.com/vscode-arduino/vscode-arduino/issues/72))
- IntelliSense: normalize `--param VALUE` to `--param=VALUE` format ([PR #84](https://github.com/vscode-arduino/vscode-arduino/pull/84))
- IntelliSense: rate-limited analysis to reduce CPU load ([#76](https://github.com/vscode-arduino/vscode-arduino/issues/76))
- Serial monitor: input field now clears after sending ([#81](https://github.com/vscode-arduino/vscode-arduino/issues/81))
- Serial monitor: added 5-second close timeout with force fallback ([#74](https://github.com/vscode-arduino/vscode-arduino/issues/74), [#75](https://github.com/vscode-arduino/vscode-arduino/issues/75))
- Serial monitor: ESP32 DTR/RTS sequence fix to prevent boot loop ([#86](https://github.com/vscode-arduino/vscode-arduino/issues/86))

## Version 0.4.12

- Release date: May 3, 2022

### Added

- Support Remote Development Board Selection [#1459](https://github.com/microsoft/vscode-arduino/pull/1459)
- Add analyzeOnOpen and analyzeOnSettingChange [#1480](https://github.com/microsoft/vscode-arduino/pull/1480)

### Changed

- Fix Launch Extension gulp Not Found on Linux [#1461](https://github.com/microsoft/vscode-arduino/pull/1461)
- Change link to list of all available placeholders [#1470](https://github.com/microsoft/vscode-arduino/pull/1470)
- Keep DTR, CTS, and RTS high [#1479](https://github.com/microsoft/vscode-arduino/pull/1479)
- Don't use * activation event [#1481](https://github.com/microsoft/vscode-arduino/pull/1481)
- Scope activation to only *.ino files [#1484](https://github.com/microsoft/vscode-arduino/pull/1484)
- Remove the addition of the board name to create specific temp files [#1486](https://github.com/microsoft/vscode-arduino/pull/1486)
- Fix out of date packages [#1493](https://github.com/microsoft/vscode-arduino/pull/1493)
- Fix line-oriented callbacks [#1494](https://github.com/microsoft/vscode-arduino/pull/1494)
- Add additional verbose output regex [#1498](https://github.com/microsoft/vscode-arduino/pull/1498)

## Version 0.4.11

- Release date: February 10, 2022

### Changed

This release includes a major change in internal handling of serial port  
communication ([#1450](https://github.com/microsoft/vscode-arduino/pull/1450)),  
which is designed to address antivirus false positives from the old serial  
monitor. Please report any issues you see with the serial monitor.

- Show all supported boards and set default build directory [#1425](https://github.com/microsoft/vscode-arduino/pull/1425)
- Add option for printing timestamp before each line of Serial Monitor output [#1430](https://github.com/microsoft/vscode-arduino/pull/1430)
- Fix problem with stripping whitespace [#1433](https://github.com/microsoft/vscode-arduino/pull/1433)
- Added Mac shortcuts on readme [#1439](https://github.com/microsoft/vscode-arduino/pull/1439)
- Switch from serial-monitor-cli to node-serialport [#1450](https://github.com/microsoft/vscode-arduino/pull/1450)

## Version 0.4.10

- Release date: January 14, 2022

### Changed

- Fix for uploading with programmer [#1369](https://github.com/microsoft/vscode-arduino/pull/1369)
- Output sketch memory usage in non-verbose mode [#1383](https://github.com/microsoft/vscode-arduino/pull/1383)
- Using the codepage with arduino.l4j.ini on win32 [#1271](https://github.com/microsoft/vscode-arduino/pull/1271)
- Improve additionalUrls settings UI [#1419](https://github.com/microsoft/vscode-arduino/pull/1419)
- Mark serial monitor as executable on Mac and Linux [#1420](https://github.com/microsoft/vscode-arduino/pull/1420)

## Version 0.4.9

- Release date: January 12, 2022

### Changed

- vid and pid for Adafruit Grand Central M4 (SAMD51) [#1218](https://github.com/microsoft/vscode-arduino/pull/1218)
- Add clear output on build option [#1057](https://github.com/microsoft/vscode-arduino/pull/1057)
- Added buffering to prevent heavy logging issues [#1412](https://github.com/microsoft/vscode-arduino/pull/1412)

## Version 0.4.8

- Release date: November 9, 2021

### Changed

- Fix application insights key [31dd3a9](https://github.com/microsoft/vscode-arduino/commit/31dd3a94c64eb12a5483038c5bfe668abad36f91)

## Version 0.4.7

- Release date: November 5, 2021

### Changed

- Add support for ST-Link v3.0 [#1366](https://github.com/microsoft/vscode-arduino/pull/1366)
- Fix empty board and examples list [#1367](https://github.com/microsoft/vscode-arduino/pull/1367)
- Fix ESLint parsing for enums [#1368](https://github.com/microsoft/vscode-arduino/pull/1368)
- Fix build cwd [#1375](https://github.com/microsoft/vscode-arduino/pull/1375)
- Fix stack overflow in board configuration view [#1379](https://github.com/microsoft/vscode-arduino/pull/1379)

## Version 0.4.6

- Release date: September 29, 2021

### Changed

- Fix send serial message [#1356](https://github.com/microsoft/vscode-arduino/pull/1356)
- Update eslint to latest version and fix issues reported [#1352](https://github.com/microsoft/vscode-arduino/pull/1352)

## Version 0.4.5

- Release date: September 21, 2021

### Changed

- Various minor updates to documentation [#1349](https://github.com/microsoft/vscode-arduino/pull/1349)
- Don't set `commandPath` when `arduino-cli` is `true` [#1297](https://github.com/microsoft/vscode-arduino/pull/1297)

## Version 0.4.4

- Release date: August 26, 2021

### Changed

- Serial monitor uses a new backend which doesn't break with updates of VSCode. [#1322](https://github.com/microsoft/vscode-arduino/pull/1322)

## Version 0.4.3

- Release date: May 12, 2021

### Fixed

- Update node-usb-native to v0.0.20 to fix serial and port selecting [#1257](https://github.com/microsoft/vscode-arduino/issues/1257)
- Updated dependencies

## Version 0.4.2

- Release date: April 22, 2021

### Fixed

- Update app insights key

## Version 0.4.1

- Release date: April 19, 2021

### Added

- Quickpick sketch selection [#1128](https://github.com/microsoft/vscode-arduino/pull/1128) Thanks [@maddogjt](https://github.com/maddogjt)

### Fixed

- Arduino CLI on MacOS [#1221](https://github.com/microsoft/vscode-arduino/issues/1221) Thanks [@awmichel](https://github.com/awmichel)
- Typos [#1226](https://github.com/microsoft/vscode-arduino/pull/1226), [#1225](https://github.com/microsoft/vscode-arduino/pull/1225), [#1191](https://github.com/microsoft/vscode-arduino/pull/1191) Thanks [@jogo-](https://github.com/jogo-) [@CBielstein](https://github.com/CBielstein)
- add USBCON back into IntelliSense config [#1216](https://github.com/microsoft/vscode-arduino/issues/1216)
- Update dependencies
- App Insights key in Actions [#1236](https://github.com/microsoft/vscode-arduino/pull/1236)

## Version 0.4.0

- Release date: March 22. 2021

### Added

- Support for Arduino CLI #1017

### Changed

- Autogenerate c_cpp_properties.json with all complier arguments and libraries for IntelliSense #1183
- Detects available programmers for selected board #1118

### Fixed

- Typos

### Breaking Changes

- Unifies all build commands under a single

### Known Issues

- Arduino CLI doesn't work on Mac [#1205](https://github.com/microsoft/vscode-arduino/issues/1205)

## Version 0.3.5

- Release date: November 22, 2020

### Fixes

- Update to node-usb-native 0.0.19

## Version 0.3.4

- Release date: November 22, 2020

### Changed

- Add DTR and RTS signals on serial open and baud rate change
- Improves c_cpp_properties.json autogeneration for IntelliSense

## Version 0.3.3

- Release date: October 29, 2020

### Changed

- Update node-usb-native dependency to fix serial port issue from VS Code's Electron version update.

## Version 0.3.2

- Release date: August 26, 2020

### Changed

- Update dependencies.

## Version 0.3.1

- Release date: June 9, 2020

### Fixed

- Fix issue of serial monitor keeps esp devices in flash mode. [[#1015](https://github.com/microsoft/vscode-arduino/issues/1015)]

### Changed

- Suppress sending telemetry data with error details

## Version 0.3.0

- Release date: March 26, 2020

### Fixed

- Support Electron v7. Fix issue of "Unable to use serial port in VS Code Version 1.43.0". [[#980](https://github.com/microsoft/vscode-arduino/issues/980)]
- Fix issue of "Fail to debug on Ubuntu". [[#933](https://github.com/microsoft/vscode-arduino/issues/933)]
- Remove line ending selection. Fix the issue of "Save the last used end of line". [[#952](https://github.com/microsoft/vscode-arduino/issues/952)]
- Fix the issue of "Can't install libraries from VS Code for ESP8266". [[#930](https://github.com/microsoft/vscode-arduino/issues/930)]
- Fix the issue of "Project path cannot be changed". [[#978](https://github.com/microsoft/vscode-arduino/issues/978)]

Special thanks to [raomin](https://github.com/raomin), thanks for your contributions and feedbacks.

## Version 0.2.29

- Release date: January 2, 2020

### Changed

- Dependency upgrade

## Version 0.2.28

- Release date: November 15, 2019

### Fixed

- Optimize activation time  of Arduino Extension.
- Bump mixin-deep from 1.3.1 to 1.3.2.
- Remove Processing Filetype (.PDE extension).
- Fix the issue of "Unable to select serial port" [[#918]](https://github.com/microsoft/vscode-arduino/issues/918)
- Fix Travis CI build failure [[#900]](https://github.com/microsoft/vscode-arduino/issues/900)
- Fix issue of "Exit with code=undefined" [[#869]](https://github.com/microsoft/vscode-arduino/issues/869)
- Fix issue of "spawn: Use explicit chcp.com" [[#910]](https://github.com/microsoft/vscode-arduino/pull/910)
- Fix wording & typos.

Special thanks to [Peter Wone](https://github.com/PeterWone), [Dre West](https://github.com/Dotrar),[Lucas Schneider](https://github.com/schneider8357) for your contributions and feedbacks.

## Version 0.2.27

- Release date: July 8, 2019

### Fixed

- Fix the issue of "Unable to start serial monitor" [#851](https://github.com/microsoft/vscode-arduino/issues/851) which started after update to VS Code 1.36.0.

Special thanks to [Aboulfad](https://github.com/aboulfad), [szormok](https://github.com/szormok), [MichaelPfezer](https://github.com/MichaelPfezer), [CodeNameHawk](https://github.com/CodeNameHawk), [Rafu](https://github.com/rafalp9728) and [Cube-Line](https://github.com/Cube-Line), thanks for your contributions and feedbacks.

## Version 0.2.26

- Release date: May 30, 2019

### Added

- Add .pde support

### Changed

- The value of 'Include Path' will be updated automatically when board package is updated

### Fixed

- Fix the issue of "ST-Link upload - Please specify the upload serial port" [#595](https://github.com/microsoft/vscode-arduino/issues/595)

Special thanks to [Riz-waan](https://github.com/Riz-waan), [LuisAbrantes](https://github.com/LuisAbrantes), [Christopher Schmitz](https://github.com/chris-schmitz), [Christian](https://github.com/ChriD) and [LMtx](https://github.com/LMtx), thanks for your contributions and feedbacks.

## Version 0.2.25

- Release date: January 10, 2019

### Added

- Add upload and verify button in action bar [#737](https://github.com/Microsoft/vscode-arduino/pull/737)
- Add serial port support for Electron 3.0 [#729](https://github.com/Microsoft/vscode-arduino/pull/729), [#730](https://github.com/Microsoft/vscode-arduino/pull/730), [#731](https://github.com/Microsoft/vscode-arduino/pull/731)

Special thanks to [Michael Omiccioli](https://github.com/momiccioli) and [MarNwk](https://github.com/MarNwk), thank you for your feedbacks.

## Version 0.2.24

- Release date: December 11, 2018

### Added

- Add debugging support for cmsis-dap with Keil Software vid [#634](https://github.com/Microsoft/vscode-arduino/pull/634)

### Changed

- Save the selected programmer in Arduino.json [#714](https://github.com/Microsoft/vscode-arduino/pull/714)

### Fixed

- Fix dependency issue [#716](https://github.com/Microsoft/vscode-arduino/pull/716)
- Install latest arduino on Mac [#724](https://github.com/Microsoft/vscode-arduino/pull/724)

Special thanks to [Deqing Sun](https://github.com/DeqingSun), thank you for your contributions and feedbacks.

## Version 0.2.23

- Release date: November 22, 2018

### Added

- Add debugging support for uno [#685](https://github.com/Microsoft/vscode-arduino/pull/685)
- Add Wio LTE M1/NB1(BG96) board [#703](https://github.com/Microsoft/vscode-arduino/pull/703)
- Add contribution guidelines [#665](https://github.com/Microsoft/vscode-arduino/pull/665)
- Add sketches folder into examples view [#652](https://github.com/Microsoft/vscode-arduino/issues/652)

### Changed

- Change Arduino language ID to C++ [#686](https://github.com/Microsoft/vscode-arduino/issues/686)
- Use VS Code new webview API [#701](https://github.com/Microsoft/vscode-arduino/issues/701)

### Fixed

- Fix major grammatical issues & formatting issues [#681](https://github.com/Microsoft/vscode-arduino/pull/681)
- Spelling and grammar updates to README [#679](https://github.com/Microsoft/vscode-arduino/pull/679)

Special thanks to [Deqing Sun](https://github.com/DeqingSun), [Takashi Matsuoka](https://github.com/matsujirushi), [Chinmay Chandak](https://github.com/CCAtAlvis), [aster94](https://github.com/aster94), [Ajit Panigrahi](https://github.com/AjitZero) and [Konrad Blum](https://github.com/kblum), thank you for your contributions and feedbacks.

## Version 0.2.22

- Release date: October 18, 2018

### Added

- Add Net Satisfaction Score survey

## Version 0.2.21

- Release date: October 10, 2018

### Changed

- Fix the output path not exist issue [#641](https://github.com/Microsoft/vscode-arduino/issues/641)
- Update arduino.path instruction [#635](https://github.com/Microsoft/vscode-arduino/issues/635)

Special thanks to [aster94](https://github.com/aster94), [Niels van der Veer](https://github.com/n9iels), [AntoineGirafe](https://github.com/AntoineGirafe), thank you for your contributions and feedbacks.

## Version 0.2.20

- Release date: August 16, 2018

### Changed

- Add arduino.defaultBaudRate option [#616](https://github.com/Microsoft/vscode-arduino/issues/616)
- Pop up a message to help the user figure out what settings are wrong [#611](https://github.com/Microsoft/vscode-arduino/issues/611)

## Version 0.2.19

- Release date: July 31, 2018

### Changed

- Dependency upgrade

## Version 0.2.18

- Release date: July 17, 2018

### Added

- Add Wio 3G board and WeMos D1 board [#223](https://github.com/Microsoft/vscode-arduino/pull/223)

### Fixed

- Fix IntelliSense issue of `c_cpp_properties.json`
- Fix "Verifying" is misspelled issue [#591](https://github.com/Microsoft/vscode-arduino/issues/591)
- Improve config setting descriptions [#605](https://github.com/Microsoft/vscode-arduino/issues/605)

Special thanks to [Takashi Matsuoka](https://github.com/matsujirushi), [Andrew Churchill](https://github.com/xxaxdxcxx), [Pharap](https://github.com/Pharap), thank you for your contributions and feedbacks.

## Version 0.2.17

- Release date: June 15, 2018

### Fixed

- Fix errors that frequently happened [#555](https://github.com/Microsoft/vscode-arduino/issues/555)
- Check Arduino IDE in command palette when cannot resolve arduino path [#583](https://github.com/Microsoft/vscode-arduino/issues/583)
- Fix g++ not find issue when upgrade the board sdk to a new version [#586](https://github.com/Microsoft/vscode-arduino/issues/586)

## Version 0.2.16

- Release date: June 6, 2018

### Added

- Add a way to skip header file provider [#565](https://github.com/Microsoft/vscode-arduino/pull/565)

### Fixed

- Fix arduino example display an empty tab issue [#533](https://github.com/Microsoft/vscode-arduino/issues/533)
- Fix the error message when cannot resolve arduino path [#566](https://github.com/Microsoft/vscode-arduino/issues/566)

Special thanks to [Thad House](https://github.com/ThadHouse), [Carlos Gomez](https://github.com/Kurolox), [Johannes Henninger](https://github.com/jhenninger), thank you for your contributions and feedbacks.

## Version 0.2.15

- Release date: May 14, 2018

### Added

- Add a sketch file button in status bar to reset sketch file [#481](https://github.com/Microsoft/vscode-arduino/issues/481)
- Add loading status bar for verify and build command [#137](https://github.com/Microsoft/vscode-arduino/issues/137)
- Add `prebuild` support in `arduino.json` [#411](https://github.com/Microsoft/vscode-arduino/issues/411)
- Add upload using programmer command [#407](https://github.com/Microsoft/vscode-arduino/issues/407)
- Add ignore option for board detection notification [#495](https://github.com/Microsoft/vscode-arduino/issues/495)
- Add settings for disable/enable serial monitor TestingOpen [#530](https://github.com/Microsoft/vscode-arduino/issues/530)

### Fixed

- Fix IntelliSense issue of `c_cpp_properties.json` (preview) [#438](https://github.com/Microsoft/vscode-arduino/issues/438)

Special thanks to [Joel Santos](https://github.com/mundodisco8), [John](https://github.com/VashJuan), [mybayern1974](https://github.com/mybayern1974), [Maxime Paquatte](https://github.com/maxime-paquatte), [Joe Saavedra](https://github.com/jmsaavedra), [Kye Burchard](https://github.com/kyeb), [Laurent Haas - F6FVY](https://github.com/f6fvy), thank you for your feedbacks.

## Version 0.2.14

- Release date: May 4, 2018

### Fixed

- Fix install board command issue

## Version 0.2.13

- Release date: April 26, 2018

### Fixed

- Fix board manager package version issue [#520](https://github.com/Microsoft/vscode-arduino/issues/520)

### Added

- Add install board command

### Changed

- Disable auto popup get started page for IoT Devkit

## Version 0.2.12

- Release date: April 8, 2018

### Fixed

- Fix board manager and library manager issue with portable Arduino installation [#415](https://github.com/Microsoft/vscode-arduino/issues/415)
- Fix board type button issue [#483](https://github.com/Microsoft/vscode-arduino/issues/483)
- Fix absolute output folder path issue [#450](https://github.com/Microsoft/vscode-arduino/issues/450)
- Fix serial port line ending issue [#497](https://github.com/Microsoft/vscode-arduino/issues/497)
- Fix debugging issue with file path contains spaces [#428](https://github.com/Microsoft/vscode-arduino/issues/428)
- Fix board manager mixed up packages issue [#414](https://github.com/Microsoft/vscode-arduino/issues/414)

Special thanks to [Felix Uhl](https://github.com/iFreilicht), [emontnemery](https://github.com/emontnemery), [tsalinger](https://github.com/tsalinger), [Diego Medeiros](https://github.com/Medeirox), [vphuoc](https://github.com/vphuoc), [Nuno Sousa](https://github.com/nuno407), thank you for your feedbacks.

## Version 0.2.11

- Release date: March 7, 2018

### Fixed

- Fix the issue caused by VSCode breaking change of `workspace.findfiles` [#467](https://github.com/Microsoft/vscode-arduino/pull/467)

Special thanks to [GarethE](https://github.com/keyoke), thank you for your contributions and feedbacks.

## Version 0.2.10

- Release date: October 27, 2017

### Changed

- Adopt the new VSCode Debug API [#432](https://github.com/Microsoft/vscode-arduino/pull/432), [#435](https://github.com/Microsoft/vscode-arduino/pull/435)
- Popup the example view when detecting new device is connected [#431](https://github.com/Microsoft/vscode-arduino/pull/431)

## Version 0.2.8

- Release date: October 10, 2017

### Changed

- Thanks to [Matthew Simms](https://github.com/brndmg) that fixes the regression from the usage react-select control in the [PR#421](https://github.com/Microsoft/vscode-arduino/pull/421)

## Version 0.2.7

- Release date: September 29, 2017

### Changed

- Default baud rate from 9600 to 115200

## Version 0.2.6

- Release date: September 1, 2017

### Added

- Add usb native binaries for electron 1.7.3 to unblock vscode insider August version

### Fixed

- Fix html/md preview issue

## Version 0.2.5

- Release date: August 24, 2017

### Added

- Add settings for enabled/disable USB detection
- Add Arduino Example tree explorer viewlet
- Contribution from [DeqingSun](https://github.com/DeqingSun): Support multiple versions of Arduino on Mac [#375](https://github.com/Microsoft/vscode-arduino/pull/375)
- Contribution from [DeqingSun](https://github.com/DeqingSun): Add board support for STM32F1 with Arudino_STM32 [#377](https://github.com/Microsoft/vscode-arduino/pull/377)

### Changed

- Leverage the output path config to speedup upload/verify
- Fix USB detection issue during uploading [#371](https://github.com/Microsoft/vscode-arduino/pull/371), [372](https://github.com/Microsoft/vscode-arduino/pull/372)
- Contribution from [lialosiu](https://github.com/lialosiu): Fix encoding issue for non UTF-8 [#364](https://github.com/Microsoft/vscode-arduino/pull/364)
- Update the documents with the helps of
  - [eduherminio](https://github.com/Microsoft/vscode-arduino/pull/361)
  - [Atalanttore](https://github.com/Microsoft/vscode-arduino/pull/381),

## Version 0.2.4

- Release date: July 3, 2017

### Added

- Add refresh button on boardmanager/librarymanager view to refresh index files manually

### Changed

- Update license and legal compliance fixes for open source
- The extension is ready for opening issue on github

## Version 0.2.3

- Release date: May 27, 2017

### Changed

- Use a new configuration page for switching arduino boards
- Lazy load the arduino extension on startup, only usb detection works in background, when it detects an arduino board, the extension will fully activate
- Update unit test to some basic arduino commands
- Fix some typos in code
- Fix issue #289 #324 #327

## Version 0.2.2

- Release date: May 19, 2017

### Added

- Support debug for a few boards: arduino zero/M0 Pro, AZ3166, Adafruit Feather M0, Adafruit WICED Feather
- Support debug for stlink, jlink

## Version 0.1.3

- Release date: May 12, 2017

### Added

- Support auto-discovery of AZ3166 board

### Changed

- Make activation condition to activate always for keeping USB auto-detection work background
- Auto-resolve arduino path from Registry on windows
- Well handle the case when vscode has no workspace

### Fixed

- Fix the issue of HTML view showing weird background color in vscode 1.12.1
- Fix arduino board installation failure on Mac after usb detection

## Version 0.1.2

- Release date: April 28, 2017

### Added

- Support manually imported library in libraries manager
- Support 3rd-party boards
- Add more devices (Arduino M0 Pro/Arduino Yún/Arduino Due) for auto discovery
- Add native binaries version for electron 1.6.6 to unblock VSCode's future upgrade
- Scaffold an empty sketch under current workspace folder

### Changed

- Make the arduino.json configurable through UI
- Refine extension activation events
- Restore previous active serial monitor after upload is completed
- Auto-resolve the sketch file path when the file is not existing for verify/upload
- Search custom libraries and examples in the path of sketchbook.path preference rather than default windows Document path

### Fixed

- Fix preferences.txt not found issue
- Fix verify command NPE issue when no serial port is selected
- Fix the error handling issue when opening serial monitor failed
- Avoid verify/upload reentry issue

## Version 0.1.1

- Release date: April 14, 2017
- HotFix: Update display tag.

## Version 0.1.0

- Release date: April 14, 2017
- Release status: Public Preview

### Added

- IntelliSense and syntax highlighting for Arduino sketches (based on [C/C++ for Visual Studio Code](https://marketplace.visualstudio.com/items?itemName=ms-vscode.cpptools))
- Verify and upload your sketches in Visual Studio Code (based on [Arduino IDE](https://www.arduino.cc/en/main/software#download))
- Built-in board and library manager
- Built-in example list
- Built-in serial monitor
- Snippets for sketches
- Automatic Arduino project scaffolding
- Command Palette (F1) integration of frequently used commands (e.g. Verify, Upload...)
