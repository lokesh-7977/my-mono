"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { AsYouType, getCountries, getCountryCallingCode, getExampleNumber, isValidPhoneNumber, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import mobileExamples from "libphonenumber-js/mobile/examples";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "./command";

/**
 * A phone number with a country code, without a look of its own: usePhoneNumber keeps the digits and
 * the country, and CountryCodePicker is the flag-and-code button with its searchable list. Each app's
 * field puts them in its own frame (apps/admin PhoneInput, apps/web PhoneField).
 */

export type { CountryCode };
export const DEFAULT_COUNTRY: CountryCode = "IN";

/** India's flag (country-flag-icons, 3x2) ships with the page, so the field never waits for it; the rest load when the picker opens. */
const INDIA_FLAG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 513 342"><path fill="#ff6820" d="M0 0h513v114H0V0z"/><path fill="#FFF" d="M0 114h513v114H0V114z"/><path fill="#046a38" d="M0 228h513v114H0V228z"/><path fill="none" stroke="#07038d" stroke-width="4" d="M256.5 136.8c18.9 0 34.2 15.3 34.2 34.2s-15.3 34.2-34.2 34.2-34.2-15.3-34.2-34.2 15.3-34.2 34.2-34.2z"/><g stroke="#07038d" stroke-width="2"><path d="m265.3 138.2-17.6 65.7m17.6-65.7-17.6 65.7M273.5 141.6l-34 58.9M280.5 147l-48 48M285.9 154 227 188M289.3 162.2l-65.7 17.6M290.5 171h-68M289.3 179.8l-65.7-17.6M285.9 188 227 154M280.5 195l-48-48M273.5 200.4l-34-58.9M265.3 203.8l-17.6-65.7M256.5 205v-68M247.7 203.8l17.6-65.7M239.5 200.4l34-58.9M232.5 195l48.1-48.1M227.1 188l58.9-34M223.7 179.8l65.7-17.6M222.5 171h68M223.7 162.2l65.7 17.6M227.1 154l58.9 34M232.5 147l48.1 48.1M239.5 141.6l34 58.9M247.7 138.2l17.6 65.7"/></g></svg>';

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
 * All flags, preloaded while the browser is idle after the field mounts, so they are ready before the
 * picker opens: loading them on open made the first open animation stutter.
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
  const svg = code === "IN" ? INDIA_FLAG : flags?.[code];
  if (!svg) return <span className="h-3.5 w-5 shrink-0 rounded-xs bg-zinc-200" aria-hidden />;
  // Inline SVG data: nothing for an image optimiser to do.
  return <img src={flagUrl(code, svg)} alt="" decoding="async" className="h-3.5 w-5 shrink-0 rounded-xs object-cover" />;
}

// --- Formatting: group digits like the country's mobile numbers -------------

const groupCache = new Map<CountryCode, number[] | null>();

/**
 * Digit groups of the country's example mobile number, e.g. India [5, 5] ("81234 56789").
 * libphonenumber's as-you-type formatter groups by leading digits and treats some mobile prefixes as
 * landline area codes ("877 688 7878"), which is wrong for a mobile field.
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

// --- The number ---------------------------------------------------------------

interface PhoneNumberOptions {
  /** E.164, e.g. "+919876543210"; "" when empty. Read once, when the field mounts. */
  value?: string;
  onChange?: (value: string) => void;
  defaultCountry?: CountryCode;
  /** Keep defaultCountry: a pasted number from elsewhere is not taken apart. */
  lockCountry?: boolean;
}

/**
 * The digits and the country. Shows the number grouped like the country's mobile numbers, keeps the
 * caret in place while regrouping, and switches the country when "+<code>…" is pasted. `value` is E.164.
 */
export function usePhoneNumber({ value = "", onChange, defaultCountry = DEFAULT_COUNTRY, lockCountry = false }: PhoneNumberOptions) {
  const [initial] = useState(() => {
    const parsed = parsePhoneNumberFromString(value);
    return lockCountry && parsed?.country !== defaultCountry ? undefined : parsed;
  });
  const [country, setCountryState] = useState<CountryCode>(initial?.country ?? defaultCountry);
  const [digits, setDigits] = useState<string>(initial?.nationalNumber ?? "");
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
    setCountryState(nextCountry);
    onChange?.(toE164(nextDigits, nextCountry));
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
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

  return {
    country,
    /** Change the country, keep the digits, and put the caret back in the number. */
    setCountry: (code: CountryCode) => {
      update(digits, code);
      inputRef.current?.focus();
    },
    /** E.164, or "" when empty. */
    e164: toE164(digits, country),
    /** A complete, possible number for the country. */
    valid: digits !== "" && isValidPhoneNumber(digits, country),
    /** Spread onto the number's <input>. */
    inputProps: { ref: inputRef, type: "tel", inputMode: "tel" as const, autoComplete: "tel-national", value: text, onChange: handleChange },
  };
}

// --- The picker ---------------------------------------------------------------

interface CountryCodePickerProps {
  country: CountryCode;
  onPick: (code: CountryCode) => void;
  /** Shown first, above the A–Z list. */
  suggested?: CountryCode;
  /** Shown, but can't be opened. */
  locked?: boolean;
  /** The trigger's frame: its size, padding, border and focus look. */
  className?: string;
  /** While the list is open (focus moves into its search box), so the field can stay highlighted. */
  onOpenChange?: (open: boolean) => void;
}

/** The flag, the dial code and a chevron; opens a searchable list of every country. */
export function CountryCodePicker({ country, onPick, suggested = DEFAULT_COUNTRY, locked = false, className, onOpenChange }: CountryCodePickerProps) {
  const countries = useCountries();
  const [open, setOpen] = useState(false);
  /**
   * Mounting all ~245 rows (each a cmdk item with a flag) during the open animation made it stutter.
   * Open with the visible rows, add the rest once the animation is over. Reset on close.
   */
  const [allRows, setAllRows] = useState(false);
  useEffect(() => {
    if (!open || allRows) return;
    const timer = window.setTimeout(() => setAllRows(true), OPEN_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, allRows]);
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
    if (!next) setAllRows(false);
  };
  // India's flag ships with the page; a locked picker never needs the rest.
  const [flags, loadFlagsNow] = useFlags(!locked);

  const selected = countries.find((entry) => entry.code === country) ?? countries[0]!;
  const first = countries.find((entry) => entry.code === suggested);
  const pick = (code: CountryCode) => {
    handleOpenChange(false);
    onPick(code);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={locked}
          aria-label={`Country: ${selected.name} ${selected.dialCode}${locked ? " (fixed)" : ""}`}
          // Backup for the idle preload: start fetching as soon as the user heads for the picker.
          onPointerEnter={locked ? undefined : loadFlagsNow}
          onFocus={locked ? undefined : loadFlagsNow}
          className={cn("flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-medium text-foreground outline-none", locked && "cursor-default", className)}
        >
          <Flag code={selected.code} flags={flags} />
          {selected.dialCode}
          {!locked && <ChevronDown className="size-4 text-zinc-500" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <Command>
          <CommandInput placeholder="Search country or code…" />
          <CommandList className="max-h-72">
            <CommandEmpty>No country found.</CommandEmpty>
            {first && (
              <>
                <CommandGroup>
                  <CountryItem country={first} flags={flags} selected={first.code === country} onSelect={pick} />
                </CommandGroup>
                <CommandSeparator />
              </>
            )}
            <CommandGroup>
              {countries
                .filter((entry) => entry.code !== first?.code)
                .slice(0, allRows ? undefined : FIRST_ROWS)
                .map((entry) => (
                  <CountryItem key={entry.code} country={entry} flags={flags} selected={entry.code === country} onSelect={pick} />
                ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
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
