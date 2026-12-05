// Reads a photo the gardener picked, fixes its orientation, and shrinks it to a JPEG
// small enough to send quickly from a phone (and within the size Claude reads without resizing).
export async function loadPhoto(file, maxEdge = 1400, quality = 0.85) {
  if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) throw new Error(`${file.name} isn't an image.`);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Couldn't read ${file.name}. Try a JPEG or PNG (on iPhone, Settings › Camera › Formats › Most Compatible).`));
      img.src = URL.createObjectURL(file);
    });
  }
  const w0 = bitmap.width, h0 = bitmap.height;
  const scale = Math.min(1, maxEdge / Math.max(w0, h0));
  const w = Math.round(w0 * scale), h = Math.round(h0 * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), w, h, name: file.name };
}

// A smaller copy for saving in the browser.
export async function shrink(photo, maxEdge = 900, quality = 0.8) {
  if (Math.max(photo.w, photo.h) <= maxEdge) return photo;
  const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = photo.dataUrl; });
  const scale = maxEdge / Math.max(photo.w, photo.h);
  const w = Math.round(photo.w * scale), h = Math.round(photo.h * scale);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return { ...photo, dataUrl: c.toDataURL("image/jpeg", quality), w, h };
}
