/**
 * Icônes de champion, servies par Data Dragon (le service d'images de Riot),
 * comme en v1. Le nom saisi dans les feuilles de résultats ne correspond pas
 * toujours à l'identifiant de l'image : la table ci-dessous fait le lien.
 */

/** Version des images. Une version plus ancienne n'a pas les derniers champions. */
const DDRAGON_VERSION = '16.12.1';

/**
 * Nom tel qu'il est saisi → identifiant Data Dragon, quand la règle générale ne suffit pas.
 * De plusieurs graphies d'un champion, celle du jeu vient en premier : `championName` la rend.
 */
const IMAGE_ID: Readonly<Record<string, string>> = {
  'Jarvan IV': 'JarvanIV',
  Jarvan: 'JarvanIV',
  "Kha'Zix": 'Khazix',
  "Kai'Sa": 'Kaisa',
  "Vel'Koz": 'Velkoz',
  "Cho'Gath": 'Chogath',
  "Kog'Maw": 'KogMaw',
  'Kog Maw': 'KogMaw',
  "Rek'Sai": 'RekSai',
  "Bel'Veth": 'Belveth',
  "K'Sante": 'KSante',
  'Dr. Mundo': 'DrMundo',
  'Aurelion Sol': 'AurelionSol',
  'Lee Sin': 'LeeSin',
  'Master Yi': 'MasterYi',
  'Miss Fortune': 'MissFortune',
  'Tahm Kench': 'TahmKench',
  'Twisted Fate': 'TwistedFate',
  'Xin Zhao': 'XinZhao',
  Wukong: 'MonkeyKing',
  'Nunu & Willump': 'Nunu',
  'Renata Glasc': 'Renata',
  LeBlanc: 'Leblanc',
  Zaahen: 'Zaahen',
  Zaheen: 'Zaahen',
};

/** L'identifiant Data Dragon d'un champion : la table, sinon le nom sans espaces ni ponctuation. */
export function championImageId(name: string): string {
  return IMAGE_ID[name] ?? name.replace(/['\s.\-&]/g, '').replace(/^./, (c) => c.toUpperCase());
}

/** Le nom d'un champion comme le jeu l'écrit : « KSante » devient « K'Sante ». */
export function championName(name: string): string {
  const id = championImageId(name);
  return Object.keys(IMAGE_ID).find((typed) => IMAGE_ID[typed] === id) ?? name;
}

export function championIconUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${championImageId(name)}.png`;
}
