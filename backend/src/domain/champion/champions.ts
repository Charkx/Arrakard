/** Un champion de League of Legends : le personnage qu'un joueur joue dans un match. */
export interface Champion {
  /** Son nom officiel, celui du jeu en anglais (« K'Sante ») : le seul qui s'enregistre. */
  readonly name: string;
  /** Son identifiant chez Data Dragon, le service d'images de Riot (« KSante »). */
  readonly imageId: string;
}

/**
 * Tous les champions du jeu, par ordre alphabétique (Data Dragon 16.24.1). Quand Riot en sort
 * un : docs/operations/ajouter-un-champion.md.
 */
const NAMES: readonly string[] = [
  'Aatrox',
  'Ahri',
  'Akali',
  'Akshan',
  'Alistar',
  'Ambessa',
  'Amumu',
  'Anivia',
  'Annie',
  'Aphelios',
  'Ashe',
  'Aurelion Sol',
  'Aurora',
  'Azir',
  'Bard',
  "Bel'Veth",
  'Blitzcrank',
  'Brand',
  'Braum',
  'Briar',
  'Caitlyn',
  'Camille',
  'Cassiopeia',
  "Cho'Gath",
  'Corki',
  'Darius',
  'Diana',
  'Draven',
  'Dr. Mundo',
  'Ekko',
  'Elise',
  'Evelynn',
  'Ezreal',
  'Fiddlesticks',
  'Fiora',
  'Fizz',
  'Galio',
  'Gangplank',
  'Garen',
  'Gnar',
  'Gragas',
  'Graves',
  'Gwen',
  'Hecarim',
  'Heimerdinger',
  'Hwei',
  'Illaoi',
  'Irelia',
  'Ivern',
  'Janna',
  'Jarvan IV',
  'Jax',
  'Jayce',
  'Jhin',
  'Jinx',
  "Kai'Sa",
  'Kalista',
  'Karma',
  'Karthus',
  'Kassadin',
  'Katarina',
  'Kayle',
  'Kayn',
  'Kennen',
  "Kha'Zix",
  'Kindred',
  'Kled',
  "Kog'Maw",
  "K'Sante",
  'LeBlanc',
  'Lee Sin',
  'Leona',
  'Lillia',
  'Lissandra',
  'Locke',
  'Lucian',
  'Lulu',
  'Lux',
  'Malphite',
  'Malzahar',
  'Maokai',
  'Master Yi',
  'Mel',
  'Milio',
  'Miss Fortune',
  'Mordekaiser',
  'Morgana',
  'Naafiri',
  'Nami',
  'Nasus',
  'Nautilus',
  'Neeko',
  'Nidalee',
  'Nilah',
  'Nocturne',
  'Nunu & Willump',
  'Olaf',
  'Orianna',
  'Ornn',
  'Pantheon',
  'Poppy',
  'Pyke',
  'Qiyana',
  'Quinn',
  'Rakan',
  'Rammus',
  "Rek'Sai",
  'Rell',
  'Renata Glasc',
  'Renekton',
  'Rengar',
  'Riven',
  'Rumble',
  'Ryze',
  'Samira',
  'Sejuani',
  'Senna',
  'Seraphine',
  'Sett',
  'Shaco',
  'Shen',
  'Shyvana',
  'Singed',
  'Sion',
  'Sivir',
  'Skarner',
  'Smolder',
  'Sona',
  'Soraka',
  'Swain',
  'Sylas',
  'Syndra',
  'Tahm Kench',
  'Taliyah',
  'Talon',
  'Taric',
  'Teemo',
  'Thresh',
  'Tristana',
  'Trundle',
  'Tryndamere',
  'Twisted Fate',
  'Twitch',
  'Udyr',
  'Urgot',
  'Varus',
  'Vayne',
  'Veigar',
  "Vel'Koz",
  'Vex',
  'Vi',
  'Viego',
  'Viktor',
  'Vladimir',
  'Volibear',
  'Warwick',
  'Wukong',
  'Xayah',
  'Xerath',
  'Xin Zhao',
  'Yasuo',
  'Yone',
  'Yorick',
  'Yunara',
  'Yuumi',
  'Zaahen',
  'Zac',
  'Zed',
  'Zeri',
  'Ziggs',
  'Zilean',
  'Zoe',
  'Zyra',
];

/** Les images dont l'identifiant n'est pas le nom sans espaces ni ponctuation. */
const IMAGE_IDS: ReadonlyMap<string, string> = new Map([
  ["Bel'Veth", 'Belveth'],
  ["Cho'Gath", 'Chogath'],
  ["Kai'Sa", 'Kaisa'],
  ["Kha'Zix", 'Khazix'],
  ['LeBlanc', 'Leblanc'],
  ['Wukong', 'MonkeyKing'],
  ['Nunu & Willump', 'Nunu'],
  ['Renata Glasc', 'Renata'],
  ["Vel'Koz", 'Velkoz'],
]);

/** Les autres façons d'écrire un champion, vers son nom officiel : en français, en court, ou mal. */
export const OTHER_SPELLINGS: ReadonlyMap<string, string> = new Map([
  ['Maître Yi', 'Master Yi'],
  ['Nunu et Willump', 'Nunu & Willump'],
  ['Jarvan', 'Jarvan IV'],
  ['Mundo', 'Dr. Mundo'],
  ['Zaheen', 'Zaahen'],
]);

export const CHAMPIONS: readonly Champion[] = NAMES.map((name) => ({
  name,
  imageId: IMAGE_IDS.get(name) ?? name.replace(/[\s'.]/g, ''),
}));

/** Ce qui identifie un champion par son nom : ni casse, ni accents, ni espaces, ni ponctuation. */
const championKey = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\p{M}\p{Dash}\s'‘’`´.&]/gu, '')
    .toLowerCase();

const BY_KEY: ReadonlyMap<string, Champion> = new Map(
  CHAMPIONS.flatMap((champion) => {
    const others = [...OTHER_SPELLINGS].filter(([, name]) => name === champion.name);
    return [champion.name, champion.imageId, ...others.map(([spelling]) => spelling)].map(
      (written) => [championKey(written), champion] as const,
    );
  }),
);

/**
 * Le champion que désigne un nom écrit à la main, ou undefined s'il n'existe pas. Rien n'est
 * deviné : « Garenn » n'est pas Garen.
 */
export const findChampion = (written: string): Champion | undefined =>
  BY_KEY.get(championKey(written));

/** Le nom officiel de ce champion ; un nom hors de la liste reste comme il est écrit. */
export const championName = (written: string): string => findChampion(written)?.name ?? written;
