/** Shrinks a photo to a small square (centre-cropped) so avatars do not carry the full 2 MB upload. */
export async function makeThumbnail(source: Blob, size = 96): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return source; // no canvas: the original still works

    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);

    return await new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob ?? source), 'image/jpeg', 0.82));
  } finally {
    bitmap.close();
  }
}
