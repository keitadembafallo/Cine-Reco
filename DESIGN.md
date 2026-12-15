# CinéReco : système de design

Direction : **le guichet et la salle**. L'accueil est un grand aplat jaune, comme une affiche ou un
ticket de cinéma. Dès qu'on choisit des films, on entre dans la salle : fond sombre, les films au premier
plan. Le jaune existant de la marque et l'étoile du logo sont conservés.

Cette direction part du projet lui-même. Elle n'a pas été comparée à une bibliothèque de sites réels.

## Couleurs

| Nom | Valeur | Rôle |
|---|---|---|
| `jaune` | `#FFC629` | aplat de l'accueil, action principale, sélection, focus sur fond sombre |
| `jaune-vif` | `#FFD65C` | survol de l'action principale sur fond sombre |
| `encre` | `#171411` | fond des pages sombres, texte et boutons sur jaune |
| `encre-douce` | `#4A3A12` | texte secondaire sur jaune |
| `surface` | `#221E1A` | champs, lignes de films, barre de sélection |
| `surface-haute` | `#2E2924` | survol, élément actif |
| `filet` | `#3D362F` | séparateurs décoratifs |
| `bord` | `#857A6C` | contour des champs et boutons secondaires |
| `creme` | `#F6F1E7` | texte principal sur fond sombre |
| `discret` | `#B3A99A` | texte secondaire sur fond sombre |
| `erreur` | `#FF9B85` | messages d'erreur, toujours accompagnés d'un texte |

Une seule couleur vive : le jaune. Il signale une action ou un choix, jamais une simple décoration dans
les pages sombres. Pas de dégradé. Le site n'a qu'un thème. Contrastes : texte 4,5:1 au moins, contours
de champs 3:1 au moins.

## Typographie

Une seule famille, hébergée avec l'application (pas d'appel à Google Fonts) :
- **Barlow Condensed** 700 : titres, rangs, nom de la marque. Elle rappelle les frontons de cinéma et
  laisse de la place aux longs titres de films.
- **Barlow** 400, 500, 600 : tout le reste.

| Rôle | Taille / interligne |
|---|---|
| Titre d'accueil | 48 à 88 px / 0,95 |
| Titre de page | 36 à 48 px / 1 |
| Titre de section | 28 à 36 px / 1,1 |
| Titre de film | 20 px / 1,25 |
| Texte d'introduction | 20 px / 1,5 |
| Texte | 16 px / 1,5 |
| Détail (année, genres, notes) | 14 px / 1,4 |

Lignes de 65 caractères au plus. Pas de texte en capitales ni de surtitre au-dessus des titres.

## Espacement

Échelle de 4 px : 4, 8, 12, 16, 24, 32, 48, 64, 96. Largeur du contenu : 1120 px. Marges latérales :
16 px sur téléphone, 32 px au-delà. Entre sections : 64 px sur téléphone, 96 px sur ordinateur.

## Formes et profondeur

- Rayon de 4 px pour les boutons, champs et vignettes ; cercle uniquement pour les cases de choix.
- Pas d'ombre, sauf sous les suggestions de recherche, qui passent au-dessus de la page.
- Des filets séparent les listes. On n'encadre pas chaque élément dans une carte.

## Composants

- **Bouton principal** : fond jaune, texte encre (inversé sur l'aplat jaune). Survol : `jaune-vif`.
- **Bouton secondaire** : contour `bord`, fond transparent. Survol : `surface-haute`.
- **Bouton discret** : texte souligné.
- **Désactivé** : `surface-haute` et texte `discret`, avec la raison écrite à côté.
- **Focus** : contour de 2 px décalé de 2 px, jaune sur sombre, encre sur jaune.
- **Champ de recherche** : 56 px de haut, libellé visible.
- **Film à choisir** : titre, année et genres ; une case ronde se remplit de jaune une fois choisi.
- **Recommandation** : ligne numérotée séparée par un filet, rang en grand, note et lien IMDb à droite.
- Zones tactiles de 44 px au moins.

## Images et icônes

Pas d'affiches de films pour l'instant : la typographie porte la page. Si elles sont ajoutées plus tard,
elles se placent à gauche du titre, au format 2:3. Icônes en trait simple dessinées en SVG, jamais d'emoji.

## Mouvement

Transitions de couleur de 150 ms. Pas d'apparition au défilement. Rien ne bouge si l'utilisateur a
demandé de réduire les animations.
