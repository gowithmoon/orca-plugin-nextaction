import { t } from "../../shared/l10n/l10n";
import { shareCardCss, shareCardWidth } from "./share-card-style";

const pngType = "image/png";
const scale = 2;

export async function renderShareCardPng(card: HTMLElement): Promise<Blob> {
  const height = Math.ceil(card.getBoundingClientRect().height);
  if (height <= 0) throw new Error(t("The share card is not visible."));

  const clone = card.cloneNode(true) as HTMLElement;
  for (const control of clone.querySelectorAll("[data-share-preview-only]")) {
    control.remove();
  }
  const html = new XMLSerializer().serializeToString(clone);
  const width = shareCardWidth;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">
    <foreignObject width="${width}" height="${height}">
      <div xmlns="http://www.w3.org/1999/xhtml"><style>${shareCardCss}</style>${html}</div>
    </foreignObject>
  </svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(t("The canvas is not available."));
  context.drawImage(image, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(t("Could not create the PNG image.")));
    }, pngType);
  });
}

export async function copyShareImage(card: HTMLElement) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error(t("The image clipboard is not available."));
  }
  const png = renderShareCardPng(card);
  const writeWithActivation = async () =>
    navigator.clipboard.write([new ClipboardItem({ [pngType]: png })]);
  await Promise.all([png, writeWithActivation()]);
}
