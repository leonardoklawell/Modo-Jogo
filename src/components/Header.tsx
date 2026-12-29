import { Download } from 'lucide-react';

interface HeaderProps {
  onDownloadBat: () => void;
}

const NAV_LINKS = [
  { href: '#modo-maximo', label: 'Modo Jogo' },
  { href: '#o-que-faz', label: 'VRAM · RAM · CPU' },
  { href: '#avancado', label: 'Opções extras' },
  { href: '#como-usar', label: 'Como usar' },
];

export function Header({ onDownloadBat }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1E2530] bg-[#0C0F14]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-8 px-5 sm:px-8">
        <a
          href="#modo-maximo"
          className="font-display text-lg font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0"
        >
          Modo Jogo RTX
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#94A3B8]">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors duration-150 hover:text-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDownloadBat}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#052E1E] transition-colors duration-150 hover:bg-[#34D399] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Baixar .bat
          </button>
        </div>
      </div>
    </header>
  );
}
