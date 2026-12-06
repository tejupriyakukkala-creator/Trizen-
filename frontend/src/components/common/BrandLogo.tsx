import servicehubLogo from '@/assets/servicehub-logo.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
  subtitle?: string;
}

export function BrandLogo({ size = 'md', onDark = false, subtitle }: BrandLogoProps) {
  const heightClass =
    size === 'sm' ? 'h-8' : size === 'lg' ? 'h-14' : 'h-10';

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={
          onDark
            ? 'rounded-xl bg-white px-2.5 py-1.5 shadow-sm'
            : 'rounded-xl'
        }
      >
        <img
          src={servicehubLogo}
          alt="ServiceHub — Register • Verify • Grow"
          className={`${heightClass} w-auto object-contain select-none`}
        />
      </div>
      {subtitle && (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
          {subtitle}
        </span>
      )}
    </div>
  );
}
