export function BrandMark({ size = 'w-9 h-9' }: { size?: string }) {
  return (
    <span className={`${size} rounded-xl bg-leaf-dark text-on-leaf flex items-center justify-center shadow-sm`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M12 20V11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 13C12 8.5 15.5 5 20 5C20 9.5 16.5 13 12 13Z" fill="#84CC16" />
        <path d="M12 15C12 11.2 9.2 8.5 5.5 8.5C5.5 12.2 8.2 15 12 15Z" fill="#FFFFFF" />
        <circle cx="12" cy="20" r="2" fill="#84CC16" />
      </svg>
    </span>
  );
}
