interface DocAgentMascotProps {
  className?: string;
  size?: number;
}

/**
 * Mascotte vectorielle minimaliste DocAgent :
 * silhouette ronde/organique noire (#1b1b1b) avec deux yeux pilules blancs verticaux.
 */
export function DocAgentMascot({ className = "", size = 20 }: DocAgentMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z"
        fill="#1b1b1b"
      />
      <rect x="17.5" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4" />
      <rect x="27.2" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4" />
    </svg>
  );
}
