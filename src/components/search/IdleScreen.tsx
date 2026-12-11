import { ArrowUpLeft, Clock, Mic2, Search, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Row } from "@/components/ios/Row";
import { Section } from "@/components/ios/Section";
import { useLibrary } from "@/stores/library";
import { featuredIranianArtists } from "@/lib/aliases";

/**
 * What search shows before anything is typed.
 * The three discovery groups are independent cards so they read as destinations,
 * not one long settings-style list.
 */
const RECENT_LIMIT = 5;

export function IdleScreen({
  suggestions,
  onPick,
}: {
  /** Persian type-ahead shown above the sections while typing. */
  suggestions: readonly string[];
  onPick: (query: string) => void;
}) {
  const searchHistory = useLibrary((state) => state.searchHistory);
  const artists = featuredIranianArtists(12);
  const recent = searchHistory.slice(0, RECENT_LIMIT);
  const older = searchHistory.length - recent.length;

  return (
    <>
      {suggestions.length > 0 && (
        <Section title="منظورتان این بود؟">
          {suggestions.map((suggestion) => (
            <Row
              key={suggestion}
              icon={Search}
              tone="blue"
              label={suggestion}
              onClick={() => onPick(suggestion)}
            />
          ))}
        </Section>
      )}

      <div className="grid gap-3 px-4 sm:grid-cols-2">
        <section className="panel min-w-0 rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile-slate text-white">
                <Clock className="size-[1.1rem]" aria-hidden />
              </span>
              <h2 className="type-headline truncate text-ios-label">جستجوهای اخیر</h2>
            </div>
            {searchHistory.length > 0 && (
              <Link
                to="/search-history"
                className="press type-footnote shrink-0 rounded-lg px-2 py-2 text-ios-tint"
              >
                همه
              </Link>
            )}
          </div>

          {recent.length === 0 ? (
            <p className="rounded-xl bg-ios-fill/70 px-3 py-4 text-center type-subheadline text-ios-label-secondary">
              هنوز جستجویی نکرده‌اید
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recent.map((query) => (
                <button
                  key={query}
                  type="button"
                  onClick={() => onPick(query)}
                  className="press max-w-full rounded-xl bg-ios-fill/75 px-3 py-2 text-right type-subheadline text-ios-label"
                >
                  <span className="block truncate">{query}</span>
                </button>
              ))}
            </div>
          )}

          {older > 0 && (
            <Link
              to="/search-history"
              className="press mt-3 flex items-center justify-between rounded-xl bg-ios-fill/50 px-3 py-2.5 type-footnote text-ios-label-secondary"
            >
              <span>مشاهده همه جستجوها</span>
              <span className="flex items-center gap-1">
                {searchHistory.length.toLocaleString("fa-IR")}
                <ArrowUpLeft className="size-3.5" aria-hidden />
              </span>
            </Link>
          )}
        </section>

        <section className="panel min-w-0 rounded-2xl p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile-orange text-white">
              <Sparkles className="size-[1.1rem]" aria-hidden />
            </span>
            <h2 className="type-headline text-ios-label">جستجوهای محبوب</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {POPULAR.map((query, index) => (
              <button
                key={query}
                type="button"
                onClick={() => onPick(query)}
                className="press flex max-w-full items-center gap-2 rounded-xl bg-ios-fill/75 px-3 py-2 text-right type-subheadline text-ios-label"
              >
                <span className="type-caption tabular-nums text-ios-label-tertiary">
                  {(index + 1).toLocaleString("fa-IR")}
                </span>
                <span className="truncate">{query}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel min-w-0 rounded-2xl p-4 sm:col-span-2">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile-sky text-white">
              <Mic2 className="size-[1.1rem]" aria-hidden />
            </span>
            <h2 className="type-headline text-ios-label">خواننده‌های ایرانی</h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {artists.map((artist) => (
              <Link
                key={artist.latin}
                to="/artist/$name"
                params={{ name: artist.fa }}
                className="press flex min-w-0 items-center gap-2.5 rounded-xl bg-ios-fill/65 p-2.5 text-right"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tile-sky/90 text-white">
                  <Mic2 className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="type-subheadline block truncate text-ios-label">{artist.fa}</span>
                  <span className="type-caption block truncate text-ios-label-tertiary" dir="ltr">
                    {artist.latin}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="pb-4 pt-5 text-center">
        <Link to="/studio" className="type-footnote text-ios-label-tertiary">
          استودیوی ساخت پلی‌لیست
        </Link>
      </div>
    </>
  );
}

const POPULAR = [
  "محسن یگانه",
  "بنیامین بهزاد",
  "گوگوش",
  "همایون شجری پور",
  "امیر تتلو",
  "علیرضا طلیسچی",
  "The Weeknd",
  "Taylor Swift",
];
