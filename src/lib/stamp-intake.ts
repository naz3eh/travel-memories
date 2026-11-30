export const STAMP_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const STAMP_PHOTO_MAX_BYTES = 25 * 1024 * 1024;
export const STAMP_PHOTO_READ_ERROR =
  "We couldn't read this photo. Try a JPEG, PNG or WebP. On iPhone, set Camera > Formats to Most Compatible or export as JPEG.";

export function validateStampPhoto(file: Pick<File, "type" | "name" | "size">): string | null {
  if (file.size > STAMP_PHOTO_MAX_BYTES) return "This photo is over 25 MB. Choose a smaller photo and try again.";
  const supported = file.type
    ? STAMP_PHOTO_ACCEPT.split(",").includes(file.type)
    : /\.(?:jpe?g|png|webp)$/i.test(file.name);
  return supported && file.size > 0 ? null : STAMP_PHOTO_READ_ERROR;
}

export function getStampWorkingSize(width: number, height: number) {
  const scale = Math.min(1, 2400 / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function decodeStampPhoto(src: string): Promise<HTMLImageElement> {
  const photo = new Image();
  photo.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    photo.onerror = () => reject(new Error(STAMP_PHOTO_READ_ERROR));
    photo.onload = () => photo.naturalWidth && photo.naturalHeight
      ? resolve()
      : reject(new Error(STAMP_PHOTO_READ_ERROR));
    photo.src = src;
  });
  photo.onload = photo.onerror = null;
  return photo;
}

export async function readStampPhoto(file: File): Promise<HTMLImageElement> {
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reader.onabort = () => reject(new Error(STAMP_PHOTO_READ_ERROR));
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error(STAMP_PHOTO_READ_ERROR));
    reader.readAsDataURL(file);
  });

  const photo = await decodeStampPhoto(src);
  const { width, height } = getStampWorkingSize(photo.naturalWidth, photo.naturalHeight);
  if (width === photo.naturalWidth && height === photo.naturalHeight) return photo;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(STAMP_PHOTO_READ_ERROR);
  context.drawImage(photo, 0, 0, width, height);
  return decodeStampPhoto(canvas.toDataURL("image/png"));
}
