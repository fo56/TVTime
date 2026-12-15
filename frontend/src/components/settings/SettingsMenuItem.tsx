import React from 'react';

interface SettingsMenuItemProps {
 icon: React.ReactNode;
 label: string;
 onClick: () => void;
 disabled?: boolean;
}

/** One row of the settings menu. Styling is the shared .menu-item (components.css). */
export default function SettingsMenuItem({ icon, label, onClick, disabled }: SettingsMenuItemProps) {
 return (
  <button className="menu-item" role="menuitem" tabIndex={-1} onClick={onClick} disabled={disabled}>
   <span style={{ display: 'inline-flex', color: 'var(--colors-text-muted)' }}>{icon}</span>
   {label}
  </button>
 );
}
