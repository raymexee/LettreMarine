# Lettre pour Marine ✉️

Une lettre animée : un sceau de cire à briser, une enveloppe qui s'ouvre,
une feuille qui se déplie en trois, et un texte qui s'écrit pendant qu'on lit.

## Écrire la lettre

Tout se passe dans **`lettre.js`** — c'est le seul fichier à modifier.

- Le texte va entre les deux accents graves `` ` ``.
- Une ligne vide = nouveau paragraphe.
- Le seul caractère interdit dans le texte est l'accent grave `` ` `` lui-même.

Pour voir le résultat : double-clic sur `index.html`, puis recharger la page
après chaque modification.

## Mettre en ligne (GitHub Pages)

1. Envoyer les fichiers sur la branche `main` du dépôt.
2. Sur GitHub : **Settings → Pages → Build and deployment**
   → Source : *Deploy from a branch* → Branch : `main`, dossier `/ (root)` → **Save**.
3. Après une minute, le site est à l'adresse :
   `https://raymexee.github.io/LettreMarine/`

## Les fichiers

| Fichier      | Rôle                                                 |
|--------------|------------------------------------------------------|
| `lettre.js`  | le texte de la lettre                                |
| `index.html` | la structure de la page (enveloppe, sceau, feuille)  |
| `style.css`  | l'apparence et les étapes de l'animation (section 7) |
| `script.js`  | l'enchaînement des étapes et l'écriture du texte     |
| `fonts/`     | les polices : Spectral et Homemade Apple             |

Polices : Spectral (SIL Open Font License), Homemade Apple (Apache 2.0).
