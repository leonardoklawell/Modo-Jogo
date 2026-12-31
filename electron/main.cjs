const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROCESS_SCAN_PS = `
$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'
$cores = [Math]::Max(1, [Environment]::ProcessorCount)

# 1. Real GPU VRAM totals via nvidia-smi (if available)
$gpuVramUsedMb = $null
$gpuVramTotalMb = $null
$gpuVramFreeMb = $null
$nvPidVramMb = @{}
$nvidiaSmi = $null
if (Get-Command 'nvidia-smi.exe' -ErrorAction SilentlyContinue) {
    $nvidiaSmi = 'nvidia-smi.exe'
} elseif (Test-Path -LiteralPath 'C:\\Windows\\System32\\nvidia-smi.exe') {
    $nvidiaSmi = 'C:\\Windows\\System32\\nvidia-smi.exe'
}
if ($nvidiaSmi) {
    try {
        $memLine = & $nvidiaSmi --query-gpu=memory.used,memory.total,memory.free --format=csv,noheader,nounits 2>$null | Select-Object -First 1
        if ($memLine) {
            $parts = $memLine.Split(',') | ForEach-Object { $_.Trim() }
            if ($parts.Count -ge 3) {
                $u = 0.0; $t = 0.0; $f = 0.0
                if ([double]::TryParse($parts[0], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$u)) { $gpuVramUsedMb = [Math]::Round($u, 0) }
                if ([double]::TryParse($parts[1], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$t)) { $gpuVramTotalMb = [Math]::Round($t, 0) }
                if ([double]::TryParse($parts[2], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$f)) { $gpuVramFreeMb = [Math]::Round($f, 0) }
            }
        }
        $procLines = & $nvidiaSmi --query-compute-apps=pid,used_memory --format=csv,noheader,nounits 2>$null
        foreach ($pl in $procLines) {
            if (-not $pl) { continue }
            $pp = $pl.Split(',') | ForEach-Object { $_.Trim() }
            if ($pp.Count -ge 2) {
                $pidNum = 0; $memMb = 0.0
                if ([int]::TryParse($pp[0], [ref]$pidNum) -and [double]::TryParse($pp[1], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$memMb)) {
                    $nvPidVramMb[$pidNum] = $memMb
                }
            }
        }
    } catch {}
}

# 2. Real OS RAM totals and active GPU count
$ramTotalGb = 0.0
$ramFreeGb = 0.0
$ramUsedGb = 0.0
try {
    $os = Get-CimInstance -ClassName 'Win32_OperatingSystem' -ErrorAction SilentlyContinue
    if ($os) {
        $ramTotalGb = [Math]::Round([double]$os.TotalVisibleMemorySize / 1048576.0, 2)
        $ramFreeGb = [Math]::Round([double]$os.FreePhysicalMemory / 1048576.0, 2)
        $ramUsedGb = [Math]::Round([Math]::Max(0.0, $ramTotalGb - $ramFreeGb), 2)
    }
} catch {}

$gpuList = @()
try {
    $rawGpus = @(Get-CimInstance -ClassName 'Win32_VideoController' -ErrorAction SilentlyContinue | Where-Object { $_.Name })
    foreach ($gpu in $rawGpus) {
        $gn = [string]$gpu.Name
        $kind = 'other'
        $pref = 0
        if ($gn -match 'nvidia|geforce|rtx|gtx|quadro|radeon\\s+rx|radeon\\s+pro|arc\\s+[ab]\\d') {
            $kind = 'dedicated'
            $pref = 2
        } elseif ($gn -match 'intel|uhd|iris|hd\\s+graphics|vega|radeon\\(tm\\)\\s+graphics') {
            $kind = 'integrated'
            $pref = 1
        }
        $gpuList += [pscustomobject]@{
            name = $gn
            kind = $kind
            driverVersion = [string]$gpu.DriverVersion
            status = [string]$gpu.Status
            gpuPref = $pref
        }
    }
} catch {}
$gpuCount = $gpuList.Count

# 3. Per-PID VRAM from Windows GPU counters (sanity-checked against real nvidia-smi total)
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

# 4. Per-PID CPU & Disk MB/s
$perfByPid = @{}
$totalCpuPct = 0.0
try {
    $perfRows = Get-CimInstance -ClassName 'Win32_PerfFormattedData_PerfProc_Process' -ErrorAction SilentlyContinue
    foreach ($r in $perfRows) {
        $id = [int]$r.IDProcess
        if ($id -le 0) { continue }
        $cpu = if ($r.PercentProcessorTime) { [double]$r.PercentProcessorTime / $cores } else { 0.0 }
        $diskBytesPerSec = if ($r.IODataBytesPersec) { [double]$r.IODataBytesPersec } else { 0.0 }
        $totalCpuPct += $cpu
        $perfByPid[$id] = @{
            CpuPct = [Math]::Min(100.0, [Math]::Round($cpu, 1))
            DiskMbSec = [Math]::Round($diskBytesPerSec / 1048576.0, 2)
        }
    }
} catch {}
$totalCpuPct = [Math]::Min(100.0, [Math]::Round($totalCpuPct, 1))

# 5. Collect all processes grouped by name (return top 60 so Blocos items match real running apps)
$procById = @{}
$grouped = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
    $p = $_
    if ($p.Id -le 0 -or -not $p.ProcessName) { return }
    $procById[$p.Id] = $p
    $name = $p.ProcessName
    $ramMb = [double]$p.WorkingSet64 / 1048576.0
    $cpuPct = if ($perfByPid.ContainsKey($p.Id)) { [double]$perfByPid[$p.Id].CpuPct } else { 0.0 }
    $diskMbSec = if ($perfByPid.ContainsKey($p.Id)) { [double]$perfByPid[$p.Id].DiskMbSec } else { 0.0 }

    $vramMb = 0.0
    $vramUnavail = $false
    if ($nvPidVramMb.ContainsKey($p.Id)) {
        $vramMb = [double]$nvPidVramMb[$p.Id]
    } elseif ($vramByPid.ContainsKey($p.Id)) {
        $rawMb = [double]$vramByPid[$p.Id] / 1048576.0
        if ($null -ne $gpuVramUsedMb -and $rawMb -gt ($gpuVramUsedMb + 32)) {
            # Impossible to exceed real physical VRAM in use -> WDDM committed/reserved counter
            $vramMb = 0.0
            $vramUnavail = $true
        } else {
            $vramMb = $rawMb
        }
    }

    $key = $name.ToLower()
    if (-not $grouped.ContainsKey($key)) {
        $grouped[$key] = @{
            name = $name
            ramMb = 0.0
            vramMb = 0.0
            vramUnavailable = $false
            cpuPct = 0.0
            diskMbSec = 0.0
            count = 0
        }
    }
    $g = $grouped[$key]
    $g.ramMb += $ramMb
    $g.vramMb += $vramMb
    if ($vramUnavail) { $g.vramUnavailable = $true }
    $g.cpuPct += $cpuPct
    $g.diskMbSec += $diskMbSec
    $g.count += 1
}

# Re-check grouped totals against real physical GPU VRAM
foreach ($g in $grouped.Values) {
    if ($null -ne $gpuVramUsedMb -and $g.vramMb -gt ($gpuVramUsedMb + 32)) {
        $g.vramMb = 0.0
        $g.vramUnavailable = $true
    }
}

$top = @($grouped.Values | ForEach-Object {
    [pscustomobject]@{
        name = $_.name
        ramMb = [Math]::Round($_.ramMb, 1)
        vramMb = [Math]::Round($_.vramMb, 1)
        vramUnavailable = [bool]$_.vramUnavailable
        cpuPct = [Math]::Min(100.0, [Math]::Round($_.cpuPct, 1))
        diskMbSec = [Math]::Round($_.diskMbSec, 2)
        count = [int]$_.count
        score = $_.ramMb + ($_.vramMb * 2.0) + ($_.cpuPct * 35.0) + ($_.diskMbSec * 80.0)
    }
} | Sort-Object -Property score -Descending | Select-Object -First 60 | Select-Object name,ramMb,vramMb,vramUnavailable,cpuPct,diskMbSec,count)

# 6. Real usage for managed Windows services (for Blocos RAM/CPU items)
$svcNames = @('WSearch','SysMain','DiagTrack','DoSvc','wuauserv','BITS','Spooler','MapsBroker','Fax','WbioSrvc','WpnService','PhoneSvc','lfsvc','TabletInputService','XblAuthManager','XblGameSave','XboxNetApiSvc','wisvc','RetailDemo','CDPSvc','Themes')
$svcList = @()
try {
    $svcRows = Get-CimInstance -ClassName 'Win32_Service' -ErrorAction SilentlyContinue | Where-Object { $svcNames -contains $_.Name }
    foreach ($sr in $svcRows) {
        $running = ($sr.State -eq 'Running')
        $sRam = 0.0; $sCpu = 0.0; $sDisk = 0.0
        $spid = [int]$sr.ProcessId
        if ($running -and $spid -gt 0 -and $procById.ContainsKey($spid)) {
            $sRam = [Math]::Round([double]$procById[$spid].WorkingSet64 / 1048576.0, 1)
            if ($perfByPid.ContainsKey($spid)) {
                $sCpu = [double]$perfByPid[$spid].CpuPct
                $sDisk = [double]$perfByPid[$spid].DiskMbSec
            }
        }
        $svcList += [pscustomobject]@{
            name = $sr.Name
            running = $running
            ramMb = $sRam
            cpuPct = [Math]::Min(100.0, [Math]::Round($sCpu, 1))
            diskMbSec = [Math]::Round($sDisk, 2)
        }
    }
} catch {}

[pscustomobject]@{
    processes = $top
    systemTotals = [pscustomobject]@{
        gpuVramUsedMb = $gpuVramUsedMb
        gpuVramTotalMb = $gpuVramTotalMb
        gpuVramFreeMb = $gpuVramFreeMb
        ramUsedGb = $ramUsedGb
        ramTotalGb = $ramTotalGb
        ramFreeGb = $ramFreeGb
        cpuPct = $totalCpuPct
        gpuCount = $gpuCount
        gpus = $gpuList
    }
    services = $svcList
} | ConvertTo-Json -Depth 5 -Compress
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
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.processes)) {
            resolve({
              ok: true,
              processes: parsed.processes,
              systemTotals: parsed.systemTotals,
              services: Array.isArray(parsed.services) ? parsed.services : undefined,
            });
          } else {
            const list = Array.isArray(parsed) ? parsed : [parsed];
            resolve({ ok: true, processes: list });
          }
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
