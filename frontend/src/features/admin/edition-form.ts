import {
  isExternal,
  type BannerPattern,
  type EditionType,
  type Prestige,
} from '@arrakis/backend/domain';
import type { SeasonStatus } from './admin.ts';

export const EDITION_TYPES: readonly EditionType[] = [
  'league_div1',
  'league_div2',
  'inhouse',
  'tournament',
  'lan',
  'external_lan',
  'external_event',
];

export const PRESTIGES: readonly Prestige[] = ['normal', 'premium', 'championship'];

/** Ce qu'un admin saisit d'une édition (contrat `createEditionRequest`). */
export interface EditionDetails {
  readonly name: string;
  readonly subtitle: string | null;
  readonly type: EditionType;
  readonly date: string;
  /** À Paris (HH:MM), ou null. Absente tant que la base en ligne ne la connaît pas (ADR 0067). */
  readonly startTime?: string | null;
  readonly seasonId: string | null;
  readonly prestige: Prestige;
  readonly location: string | null;
  readonly url: string | null;
  readonly description: string | null;
  /** null : le motif de son type (`bannerPatternOf`). */
  readonly bannerPattern: BannerPattern | null;
  readonly streamed: boolean;
  readonly capacity: number | null;
  readonly arrakisWon: boolean | null;
  readonly participantIds: readonly string[];
}

/** Un joueur à choisir dans une liste. */
export interface ListedPlayer {
  readonly id: string;
  readonly nickname: string;
}

/** Ce que lit le formulaire : l'édition à modifier (ou null), les saisons et les joueurs. */
export interface EditionForm {
  readonly edition:
    | (EditionDetails & {
        readonly version: number;
        /** Instant ISO de sa clôture (ADR 0013), ou null. */
        readonly closedAt: string | null;
        /** Son MVP de soirée, ou null ; il se change à part (ADR 0050). */
        readonly eventMvpPlayerId: string | null;
      })
    | null;
  readonly seasons: readonly {
    readonly id: string;
    readonly name: string;
    readonly status: SeasonStatus;
  }[];
  /** La base sait enregistrer une heure de début ; vrai sans aucune édition. */
  readonly knowsStartTime: boolean;
  /** La base a les séries (ADR 0074) : sans elles, la feuille d'un match garde sa case « Finale ». */
  readonly knowsSeries: boolean;
  /** Les joueurs non fusionnés, par pseudo. */
  readonly players: readonly ListedPlayer[];
}

/** L'édition est dans une saison clôturée : l'écran avertit avant d'en changer les résultats (ADR 0049, ADR 0050). */
export const inClosedSeason = ({ edition, seasons }: EditionForm): boolean =>
  seasons.some((s) => s.id === edition?.seasonId && s.status === 'closed');

/** Une édition vide, datée de ce jour, dans la saison ouverte s'il y en a une. */
export function blankEdition(today: string, form: EditionForm): EditionDetails {
  return {
    name: '',
    subtitle: null,
    type: 'inhouse',
    date: today,
    ...(form.knowsStartTime && { startTime: null }),
    seasonId: form.seasons.find((s) => s.status === 'open')?.id ?? null,
    prestige: 'normal',
    location: null,
    url: null,
    description: null,
    bannerPattern: null,
    streamed: false,
    capacity: null,
    arrakisWon: null,
    participantIds: [],
  };
}

/**
 * Ce qui part au serveur : un événement externe garde ses participants et sa
 * victoire ; les autres n'en ont pas.
 */
export function toSend(details: EditionDetails): EditionDetails {
  return isExternal(details.type) ? details : { ...details, participantIds: [], arrakisWon: null };
}
