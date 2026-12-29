export interface DesktopProcessRaw {
  name: string;
  ramMb: number;
  vramMb: number;
  cpuPct: number;
  diskMbSec: number;
  count: number;
}

export interface DesktopScanResult {
  ok: boolean;
  error?: string;
  processes: DesktopProcessRaw[];
}

export interface DesktopPickFolderResult {
  canceled: boolean;
  folderPath: string;
  exes: string[];
}

export interface ModoJogoDesktopBridge {
  isDesktop: boolean;
  scanProcesses: () => Promise<DesktopScanResult>;
  pickFolder?: () => Promise<DesktopPickFolderResult>;
}

declare global {
  interface Window {
    modoJogoDesktop?: ModoJogoDesktopBridge;
  }
}
