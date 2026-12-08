import type { LicensedImage } from "../lib/schema";
import { useI18n } from "../i18n/useI18n";
import { assetUrl } from "../lib/animals";

interface Props {
  image: LicensedImage;
  className?: string;
}

export function TrackImage({ image, className }: Props) {
  return (
    <figure className={className ?? "photo"}>
      <picture>
        <source type="image/avif" srcSet={assetUrl(image.avif)} />
        <source type="image/webp" srcSet={assetUrl(image.webp)} />
        <img src={assetUrl(image.webp)} alt={image.alt} />
      </picture>
      <figcaption>
        <PhotoCredit image={image} />
      </figcaption>
    </figure>
  );
}

export function PhotoCredit({ image }: { image: LicensedImage }) {
  const { t } = useI18n();
  return (
    <span className="credit">
      {t("photo.credit")}: {image.author},{" "}
      <a href={image.sourceUrl} rel="noopener noreferrer">
        {image.commonsTitle.replace(/^File:/, "")}
      </a>
      ,{" "}
      <a href={image.licenseUrl} rel="noopener noreferrer">
        {image.license}
      </a>
      . {image.changes}
    </span>
  );
}
