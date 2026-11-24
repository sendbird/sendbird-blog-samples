// Chatterly's own mark: a rounded speech bubble with three dots. Drawn here, no third-party artwork.
export function ChatterlyLogo({ size = 32, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <rect x="2" y="2" width="44" height="44" rx="14" fill="#4353d6" />
      <path
        d="M14 15.5h20a4.5 4.5 0 0 1 4.5 4.5v9a4.5 4.5 0 0 1-4.5 4.5H22.5l-6.3 4.6c-.7.5-1.7 0-1.7-.9v-3.8A4.5 4.5 0 0 1 9.5 29v-9a4.5 4.5 0 0 1 4.5-4.5Z"
        fill="#ffffff"
      />
      <circle cx="18" cy="24.5" r="2.2" fill="#4353d6" />
      <circle cx="24" cy="24.5" r="2.2" fill="#4353d6" />
      <circle cx="30" cy="24.5" r="2.2" fill="#e8573a" />
    </svg>
  );
}
