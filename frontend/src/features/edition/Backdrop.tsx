import { bannerPatternOf } from '@arrakis/backend/domain';
import { EditionBanner } from '../../shared/banner/EditionBanner.tsx';
import { ChampionSplash } from '../../shared/components/ChampionSplash.tsx';
import type { EditionHeader } from './edition.ts';

/**
 * Le fond de la bannière : le ciel étoilé de la charte (ADR 0076), puis le champion de l'événement ;
 * sans champion à montrer, le dessin de son motif. Un décor : un lecteur d'écran l'ignore.
 */
export function Backdrop({
  edition,
  champion,
}: {
  /** Null pendant la lecture : le ciel seul. */
  readonly edition: Pick<EditionHeader, 'type' | 'bannerPattern'> | null;
  readonly champion: string | null;
}) {
  return (
    <div className="ev-backdrop ak-sky" aria-hidden="true">
      {champion !== null ? (
        <ChampionSplash champion={champion} loading="eager" />
      ) : (
        edition && <EditionBanner pattern={bannerPatternOf(edition)} />
      )}
    </div>
  );
}
