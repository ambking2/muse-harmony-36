import type { KeyboardEvent, RefObject } from "react";

import {
  GlassSearch,
  type GlassSearchItem,
  type GlassSearchLayer,
} from "@/components/liquid-glass/glass-search";

/** Muse Harmony adapter for the upstream Liquid Glass Search New component. */
export function SearchField({
  value,
  onChange,
  placeholder = "جستجو",
  inputRef,
  onKeyDown,
  className,
  layers = [],
  inputOnly = false,
  onAction,
  empty = "نتیجه‌ای پیدا نشد",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
  layers?: GlassSearchLayer[];
  inputOnly?: boolean;
  onAction?: (item: GlassSearchItem, layer: GlassSearchLayer) => unknown;
  empty?: React.ReactNode;
}) {
  return (
    <GlassSearch
      value={value}
      onQueryChange={onChange}
      inputRef={inputRef}
      onKeyDown={onKeyDown}
      label="جستجو در موسیقی"
      placeholder={placeholder}
      layers={layers}
      inputOnly={inputOnly}
      onAction={onAction}
      empty={empty}
      limit={12}
      material="clear"
      tint={0.46}
      blur={7}
      optics={{ refraction: 1.12, frostMix: 0.85, rim: 0.9, reflection: 0.4 }}
      className={className ?? "w-full"}
    />
  );
}
