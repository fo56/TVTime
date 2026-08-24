import React from 'react';

interface SettingsMenuItemProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export default function SettingsMenuItem({ icon, label, onClick, disabled }: SettingsMenuItemProps) {
  const itemStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    padding: '10px 16px',
    border: 'none',
    background: 'transparent',
    color: 'var(--colors-ink)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--typography-body-sm)',
    fontWeight: 500,
    cursor: disabled ? 'wait' : 'pointer',
    textAlign: 'left' as const,
    borderRadius: 'var(--rounded-md)',
    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
  };

  return (
    <button 
      onClick={onClick}
      disabled={disabled}
      style={itemStyle}
      onMouseOver={(e) => {
        if (disabled) return;
        e.currentTarget.style.backgroundColor = 'var(--colors-surface-soft)';
        e.currentTarget.style.transform = 'translateX(4px)';
      }}
      onMouseOut={(e) => {
        if (disabled) return;
        e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.transform = 'translateX(0)';
      }}
    >
      {icon}
      {label}
    </button>
  );
}
