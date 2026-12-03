import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
interface CampoProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function Field({ label, value, onChange, disabled, placeholder }: CampoProps & { placeholder?: string }) {
  return (
    <label className="hce-etiqueta">
      {label}
      <TextoInput value={value} onChange={e => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} />
    </label>
  );
}

export function FieldArea({ label, value, onChange, disabled, placeholder }: CampoProps & { placeholder?: string }) {
  return (
    <label className="hce-textos-compactos hce-linea-texto font-medium">
      <span>{label}</span>
      <TextoArea value={value} onChange={e => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} rows={2} />
    </label>
  );
}
