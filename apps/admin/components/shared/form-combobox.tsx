"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@repo/ui/components/command";
import FormLabel from "./form-label";

export interface FormComboboxOption {
  value: string;
  label: string;
}

interface FormComboboxProps {
  label: ReactNode;
  value?: string;
  onChange?: (value: string) => void;
  options: FormComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  /** Shown when the search matches nothing; a hint beats a bare "No results". */
  emptyMessage?: ReactNode;
  loading?: boolean;
  required?: boolean;
  disabled?: boolean;
  error?: string;
}

/** FormSelect with a search box: for lists long enough to need filtering. */
export function FormCombobox({
  label,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  searchPlaceholder = "Search…",
  emptyMessage = "No results.",
  loading,
  required,
  disabled,
  error,
}: FormComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <div className="space-y-2">
      <FormLabel label={label} required={required} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border/60 bg-[#F6F8F6] px-4 text-left text-base outline-none transition-all",
              "focus-visible:bg-white focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-60",
              open && "bg-white ring-1",
              error ? "focus-visible:border-danger-red focus-visible:ring-danger-red" : "focus-visible:border-primary focus-visible:ring-primary",
              open && (error ? "border-danger-red ring-danger-red" : "border-primary ring-primary"),
            )}
          >
            <span className={cn("truncate", selected ? "text-foreground" : "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
            {loading ? <Loader2 className="size-4 shrink-0 animate-spin text-zinc-400" /> : <ChevronDown className="size-4 shrink-0 opacity-50" />}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
          <Command>
            <CommandInput placeholder={searchPlaceholder} />
            <CommandList className="max-h-70">
              <CommandEmpty className="px-4 py-6 text-center text-sm text-zinc-500">{loading ? "Loading…" : emptyMessage}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    data-checked={option.value === value}
                    onSelect={() => {
                      onChange?.(option.value);
                      setOpen(false);
                    }}
                    className="h-11 cursor-pointer px-4"
                  >
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <div className="flex h-4 items-start pt-1">{error && <span className="max-w-full text-xs text-danger-red">{error}</span>}</div>
    </div>
  );
}
