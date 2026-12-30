import { createContext } from 'react';
import { imageStore, useImages, useShownImage, type ImageStore } from './image-store.ts';

/** Les logos des équipes permanentes (ADR 0079). Sans source de logos, chaque écu garde son tag. */
export const LogosContext = createContext<ImageStore>(imageStore(() => Promise.resolve(null)));

export const useTeamLogos = () => useImages(LogosContext);

/** Le logo d'une équipe, et de quoi dire qu'il n'a pas chargé : null laisse place au tag. */
export function useShownLogo(teamId: string | undefined) {
  const { image, onImageError } = useShownImage(LogosContext, teamId ?? null);
  return { logo: image, onLogoError: onImageError };
}
