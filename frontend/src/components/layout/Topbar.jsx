import { useState } from 'react';
import { Search, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import EcgDivider from './EcgDivider';
import { navConfig, roleLabels } from './navConfig';
import { useAuth } from '@/context/AuthContext';

export default function Topbar({ title }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchTerm = search.trim().toLowerCase();
  const searchResults = searchTerm
    ? (navConfig[user?.role] || []).filter(({ label, to }) => (
      `${label} ${to}`.toLowerCase().includes(searchTerm)
    ))
    : [];

  const openResult = (result) => {
    navigate(result.to);
    setSearch('');
    setSearchFocused(false);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Enter' && searchResults.length > 0) {
      event.preventDefault();
      openResult(searchResults[0]);
    }
    if (event.key === 'Escape') setSearchFocused(false);
  };

  return (
    <header className="sticky top-0 z-10 bg-paper/80 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-4 px-6">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">{title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/30" size={16} />
            <input
              type="text"
              placeholder="Search pages..."
              aria-label="Search pages"
              aria-expanded={searchFocused && searchTerm.length > 0}
              aria-controls="page-search-results"
              onChange={(event) => setSearch(event.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onKeyDown={handleSearchKeyDown}
              value={search}
              className="h-9 w-64 rounded-lg border border-border bg-white pl-9 pr-3 text-sm placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
            />
            {searchFocused && searchTerm && (
              <div
                id="page-search-results"
                role="listbox"
                className="absolute right-0 top-full z-20 mt-2 max-h-72 w-72 overflow-y-auto rounded-lg border border-border bg-white py-1 shadow-lg"
              >
                {searchResults.length > 0 ? searchResults.map((result) => (
                  <button
                    key={result.to}
                    type="button"
                    role="option"
                    aria-selected="false"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => openResult(result)}
                    className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-paper"
                  >
                    {result.label}
                  </button>
                )) : (
                  <p className="px-3 py-2 text-sm text-ink/50">No matching pages</p>
                )}
              </div>
            )}
          </div>
          <button className="relative rounded-lg p-2 text-ink/60 hover:bg-white hover:text-ink transition-colors">
            <Bell size={20} />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-stable" />
          </button>
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-stable" />
            <span className="text-xs font-medium text-ink/70">{roleLabels[user?.role]}</span>
          </div>
        </div>
      </div>
      <EcgDivider />
    </header>
  );
}
