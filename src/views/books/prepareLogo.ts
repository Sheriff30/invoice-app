const MOST_WIDTH = 480;
const MOST_HEIGHT = 160;
const MOST_LETTERS = 90_000;

/** A logo small enough to travel with every document, as a data address. Null when the file isn't a picture. */
export async function prepareLogo(file: File): Promise<string | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  let scale = Math.min(1, MOST_WIDTH / image.width, MOST_HEIGHT / image.height);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Safari writes a PNG when it can't write WebP: both are allowed.
    const url = canvas.toDataURL('image/webp', 0.9);
    if (url.length <= MOST_LETTERS) return url;
    scale *= 0.7;
  }
  return null;
}
