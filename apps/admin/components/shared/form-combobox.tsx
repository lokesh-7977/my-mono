"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@repo/ui/components/command";
import FormLabel from "./form-label";
import FormError from "./form-error";
import { LoadMoreRow, useDropdownSearch, type RemoteOptions } from "./remote-list";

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
  /** Options searched and paged on the server; turns off filtering here. */
  remote?: RemoteOptions;
  /** Label for a value that isn't among the loaded options (e.g. a saved one on a later page). */
  selectedLabel?: string;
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
  remote,
  selectedLabel,
}: FormComboboxProps) {
  const [open, setOpen] = useState(false);
  /** Label of the option picked in this session, in case a later search drops it from the options. */
  const [pickedLabel, setPickedLabel] = useState<string>();
  const shownLabel = options.find((option) => option.value === value)?.label ?? (value ? pickedLabel ?? selectedLabel : undefined);

  const { search, changeSearch, resetSearch } = useDropdownSearch(remote);
  const changeOpen = (next: boolean) => {
    setOpen(next);
    // Start each opening from the full list.
    if (!next) resetSearch();
  };

  return (
    <div className="space-y-2">
      <FormLabel label={label} required={required} />
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border/60 bg-surface px-4 text-left text-base outline-none transition-all",
              "focus-visible:bg-white focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-60",
              open && "bg-white ring-1",
              error ? "focus-visible:border-danger-red focus-visible:ring-danger-red" : "focus-visible:border-primary focus-visible:ring-primary",
              open && (error ? "border-danger-red ring-danger-red" : "border-primary ring-primary"),
            )}
          >
            <span className={cn("truncate", shownLabel ? "text-foreground" : "text-muted-foreground")}>{shownLabel ?? placeholder}</span>
            {loading ? <Loader2 className="size-4 shrink-0 animate-spin text-zinc-400" /> : <ChevronDown className="size-4 shrink-0 opacity-50" />}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
          <Command shouldFilter={!remote}>
            <CommandInput placeholder={searchPlaceholder} value={search} onValueChange={changeSearch} />
            <CommandList className="max-h-70">
              <CommandEmpty className="px-4 py-6 text-center text-sm text-zinc-500">{loading ? "Loading…" : emptyMessage}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    data-checked={option.value === value}
                    onSelect={() => {
                      setPickedLabel(option.label);
                      onChange?.(option.value);
                      changeOpen(false);
                    }}
                    className="h-11 cursor-pointer px-4"
                  >
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <LoadMoreRow remote={remote} optionCount={options.length} />
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <FormError message={error} />
    </div>
  );
}
