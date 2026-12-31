export interface DesktopProcessRaw {
  name: string;
  ramMb: number;
  vramMb: number;
  vramUnavailable?: boolean;
  cpuPct: number;
  diskMbSec: number;
  count: number;
}

export interface DesktopGpuInfo {
  name: string;
  kind: 'dedicated' | 'integrated' | 'other';
  driverVersion?: string;
  status?: string;
  gpuPref: 0 | 1 | 2;
}

export interface DesktopSystemTotals {
  gpuVramUsedMb: number | null;
  gpuVramTotalMb: number | null;
  gpuVramFreeMb: number | null;
  ramUsedGb: number;
  ramTotalGb: number;
  ramFreeGb: number;
  cpuPct: number;
  gpuCount: number;
  gpus?: DesktopGpuInfo[];
}

export interface DesktopServiceUsage {
  name: string;
  running: boolean;
  ramMb: number;
  cpuPct: number;
  diskMbSec: number;
}

export interface DesktopScanResult {
  ok: boolean;
  error?: string;
  processes: DesktopProcessRaw[];
  systemTotals?: DesktopSystemTotals;
  services?: DesktopServiceUsage[];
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
