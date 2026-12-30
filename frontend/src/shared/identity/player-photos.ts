import { createContext } from 'react';
import { imageStore, useImages, useShownImage, type ImageStore } from './image-store.ts';

/** Les photos des joueurs (ADR 0075). Sans source de photos, chacun a ses initiales. */
export const PhotosContext = createContext<ImageStore>(imageStore(() => Promise.resolve(null)));

export const usePlayerPhotos = () => useImages(PhotosContext);

/** La photo d'un joueur, et de quoi dire qu'elle n'a pas chargé : null laisse place aux initiales. */
export function useShownPhoto(playerId: string | null) {
  const { image, onImageError } = useShownImage(PhotosContext, playerId);
  return { photo: image, onPhotoError: onImageError };
}
