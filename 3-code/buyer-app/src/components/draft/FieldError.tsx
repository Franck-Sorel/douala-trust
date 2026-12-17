export function FieldError({
  id,
  message,
}: {
  id: string | undefined;
  message: string | undefined;
}) {
  if (!message || !id) return null;
  return (
    <span id={id} className="field__error">
      {message}
    </span>
  );
}
