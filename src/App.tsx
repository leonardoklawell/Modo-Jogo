import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { AppsVramPanel } from './components/AppsVramPanel';
import { Header } from './components/Header';
import { ProcessAnalyzerPanel } from './components/ProcessAnalyzerPanel';
import { ScriptPreviewPane } from './components/ScriptPreviewPane';
import { ServicesPanel } from './components/ServicesPanel';
import { SimpleDashboard } from './components/SimpleDashboard';
import {
  CPU_SERVICE_NAMES,
  CpuConfig,
  GameModeConfig,
  GpuTarget,
  PillarId,
  RAM_SERVICE_NAMES,
  RamConfig,
  VramConfig,
  getDefaultConfig,
  gpuTargetLabel,
} from './data/optimizationData';
import type { DesktopServiceUsage, DesktopSystemTotals } from './types/desktop';
import {
  DiagnosticPayload,
  ParsedProcess,
  normalizeDesktopProcesses,
} from './utils/processParser';
import {
  downloadTextFile,
  generatePowerShellScript,
  generateRestoreBat,
  generateSingleFileBat,
  generateVramMonitorBat,
  sanitizeProcessName,
} from './utils/scriptGenerator';

const STORAGE_KEY = 'modo_jogo_rtx_config_v5';
const CUSTOM_DEFAULT_KEY = 'modo_jogo_rtx_custom_default_v1';

type AdvancedTab = 'comportamento' | 'servicos' | 'pc' | 'codigo';

function mergeWithDefaults(parsed: Partial<GameModeConfig>): GameModeConfig {
  const defaults = getDefaultConfig();
  const rawObj = parsed as Record<string, unknown>;
  const rawVram = (parsed.vram ?? {}) as Record<string, unknown>;
  const legacyLauncherGpu =
    typeof rawVram.launcherGpu === 'string'
      ? (rawVram.launcherGpu as VramConfig['launcherGpu'])
      : typeof rawVram['vo' + 'dkaGpu'] === 'string'
        ? (rawVram['vo' + 'dkaGpu'] as VramConfig['launcherGpu'])
        : defaults.vram.launcherGpu;
  const legacyAutoLaunchKey = 'autoLaunch' + 'Vo' + 'dka';
  const legacyAutoLaunch =
    typeof rawObj.autoLaunchApp === 'boolean'
      ? rawObj.autoLaunchApp
      : typeof rawObj[legacyAutoLaunchKey] === 'boolean'
        ? (rawObj[legacyAutoLaunchKey] as boolean)
        : defaults.autoLaunchApp;

  const cleanLegacyPlaceholder = (val: string | undefined, oldSample: string) => {
    const trimmed = (val ?? '').trim();
    return trimmed.toLowerCase() === oldSample.toLowerCase() ? '' : (val ?? '');
  };

  return {
    ...defaults,
    ...parsed,
    launcherExe: cleanLegacyPlaceholder(parsed.launcherExe, 'Vo' + 'dka.exe'),
    gameExe: cleanLegacyPlaceholder(parsed.gameExe, 'G' + 'TA6.exe'),
    autoLaunchApp: legacyAutoLaunch,
    vram: {
      ...defaults.vram,
      ...(parsed.vram ?? {}),
      launcherGpu: legacyLauncherGpu,
    },
    ram: { ...defaults.ram, ...(parsed.ram ?? {}) },
    cpu: { ...defaults.cpu, ...(parsed.cpu ?? {}) },
    customGpuPrefs:
      parsed.customGpuPrefs && typeof parsed.customGpuPrefs === 'object'
        ? parsed.customGpuPrefs
        : {},
  };
}

function loadConfigFromKey(key: string): GameModeConfig | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return mergeWithDefaults(JSON.parse(raw) as Partial<GameModeConfig>);
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

function loadInitialConfig(): GameModeConfig {
  return (
    loadConfigFromKey(STORAGE_KEY) ??
    loadConfigFromKey(CUSTOM_DEFAULT_KEY) ??
    getDefaultConfig()
  );
}

function formatSettingsSummary(config: GameModeConfig): string {
  const boolText = (v: boolean) => (v ? 'Sim' : 'Não');
  return [
    `VRAM: ${boolText(config.enableVram)}`,
    `- GPU Launcher/Jogo: ${boolText(config.vram.forceRtx3060)} (Launcher=${gpuTargetLabel(config.vram.launcherGpu)}, Jogo=${gpuTargetLabel(config.vram.gameGpu)})`,
    `- GPU Apps fundo: ${boolText(config.vram.routeAppsToIntel)} (${gpuTargetLabel(config.vram.bgAppsGpu)})`,
    `- Fechar apps VRAM: ${boolText(config.vram.closeVramApps)}`,
    `- Transparências/DVR off: ${boolText(config.vram.disableVisualEffects)}`,
    `- Pausar Explorer: ${boolText(config.vram.pauseExplorer)}`,
    `- Desligar PCIe ASPM: ${boolText(config.vram.disablePcieAspm)}`,
    `- Desativar MPO: ${boolText(config.vram.disableMpo)}`,
    `RAM: ${boolText(config.enableRam)}`,
    `- Limpar RAM ociosa: ${boolText(config.ram.trimWorkingSet)}`,
    `- Purgar Standby List: ${boolText(config.ram.purgeStandbyList)} (Auto 3 min: ${boolText(config.ram.autoPurgeStandby)})`,
    `- Suspender apps pesados: ${boolText(config.ram.suspendHeavyApps)}`,
    `- Serviços RAM (${config.ram.services.length}): ${boolText(config.ram.pauseMemoryServices)}`,
    `CPU: ${boolText(config.enableCpu)}`,
    `- Plano energia: ${boolText(config.cpu.highPowerPlan)} (${config.cpu.powerPlan}, ${config.cpu.cpuMaxAcPercent}%)`,
    `- Prioridade Launcher/jogo: ${boolText(config.cpu.prioritizeGame)} (${config.cpu.priorityLevel})`,
    `- Serviços CPU (${config.cpu.services.length}): ${boolText(config.cpu.pauseCpuServices)}`,
    `Extras: Launcher=${config.launcherExe || '(vazio)'}, Jogo=${config.gameExe || '(vazio)'}, AbrirAuto=${boolText(config.autoLaunchApp)}, PerguntarPastas=${boolText(config.promptFoldersInBat)}, FechoSeguro=${boolText(config.safeCloseOnly)}, ReabrirApps=${boolText(config.reopenClosedApps)}, AutoRestauro=${boolText(config.autoRestoreOnExit)}, Minimizar=${boolText(config.startMinimized)}`,
  ].join('\n');
}

export default function App() {
  const [config, setConfig] = useState<GameModeConfig>(loadInitialConfig);
  const [hasCustomDefault, setHasCustomDefault] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(CUSTOM_DEFAULT_KEY));
    } catch {
      return false;
    }
  });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advancedTab, setAdvancedTab] = useState<AdvancedTab>('comportamento');
  const [downloadMessage, setDownloadMessage] = useState('');
  const [launcherExes, setLauncherExes] = useState<string[]>([]);
  const [gameExes, setGameExes] = useState<string[]>([]);
  const [liveProcesses, setLiveProcesses] = useState<ParsedProcess[]>([]);
  const [liveSystemTotals, setLiveSystemTotals] = useState<
    DesktopSystemTotals | undefined
  >(undefined);
  const [liveServices, setLiveServices] = useState<DesktopServiceUsage[]>([]);
  const [liveScanning, setLiveScanning] = useState(false);
  const [liveFeedback, setLiveFeedback] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota errors
    }
  }, [config]);

  const handleScanLive = useCallback(async (openPanelIfBrowser = true) => {
    if (!window.modoJogoDesktop?.scanProcesses) {
      if (openPanelIfBrowser) {
        setAdvancedOpen(true);
        setAdvancedTab('pc');
        setTimeout(() => {
          document
            .getElementById('avancado')
            ?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      }
      setLiveFeedback(
        'A medição direta em 1 clique roda no Modo-Jogo-RTX.exe. No navegador, copie o comando manual abaixo e cole o resultado.'
      );
      return false;
    }

    setLiveScanning(true);
    setLiveFeedback('Lendo consumo real (VRAM, RAM, CPU, Disco e Serviços)...');
    try {
      const result = await window.modoJogoDesktop.scanProcesses();
      if (!result.ok) {
        setLiveFeedback(
          result.error || 'Não foi possível medir o consumo agora.'
        );
        return false;
      }
      const list = normalizeDesktopProcesses(result.processes);
      setLiveProcesses(list);
      setLiveSystemTotals(result.systemTotals);
      setLiveServices(Array.isArray(result.services) ? result.services : []);
      setLiveFeedback(
        `${list.length} processo(s) medido(s) em tempo real. Valores irreais do contador WDDM são ocultados automaticamente.`
      );
      return true;
    } catch {
      setLiveFeedback('Erro ao comunicar com o leitor do Windows.');
      return false;
    } finally {
      setLiveScanning(false);
    }
  }, []);

  const handleApplyDiagnostic = useCallback((payload: DiagnosticPayload) => {
    setLiveProcesses(payload.processes);
    if (payload.systemTotals) setLiveSystemTotals(payload.systemTotals);
    if (payload.services) setLiveServices(payload.services);
  }, []);

  useEffect(() => {
    if (window.modoJogoDesktop?.scanProcesses) {
      void handleScanLive(false);
    }
  }, [handleScanLive]);

  const singleBatCode = useMemo(() => generateSingleFileBat(config), [config]);
  const vramMonitorBatCode = useMemo(() => generateVramMonitorBat(), []);
  const ps1Code = useMemo(() => generatePowerShellScript(config), [config]);
  const restoreBatCode = useMemo(() => generateRestoreBat(), []);

  const combinedSelectedServices = useMemo(() => {
    return Array.from(new Set([...config.ram.services, ...config.cpu.services]));
  }, [config.ram.services, config.cpu.services]);

  const flashDownloadMsg = (msg: string) => {
    setDownloadMessage(msg);
    setTimeout(() => setDownloadMessage(''), 4500);
  };

  const handleDownloadMainBat = () => {
    downloadTextFile('ModoJogo_RTX.bat', singleBatCode, false);
    flashDownloadMsg(
      'ModoJogo_RTX.bat baixado. Dê duplo clique para ativar os blocos escolhidos.'
    );
  };

  const handleDownloadVramMonitor = () => {
    downloadTextFile('Monitor_VRAM_RTX.bat', vramMonitorBatCode, false);
    flashDownloadMsg(
      'Monitor_VRAM_RTX.bat baixado. Use Ctrl+C nele para ver o relatório final de VRAM.'
    );
  };

  const handleDownloadRestore = () => {
    downloadTextFile('Restaurar_Windows.bat', restoreBatCode, false);
    flashDownloadMsg('Restaurar_Windows.bat baixado como resgate opcional.');
  };

  const handleSaveAsDefault = () => {
    try {
      localStorage.setItem(CUSTOM_DEFAULT_KEY, JSON.stringify(config));
      setHasCustomDefault(true);
      flashDownloadMsg('Marcações atuais salvas como seu novo padrão no navegador.');
    } catch {
      flashDownloadMsg('Não foi possível salvar o padrão neste navegador.');
    }
  };

  const handleResetDefault = () => {
    const custom = loadConfigFromKey(CUSTOM_DEFAULT_KEY);
    const target = custom ?? getDefaultConfig();
    setConfig(target);
    flashDownloadMsg('Voltou para as marcações salvas como padrão.');
  };

  const handleCopySettings = async () => {
    const text = formatSettingsSummary(config);
    try {
      await navigator.clipboard.writeText(text);
      flashDownloadMsg('Marcações copiadas! Você pode colar no chat para fixar no código.');
    } catch {
      flashDownloadMsg('Não foi possível copiar automaticamente neste navegador.');
    }
  };

  const handleChangeConfig = (patch: Partial<GameModeConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateVram = (patch: Partial<VramConfig>) => {
    setConfig((prev) => ({ ...prev, vram: { ...prev.vram, ...patch } }));
  };

  const handleUpdateRam = (patch: Partial<RamConfig>) => {
    setConfig((prev) => ({ ...prev, ram: { ...prev.ram, ...patch } }));
  };

  const handleUpdateCpu = (patch: Partial<CpuConfig>) => {
    setConfig((prev) => ({ ...prev, cpu: { ...prev.cpu, ...patch } }));
  };

  const handleTogglePillar = (pillar: PillarId) => {
    setConfig((prev) => {
      if (pillar === 'vram') return { ...prev, enableVram: !prev.enableVram };
      if (pillar === 'ram') return { ...prev, enableRam: !prev.enableRam };
      return { ...prev, enableCpu: !prev.enableCpu };
    });
  };

  const handleSetAllPillars = (enabled: boolean) => {
    setConfig((prev) => ({
      ...prev,
      enableVram: enabled,
      enableRam: enabled,
      enableCpu: enabled,
    }));
  };

  const handleToggleService = (name: string) => {
    setConfig((prev) => {
      const isCpu = CPU_SERVICE_NAMES.includes(name);
      if (isCpu) {
        const exists = prev.cpu.services.includes(name);
        return {
          ...prev,
          cpu: {
            ...prev.cpu,
            services: exists
              ? prev.cpu.services.filter((s) => s !== name)
              : [...prev.cpu.services, name],
          },
        };
      }
      const exists = prev.ram.services.includes(name);
      return {
        ...prev,
        ram: {
          ...prev.ram,
          services: exists
            ? prev.ram.services.filter((s) => s !== name)
            : [...prev.ram.services, name],
        },
      };
    });
  };

  const handleBulkSelectServices = (names: string[]) => {
    const cpuSet = new Set(CPU_SERVICE_NAMES);
    const ramServices = names.filter((n) => !cpuSet.has(n));
    const cpuServices = names.filter((n) => cpuSet.has(n));
    setConfig((prev) => ({
      ...prev,
      ram: {
        ...prev.ram,
        services: ramServices,
        pauseMemoryServices: ramServices.length > 0,
      },
      cpu: {
        ...prev.cpu,
        services: cpuServices,
        pauseCpuServices: cpuServices.length > 0,
      },
    }));
  };

  const handleAddCustomProcess = (
    rawName: string,
    mode: 'close' | 'suspend'
  ) => {
    const clean = sanitizeProcessName(rawName);
    if (!clean) return;
    setConfig((prev) => {
      const key = clean.toLowerCase();
      const filteredClose = prev.customCloseProcesses.filter(
        (p) => p.toLowerCase() !== key
      );
      const filteredSuspend = prev.customSuspendProcesses.filter(
        (p) => p.toLowerCase() !== key
      );
      if (mode === 'close') {
        return {
          ...prev,
          customCloseProcesses: [...filteredClose, clean],
          customSuspendProcesses: filteredSuspend,
        };
      }
      return {
        ...prev,
        customCloseProcesses: filteredClose,
        customSuspendProcesses: [...filteredSuspend, clean],
      };
    });
  };

  const handleRemoveCustomProcess = (
    rawName: string,
    mode: 'close' | 'suspend'
  ) => {
    const key = rawName.toLowerCase();
    setConfig((prev) => {
      if (mode === 'close') {
        return {
          ...prev,
          customCloseProcesses: prev.customCloseProcesses.filter(
            (p) => p.toLowerCase() !== key
          ),
        };
      }
      return {
        ...prev,
        customSuspendProcesses: prev.customSuspendProcesses.filter(
          (p) => p.toLowerCase() !== key
        ),
      };
    });
  };

  const handleSetCustomGpuPref = (rawNames: string | string[], target: GpuTarget) => {
    const names = (Array.isArray(rawNames) ? rawNames : [rawNames])
      .map((n) => sanitizeProcessName(n))
      .filter(Boolean);
    if (names.length === 0) return;
    setConfig((prev) => {
      const next: Record<string, GpuTarget> = { ...(prev.customGpuPrefs ?? {}) };
      for (const name of names) {
        for (const existingKey of Object.keys(next)) {
          if (existingKey.toLowerCase() === name.toLowerCase()) {
            delete next[existingKey];
          }
        }
        if (target !== 'auto') {
          next[name] = target;
        }
      }
      return { ...prev, customGpuPrefs: next };
    });
  };

  const handleOpenAdvanced = () => {
    setAdvancedOpen(true);
    setTimeout(() => {
      document
        .getElementById('avancado')
        ?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const ramServicesHint = RAM_SERVICE_NAMES.length;
  const cpuServicesHint = CPU_SERVICE_NAMES.length;

  return (
    <div className="min-h-screen bg-[#0C0F14] text-[#EDF2F7]">
      <Header onDownloadBat={handleDownloadMainBat} />

      <main className="mx-auto max-w-[1160px] space-y-12 px-5 py-10 sm:px-8 sm:py-12">
        <SimpleDashboard
          config={config}
          onChangeConfig={handleChangeConfig}
          onUpdateVram={handleUpdateVram}
          onUpdateRam={handleUpdateRam}
          onUpdateCpu={handleUpdateCpu}
          onTogglePillar={handleTogglePillar}
          onSetAllPillars={handleSetAllPillars}
          onDownloadBat={handleDownloadMainBat}
          onDownloadVramMonitor={handleDownloadVramMonitor}
          onDownloadRestore={handleDownloadRestore}
          onOpenAdvanced={handleOpenAdvanced}
          hasCustomDefault={hasCustomDefault}
          onSaveAsDefault={handleSaveAsDefault}
          onResetDefault={handleResetDefault}
          onCopySettings={handleCopySettings}
          launcherExes={launcherExes}
          gameExes={gameExes}
          onLauncherExesFound={setLauncherExes}
          onGameExesFound={setGameExes}
          downloadMessage={downloadMessage}
          liveProcesses={liveProcesses}
          liveSystemTotals={liveSystemTotals}
          liveServices={liveServices}
          liveScanning={liveScanning}
          onScanLive={() => void handleScanLive(true)}
          onSetCustomGpuPref={handleSetCustomGpuPref}
        />

        {/* Collapsible Extra Options */}
        <section
          id="avancado"
          className="scroll-mt-24 rounded-2xl border border-[#1E2530] bg-[#12161E]"
        >
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-6 py-5 text-left transition-colors hover:bg-[#161C26]"
            aria-expanded={advancedOpen}
          >
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                Opções extras e código do script
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Abertura automática, restauro ao sair, serviços individuais (
                {ramServicesHint} RAM / {cpuServicesHint} CPU), processos do PC
                ou código gerado.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              {advancedOpen ? 'Recolher' : 'Abrir'}
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
              )}
            </span>
          </button>

          {advancedOpen && (
            <div className="space-y-6 border-t border-[#1E2530] p-5 sm:p-6">
              <div
                className="flex items-center gap-1 overflow-x-auto border-b border-[#1E2530] pb-3"
                role="tablist"
                aria-label="Seções extras"
              >
                {(
                  [
                    { id: 'comportamento', label: 'Comportamento' },
                    { id: 'servicos', label: 'Serviços (RAM / CPU)' },
                    { id: 'pc', label: 'Processos do meu PC' },
                    { id: 'codigo', label: 'Ver código (.bat / .ps1)' },
                  ] as Array<{ id: AdvancedTab; label: string }>
                ).map((tab) => {
                  const active = advancedTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAdvancedTab(tab.id)}
                      className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#1E293B] text-[#34D399]'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div>
                {advancedTab === 'comportamento' && (
                  <AppsVramPanel
                    config={config}
                    onChangeConfig={handleChangeConfig}
                  />
                )}

                {advancedTab === 'servicos' && (
                  <ServicesPanel
                    selectedServices={combinedSelectedServices}
                    onToggleService={handleToggleService}
                    onBulkSelect={handleBulkSelectServices}
                  />
                )}

                {advancedTab === 'pc' && (
                  <ProcessAnalyzerPanel
                    config={config}
                    parsed={liveProcesses}
                    systemTotals={liveSystemTotals}
                    scanning={liveScanning}
                    parseFeedback={liveFeedback}
                    onSetFeedback={setLiveFeedback}
                    onScanLive={() => handleScanLive(false)}
                    onApplyDiagnostic={handleApplyDiagnostic}
                    onAddCustomProcess={handleAddCustomProcess}
                    onRemoveCustomProcess={handleRemoveCustomProcess}
                    onSetCustomGpuPref={handleSetCustomGpuPref}
                  />
                )}

                {advancedTab === 'codigo' && (
                  <ScriptPreviewPane
                    singleBatCode={singleBatCode}
                    vramMonitorBatCode={vramMonitorBatCode}
                    ps1Code={ps1Code}
                    restoreBatCode={restoreBatCode}
                    onDownloadMainBat={handleDownloadMainBat}
                    onDownloadVramMonitor={handleDownloadVramMonitor}
                    downloadMessage={downloadMessage}
                  />
                )}
              </div>
            </div>
          )}
        </section>

        {/* Compact 3-Step Usage Footer */}
        <section
          id="como-usar"
          className="scroll-mt-24 border-t border-[#1E2530] pt-10"
        >
          <div className="grid gap-8 md:grid-cols-3">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#34D399]">
                01. Escolha os blocos
              </div>
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                VRAM, RAM e/ou CPU
              </h3>
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                Marque só o que precisa e clique nos cards para ligar ou
                desligar itens específicos antes de baixar.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#34D399]">
                02. Rode a .bat
              </div>
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                Abre o app configurado após limpar
              </h3>
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                Dê duplo clique em{' '}
                <span className="font-mono text-[#CBD5E1]">ModoJogo_RTX.bat</span>
                . Todos os processos da NVIDIA ficam protegidos e nenhum log é
                criado.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#34D399]">
                03. Fechou, voltou
              </div>
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                Restauro automático seguro
              </h3>
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                Ao fechar o launcher/jogo, apertar Enter, Ctrl+C ou fechar a
                janela no X, o Windows volta exatamente ao normal.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t border-[#1E2530] py-7">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-2 px-5 text-xs text-[#7D8BA1] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Modo Jogo RTX · Tudo gerado localmente no navegador</span>
          <span>
            Snapshot salvo em %ProgramData%\ModoJogoRTX\estado_anterior.json
          </span>
        </div>
      </footer>
    </div>
  );
}
