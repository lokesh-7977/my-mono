"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AsYouType, getCountries, getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import mobileExamples from "libphonenumber-js/mobile/examples";
// Only the default country's flag ships with the page; the rest load when the picker opens.
import indiaFlag from "country-flag-icons/string/3x2/IN";
import { ChevronDown } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@repo/ui/components/command";
import FormLabel from "./form-label";

const DEFAULT_COUNTRY: CountryCode = "IN";
/** Rows that fill the open picker; the rest mount after the open animation. */
const FIRST_ROWS = 12;
/** Popover open animation (duration-100) plus a frame of slack. */
const OPEN_ANIMATION_MS = 150;

interface Country {
  code: CountryCode;
  name: string;
  dialCode: string;
}

/** Every country libphonenumber knows, named by the browser (Intl.DisplayNames), A–Z. */
function useCountries(): Country[] {
  return useMemo(() => {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return getCountries()
      .map((code) => ({ code, name: names.of(code) ?? code, dialCode: `+${getCountryCallingCode(code)}` }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, []);
}

// --- Flags: SVG (emoji flags don't render on Windows), loaded lazily --------

type FlagSet = Record<string, string>;
let loadedFlags: FlagSet | null = null;
let flagsRequest: Promise<FlagSet> | null = null;

/** Fetches every flag once (a separate chunk); later calls share the same request. */
function loadFlags(): Promise<FlagSet> {
  flagsRequest ??= import("country-flag-icons/string/3x2").then((module) => (loadedFlags = module as unknown as FlagSet));
  return flagsRequest;
}

/**
 * All flags, preloaded while the browser is idle after the field mounts, so
 * they are ready before the picker opens: loading them on open made the first
 * open animation stutter (chunk fetch, then every row re-rendering mid-animation).
 */
function useFlags(enabled: boolean): [FlagSet | null, () => void] {
  const [flags, setFlags] = useState<FlagSet | null>(loadedFlags);
  /** Load now (pointer or focus on the picker), without waiting for idle time. */
  const loadNow = () => void loadFlags().then(setFlags);
  useEffect(() => {
    if (flags || !enabled) return;
    let cancelled = false;
    const start = () => void loadFlags().then((set) => !cancelled && setFlags(set));
    const idle = window.requestIdleCallback?.(start, { timeout: 2000 });
    const timer = idle === undefined ? window.setTimeout(start, 300) : undefined;
    return () => {
      cancelled = true;
      if (idle !== undefined) window.cancelIdleCallback(idle);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [flags, enabled]);
  return [flags, loadNow];
}

/** data: URLs, encoded once per flag instead of on every render. */
const flagUrls = new Map<string, string>();
const flagUrl = (code: string, svg: string) => {
  let url = flagUrls.get(code);
  if (!url) flagUrls.set(code, (url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`));
  return url;
};

function Flag({ code, flags }: { code: CountryCode; flags: FlagSet | null }) {
  const svg = code === "IN" ? indiaFlag : flags?.[code];
  if (!svg) return <span className="h-3.5 w-5 shrink-0 rounded-xs bg-zinc-200" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element -- inline SVG data, nothing for next/image to optimise
  return <img src={flagUrl(code, svg)} alt="" decoding="async" className="h-3.5 w-5 shrink-0 rounded-xs object-cover" />;
}

// --- Formatting: group digits like the country's mobile numbers -------------

const groupCache = new Map<CountryCode, number[] | null>();

/**
 * Digit groups of the country's example mobile number, e.g. India [5, 5]
 * ("81234 56789"). libphonenumber's as-you-type formatter groups by leading
 * digits and treats some mobile prefixes as landline area codes
 * ("877 688 7878"), which is wrong for a mobile field.
 */
function mobileGroups(country: CountryCode): number[] | null {
  if (!groupCache.has(country)) {
    const example = getExampleNumber(country, mobileExamples);
    const formatted = example ? new AsYouType(country).input(example.nationalNumber) : "";
    const groups = formatted.split(/\D+/).filter(Boolean).map((part) => part.length);
    groupCache.set(country, groups.length > 1 ? groups : null);
  }
  return groupCache.get(country)!;
}

function formatMobile(digits: string, country: CountryCode): string {
  const groups = mobileGroups(country);
  if (!groups) return new AsYouType(country).input(digits);
  const parts: string[] = [];
  let index = 0;
  for (const size of groups) {
    if (index >= digits.length) break;
    parts.push(digits.slice(index, index + size));
    index += size;
  }
  if (index < digits.length) parts.push(digits.slice(index));
  return parts.join(" ");
}

/** E.164 for national digits in a country, or "" when there are none. */
function toE164(digits: string, country: CountryCode): string {
  if (!digits) return "";
  const formatter = new AsYouType(country);
  formatter.input(digits);
  return formatter.getNumber()?.number ?? "";
}

// --- Component ----------------------------------------------------------------

interface PhoneInputProps {
  label: React.ReactNode;
  /** E.164, e.g. "+919876543210"; "" when empty. */
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  defaultCountry?: CountryCode;
  /** Fix the country to defaultCountry: the picker is shown but cannot be opened. */
  lockCountry?: boolean;
}

/**
 * Phone number with a searchable country picker. Shows the number grouped like
 * the country's mobile numbers and emits E.164. Pasting "+<code>…" switches the
 * country. Validate with isValidPhoneNumber from libphonenumber-js.
 */
export function PhoneInput({ label, value = "", onChange, placeholder, required, error, defaultCountry = DEFAULT_COUNTRY, lockCountry = false }: PhoneInputProps) {
  const countries = useCountries();
  const [initial] = useState(() => {
    const parsed = parsePhoneNumberFromString(value);
    return lockCountry && parsed?.country !== defaultCountry ? undefined : parsed;
  });
  const [country, setCountry] = useState<CountryCode>(initial?.country ?? defaultCountry);
  const [digits, setDigits] = useState<string>(initial?.nationalNumber ?? "");
  const [open, setOpen] = useState(false);
  /**
   * Mounting all ~245 rows (each a cmdk item with a flag) during the open
   * animation made it stutter. Open with the visible rows, add the rest once
   * the animation is over. Reset on close via handleOpenChange.
   */
  const [allRows, setAllRows] = useState(false);
  useEffect(() => {
    if (!open || allRows) return;
    const timer = window.setTimeout(() => setAllRows(true), OPEN_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, allRows]);
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setAllRows(false);
  };
  // India's flag ships with the page; a locked picker never needs the rest.
  const [flags, loadFlagsNow] = useFlags(!lockCountry);

  const inputRef = useRef<HTMLInputElement>(null);
  /** Digits before the caret, to put it back after regrouping. */
  const caretDigits = useRef<number | null>(null);
  const text = formatMobile(digits, country);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || caretDigits.current === null) return;
    let seen = 0;
    let position = 0;
    while (position < text.length && seen < caretDigits.current) {
      if (/\d/.test(text[position]!)) seen++;
      position++;
    }
    input.setSelectionRange(position, position);
    caretDigits.current = null;
  }, [text]);

  const update = (nextDigits: string, nextCountry: CountryCode) => {
    setDigits(nextDigits);
    setCountry(nextCountry);
    onChange?.(toE164(nextDigits, nextCountry));
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    if (raw.trim().startsWith("+")) {
      // Pasted an international number: take its country and national digits.
      // When the country is locked, only a number from that country is taken apart.
      const parsed = parsePhoneNumberFromString(raw);
      if (parsed?.country && (!lockCountry || parsed.country === country)) return update(parsed.nationalNumber, parsed.country);
    }
    caretDigits.current = raw.slice(0, event.target.selectionStart ?? raw.length).replace(/\D/g, "").length;
    update(raw.replace(/\D/g, ""), country);
  };

  const selected = countries.find((entry) => entry.code === country) ?? countries[0]!;
  const suggested = countries.find((entry) => entry.code === defaultCountry);

  const pickCountry = (code: CountryCode) => {
    handleOpenChange(false);
    update(digits, code);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-2">
      <FormLabel label={label} required={required} />
      <div
        className={cn(
          "flex h-11 items-center rounded-xl border border-border/60 bg-[#F6F8F6] transition-all focus-within:bg-white focus-within:ring-1",
          error ? "focus-within:border-danger-red focus-within:ring-danger-red" : "focus-within:border-primary focus-within:ring-primary",
          // Focus moves into the picker's search box while it is open: keep the field highlighted.
          open && (error ? "border-danger-red bg-white ring-1 ring-danger-red" : "border-primary bg-white ring-1 ring-primary"),
        )}
      >
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={lockCountry}
              aria-label={`Country: ${selected.name} ${selected.dialCode}${lockCountry ? " (fixed)" : ""}`}
              // Backup for the idle preload: start fetching as soon as the user heads for the picker.
              onPointerEnter={lockCountry ? undefined : loadFlagsNow}
              onFocus={lockCountry ? undefined : loadFlagsNow}
              // No own outline: the wrapper's focus-within ring is the field's only focus style,
              // same as FormInput. Keyboard focus also tints the button.
              className={cn(
                "flex h-full shrink-0 cursor-pointer items-center gap-1.5 rounded-l-xl border-r border-border/60 pl-3 pr-2 text-sm font-medium text-foreground outline-none hover:bg-zinc-100 focus-visible:bg-zinc-100",
                open && "bg-[#F6F8F6]",
                lockCountry && "cursor-default pr-3 hover:bg-transparent",
              )}
            >
              <Flag code={selected.code} flags={flags} />
              {selected.dialCode}
              {!lockCountry && <ChevronDown className="size-4 text-zinc-500" />}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Command>
              <CommandInput placeholder="Search country or code…" />
              <CommandList className="max-h-72">
                <CommandEmpty>No country found.</CommandEmpty>
                {suggested && (
                  <>
                    <CommandGroup>
                      <CountryItem country={suggested} flags={flags} selected={suggested.code === country} onSelect={pickCountry} />
                    </CommandGroup>
                    <CommandSeparator />
                  </>
                )}
                <CommandGroup>
                  {countries
                    .filter((entry) => entry.code !== suggested?.code)
                    .slice(0, allRows ? undefined : FIRST_ROWS)
                    .map((entry) => (
                      <CountryItem key={entry.code} country={entry} flags={flags} selected={entry.code === country} onSelect={pickCountry} />
                    ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        <input
          ref={inputRef}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={text}
          onChange={handleChange}
          placeholder={placeholder}
          className="h-full w-full min-w-0 rounded-r-xl bg-transparent px-3 text-foreground outline-none"
        />
      </div>
      <div className="-mt-1.5 flex h-4 items-start pt-0.5">{error && <span className="max-w-full text-xs text-danger-red">{error}</span>}</div>
    </div>
  );
}

function CountryItem({ country, flags, selected, onSelect }: { country: Country; flags: FlagSet | null; selected: boolean; onSelect: (code: CountryCode) => void }) {
  return (
    <CommandItem
      // cmdk searches this text: name, ISO code and dial code.
      value={`${country.name} ${country.code} ${country.dialCode}`}
      data-checked={selected}
      onSelect={() => onSelect(country.code)}
      className="cursor-pointer gap-2.5"
    >
      <Flag code={country.code} flags={flags} />
      <span className="flex-1 truncate">{country.name}</span>
      <span className="text-xs text-zinc-500">{country.dialCode}</span>
    </CommandItem>
  );
}
