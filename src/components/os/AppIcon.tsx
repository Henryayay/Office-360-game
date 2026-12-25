import type { AppId } from '../../domain/types';

interface AppIconProps {
  app: AppId | 'system';
  size?: number;
  className?: string;
}

interface LogoIconProps {
  size?: number;
  className?: string;
}

export function WindowsLogoIcon({ size = 18, className }: LogoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="9.2" height="9.2" rx="1.2" fill="#0078D4" />
      <rect x="12.8" y="2" width="9.2" height="9.2" rx="1.2" fill="#28A8EA" />
      <rect x="2" y="12.8" width="9.2" height="9.2" rx="1.2" fill="#1490DF" />
      <rect x="12.8" y="12.8" width="9.2" height="9.2" rx="1.2" fill="#50C4F8" />
    </svg>
  );
}

export function AppIcon({ app, size = 20, className }: AppIconProps) {
  switch (app) {
    case 'mail':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="3" y="4" width="18" height="16" rx="2.4" fill="#0F6CBD" />
          <path d="M5 7.2C5 6.54 5.54 6 6.2 6H17.8C18.46 6 19 6.54 19 7.2V12L12 15.8L5 12V7.2Z" fill="#28A8EA" />
          <path d="M3 9.5L12 14.4L21 9.5V17.6C21 18.93 19.93 20 18.6 20H5.4C4.07 20 3 18.93 3 17.6V9.5Z" fill="#0078D4" />
          <rect x="2" y="8" width="8.5" height="8.5" rx="1.6" fill="#0A4B8C" />
          <path d="M4.2 14.3V10.1H5.4L6.25 12.4L7.1 10.1H8.3V14.3H7.4V11.65L6.58 13.7H5.92L5.1 11.65V14.3H4.2Z" fill="#FFFFFF" />
        </svg>
      );
    case 'sheets':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="6" y="3" width="15" height="18" rx="2.2" fill="#185C37" />
          <rect x="13.5" y="3" width="7.5" height="6" rx="1" fill="#33C481" />
          <rect x="13.5" y="9" width="7.5" height="6" fill="#21A366" />
          <rect x="6" y="9" width="7.5" height="6" fill="#107C41" />
          <rect x="13.5" y="15" width="7.5" height="6" rx="1" fill="#107C41" />
          <rect x="2" y="7.2" width="10" height="9.6" rx="1.8" fill="#107C41" stroke="#FFFFFF" strokeWidth="0.6" />
          <path d="M5.1 9.8H6.35L7.05 11.2L7.78 9.8H8.95L7.68 12L9.05 14.3H7.82L7.02 12.78L6.2 14.3H4.98L6.36 12L5.1 9.8Z" fill="#FFFFFF" />
        </svg>
      );
    case 'calendar':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.4" fill="#FFFFFF" stroke="#038387" strokeWidth="1.4" />
          <path d="M3 6.9C3 5.57 4.07 4.5 5.4 4.5H18.6C19.93 4.5 21 5.57 21 6.9V9.4H3V6.9Z" fill="#038387" />
          <rect x="6.5" y="2.5" width="2.2" height="3.8" rx="1" fill="#025E61" />
          <rect x="15.3" y="2.5" width="2.2" height="3.8" rx="1" fill="#025E61" />
          <rect x="6" y="11.4" width="3.2" height="2.8" rx="0.6" fill="#B2DFDB" />
          <rect x="10.4" y="11.4" width="3.2" height="2.8" rx="0.6" fill="#038387" />
          <rect x="14.8" y="11.4" width="3.2" height="2.8" rx="0.6" fill="#B2DFDB" />
          <rect x="6" y="15.4" width="3.2" height="2.8" rx="0.6" fill="#B2DFDB" />
          <rect x="10.4" y="15.4" width="3.2" height="2.8" rx="0.6" fill="#B2DFDB" />
          <rect x="14.8" y="15.4" width="3.2" height="2.8" rx="0.6" fill="#4DB6AC" />
        </svg>
      );
    case 'chat':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="17.5" cy="7.5" r="2.6" fill="#7B83EB" />
          <path d="M14.5 11.4C14.5 10.63 15.13 10 15.9 10H19.6C20.37 10 21 10.63 21 11.4V15.5C21 17.16 19.66 18.5 18 18.5H15.5V11.4H14.5Z" fill="#5059C9" />
          <rect x="3" y="5.5" width="13.5" height="12.5" rx="2.4" fill="#6264A7" />
          <path d="M6.4 10H12.8M6.4 13H10.8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5.5 17.5L4.5 20.4L8.4 18H5.5Z" fill="#4B4D8F" />
        </svg>
      );
    case 'slides':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="13.5" cy="12" r="8.2" fill="#B7472A" />
          <path d="M13.5 12V3.8A8.2 8.2 0 0 0 5.3 12H13.5Z" fill="#D24726" />
          <path d="M13.5 12H21.7A8.2 8.2 0 0 0 13.5 3.8V12Z" fill="#F3A683" />
          <rect x="2" y="7.2" width="10" height="9.6" rx="1.8" fill="#8F311B" stroke="#FFFFFF" strokeWidth="0.6" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M4.95 9.5H7.4C8.52 9.5 9.2 10.12 9.2 11.12C9.2 12.14 8.5 12.76 7.35 12.76H6.13V14.5H4.95V9.5ZM6.13 10.48V11.8H7.21C7.75 11.8 8.05 11.54 8.05 11.13C8.05 10.72 7.75 10.48 7.21 10.48H6.13Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'notepad':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="4.5" y="4" width="15" height="17" rx="2.2" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
          <path d="M4.5 6.2C4.5 4.98 5.48 4 6.7 4H17.3C18.52 4 19.5 4.98 19.5 6.2V7.6H4.5V6.2Z" fill="#2563EB" />
          <rect x="7" y="2.3" width="1.6" height="3.2" rx="0.8" fill="#1E3A8A" />
          <rect x="11.2" y="2.3" width="1.6" height="3.2" rx="0.8" fill="#1E3A8A" />
          <rect x="15.4" y="2.3" width="1.6" height="3.2" rx="0.8" fill="#1E3A8A" />
          <path d="M7.5 11H16.5M7.5 14H16.5M7.5 17H13.2" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'workhub':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="3" y="3.5" width="18" height="17" rx="2.8" fill="#C43E1C" />
          <rect x="6.2" y="12.5" width="2.8" height="5" rx="0.7" fill="#FDE6D8" />
          <rect x="10.6" y="9.2" width="2.8" height="8.3" rx="0.7" fill="#FFFFFF" />
          <rect x="15" y="6.8" width="2.8" height="10.7" rx="0.7" fill="#FDBA74" />
        </svg>
      );
    case 'system':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path
            d="M12 3L19.5 6V11.8C19.5 16.4 16.3 20.1 12 21.5C7.7 20.1 4.5 16.4 4.5 11.8V6L12 3Z"
            fill="#0078D4"
          />
          <path d="M12 7.5V12.6" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="1.15" fill="#FFFFFF" />
        </svg>
      );
  }
}
