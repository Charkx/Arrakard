import { describe, expect, it } from 'vitest';
import {
  championName,
  CHAMPIONS,
  findChampion,
  OTHER_SPELLINGS,
} from '#domain/champion/champions.ts';

describe('findChampion', () => {
  it('rend le nom officiel et l’image d’un champion', () => {
    expect(findChampion('Ornn')).toEqual({ name: 'Ornn', imageId: 'Ornn' });
  });

  it.each([
    ['sans majuscule', 'ahri', 'Ahri'],
    ['tout en majuscules', 'LEE SIN', 'Lee Sin'],
    ['avec des espaces autour', '  Ornn ', 'Ornn'],
    ['sans apostrophe', 'ksante', "K'Sante"],
    ['avec une apostrophe courbe', 'Kai’Sa', "Kai'Sa"],
    ['avec un accent grave pour apostrophe', 'Kai`Sa', "Kai'Sa"],
    ['avec un espace pour apostrophe', 'Kog Maw', "Kog'Maw"],
    ['sans point', 'Dr Mundo', 'Dr. Mundo'],
    ['avec un tiret', 'Xin-Zhao', 'Xin Zhao'],
    ['sans « & »', 'Nunu Willump', 'Nunu & Willump'],
    ['avec les accents du français', 'Séraphine', 'Seraphine'],
  ])('reconnaît un nom écrit %s : « %s »', (_, written, name) => {
    expect(findChampion(written)?.name).toBe(name);
  });

  it.each([
    ['l’identifiant de son image', 'MonkeyKing', 'Wukong'],
    ['son nom français', 'Maître Yi', 'Master Yi'],
    ['son nom français', 'Nunu et Willump', 'Nunu & Willump'],
    ['son nom court', 'Nunu', 'Nunu & Willump'],
    ['son nom court', 'Renata', 'Renata Glasc'],
    ['son nom court', 'Jarvan', 'Jarvan IV'],
    ['son nom court', 'Mundo', 'Dr. Mundo'],
    ['une faute connue des anciens fichiers', 'Zaheen', 'Zaahen'],
  ])('reconnaît un champion par %s : « %s »', (_, written, name) => {
    expect(findChampion(written)?.name).toBe(name);
  });

  it.each(['Garenn', 'Gare', 'Ahri Ornn', '', ' ', '&'])('ne devine rien : « %s »', (written) => {
    expect(findChampion(written)).toBeUndefined();
  });
});

describe('championName', () => {
  it.each([
    ['KSante', "K'Sante"],
    ['Kaisa', "Kai'Sa"],
    ['Jarvan', 'Jarvan IV'],
    ['MonkeyKing', 'Wukong'],
    ['Zaheen', 'Zaahen'],
    ["K'Sante", "K'Sante"],
    ['Ahri', 'Ahri'],
    ['lee sin', 'Lee Sin'],
    ['Garenn', 'Garenn'],
  ])('écrit %s comme le jeu : %s', (typed, name) => {
    expect(championName(typed)).toBe(name);
  });
});

describe('la liste des champions', () => {
  it('a les 173 champions du jeu, chacun une fois', () => {
    expect(new Set(CHAMPIONS.map(({ name }) => name)).size).toBe(173);
    expect(CHAMPIONS).toHaveLength(173);
  });

  // Une graphie donnée à deux champions ne mènerait qu'au dernier : l'autre échouerait ici.
  it('aucune graphie ne désigne deux champions', () => {
    const spellings = [
      ...CHAMPIONS.flatMap(({ name, imageId }) => [
        [name, name],
        [imageId, name],
      ]),
      ...OTHER_SPELLINGS,
    ];

    const misleading = spellings.filter(
      ([written = '', name]) => findChampion(written)?.name !== name,
    );

    expect(misleading).toEqual([]);
  });
});
