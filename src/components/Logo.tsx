export const MUSE_LOGO_SRC = '/assets/aistudio/1798298791149_3357ed35.jpg';

export function MuseLogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <img
      src={MUSE_LOGO_SRC}
      alt="MUSE AI PK logo"
      referrerPolicy="no-referrer"
      className={`object-contain rounded-md shrink-0 ${className}`}
    />
  );
}

