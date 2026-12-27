
import type { ReactNode } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

type MainLayoutProps = {
  children: ReactNode
  activePage: string
  onNavigate: (page: string) => void
  collapsed: boolean
  onToggleSidebar: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  connected: boolean
}

export default function MainLayout({
  children,
  activePage,
  onNavigate,
  collapsed,
  onToggleSidebar,
  theme,
  onToggleTheme,
  connected,
}: MainLayoutProps) {
  return (
    <div className={`app-shell ${theme}`}>
      {!collapsed && (
        <button
          type="button"
          className="mobile-sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={onToggleSidebar}
        />
      )}
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        collapsed={collapsed}
      />

      <div className={`main-area ${collapsed ? 'expanded' : ''}`}>
        <Topbar
          activePage={activePage}
          onToggleSidebar={onToggleSidebar}
          theme={theme}
          onToggleTheme={onToggleTheme}
          connected={connected}
        />

        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}

