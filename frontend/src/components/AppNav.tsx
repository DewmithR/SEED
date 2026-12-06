import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/onboarding/plot', label: 'Plot Setup' },
  { to: '/plant-health', label: 'Plant Health' },
  { to: '/settings', label: 'Settings' },
  { to: '/milestone/demo', label: 'Milestone' },
  { to: '/officer', label: 'Officer' },
];

// Shared in-app navigation. Only rendered on placeholder/preview screens for now;
// the real dashboard/officer shells will replace this in later milestones.
export function AppNav() {
  return (
    <nav aria-label="Preview pages" className="flex flex-wrap items-center justify-center gap-1.5">
      {LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `px-3 py-1.5 rounded-full font-body text-label-md whitespace-nowrap transition-colors ${
              isActive
                ? 'bg-ink text-on-ink'
                : 'bg-surface-soft text-ink-muted border border-outline-subtle hover:text-ink'
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
