import { useRef, useState } from 'react';
import { Button } from '@stechad/ui/button';

// An organization can't be closed while a payroll payment is unfinished or its wallet holds money. The dialog shows the server's
// sentence and keeps what was typed; `way` adds the button to the wallet, which is on the same page.
export function useWalletRefusal(close: () => void) {
  const [refused, setRefused] = useState(false), returnFocus = useRef<HTMLElement | null>(null);
  const open = (button: HTMLElement) => { returnFocus.current = button; setRefused(false); };
  const watch = async (closing: Promise<unknown>) => {
    setRefused(false); // a new try, or the next step after one that worked
    try { return await closing; }
    catch (cause) { setRefused(Boolean((cause as { code?: string } | null)?.code?.startsWith('PAYROLL_'))); throw cause; }
  };
  const go = () => { returnFocus.current = document.getElementById('payroll-wallet') || returnFocus.current; close(); };
  const way = refused && <Button type="button" variant="link" className="h-auto p-0" onClick={go}>Go to the payroll wallet</Button>;
  return { open, watch, way, returnFocus };
}
