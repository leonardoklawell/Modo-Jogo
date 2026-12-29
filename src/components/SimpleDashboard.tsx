import { useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  Cpu,
  Download,
  FolderOpen,
  MemoryStick,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CPU_SERVICE_NAMES,
  CpuConfig,
  GameModeConfig,
  GpuTarget,
  PillarId,
  RAM_SERVICE_NAMES,
  RamConfig,
  VramConfig,
  getActivePillarLabels,
  getCpuActiveCount,
  getPillarEstimates,
  getRamActiveCount,
  getVramActiveCount,
} from '../data/optimizationData';

interface SimpleDashboardProps {
  config: GameModeConfig;
  onChangeConfig: (patch: Partial<GameModeConfig>) => void;
  onUpdateVram: (patch: Partial<VramConfig>) => void;
  onUpdateRam: (patch: Partial<RamConfig>) => void;
  onUpdateCpu: (patch: Partial<CpuConfig>) => void;
  onTogglePillar: (pillar: PillarId) => void;
  onSetAllPillars: (enabled: boolean) => void;
  onDownloadBat: () => void;
  onDownloadVramMonitor: () => void;
  onDownloadRestore: () => void;
  onOpenAdvanced: () => void;
  hasCustomDefault: boolean;
  onSaveAsDefault: () => void;
  onResetDefault: () => void;
  onCopySettings: () => void;
  launcherExes: string[];
  gameExes: string[];
  onLauncherExesFound: (exes: string[]) => void;
  onGameExesFound: (exes: string[]) => void;
  downloadMessage: string;
}

interface PillarItemRowProps {
  checked: boolean;
  disabled?: boolean;
  title: string;
  description: string;
  onToggle: () => void;
  children?: React.ReactNode;
}

function PillarItemRow({
  checked,
  disabled = false,
  title,
  description,
  onToggle,
  children,
}: PillarItemRowProps) {
  return (
    <div
      className={`rounded-lg border px-4 py-3.5 transition-colors ${
        disabled
          ? 'border-[#1A202B] bg-[#0B0E13] opacity-60'
          : checked
            ? 'border-[#10B981]/35 bg-[#0F151D]'
            : 'border-[#1E2530] bg-[#0C0F14] hover:border-[#2C3749]'
      }`}
    >
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#10B981]"
        />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-sm font-medium text-[#F1F5F9]">{title}</div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">{description}</p>
        </div>
      </label>
      {children && <div className="mt-3 pl-7">{children}</div>}
    </div>
  );
}

export function SimpleDashboard({
  config,
  onChangeConfig,
  onUpdateVram,
  onUpdateRam,
  onUpdateCpu,
  onTogglePillar,
  onSetAllPillars,
  onDownloadBat,
  onDownloadVramMonitor,
  onDownloadRestore,
  onOpenAdvanced,
  hasCustomDefault,
  onSaveAsDefault,
  onResetDefault,
  onCopySettings,
  launcherExes,
  gameExes,
  onLauncherExesFound,
  onGameExesFound,
  downloadMessage,
}: SimpleDashboardProps) {
  const launcherFolderInputRef = useRef<HTMLInputElement>(null);
  const gameFolderInputRef = useRef<HTMLInputElement>(null);
  const [launcherNotice, setLauncherNotice] = useState('');
  const [gameNotice, setGameNotice] = useState('');
  const [openPillars, setOpenPillars] = useState<Record<PillarId, boolean>>({
    vram: false,
    ram: false,
    cpu: false,
  });

  const applyPickedFolder = (
    kind: 'launcher' | 'game',
    folderPath: string,
    exes: string[],
    isFullPath: boolean
  ) => {
    const folderBase = (p: string) =>
      p.trim().replace(/[\\/]+$/, '').split(/[\\/]/).pop()?.toLowerCase() ?? '';
    const hasDrive = (p: string) => /^[a-zA-Z]:[\\/]/.test(p.trim());

    const prevFolder = kind === 'launcher' ? config.launcherFolder : config.gameFolder;
    const prevExe = kind === 'launcher' ? config.launcherExe : config.gameExe;
    const prevExeLeaf = prevExe.trim().split(/[\\/]/).pop()?.toLowerCase() ?? '';

    const keepExistingFullPath =
      !isFullPath &&
      hasDrive(prevFolder) &&
      folderBase(prevFolder) === folderBase(folderPath);
    const nextFolder = keepExistingFullPath ? prevFolder : folderPath;

    const exeStillExists =
      prevExeLeaf !== '' && exes.some((e) => e.toLowerCase() === prevExeLeaf);
    const nextExe =
      exes.length === 1 ? exes[0] : exeStillExists ? prevExe : '';

    if (kind === 'launcher') {
      onLauncherExesFound(exes);
      onChangeConfig({
        launcherFolder: nextFolder,
        launcherExe: nextExe,
        scanFolderForGpu: true,
      });
      setLauncherNotice(
        isFullPath
          ? `Pasta "${folderPath}" selecionada (${exes.length} .exe encontrado${exes.length === 1 ? '' : 's'}).`
          : `Pasta "${folderPath}" selecionada (${exes.length} .exe encontrado${exes.length === 1 ? '' : 's'}). ${keepExistingFullPath ? 'Caminho completo mantido.' : 'Como o navegador não informa o caminho completo (C:\\...), cole o caminho completo aqui ou escolha no .exe / prompt da .bat.'}`
      );
    } else {
      onGameExesFound(exes);
      onChangeConfig({
        gameFolder: nextFolder,
        gameExe: nextExe,
        scanFolderForGpu: true,
      });
      setGameNotice(
        isFullPath
          ? `Pasta "${folderPath}" selecionada (${exes.length} .exe encontrado${exes.length === 1 ? '' : 's'}).`
          : `Pasta "${folderPath}" selecionada (${exes.length} .exe encontrado${exes.length === 1 ? '' : 's'}). ${keepExistingFullPath ? 'Caminho completo mantido.' : 'Como o navegador não informa o caminho completo (C:\\...), cole o caminho completo aqui ou escolha no .exe / prompt da .bat.'}`
      );
    }
  };

  const handleBrowseFolder = async (kind: 'launcher' | 'game') => {
    const pickFolder = window.modoJogoDesktop?.pickFolder;
    if (pickFolder) {
      try {
        const result = await pickFolder();
        if (!result.canceled && result.folderPath) {
          applyPickedFolder(kind, result.folderPath, result.exes ?? [], true);
        }
        return;
      } catch {
        // Fallback to hidden directory input below
      }
    }
    if (kind === 'launcher') {
      launcherFolderInputRef.current?.click();
    } else {
      gameFolderInputRef.current?.click();
    }
  };

  const scanSelectedFolder = (
    kind: 'launcher' | 'game',
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    const firstRel =
      (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath ??
      '';
    const folderName = firstRel.split('/')[0] || files[0].name;
    const exes: string[] = [];
    const seen = new Set<string>();
    const skipPattern = /^(unins|crash|vc_redist|dxsetup)/i;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.name.toLowerCase().endsWith('.exe') && !skipPattern.test(f.name)) {
        const lower = f.name.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          exes.push(f.name);
        }
      }
      if (exes.length >= 40) break;
    }
    applyPickedFolder(kind, folderName, exes, false);
  };

  const toggleOpen = (pillar: PillarId) => {
    setOpenPillars((prev) => ({ ...prev, [pillar]: !prev[pillar] }));
  };

  const { vramMin, vramMax, ramMin, ramMax } = getPillarEstimates(config);
  const activeLabels = getActivePillarLabels(config);
  const allEnabled = config.enableVram && config.enableRam && config.enableCpu;
  const noneEnabled = activeLabels.length === 0;

  const vramActiveCount = getVramActiveCount(config.vram);
  const ramActiveCount = getRamActiveCount(config.ram);
  const cpuActiveCount = getCpuActiveCount(config.cpu);

  const pillars: Array<{
    id: PillarId;
    title: string;
    subtitle: string;
    enabled: boolean;
    activeText: string;
    icon: React.ReactNode;
    items: React.ReactNode;
  }> = [
    {
      id: 'vram',
      title: 'VRAM',
      subtitle: 'Placa dedicada · GPU integrada · apps gráficos e visual leve',
      enabled: config.enableVram,
      activeText: config.enableVram
        ? `${vramActiveCount}/7 funções`
        : 'Desativado',
      icon: <Monitor className="h-5 w-5" aria-hidden="true" />,
      items: (
        <div className="space-y-2.5">
          <PillarItemRow
            checked={config.vram.forceRtx3060}
            disabled={!config.enableVram}
            title="Definir GPU do launcher e do jogo"
            description="Escolha exatamente qual placa de vídeo o Windows deve forçar para o launcher/aplicativo e para o jogo."
            onToggle={() =>
              onUpdateVram({ forceRtx3060: !config.vram.forceRtx3060 })
            }
          >
            {config.vram.forceRtx3060 && (
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  <span>Launcher:</span>
                  <select
                    value={config.vram.launcherGpu}
                    onChange={(e) =>
                      onUpdateVram({ launcherGpu: e.target.value as GpuTarget })
                    }
                    className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  >
                    <option value="rtx3060">Placa dedicada (Alto desempenho)</option>
                    <option value="intel">GPU integrada (Economia)</option>
                    <option value="auto">Padrão do Windows</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  <span>Jogo:</span>
                  <select
                    value={config.vram.gameGpu}
                    onChange={(e) =>
                      onUpdateVram({ gameGpu: e.target.value as GpuTarget })
                    }
                    className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  >
                    <option value="rtx3060">Placa dedicada (Alto desempenho)</option>
                    <option value="intel">GPU integrada (Economia)</option>
                    <option value="auto">Padrão do Windows</option>
                  </select>
                </label>
              </div>
            )}
          </PillarItemRow>
          <PillarItemRow
            checked={config.vram.routeAppsToIntel}
            disabled={!config.enableVram}
            title="Definir GPU dos apps em segundo plano"
            description="Escolha qual placa os navegadores, Discord, Spotify, editores e demais apps de apoio devem usar (vale ao abrir/reabrir)."
            onToggle={() =>
              onUpdateVram({ routeAppsToIntel: !config.vram.routeAppsToIntel })
            }
          >
            {config.vram.routeAppsToIntel && (
              <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
                <span>Apps de fundo:</span>
                <select
                  value={config.vram.bgAppsGpu}
                  onChange={(e) =>
                    onUpdateVram({ bgAppsGpu: e.target.value as GpuTarget })
                  }
                  className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  <option value="intel">GPU integrada (Economia)</option>
                  <option value="rtx3060">Placa dedicada (Alto desempenho)</option>
                  <option value="auto">Padrão do Windows</option>
                </select>
              </label>
            )}
          </PillarItemRow>
          <PillarItemRow
            checked={config.vram.closeVramApps}
            disabled={!config.enableVram}
            title="Fechar navegadores, overlays e launchers extras"
            description="Chrome, Edge, Brave, Opera, Firefox, Discord, Spotify, Steam/Epic, Widgets e Game Bar. Todos os processos da NVIDIA ficam protegidos."
            onToggle={() =>
              onUpdateVram({ closeVramApps: !config.vram.closeVramApps })
            }
          />
          <PillarItemRow
            checked={config.vram.disableVisualEffects}
            disabled={!config.enableVram}
            title="Reduzir transparências e captura DVR"
            description="Desliga efeitos visuais e gravação em segundo plano da Game Bar para aliviar o DWM."
            onToggle={() =>
              onUpdateVram({
                disableVisualEffects: !config.vram.disableVisualEffects,
              })
            }
          />
          <PillarItemRow
            checked={config.vram.pauseExplorer}
            disabled={!config.enableVram}
            title="Pausar Explorer.exe (barra de tarefas)"
            description="Libera VRAM e RAM da área de trabalho durante o jogo (use Alt+Tab; volta ao sair)."
            onToggle={() =>
              onUpdateVram({ pauseExplorer: !config.vram.pauseExplorer })
            }
          />
          <PillarItemRow
            checked={config.vram.disablePcieAspm}
            disabled={!config.enableVram}
            title="Desligar economia PCIe (ASPM) durante o jogo"
            description="Mantém a banda total entre placa de vídeo, RAM e armazenamento para reduzir engasgos de textura. Volta ao normal ao fechar."
            onToggle={() =>
              onUpdateVram({ disablePcieAspm: !config.vram.disablePcieAspm })
            }
          />
          <PillarItemRow
            checked={config.vram.disableMpo}
            disabled={!config.enableVram}
            title="Desativar MPO (Multi-Plane Overlay) — opcional"
            description="Ajuda contra micro-travamentos no Windows 10/11 (efeito completo após reiniciar). Restaurado ao fechar o script."
            onToggle={() =>
              onUpdateVram({ disableMpo: !config.vram.disableMpo })
            }
          />
        </div>
      ),
    },
    {
      id: 'ram',
      title: 'RAM',
      subtitle: 'Cache ocioso, Standby List e apps pesados em pausa',
      enabled: config.enableRam,
      activeText: config.enableRam ? `${ramActiveCount}/4 funções` : 'Desativado',
      icon: <MemoryStick className="h-5 w-5" aria-hidden="true" />,
      items: (
        <div className="space-y-2.5">
          <PillarItemRow
            checked={config.ram.trimWorkingSet}
            disabled={!config.enableRam}
            title="Limpar RAM ociosa antes de abrir o aplicativo"
            description="Enxuga memória em espera de processos secundários sem tocar no Windows nem nos drivers NVIDIA."
            onToggle={() =>
              onUpdateRam({ trimWorkingSet: !config.ram.trimWorkingSet })
            }
          />
          <PillarItemRow
            checked={config.ram.purgeStandbyList}
            disabled={!config.enableRam}
            title="Purgar cache Standby da RAM (anti-travamento)"
            description="Usa a API nativa do Windows (mesma do RAMMap/ISLC) para liberar páginas acumuladas no streaming do mapa, sem apps externos. Também roda com a tecla [R]."
            onToggle={() =>
              onUpdateRam({ purgeStandbyList: !config.ram.purgeStandbyList })
            }
          >
            {config.ram.purgeStandbyList && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={config.ram.autoPurgeStandby}
                  onChange={(e) =>
                    onUpdateRam({ autoPurgeStandby: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded accent-[#10B981]"
                />
                <span>
                  Repetir automaticamente a cada 3 min se a RAM livre cair abaixo de 30%
                </span>
              </label>
            )}
          </PillarItemRow>
          <PillarItemRow
            checked={config.ram.suspendHeavyApps}
            disabled={!config.enableRam}
            title="Pausar apps pesados sem perder dados"
            description="Suspende OneDrive, Google Drive, Dropbox, VS Code, Obsidian, Notion, Teams, Slack e WhatsApp. Eles voltam exatamente de onde pararam."
            onToggle={() =>
              onUpdateRam({ suspendHeavyApps: !config.ram.suspendHeavyApps })
            }
          />
          <PillarItemRow
            checked={config.ram.pauseMemoryServices}
            disabled={!config.enableRam}
            title="Pausar serviços que ocupam RAM e disco"
            description={`Pausa ${config.ram.services.length} serviço(s) como SysMain, Windows Search, Mapas, Spooler e Notificações (padrão: ${RAM_SERVICE_NAMES.length}).`}
            onToggle={() =>
              onUpdateRam({
                pauseMemoryServices: !config.ram.pauseMemoryServices,
              })
            }
          />
        </div>
      ),
    },
    {
      id: 'cpu',
      title: 'CPU',
      subtitle: 'Energia, prioridade do jogo e serviços em fundo',
      enabled: config.enableCpu,
      activeText: config.enableCpu ? `${cpuActiveCount}/3 funções` : 'Desativado',
      icon: <Cpu className="h-5 w-5" aria-hidden="true" />,
      items: (
        <div className="space-y-2.5">
          <PillarItemRow
            checked={config.cpu.highPowerPlan}
            disabled={!config.enableCpu}
            title="Ativar plano de energia de alto desempenho"
            description="Cria um plano temporário para evitar queda de clock durante o teste e restaura o plano original ao sair."
            onToggle={() =>
              onUpdateCpu({ highPowerPlan: !config.cpu.highPowerPlan })
            }
          >
            {config.cpu.highPowerPlan && (
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  <span>Plano:</span>
                  <select
                    value={config.cpu.powerPlan}
                    onChange={(e) =>
                      onUpdateCpu({
                        powerPlan: e.target.value as CpuConfig['powerPlan'],
                      })
                    }
                    className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  >
                    <option value="ultimate">Desempenho Máximo</option>
                    <option value="high">Alto Desempenho</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                  <span>Limite CPU:</span>
                  <select
                    value={config.cpu.cpuMaxAcPercent}
                    onChange={(e) =>
                      onUpdateCpu({
                        cpuMaxAcPercent: Number(e.target.value) as 99 | 100,
                      })
                    }
                    className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                  >
                    <option value={100}>100% (com turbo)</option>
                    <option value={99}>99% (menos calor)</option>
                  </select>
                </label>
              </div>
            )}
          </PillarItemRow>

          <PillarItemRow
            checked={config.cpu.prioritizeGame}
            disabled={!config.enableCpu}
            title="Dar prioridade ao launcher e ao jogo"
            description="Mantém o agendador do Windows priorizando os processos do launcher e do jogo (sem usar Realtime)."
            onToggle={() =>
              onUpdateCpu({ prioritizeGame: !config.cpu.prioritizeGame })
            }
          >
            {config.cpu.prioritizeGame && (
              <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
                <span>Prioridade:</span>
                <select
                  value={config.cpu.priorityLevel}
                  onChange={(e) =>
                    onUpdateCpu({
                      priorityLevel: e.target
                        .value as CpuConfig['priorityLevel'],
                    })
                  }
                  className="rounded-md border border-[#283141] bg-[#0C0F14] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  <option value="High">Alta (High)</option>
                  <option value="AboveNormal">Acima do Normal</option>
                </select>
              </label>
            )}
          </PillarItemRow>

          <PillarItemRow
            checked={config.cpu.pauseCpuServices}
            disabled={!config.enableCpu}
            title="Pausar serviços que puxam CPU e rede em fundo"
            description={`Pausa ${config.cpu.services.length} serviço(s) como Telemetria, Windows Update, Otimização de Entrega, BITS e Xbox Live (padrão: ${CPU_SERVICE_NAMES.length}).`}
            onToggle={() =>
              onUpdateCpu({ pauseCpuServices: !config.cpu.pauseCpuServices })
            }
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-10">
      {/* Focused Hero Block */}
      <section
        id="modo-maximo"
        className="scroll-mt-24 rounded-2xl border border-[#1E2530] bg-[#12161E] p-6 sm:p-8"
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h1 className="max-w-2xl text-[clamp(1.85rem,3.4vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[#F8FAFC] [text-wrap:balance]">
              Escolha o que liberar: VRAM, RAM ou CPU
            </h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-[#A3B1C6]">
              Marque um, dois ou os três blocos abaixo. Clique em qualquer card
              para abrir e ajustar cada função individual antes de baixar a{' '}
              <span className="font-mono text-[#E2E8F0]">.bat</span> — sem
              monitoramento e sem logs em disco.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-start">
            <div className="space-y-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  Launcher (executável)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.launcherExe}
                    onChange={(e) =>
                      onChangeConfig({ launcherExe: e.target.value })
                    }
                    placeholder="Em branco (escolha na pasta ou na .bat)"
                    className="h-11 min-w-0 flex-1 rounded-lg border border-[#283141] bg-[#0C0F14] px-3.5 font-mono text-sm text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
                  />
                  <input
                    ref={launcherFolderInputRef}
                    type="file"
                    {...({
                      webkitdirectory: '',
                      directory: '',
                    } as React.InputHTMLAttributes<HTMLInputElement>)}
                    onChange={(e) => {
                      scanSelectedFolder('launcher', e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrowseFolder('launcher')}
                    title="Listar executáveis da pasta do launcher"
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#283141] bg-[#151B25] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#10B981]"
                  >
                    <FolderOpen
                      className="h-4 w-4 text-[#34D399]"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">Pasta</span>
                  </button>
                </div>
              </label>

              {launcherExes.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-[#1E2530] bg-[#0C0F14] p-2.5">
                  <div className="text-[11px] font-medium text-[#94A3B8]">
                    Executáveis encontrados ({launcherExes.length}) — marque o launcher:
                  </div>
                  <div className="max-h-32 space-y-1 overflow-y-auto">
                    {launcherExes.map((exe) => {
                      const checked =
                        config.launcherExe.toLowerCase() === exe.toLowerCase();
                      return (
                        <label
                          key={exe}
                          className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1] hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              onChangeConfig({
                                launcherExe: checked ? '' : exe,
                              })
                            }
                            className="h-3.5 w-3.5 rounded accent-[#10B981]"
                          />
                          <span className="truncate font-mono">{exe}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  Executável do jogo (opcional)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.gameExe}
                    onChange={(e) => onChangeConfig({ gameExe: e.target.value })}
                    placeholder="Em branco (escolha na pasta ou na .bat)"
                    className="h-11 min-w-0 flex-1 rounded-lg border border-[#283141] bg-[#0C0F14] px-3.5 font-mono text-sm text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
                  />
                  <input
                    ref={gameFolderInputRef}
                    type="file"
                    {...({
                      webkitdirectory: '',
                      directory: '',
                    } as React.InputHTMLAttributes<HTMLInputElement>)}
                    onChange={(e) => {
                      scanSelectedFolder('game', e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrowseFolder('game')}
                    title="Listar executáveis da pasta do jogo"
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#283141] bg-[#151B25] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#10B981]"
                  >
                    <FolderOpen
                      className="h-4 w-4 text-[#34D399]"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">Pasta</span>
                  </button>
                </div>
              </label>

              {gameExes.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-[#1E2530] bg-[#0C0F14] p-2.5">
                  <div className="text-[11px] font-medium text-[#94A3B8]">
                    Executáveis encontrados ({gameExes.length}) — marque o jogo:
                  </div>
                  <div className="max-h-32 space-y-1 overflow-y-auto">
                    {gameExes.map((exe) => {
                      const checked =
                        config.gameExe.toLowerCase() === exe.toLowerCase();
                      return (
                        <label
                          key={exe}
                          className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1] hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              onChangeConfig({ gameExe: checked ? '' : exe })
                            }
                            className="h-3.5 w-3.5 rounded accent-[#10B981]"
                          />
                          <span className="truncate font-mono">{exe}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onDownloadBat}
              disabled={noneEnabled}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-6 text-sm font-semibold text-[#052E1E] transition-colors duration-150 hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] cursor-pointer whitespace-nowrap shrink-0 lg:mt-[22px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Baixar ModoJogo_RTX.bat
            </button>
          </div>

          {/* Pastas do launcher e do jogo (movido para dentro do card principal) */}
          <div className="space-y-5 rounded-xl border border-[#1E2530] bg-[#0C0F14] p-5">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Pastas do launcher e do jogo (opcional)
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Pode deixar em branco para digitar ou colar os caminhos direto no
                prompt do .bat (sem abrir navegador nem janela gráfica). Ele lista
                os executáveis encontrados para você escolher e salva para as
                próximas vezes.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#CBD5E1]">
                  Pasta do launcher / aplicativo
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.launcherFolder}
                    onChange={(e) => {
                      onChangeConfig({ launcherFolder: e.target.value });
                      if (launcherNotice) setLauncherNotice('');
                    }}
                    placeholder="Ex: C:\Pasta\Launcher"
                    className="min-w-0 flex-1 rounded-lg border border-[#283141] bg-[#12161E] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrowseFolder('launcher')}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#283141] bg-[#151B25] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#475569]"
                  >
                    <FolderOpen
                      className="h-3.5 w-3.5 text-[#34D399]"
                      aria-hidden="true"
                    />
                    Procurar
                  </button>
                </div>
                {launcherNotice && (
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {launcherNotice}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#CBD5E1]">
                  Pasta do jogo
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.gameFolder}
                    onChange={(e) => {
                      onChangeConfig({ gameFolder: e.target.value });
                      if (gameNotice) setGameNotice('');
                    }}
                    placeholder="Ex: D:\Jogos\MeuJogo"
                    className="min-w-0 flex-1 rounded-lg border border-[#283141] bg-[#12161E] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBrowseFolder('game')}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#283141] bg-[#151B25] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#475569]"
                  >
                    <FolderOpen
                      className="h-3.5 w-3.5 text-[#34D399]"
                      aria-hidden="true"
                    />
                    Procurar
                  </button>
                </div>
                {gameNotice && (
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {gameNotice}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#1E2530] pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={config.scanFolderForGpu}
                  onChange={(e) =>
                    onChangeConfig({ scanFolderForGpu: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#10B981]"
                />
                <span>Varrer os .exe das duas pastas para a placa gráfica</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={config.promptFoldersInBat}
                  onChange={(e) =>
                    onChangeConfig({ promptFoldersInBat: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#10B981]"
                />
                <span>
                  Pedir os caminhos no prompt do .bat (sem janela gráfica) e
                  salvar
                </span>
              </label>
            </div>
          </div>

          {/* Standalone VRAM Monitor Action Strip */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#1E2530] bg-[#0C0F14] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-medium text-[#EDF2F7]">
                <Activity className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                Monitor separado de VRAM da GPU
              </div>
              <p className="text-xs text-[#94A3B8]">
                Mostra ao vivo quais processos estão usando a VRAM da placa gráfica
                (sem alterar o Windows e sem gravar logs). Ao apertar Ctrl+C,
                exibe um relatório final.
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadVramMonitor}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#283141] bg-[#151B25] px-4 text-xs font-semibold text-[#E2E8F0] transition-colors duration-150 hover:border-[#10B981] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              Baixar Monitor_VRAM_RTX.bat
            </button>
          </div>

          {downloadMessage && (
            <p className="text-sm font-medium text-[#34D399]">
              {downloadMessage}
            </p>
          )}

          {/* Compact stats line */}
          <div className="flex flex-col gap-4 border-t border-[#1E2530] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#94A3B8]">
              <span>
                Blocos:{' '}
                <strong className="font-semibold text-[#34D399]">
                  {noneEnabled ? 'Nenhum marcado' : activeLabels.join(' · ')}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#334155]">
                ·
              </span>
              <span>
                VRAM estimada:{' '}
                <strong className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                  {vramMin}–{vramMax} MB
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#334155]">
                ·
              </span>
              <span>
                RAM estimada:{' '}
                <strong className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                  {(ramMin / 1024).toFixed(1)}–{(ramMax / 1024).toFixed(1)} GB
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <button
                type="button"
                onClick={onOpenAdvanced}
                className="inline-flex items-center gap-1.5 font-medium text-[#CBD5E1] transition-colors hover:text-white cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Opções extras
              </button>

              <button
                type="button"
                onClick={onDownloadRestore}
                className="inline-flex items-center gap-1.5 text-[#8A99AE] transition-colors hover:text-[#CBD5E1] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Resgate (.bat)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Expandable Pillar Cards: VRAM - RAM - CPU */}
      <section id="o-que-faz" className="scroll-mt-24 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[#F1F5F9]">
              Blocos do Modo Jogo
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Marque os blocos que deseja ativar e clique no card para ver e
              editar cada item.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onSaveAsDefault}
              className="text-xs font-medium text-[#CBD5E1] transition-colors hover:text-white cursor-pointer"
            >
              Salvar como padrão
            </button>
            {hasCustomDefault && (
              <button
                type="button"
                onClick={onResetDefault}
                className="text-xs text-[#94A3B8] transition-colors hover:text-[#CBD5E1] cursor-pointer"
              >
                Voltar ao padrão
              </button>
            )}
            <button
              type="button"
              onClick={onCopySettings}
              className="text-xs text-[#94A3B8] transition-colors hover:text-[#CBD5E1] cursor-pointer"
            >
              Copiar marcações
            </button>
            <button
              type="button"
              onClick={() => onSetAllPillars(!allEnabled)}
              className="text-xs font-medium text-[#34D399] transition-colors hover:text-[#6EE7B7] cursor-pointer"
            >
              {allEnabled ? 'Desmarcar todos' : 'Marcar todos os 3'}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {pillars.map((pillar) => {
            const isOpen = openPillars[pillar.id];
            return (
              <div
                key={pillar.id}
                className={`overflow-hidden rounded-xl border transition-colors duration-150 ${
                  pillar.enabled
                    ? 'border-[#10B981]/50 bg-[#12161E]'
                    : 'border-[#1E2530] bg-[#0F131A]'
                }`}
              >
                <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={pillar.enabled}
                    aria-label={`${pillar.enabled ? 'Desativar' : 'Ativar'} bloco ${pillar.title}`}
                    onClick={() => onTogglePillar(pillar.id)}
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] ${
                      pillar.enabled
                        ? 'border-[#10B981] bg-[#10B981] text-[#052E1E]'
                        : 'border-[#334155] bg-[#0C0F14] text-transparent hover:border-[#64748B]'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleOpen(pillar.id)}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] rounded-md"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`shrink-0 ${
                          pillar.enabled ? 'text-[#34D399]' : 'text-[#64748B]'
                        }`}
                      >
                        {pillar.icon}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h3 className="text-base font-bold tracking-tight text-[#F8FAFC]">
                            {pillar.title}
                          </h3>
                          <span
                            className={`text-xs font-medium ${
                              pillar.enabled
                                ? 'text-[#34D399]'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {pillar.activeText}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#94A3B8]">
                          {pillar.subtitle}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
                      <span className="hidden sm:inline">
                        {isOpen ? 'Fechar' : 'Ver itens'}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#94A3B8] transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-[#1E2530] bg-[#0E1218] px-4 py-4 sm:px-5">
                    {!pillar.enabled && (
                      <p className="mb-3 text-xs text-[#94A3B8]">
                        Este bloco está desativado — marque a caixa acima para
                        incluí-lo na <span className="font-mono">.bat</span>.
                      </p>
                    )}
                    {pillar.items}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
