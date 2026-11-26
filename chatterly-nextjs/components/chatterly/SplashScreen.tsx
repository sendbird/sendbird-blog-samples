import { ChatterlyLogo } from './ChatterlyLogo';

/** Shown while the chat code loads and while the browser checks whether it is signed in. */
export function SplashScreen({ label = 'Loading Chatterly…' }: { label?: string }) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-surface text-muted" role="status">
      <ChatterlyLogo size={56} />
      <p className="text-sm">{label}</p>
    </div>
  );
}
