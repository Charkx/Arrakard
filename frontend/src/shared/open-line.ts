import { useState } from 'react';
import { useLocation, useNavigate, type Location } from 'react-router-dom';

type OpenLines = Readonly<Record<string, boolean>>;

/**
 * Une ligne qui s'ouvre. Celles qu'on a ouvertes ou fermées se retiennent dans l'étape de
 * l'historique du navigateur, pas dans l'adresse : au Retour, la page a la même hauteur qu'au
 * départ, et la position se retrouve.
 */
export function useOpenLine(id: string, isOpenAtFirst = false) {
  const location = useLocation() as Location<{ readonly openLines?: OpenLines } | null>;
  const navigate = useNavigate();
  const openLines = location.state?.openLines ?? {};
  // À part : le routeur met un instant à changer d'étape, la ligne s'ouvre tout de suite.
  const [isOpen, setIsOpen] = useState(openLines[id] ?? isOpenAtFirst);
  const toggle = () => {
    setIsOpen(!isOpen);
    void navigate(location, {
      replace: true,
      state: { ...location.state, openLines: { ...openLines, [id]: !isOpen } },
    });
  };
  return { isOpen, toggle };
}
