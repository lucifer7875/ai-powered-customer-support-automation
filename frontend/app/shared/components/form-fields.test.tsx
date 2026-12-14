import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { TextField } from './form-fields';

interface Values {
  name: string;
  code: string;
  note: string;
}

function Form() {
  const { control } = useForm<Values>({ defaultValues: { name: '', code: '', note: '' } });
  return (
    <form>
      <TextField control={control} name="name" label="Name" rules={{ required: 'Required' }} />
      <TextField
        control={control}
        name="code"
        label="Code"
        required
        rules={{ validate: (v) => !!v || 'Required' }}
      />
      <TextField control={control} name="note" label="Note (optional)" />
    </form>
  );
}

describe('form fields', () => {
  it('should mark required fields with a red asterisk and leave optional ones unmarked', () => {
    const { container } = render(<Form />);

    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('Code')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('Note (optional)')).not.toHaveAttribute('aria-required');
    // The mark sits beside the label (not in it) and is hidden from screen readers.
    const marks = container.querySelectorAll('span[aria-hidden].text-destructive');
    expect([...marks].map((m) => m.textContent)).toEqual(['*', '*']);
  });
});
