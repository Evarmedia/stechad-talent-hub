import STECHADLogo from "./STECHADLogo";

type LoadingScreenProps = { label: string; detail?: string };

// Full-page wait state: brand mark, a quiet indeterminate bar and the task in words.
// The fade-in is delayed so fast loads never flash; reduced motion keeps the bar still.
export default function LoadingScreen({ label, detail }: LoadingScreenProps) {
  return <main role="status" aria-live="polite" className="flex min-h-screen items-center justify-center bg-muted/60 px-4">
    <div className="flex w-full max-w-xs flex-col items-center gap-6 text-center opacity-0 animate-[fade-in_0.3s_ease-out_0.15s_forwards] motion-reduce:animate-none motion-reduce:opacity-100">
      <STECHADLogo size={64} className="select-none" />
      <div role="progressbar" aria-label={label} className="relative h-1 w-40 overflow-hidden rounded-full bg-primary/10">
        <span className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-primary animate-loading-bar motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-40" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
    </div>
  </main>;
}
