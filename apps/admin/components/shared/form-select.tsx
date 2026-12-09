import { cn } from "@repo/ui/lib/utils";
import FormLabel from "./form-label";
import FormError from "./form-error";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";

export interface FormSelectOption {
  value: string;
  label: string;
}

interface FormSelectProps {
  label: React.ReactNode;
  value?: string;
  onChange?: (value: string) => void;
  options: FormSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Open the list as soon as it mounts (e.g. when another control hands over to it). */
  defaultOpen?: boolean;
  required?: boolean;
  selectClassName?: string;
  error?: string;
}

export default function FormSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  disabled,
  defaultOpen,
  required,
  selectClassName,
  error,
}: FormSelectProps) {
  return (
    <div className="space-y-2">
      <FormLabel label={label} required={required} />
      <Select defaultOpen={defaultOpen} value={value ?? ""} onValueChange={(nextValue) => onChange?.(nextValue)}>
        <SelectTrigger
          disabled={disabled}
          className={cn(
            "w-full text-base h-11! px-4 rounded-xl border border-border/60 text-foreground",
            "bg-surface focus:bg-white outline-none transition-all  focus:ring-1!",
            error ? "focus:border-primary! focus:ring-primary!" : "focus:border-primary! focus:ring-primary!",
            // Same look as a read-only FormInput: keep the fill, fade the text (not the whole control).
            "disabled:opacity-100 disabled:text-foreground/60",
            selectClassName
          )}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper" className="w-(--radix-select-trigger-width) max-h-70">
          {options.map((opt) => (
            <SelectItem key={opt.value} className="h-11 px-4" value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FormError message={error} />
    </div>
  );
}
