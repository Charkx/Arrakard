import { bannerPatternOf } from '@arrakis/backend/domain';
import { EditionBanner } from '../../shared/banner/EditionBanner.tsx';
import { PageBackdrop } from '../../shared/banner/PageBackdrop.tsx';
import { ChampionSplash } from '../../shared/components/ChampionSplash.tsx';
import type { EditionHeader } from './edition.ts';

/**
 * Le fond de la bannière : le champion de l'événement ; sans champion à montrer, le dessin de son
 * motif.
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
    <PageBackdrop>
      {champion !== null ? (
        <ChampionSplash champion={champion} loading="eager" />
      ) : (
        edition && <EditionBanner pattern={bannerPatternOf(edition)} />
      )}
    </PageBackdrop>
  );
}
