import { openSearch } from './search'

// Round magnifier button for navbars.
export function SearchButton({ className = 'tt' }) {
  return (
    <button type="button" className={`${className} sp-btn`} aria-label="Search the site (Ctrl+K)" title="Search (Ctrl+K)" onClick={openSearch}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
    </button>
  )
}
