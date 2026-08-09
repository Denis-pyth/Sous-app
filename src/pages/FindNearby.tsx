import { useState, useCallback, useRef } from 'react';
import { MapPin, Search, UtensilsCrossed, Coffee, ShoppingBag } from 'lucide-react';
import { supabase } from '../lib/supabase';

type NearbyCategory = 'food' | 'chill' | 'supplies' | 'any';

interface SearchResult {
  title: string;
  price?: string;
  source: string;
  description: string;
}

const categories: { key: NearbyCategory; label: string; icon: typeof MapPin }[] = [
  { key: 'food', label: 'Food / Price', icon: UtensilsCrossed },
  { key: 'chill', label: 'Chill Spots', icon: Coffee },
  { key: 'supplies', label: 'Work Supplies', icon: ShoppingBag },
  { key: 'any', label: 'Any', icon: Search },
];

export function FindNearby() {
  const [category, setCategory] = useState<NearbyCategory>('any');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const categoryRef = useRef<NearbyCategory>('any');

  const doSearch = useCallback(
    async (cat: NearbyCategory, q: string) => {
      setSearching(true);
      setError(null);
      setHasSearched(true);

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error('Not authenticated');

        const response = await fetch(
          'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/brightdata-search',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ category: cat, query: q }),
          }
        );

        const data = await response.json();

        if (!response.ok || data.error) {
          throw new Error(data.error || `Search returned ${response.status}`);
        }

        setResults(data.results || []);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "We couldn't complete your search";
        setError(message);
      } finally {
        setSearching(false);
      }
    },
    []
  );

  const handleCategoryChange = (key: NearbyCategory) => {
    setCategory(key);
    categoryRef.current = key;
    setResults([]);
    // Auto-search with a default query for this category
    doSearch(key, query.trim());
  };

  const handleSearch = () => {
    doSearch(category, query.trim());
  };

  return (
    <div className="flex flex-col min-h-full">
      <header className="px-5 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-foreground">Find Nearby</h1>
        <p className="text-[13px] text-foreground-muted mt-1">
          Search for food prices, chill spots, or work supplies near you.
        </p>
      </header>

      <div className="px-5 flex-1">
        {/* Category selector */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {categories.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => handleCategoryChange(key)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all duration-150 cursor-pointer ${
                category === key
                  ? 'bg-primary/10 border-primary text-primary'
                  : 'bg-surface border-border text-foreground-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[13px] font-medium">{label}</span>
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Refine your search (optional)"
            className="flex-1 bg-surface border border-border rounded-xl px-4 py-3 text-[15px] text-foreground placeholder:text-foreground-muted outline-none focus:border-primary transition-colors duration-200"
          />
          <button
            onClick={handleSearch}
            disabled={searching}
            className="shrink-0 w-12 h-12 flex items-center justify-center rounded-xl bg-primary text-white transition-all duration-150 active:scale-[0.97] hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive-muted text-destructive text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {searching && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[88px] rounded-xl skeleton-shimmer" />
            ))}
          </div>
        )}

        {!searching && results.length > 0 && (
          <div className="space-y-3">
            {results.map((result, i) => (
              <a
                key={i}
                href={result.source}
                target="_blank"
                rel="noopener noreferrer"
                className="block bg-surface border border-border rounded-xl p-4 hover:bg-surface-elevated transition-colors duration-150 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] font-semibold text-foreground truncate">
                      {result.title}
                    </h3>
                    <p className="text-[13px] text-foreground-muted mt-1 leading-relaxed">
                      {result.description}
                    </p>
                  </div>
                  {result.price && (
                    <span className="shrink-0 text-[15px] font-semibold text-primary">
                      {result.price}
                    </span>
                  )}
                </div>
              </a>
            ))}
          </div>
        )}

        {!searching && hasSearched && results.length === 0 && !error && (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-surface flex items-center justify-center mb-4">
              <MapPin className="w-7 h-7 text-foreground-muted" />
            </div>
            <h3 className="text-[15px] font-semibold text-foreground mb-1">
              Nothing found
            </h3>
            <p className="text-[13px] text-foreground-muted max-w-xs leading-relaxed">
              Try a different search — maybe something more specific?
            </p>
          </div>
        )}

        {!hasSearched && (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-surface flex items-center justify-center mb-4">
              <Search className="w-7 h-7 text-foreground-muted" />
            </div>
            <h3 className="text-[15px] font-semibold text-foreground mb-1">
              Pick a category to start
            </h3>
            <p className="text-[13px] text-foreground-muted max-w-xs leading-relaxed">
              Tap a category above and I'll search nearby for you. Refine with the
              text field if you want something specific.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
