const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROCESS_SCAN_PS = `
$ErrorActionPreference = 'SilentlyContinue'
$cores = [Math]::Max(1, [Environment]::ProcessorCount)

$vramByPid = @{}
try {
    $gpuRows = Get-CimInstance -ClassName 'Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory' -ErrorAction SilentlyContinue
    foreach ($r in $gpuRows) {
        if ($r.Name -match 'pid_(\\d+)_') {
            $id = [int]$Matches[1]
            $bytes = 0.0
            if ($r.DedicatedUsage) { $bytes += [double]$r.DedicatedUsage }
            if ($bytes -gt 0) {
                if ($vramByPid.ContainsKey($id)) { $vramByPid[$id] += $bytes } else { $vramByPid[$id] = $bytes }
            }
        }
    }
} catch {}

$perfByPid = @{}
try {
    $perfRows = Get-CimInstance -ClassName 'Win32_PerfFormattedData_PerfProc_Process' -ErrorAction SilentlyContinue
    foreach ($r in $perfRows) {
        $id = [int]$r.IDProcess
        if ($id -le 0) { continue }
        $cpu = if ($r.PercentProcessorTime) { [double]$r.PercentProcessorTime / $cores } else { 0.0 }
        $diskBytesPerSec = if ($r.IODataBytesPersec) { [double]$r.IODataBytesPersec } else { 0.0 }
        $perfByPid[$id] = @{
            CpuPct = [Math]::Min(100.0, [Math]::Round($cpu, 1))
            DiskMbSec = [Math]::Round($diskBytesPerSec / 1048576.0, 2)
        }
    }
} catch {}

$grouped = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
    $p = $_
    if ($p.Id -le 0 -or -not $p.ProcessName) { return }
    $name = $p.ProcessName
    $ramMb = [double]$p.WorkingSet64 / 1048576.0
    $vramMb = if ($vramByPid.ContainsKey($p.Id)) { [double]$vramByPid[$p.Id] / 1048576.0 } else { 0.0 }
    $cpuPct = if ($perfByPid.ContainsKey($p.Id)) { [double]$perfByPid[$p.Id].CpuPct } else { 0.0 }
    $diskMbSec = if ($perfByPid.ContainsKey($p.Id)) { [double]$perfByPid[$p.Id].DiskMbSec } else { 0.0 }

    $key = $name.ToLower()
    if (-not $grouped.ContainsKey($key)) {
        $grouped[$key] = @{
            name = $name
            ramMb = 0.0
            vramMb = 0.0
            cpuPct = 0.0
            diskMbSec = 0.0
            count = 0
        }
    }
    $g = $grouped[$key]
    $g.ramMb += $ramMb
    $g.vramMb += $vramMb
    $g.cpuPct += $cpuPct
    $g.diskMbSec += $diskMbSec
    $g.count += 1
}

$top = $grouped.Values | ForEach-Object {
    [pscustomobject]@{
        name = $_.name
        ramMb = [Math]::Round($_.ramMb, 1)
        vramMb = [Math]::Round($_.vramMb, 1)
        cpuPct = [Math]::Min(100.0, [Math]::Round($_.cpuPct, 1))
        diskMbSec = [Math]::Round($_.diskMbSec, 2)
        count = [int]$_.count
        score = $_.ramMb + ($_.vramMb * 2.0) + ($_.cpuPct * 35.0) + ($_.diskMbSec * 80.0)
    }
} | Sort-Object -Property score -Descending | Select-Object -First 40

$top | Select-Object name,ramMb,vramMb,cpuPct,diskMbSec,count | ConvertTo-Json -Compress
`;

function createWindow() {
  const win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#0C0F14',
    autoHideMenuBar: true,
    title: 'Modo Jogo RTX',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

function scanDirForExes(rootDir, maxDepth = 3, maxCount = 40) {
  const results = [];
  const seen = new Set();
  const skipPattern = /^(unins|crash|vc_redist|dxsetup)/i;

  function walk(currentDir, depth) {
    if (results.length >= maxCount || depth > maxDepth) return;
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxCount) return;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isFile() && /\.exe$/i.test(entry.name)) {
        if (skipPattern.test(entry.name)) continue;
        const lower = entry.name.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          results.push(entry.name);
        }
      } else if (entry.isDirectory() && depth < maxDepth) {
        walk(fullPath, depth + 1);
      }
    }
  }

  walk(rootDir, 0);
  return results;
}

ipcMain.handle('pick-folder', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const res = await dialog.showOpenDialog(win ?? undefined, {
    properties: ['openDirectory'],
  });
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true, folderPath: '', exes: [] };
  }
  const folderPath = res.filePaths[0];
  const exes = scanDirForExes(folderPath);
  return { canceled: false, folderPath, exes };
});

ipcMain.handle('scan-processes', async () => {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      error: 'A captura direta de processos funciona apenas no Windows.',
      processes: [],
    };
  }

  return new Promise((resolve) => {
    const encoded = Buffer.from(PROCESS_SCAN_PS, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { maxBuffer: 1024 * 1024 * 8, timeout: 15000, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) {
          resolve({
            ok: false,
            error: stderr?.trim() || err.message || 'Falha ao consultar processos do Windows.',
            processes: [],
          });
          return;
        }
        try {
          const text = String(stdout || '').trim();
          if (!text) {
            resolve({ ok: true, processes: [] });
            return;
          }
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          resolve({ ok: true, processes: list });
        } catch (parseErr) {
          resolve({
            ok: false,
            error: `Erro ao ler os dados retornados: ${parseErr.message}`,
            processes: [],
          });
        }
      }
    );
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
