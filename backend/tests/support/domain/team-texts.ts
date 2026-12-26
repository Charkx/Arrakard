import type { EditionType, TeamFact } from '#domain/index.ts';

/** Une équipe qui n'a jamais été renommée, sauf ce que le test précise. */
export const aTeam = (
  overrides: Partial<TeamFact> & Pick<TeamFact, 'id' | 'tag' | 'name'>,
): TeamFact => ({ archived: false, formerTags: [], formerNames: [], ...overrides });

/** ARK est devenue NOV, Arrakeen est devenue Nova ; Salusa n'a jamais changé. */
export const RENAMED_TEAMS: readonly TeamFact[] = [
  aTeam({
    id: '00000000-0000-4000-8000-00000000e001',
    tag: 'NOV',
    name: 'Nova',
    formerTags: ['ARK', 'OLD'],
    formerNames: ['Arrakeen', 'Ark'],
  }),
  aTeam({ id: '00000000-0000-4000-8000-00000000e002', tag: 'SAL', name: 'Salusa' }),
  // Déjà homonyme avant l'ADR 0068 : ses matchs vont à l'équipe qui retient ce nom.
  aTeam({ id: '00000000-0000-4000-8000-00000000e003', tag: 'AUT', name: 'Arrakeen' }),
];

/**
 * Ce qu'un texte de match devient, une fois ses équipes renommées (ADR 0068). La règle existe
 * dans le domaine (`currentTeamText`) et en SQL (`current_team_text`) : ces cas vérifient les deux.
 */
export const TEAM_TEXT_CASES: readonly {
  readonly why: string;
  readonly type?: EditionType;
  readonly text: string;
  readonly current: string;
}[] = [
  { why: 'un ancien tag donne le tag actuel', text: 'ARK', current: 'NOV' },
  { why: 'un tag encore plus ancien aussi', text: 'OLD', current: 'NOV' },
  { why: 'un ancien nom donne le nom actuel', text: 'Arrakeen', current: 'Nova' },
  { why: 'ni la casse ni les espaces autour ne comptent', text: ' arrakeen ', current: 'Nova' },
  { why: 'un texte ancien tag et ancien nom se lit comme un tag', text: 'ark', current: 'NOV' },
  { why: 'un tag actuel ne change pas', text: 'SAL', current: 'SAL' },
  { why: 'un nom actuel ne change pas, tel qu’il est écrit', text: ' salusa', current: ' salusa' },
  { why: 'un texte inconnu ne change pas', text: 'Mystère', current: 'Mystère' },
  {
    why: 'en tournoi, un ancien tag se lit aussi',
    type: 'tournament',
    text: 'ARK',
    current: 'NOV',
  },
  { why: 'une équipe d’un soir garde son nom', type: 'inhouse', text: 'ARK', current: 'ARK' },
  { why: 'une équipe de LAN aussi', type: 'lan', text: 'Arrakeen', current: 'Arrakeen' },
];
