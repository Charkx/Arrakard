/** Le nom affiché d'une formule, d'après son numéro (glossaire) ; la formule d'origine a le 0. */
export const formulaName = (formulaNumber: number): string => `v1.${String(formulaNumber)}`;
