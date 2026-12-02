# Arduino VsCode IDE — consignes du projet

## Publication — Trusted Publishing, AUCUN PAT (depuis le 02/12/2026)
Les PAT Marketplace et Open VSX sont **supprimés** : plus de publication depuis le poste. La seule voie : une étiquette `v<version>` déclenche [publier.yml](.github/workflows/publier.yml) (GitHub Actions, OIDC), qui publie `electropol-fr.arduino-vscode-ide` sur le Marketplace PUIS sur Open VSX.
1. « On prépare la publication » : version calver du jour dans package.json et le lock, CHANGELOG daté, todo, construction (`npm run build:ext`) + `npm run lint`, enregistrement + envoi sur `main`.
2. « Publie » : `npm run publier` (vérifie CHANGELOG, enregistrement envoyé, étiquette libre, puis pose et envoie `v<version>`). `npm run publier -- --dry-run` construit le `.vsix` sans rien poser.
3. Frank approuve : Actions → le travail → **Review deployments** → `marketplace`. Je surveille (`gh run watch <id>`), puis vérifie en ligne : `curl https://open-vsx.org/api/electropol-fr/arduino-vscode-ide/<version>` (200) et `npx @vscode/vsce show electropol-fr.arduino-vscode-ide`. Compter ~12 min entre « Published » et l'affichage.
4. Échec avant toute publication → corriger, retirer l'étiquette (`git push origin :v<version>` + `git tag -d`) et la reposer. Open VSX seul en échec → « Re-run jobs » (`--skip-duplicate` saute le Marketplace).
- **`@vscode/vsce` ≥ 4.1.1** obligatoire : la 4.0.0 envoie l'échange OIDC sans `api-version` (400 de la Marketplace). Version figée exacte dans package.json (`4.1.1`), de même que `ovsx` (`1.3.0`, gère `--trusted-publishing`).
- Le flux `build.yml` (intégration continue) se déclenche aussi sur les étiquettes `v*` : il construit et teste, il ne publie pas.
- `npm run package` reste l'outil de construction locale (`.vsix` nommé avec le `buildNumber`, installé avec `code --install-extension … --force`).
