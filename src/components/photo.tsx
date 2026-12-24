import Image from "next/image";

type Props = { fileKey: string; alt: string; sizes: string; className?: string; eager?: boolean };

/** Fills its container. Uploads already come in two sizes and may be private, so they skip Next's shared image cache. */
export function Photo({ fileKey, alt, sizes, className = "", eager = false }: Props) {
  if (fileKey.startsWith("demo/")) return <Image src={`/${fileKey}`} alt={alt} fill preload={eager} sizes={sizes} className={className} />;
  const large = `/api/media/${fileKey}`;
  const small = large.replace(".webp", "-small.webp");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img src={small} srcSet={`${small} 800w, ${large} 1800w`} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className={`absolute inset-0 size-full ${className}`} />
  );
}
