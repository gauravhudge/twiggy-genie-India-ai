
type SidebarProps = {
  activePage: string
  onNavigate: (page: string) => void
  collapsed: boolean
}

const navigation = [
  { id: 'discover', icon: '⌂', label: 'Discover' },
  { id: 'assistant', icon: '✳', label: 'AI Assistant' },
  { id: 'restaurants', icon: '🍽', label: 'Restaurants' },
  { id: 'cart', icon: '🛒', label: 'My Cart' },
  { id: 'orders', icon: '▤', label: 'My Orders' },
  { id: 'favourites', icon: '♡', label: 'Favourites' },
]

export default function Sidebar({
  activePage,
  onNavigate,
  collapsed,
}: SidebarProps) {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <span className="brand-mark">✳</span>
        {!collapsed && <span>Twiggy Genie</span>}
      </div>

      {!collapsed && <p className="sidebar-label">WORKSPACE</p>}

      <nav className="sidebar-nav">
        {navigation.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
            title={collapsed ? item.label : undefined}
            aria-label={item.label}
          >
            <span className="nav-icon">{item.icon}</span>
            {!collapsed && <span className="nav-label">{item.label}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button
          type="button"
          className={`nav-item ${activePage === 'settings' ? 'active' : ''}`}
          onClick={() => onNavigate('settings')}
          title={collapsed ? 'Settings' : undefined}
          aria-label="Settings"
        >
          <span className="nav-icon">⚙</span>
          {!collapsed && <span className="nav-label">Settings</span>}
        </button>

        {!collapsed && (
          <div className="sidebar-footer">
            <span className="brand-mark">✳</span>
            <div>
              <strong>Your food. Your rules.</strong>
              <small>Powered by Twiggy Genie AI</small>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
