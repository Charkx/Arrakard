import { useState } from 'react';

/** Le résultat d'un essai de copie : un objet neuf à chaque clic. */
export interface CopyResult {
  readonly copied: boolean;
  readonly attempt: number;
}

/** Copie un texte dans le presse-papiers, et dit si le dernier essai a marché. */
export function useCopy(text: string) {
  const [result, setResult] = useState<CopyResult | null>(null);
  const copy = () => {
    void copyText(text).then((copied) => {
      setResult((last) => ({ copied, attempt: (last?.attempt ?? 0) + 1 }));
    });
  };
  return { result, copy };
}

/** Un navigateur peut refuser la copie, ou ne pas avoir de presse-papiers (page sans HTTPS). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
