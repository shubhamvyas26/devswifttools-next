type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
};

/** An option toggle, drawn as a pressable chip that lights up when on. */
export default function Checkbox({ checked, onChange, label }: CheckboxProps) {
  return (
    <button type="button" className="chip" aria-pressed={checked} onClick={() => onChange(!checked)}>
      <i className="dot" aria-hidden="true" />
      {label}
    </button>
  );
}
