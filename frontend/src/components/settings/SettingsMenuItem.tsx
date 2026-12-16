/** One row of the settings menu. Styling is the shared .menu-item (components.css). */
import React from 'react';

interface SettingsMenuItemProps {
 icon: React.ReactNode;
 label: string;
 /** Second line, e.g. sync progress. */
 detail?: string;
 onClick: () => void;
 disabled?: boolean;
}

export default function SettingsMenuItem({ icon, label, detail, onClick, disabled }: SettingsMenuItemProps) {
 return (
  <button type="button" className="menu-item" role="menuitem" tabIndex={-1} onClick={onClick} disabled={disabled}>
   <span className="menu-item-icon">{icon}</span>
   <span className="menu-item-text">
    {label}
    {detail && <span className="menu-item-detail">{detail}</span>}
   </span>
  </button>
 );
}
