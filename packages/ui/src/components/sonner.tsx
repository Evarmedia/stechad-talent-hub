import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

// One place for app notifications: bottom-right, each with a close button. Every toast
// starts with a written word (Done, Error, Note) so colour is never the only signal.
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "group toast !border-slate-200 !bg-white !text-slate-950 shadow-lg",
          title: "!text-slate-950",
          description: "!text-slate-600",
          success: "!border-emerald-200 !bg-emerald-50 [&_[data-icon]]:!text-emerald-700",
          error: "!border-red-200 !bg-red-50 [&_[data-icon]]:!text-red-700",
          info: "[&_[data-icon]]:!text-slate-600",
          actionButton: "!bg-primary !text-white hover:!bg-primary/90",
          cancelButton: "!bg-slate-100 !text-slate-700",
          closeButton: "!border-slate-200 !bg-white !text-slate-700",
        },
      }}
      {...props}
    />
  );
};

// Success and notes close after 4 seconds, errors after 5.
const notify = {
  success: (message: string) => toast.success("Done", { description: message, duration: 4000 }),
  info: (message: string) => toast.info("Note", { description: message, duration: 4000 }),
  error: (message: string) => toast.error("Error", { description: message, duration: 5000 }),
};

export { Toaster, toast, notify };
