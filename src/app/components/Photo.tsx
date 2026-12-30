import Image from 'next/image';

export default function Photo({
  image,
  sizes,
}: {
  image: { src: string; alt: string };
  sizes: string;
}) {
  return (
    <div className="plane" data-fx-plane={image.src}>
      <Image className="fallback" src={image.src} alt={image.alt} fill sizes={sizes} />
    </div>
  );
}
