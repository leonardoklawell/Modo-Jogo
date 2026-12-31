import { BACKGROUND_APPS, CRITICAL_SYSTEM_PROCESSES, isProtectedBluetoothName } from '../data/optimizationData';
import type {
  DesktopProcessRaw,
  DesktopServiceUsage,
  DesktopSystemTotals,
} from '../types/desktop';

export type ProcessResource = 'vram' | 'ram' | 'cpu' | 'disk';

export interface ParsedProcess {
  name: string;
  ramMb: number;
  vramMb: number;
  vramUnavailable?: boolean;
  cpuPct: number;
  diskMbSec: number;
  count: number;
  isCritical: boolean;
  isKnownVramConsumer: boolean;
  categories: ProcessResource[];
  safety: 'seguro' | 'opcional' | 'protegido';
  alreadyTrackedLabel?: string;
}

export interface DiagnosticPayload {
  processes: ParsedProcess[];
  systemTotals?: DesktopSystemTotals;
  services?: DesktopServiceUsage[];
}

export const PROCESS_RESOURCE_LABELS: Record<ProcessResource, string> = {
  vram: 'VRAM',
  ram: 'RAM',
  cpu: 'CPU',
  disk: 'Disco',
};

const KNOWN_VRAM_HINTS = new Set([
  'chrome',
  'msedge',
  'msedgewebview2',
  'brave',
  'opera',
  'firefox',
  'discord',
  'spotify',
  'steamwebhelper',
  'epicgameslauncher',
  'eadesktop',
  'battle.net',
  'code',
  'obs64',
  'obs32',
  'nvidia share',
  'nvidia overlay',
  'teams',
  'ms-teams',
  'slack',
  'whatsapp',
  'widgets',
  'widgetservice',
  'searchhost',
  'wallpaper32',
  'wallpaper64',
  'translucenttb',
  'rainmeter',
  'icue',
  'armourycrate',
  'nzxt cam',
  'overwolf',
  'razer synapse',
  'lghub',
  'medal',
  'geforce experience',
]);

function normalizeProcName(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\.exe$/i, '')
    .trim();
}

function parseNumberFlexible(raw: string): number {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return 0;
  const isKb = /k\s*b?$/i.test(cleaned);
  const isMb = /m\s*b?$/i.test(cleaned);
  const isGb = /g\s*b?$/i.test(cleaned);

  let numStr = cleaned.replace(/[a-zA-Z\s]/g, '');
  if (numStr.includes('.') && numStr.includes(',')) {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else if (numStr.includes(',') && !numStr.includes('.')) {
    const parts = numStr.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      numStr = numStr.replace(/,/g, '');
    } else {
      numStr = numStr.replace(',', '.');
    }
  } else if (numStr.includes('.') && !numStr.includes(',')) {
    const parts = numStr.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && isKb)) {
      numStr = numStr.replace(/\./g, '');
    }
  }

  const val = Number.parseFloat(numStr);
  if (!Number.isFinite(val) || val < 0) return 0;

  if (isGb) return val * 1024;
  if (isMb) return val;
  if (isKb) return val / 1024;
  if (val >= 500000) return val / (1024 * 1024);
  return val;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function getTrackedMap(): Map<string, string> {
  const trackedByProc = new Map<string, string>();
  for (const app of BACKGROUND_APPS) {
    for (const p of app.processes) {
      trackedByProc.set(p.toLowerCase(), app.label);
    }
  }
  return trackedByProc;
}

function buildParsedProcess(
  item: {
    name: string;
    ramMb: number;
    vramMb: number;
    vramUnavailable?: boolean;
    cpuPct: number;
    diskMbSec: number;
    count: number;
  },
  trackedByProc: Map<string, string>
): ParsedProcess {
  const key = item.name.toLowerCase();
  const isCritical = CRITICAL_SYSTEM_PROCESSES.has(key) || isProtectedBluetoothName(key);
  const isKnownVramConsumer = KNOWN_VRAM_HINTS.has(key);
  const alreadyTrackedLabel = trackedByProc.get(key);

  const ramMb = Math.max(0, Math.round(item.ramMb * 10) / 10);
  const vramUnavailable = Boolean(item.vramUnavailable);
  const vramMb = vramUnavailable ? 0 : Math.max(0, Math.round(item.vramMb * 10) / 10);
  const cpuPct = Math.max(0, Math.min(100, Math.round(item.cpuPct * 10) / 10));
  const diskMbSec = Math.max(0, Math.round(item.diskMbSec * 100) / 100);

  const categories: ProcessResource[] = [];
  if (vramMb >= 1 || isKnownVramConsumer) categories.push('vram');
  if (ramMb >= 5) categories.push('ram');
  if (cpuPct >= 0.3) categories.push('cpu');
  if (diskMbSec >= 0.01) categories.push('disk');
  if (categories.length === 0) categories.push('ram');

  const safety: ParsedProcess['safety'] = isCritical
    ? 'protegido'
    : alreadyTrackedLabel || isKnownVramConsumer
      ? 'seguro'
      : 'opcional';

  return {
    name: item.name,
    ramMb,
    vramMb,
    vramUnavailable,
    cpuPct,
    diskMbSec,
    count: Math.max(1, Math.round(item.count || 1)),
    isCritical,
    isKnownVramConsumer,
    categories,
    safety,
    alreadyTrackedLabel,
  };
}

function sortProcesses(list: ParsedProcess[]): ParsedProcess[] {
  return [...list].sort((a, b) => {
    if (a.isCritical !== b.isCritical) return a.isCritical ? 1 : -1;
    const scoreA = a.ramMb + a.vramMb * 2 + a.cpuPct * 35 + a.diskMbSec * 80;
    const scoreB = b.ramMb + b.vramMb * 2 + b.cpuPct * 35 + b.diskMbSec * 80;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return Number(b.isKnownVramConsumer) - Number(a.isKnownVramConsumer);
  });
}

export function normalizeDesktopProcesses(rawList: DesktopProcessRaw[]): ParsedProcess[] {
  const trackedByProc = getTrackedMap();
  const mapped = rawList
    .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
    .map((item) =>
      buildParsedProcess(
        {
          name: normalizeProcName(item.name),
          ramMb: Number(item.ramMb) || 0,
          vramMb: Number(item.vramMb) || 0,
          vramUnavailable: Boolean(item.vramUnavailable),
          cpuPct: Number(item.cpuPct) || 0,
          diskMbSec: Number(item.diskMbSec) || 0,
          count: Number(item.count) || 1,
        },
        trackedByProc
      )
    );
  return sortProcesses(mapped);
}

export function parseDiagnosticPayload(input: string): DiagnosticPayload {
  const trimmed = input.trim();
  if (!trimmed) return { processes: [] };

  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as {
        processes?: DesktopProcessRaw[];
        systemTotals?: DesktopSystemTotals;
        services?: DesktopServiceUsage[];
      };
      if (Array.isArray(obj.processes)) {
        return {
          processes: normalizeDesktopProcesses(obj.processes),
          systemTotals: obj.systemTotals,
          services: Array.isArray(obj.services) ? obj.services : undefined,
        };
      }
    } catch {
      // Fall through to legacy parser
    }
  }

  return { processes: parseProcessText(trimmed) };
}

export function parseProcessText(input: string): ParsedProcess[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  // 1. JSON format (from Electron IPC or upgraded PowerShell diagnostic command)
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as
        | DesktopProcessRaw
        | DesktopProcessRaw[]
        | { processes?: DesktopProcessRaw[] };
      if (json && typeof json === 'object' && 'processes' in json && Array.isArray(json.processes)) {
        return normalizeDesktopProcesses(json.processes);
      }
      const arr = Array.isArray(json) ? json : [json as DesktopProcessRaw];
      if (arr.length > 0 && typeof arr[0]?.name === 'string') {
        return normalizeDesktopProcesses(arr);
      }
    } catch {
      // Fall through to CSV/text parser
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#TYPE'));

  if (lines.length === 0) return [];

  const trackedByProc = getTrackedMap();
  const agg = new Map<
    string,
    {
      name: string;
      ramMb: number;
      vramMb: number;
      cpuPct: number;
      diskMbSec: number;
      count: number;
    }
  >();

  // Detect rich header: name,ramMb,vramMb,cpuPct,diskMbSec,count
  const isRichCsv =
    lines[0].toLowerCase().includes('vram') &&
    lines[0].toLowerCase().includes('disk');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      i === 0 &&
      /^(name|"name"|"nome da imagem"|image name|processname)/i.test(line)
    ) {
      continue;
    }

    let name = '';
    let ramMb = 0;
    let vramMb = 0;
    let cpuPct = 0;
    let diskMbSec = 0;
    let count = 1;

    if (line.includes('","') || line.includes('";"') || line.includes(',') || line.includes(';')) {
      const delimiter = line.includes('";"') || (line.includes(';') && !line.includes(',')) ? ';' : ',';
      const cols = splitCsvLine(line, delimiter);
      if (cols.length >= 2) {
        name = normalizeProcName(cols[0]);
        if (isRichCsv && cols.length >= 5) {
          ramMb = parseNumberFlexible(cols[1]);
          vramMb = parseNumberFlexible(cols[2]);
          cpuPct = parseNumberFlexible(cols[3]);
          diskMbSec = parseNumberFlexible(cols[4]);
          count = cols[5] ? Math.max(1, Math.round(parseNumberFlexible(cols[5]))) : 1;
        } else if (cols.length >= 5) {
          // tasklist /fo csv has 5 cols: Image, PID, Session, Sess#, Mem Usage
          ramMb = parseNumberFlexible(cols[4]);
        } else if (cols.length >= 3) {
          const col2Val = parseNumberFlexible(cols[2]);
          const col1Val = parseNumberFlexible(cols[1]);
          ramMb = col2Val > 0 ? col2Val : col1Val;
        } else {
          ramMb = parseNumberFlexible(cols[1]);
        }
      }
    } else {
      const match = line.match(/^([^\t]+?)(?:\s{2,}|\t)([\d.,]+\s*(?:GB|MB|KB|K|M|B)?)$/i);
      if (match) {
        name = normalizeProcName(match[1]);
        ramMb = parseNumberFlexible(match[2]);
      } else {
        name = normalizeProcName(line);
      }
    }

    if (!name || name.length > 64 || /^[=-]+$/.test(name)) continue;

    const key = name.toLowerCase();
    const existing = agg.get(key);
    if (existing) {
      existing.ramMb += ramMb;
      existing.vramMb += vramMb;
      existing.cpuPct += cpuPct;
      existing.diskMbSec += diskMbSec;
      existing.count += count;
    } else {
      agg.set(key, { name, ramMb, vramMb, cpuPct, diskMbSec, count });
    }
  }

  return sortProcesses(
    Array.from(agg.values()).map((item) => buildParsedProcess(item, trackedByProc))
  );
}
