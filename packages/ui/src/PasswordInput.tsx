import { forwardRef, useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from './components/input';
import { cn } from './lib/utils';

type Props = Omit<ComponentPropsWithoutRef<typeof Input>, 'type'> & {
  /** What the field holds, used in the toggle's name: "Show password", "Hide recovery codes". */
  revealLabel?: string;
};

// A password or secret field with an eye toggle inside it. The toggle keeps the
// field's value and caret, says its state with aria-pressed, and never submits the form.
const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput({ revealLabel = 'password', className, disabled, id, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <div className="relative">
    <Input ref={ref} id={id} type={visible ? 'text' : 'password'} disabled={disabled} className={cn('pr-11', className)} {...props} />
    <button
      type="button"
      aria-label={`${visible ? 'Hide' : 'Show'} ${revealLabel}`}
      aria-pressed={visible}
      aria-controls={id}
      disabled={disabled}
      onClick={() => setVisible(value => !value)}
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md border-0 bg-transparent p-0 shadow-none text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  </div>;
});

export default PasswordInput;
