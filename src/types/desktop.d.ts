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

export interface ModoJogoDesktopBridge {
  isDesktop: boolean;
  scanProcesses: () => Promise<DesktopScanResult>;
}

declare global {
  interface Window {
    modoJogoDesktop?: ModoJogoDesktopBridge;
  }
}
