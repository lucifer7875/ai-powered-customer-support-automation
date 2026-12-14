import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { Button } from '~/shared/components/ui/button';
import { Input } from '~/shared/components/ui/input';
import { cn } from '~/shared/lib/utils';

/** Password field with a show / hide toggle; paste and password managers stay allowed. */
export function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input type={visible ? 'text' : 'password'} className={cn('pr-11', className)} {...props} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-1 right-1 text-muted-foreground hover:text-foreground"
        aria-label="Show password"
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon className="transition-transform duration-200 ease-soft" aria-hidden />
      </Button>
    </div>
  );
}
