/** Red asterisk after a required field's label (decorative; the control carries `aria-required`). */
export function RequiredMark() {
  return (
    <span aria-hidden className="text-destructive">
      *
    </span>
  );
}
