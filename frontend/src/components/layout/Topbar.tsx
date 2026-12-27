
type TopbarProps = {
  activePage: string
  onToggleSidebar: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  connected: boolean
}

const pageTitles: Record<string, string> = {
  discover: 'Discover',
  assistant: 'AI Assistant',
  restaurants: 'Restaurants',
  cart: 'My Cart',
  orders: 'My Orders',
  favourites: 'Favourites',
  settings: 'Settings',
}

export default function Topbar({
  activePage,
  onToggleSidebar,
  theme,
  onToggleTheme,
  connected,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-button" type="button" onClick={onToggleSidebar} aria-label="Toggle navigation menu">
          ☰
        </button>
        <div>
          <h2>{pageTitles[activePage] || 'Discover'}</h2>
          <p>Good food starts with good choices.</p>
        </div>
      </div>

      <div className="topbar-right">
        <span className={`connection-status ${connected ? 'online' : ''}`}>
          <span className="status-dot" />
          {connected ? 'Connected' : 'Setup required'}
        </span>

        <button
          className="icon-button theme-button"
          onClick={onToggleTheme}
          title="Toggle theme"
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>

        <div className="topbar-avatar">G</div>
      </div>
    </header>
  )
}
