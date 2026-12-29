/** Sticky shell header with section links and global controls. */
import { Avatar, IconCpu, IconMoon, IconSun, Menu, StatusDot, shortHolder } from '../components/index.ts'
import { SectionNav, type NavItem } from './SectionNav.tsx'
import { sectionHash } from './navigation.ts'
import type { SectionId } from './context.ts'
import type { ResolvedTheme, ThemePref } from './theme.ts'

export function TopBar({
  connected,
  you,
  themePref,
  resolvedTheme,
  onThemePref,
  onOpenIdentity,
  items,
  activeId,
}: {
  connected: boolean
  you: string
  themePref: ThemePref
  resolvedTheme: ResolvedTheme
  onThemePref: (pref: ThemePref) => void
  onOpenIdentity: () => void
  items: NavItem[]
  activeId: SectionId
}) {
  const displayName = you ? shortHolder(you) : '…'

  return (
    <header className="topbar">
      <a className="brand" href={sectionHash('boards')}>
        <span className="brand-mark"><IconCpu size={16} /></span>
        <span>BoardLab</span>
      </a>

      <SectionNav items={items} activeId={activeId} />

      <div className="topbar-utils">
        <div
          role="status"
          className={`daemon-status ${connected ? '' : 'offline'}`.trim()}
          title={connected ? 'boardd 守护进程已连接' : '与 boardd 的连接已断开'}
        >
          <StatusDot tone={connected ? 'online' : 'offline'} />
          <span className="daemon-text">{connected ? 'boardd 在线' : 'boardd 断开'}</span>
        </div>

        <span className="topbar-sep" aria-hidden="true" />

        <div className="theme-switch" role="group" aria-label="切换主题">
          <button
            type="button"
            className={resolvedTheme === 'light' ? 'active' : ''}
            onClick={() => onThemePref('light')}
            aria-pressed={resolvedTheme === 'light'}
            aria-label="浅色模式"
            title="浅色模式"
            data-testid="theme-light"
          >
            <IconSun size={13} />
          </button>
          <button
            type="button"
            className={resolvedTheme === 'dark' ? 'active' : ''}
            onClick={() => onThemePref('dark')}
            aria-pressed={resolvedTheme === 'dark'}
            aria-label="深色模式"
            title="深色模式"
            data-testid="theme-dark"
          >
            <IconMoon size={13} />
          </button>
        </div>

        <span className="topbar-sep" aria-hidden="true" />

        <Menu
          items={[
            { label: '换个名字', onSelect: onOpenIdentity },
            { kind: 'separator' },
            { kind: 'section', label: '外观' },
            { label: '跟随系统', checked: themePref === 'system', onSelect: () => onThemePref('system') },
            { label: '浅色', checked: themePref === 'light', onSelect: () => onThemePref('light') },
            { label: '深色', checked: themePref === 'dark', onSelect: () => onThemePref('dark') },
          ]}
          trigger={({ open, toggle, ref }) => (
            <button
              ref={ref}
              type="button"
              className="user-btn"
              aria-label="用户菜单"
              aria-haspopup="menu"
              aria-expanded={open}
              data-testid="identity"
              onClick={toggle}
            >
              <Avatar name={displayName} />
              <span className="user-name">{displayName}</span>
            </button>
          )}
        />
      </div>
    </header>
  )
}
