/** La taille d'un logo envoyé : les proportions de l'écu, au double de sa plus grande taille. */
export const LOGO_SIZE = { width: 300, height: 336 };

/** Comment une image se place dans l'écu, en pourcentages. */
export interface LogoFrame {
  /** 100 : l'image remplit l'écu. En dessous, un bord laisse voir sa couleur. */
  readonly size: number;
  /** Le décalage depuis le centre, en part de la largeur et de la hauteur de l'écu. */
  readonly x: number;
  readonly y: number;
}

export const CENTERED: LogoFrame = { size: 100, x: 0, y: 0 };

/** Dessine l'image cadrée : ce que montre le canevas est exactement ce qui part au serveur. */
export function drawLogo(canvas: HTMLCanvasElement, image: ImageBitmap, frame: LogoFrame): void {
  const { width, height } = LOGO_SIZE;
  const scale = Math.max(width / image.width, height / image.height) * (frame.size / 100);
  const drawn = {
    width: Math.round(image.width * scale),
    height: Math.round(image.height * scale),
  };
  const context = canvas.getContext('2d');
  context?.clearRect(0, 0, width, height);
  context?.drawImage(
    image,
    Math.round((width - drawn.width) / 2 + (width * frame.x) / 100),
    Math.round((height - drawn.height) / 2 + (height * frame.y) / 100),
    drawn.width,
    drawn.height,
  );
}

/** L'image du canevas en base64 : en WebP, ou en PNG si le navigateur ne sait pas l'écrire. */
export const encodeLogo = (canvas: HTMLCanvasElement): string =>
  canvas.toDataURL('image/webp', 0.9).replace(/^.*,/, '');
