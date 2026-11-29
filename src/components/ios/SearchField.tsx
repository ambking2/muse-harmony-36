import { Input } from "glisse";
import { Search, X } from "lucide-react";
import { useState, type RefObject } from "react";

import { cn } from "@/lib/utils";
import "@/styles/liquid-search.css";

/**
 * Liquid-glass search field.
 *
 * Keeps the existing controlled-input contract so Explore's debounce,
 * keyboard handling, history and search requests remain unchanged. Glisse
 * supplies the refracting input surface; the surrounding treatment is CSS
 * only and does not run a permanent animation/render loop.
 */
export function SearchField({
  value,
  onChange,
  placeholder = "جستجو",
  inputRef,
  onKeyDown,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div
      className={cn(
        "muis-liquid-search",
        focused && "is-focused",
        value && "has-value",
        className,
      )}
      data-focused={focused ? "true" : "false"}
    >
      <div className="muis-liquid-search__surface">
        <span className="muis-liquid-search__glow" aria-hidden="true" />
        <Input
          ref={inputRef}
          value={value}
          onValueChange={onChange}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          type="text"
          dir="auto"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          icon={
            <Search
              className={cn(
                "muis-liquid-search__icon",
                focused && "is-active",
              )}
              strokeWidth={2.1}
            />
          }
          className="muis-glisse-input muis-liquid-search__input pl-10"
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="پاک کردن جستجو"
            className="muis-liquid-search__clear"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        )}
      </div>
      <span className="muis-liquid-search__rim" aria-hidden="true" />
    </div>
  );
}
