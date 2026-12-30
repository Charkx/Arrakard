# 0080 — Le récap vit dans la page de l'événement

- **Statut** : Accepté, complété le 2026-12-30 ; amende [0044](0044-le-recap-est-une-projection-publique.md) (points 3 et 4),
  [0046](0046-annoncer-apres-la-publication.md) (le lien annoncé),
  [0057](0057-l-apercu-discord-vient-d-une-fonction-vercel.md) (la page aperçue),
  [0062](0062-les-matchs-a-venir.md) et [0064](0064-match-annule-et-forfait.md) (la journée en
  cours), et [0070](0070-le-recap-nomme-les-nouveaux.md) (points 3 et 4)
- **Date** : 2026-12-30

> **Complété le 2026-12-30** (choix de Charly) : l'accueil ne dit plus, lui non plus, combien de
> joueurs changent de palier (point 5). L'admin le lit encore avant de publier, et la base le garde.

## Contexte

Une soirée se racontait à deux endroits : la page de l'édition donnait les matchs, celle du récap
disait qui montait. La maquette n'a plus qu'une page, qui fait revivre l'événement (#292).

L'ADR 0044 avait écarté cette fusion : une ligue publiée en cinq fois y empilerait cinq récaps, et
un lien devrait dire lequel. Il faut donc répondre à ces deux points. Et des liens `/recap/:id`
sont déjà partis sur Discord.

## Décision

1. **La page de l'événement montre un seul récap à la fois** : le dernier. S'il y en a plusieurs,
   elle dit lequel (« Récap 3 sur 5 · 12 décembre ») et mène au précédent et au suivant.
2. **L'adresse dit lequel** : `/event/:id?recap=<publication>`. C'est celle que l'accueil partage,
   que l'admin copie et que Discord annonce. Un récap inconnu ou vidé laisse la place au dernier.
3. **`/recap/:id` reste une adresse**, sans page : le site y retrouve l'édition et y mène. L'aperçu
   Discord de cette ancienne adresse marche aussi, et donne la nouvelle.
4. **Toute page d'événement a son aperçu de lien** : le nom de l'édition, puis son vainqueur, ou
   « Récap » si elle en a un, ou sa date. L'ancienne adresse d'un récap vidé donne celui de
   l'événement.
5. **Le récap ne nomme toujours que ceux qui montent et les nouveaux.** Quatre de chaque se voient,
   les autres se déplient. Le reste de la page montre ce que chacun a joué, jamais une baisse de note.
   **Elle ne dit plus combien de joueurs changent de palier** : à côté de ceux qui montent, ce
   nombre laisse deviner combien descendent. L'accueil le dit encore, et la base le garde.
6. **La page déduit le reste des matchs publiés** : exploits, équipes du soir, meilleurs KDA,
   tableau final. Ce sont des fonctions du domaine ; rien n'est enregistré.
7. **La rediffusion est le lien externe de l'édition**, qui existe déjà. Une fois des matchs
   publiés, ou l'événement externe terminé, si ce lien mène à une vidéo Twitch ou YouTube, la page
   propose de la revoir.
8. **Trois choses disparaissent de la page** : la « Journée en cours » d'une ligue, dont les
   prochains matchs et la liste des séries prennent la place ; la note de chaque équipe ; la liste
   des équipes d'un tournoi. Une équipe se lit dans ses séries, ou dans son classement s'il y en a un.

## Options écartées

- **Tous les récaps l'un sous l'autre** : une ligue de huit journées repousserait ses séries loin
  en bas.
- **Additionner les récaps d'une ligue** : un joueur monté puis redescendu aurait une somme que
  personne n'a publiée, et un total négatif apprendrait qui baisse.
- **Ne garder que le dernier récap** : les anciens liens montreraient d'autres noms que ceux
  annoncés.
- **Rediriger `/recap/:id` par `vercel.json`** : une règle ne connaît pas l'édition d'un récap.
- **Un champ de plus pour la rediffusion** : une migration et une commande, pour un second lien
  rarement utile une fois la soirée passée.

## Conséquences

- Aucune migration. Le site part **avant** les fonctions : jusque-là, l'annonce envoie l'ancienne
  adresse, qui marche. Dans l'autre ordre, l'annonce mènerait à la page de l'événement, sans dire
  quel récap.
- Un ancien lien demande une lecture de plus.
- Un seul lien par édition : mettre la rediffusion remplace le site de l'événement. Une page de
  chaîne Twitch reste un « site externe » : elle ne mène pas à la soirée. Une saison clôturée ne se
  modifie plus, donc ses éditions non plus.
- Les onglets disparaissent : un ancien lien `?tab=…` ouvre la page, sans plus. Le classement en
  points et le barème sont en bas, repliés.
- Les illustrations des champions viennent du site d'images de Riot, comme leurs icônes. Sans
  elles, il reste un fond uni.
