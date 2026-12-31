export type ServiceCategory =
  | 'indexacao'
  | 'xbox'
  | 'atualizacoes'
  | 'sistema'
  | 'rede';

export type SafetyLevel = 'seguro' | 'opcional';

export interface WindowsServiceOption {
  name: string;
  displayName: string;
  category: ServiceCategory;
  safety: SafetyLevel;
  impact: string;
  ramEstimateMb: [number, number];
  note: string;
  defaultEnabled: boolean;
}

export type AppAction = 'close' | 'suspend' | 'keep';

export interface BackgroundAppOption {
  id: string;
  label: string;
  processes: string[];
  category: 'navegador' | 'comunicacao' | 'launcher' | 'overlay' | 'utilitario';
  vramImpactMb: [number, number];
  ramImpactMb: [number, number];
  defaultAction: AppAction;
  note: string;
  canRouteToIntel?: boolean;
}

export type PillarId = 'vram' | 'ram' | 'cpu';

export type GpuTarget = 'rtx3060' | 'intel' | 'auto';

export interface VramConfig {
  forceRtx3060: boolean;
  launcherGpu: GpuTarget;
  gameGpu: GpuTarget;
  routeAppsToIntel: boolean;
  bgAppsGpu: GpuTarget;
  closeVramApps: boolean;
  disableVisualEffects: boolean;
  pauseExplorer: boolean;
  disablePcieAspm: boolean;
  disableMpo: boolean;
}

export interface RamConfig {
  trimWorkingSet: boolean;
  purgeStandbyList: boolean;
  autoPurgeStandby: boolean;
  suspendHeavyApps: boolean;
  pauseMemoryServices: boolean;
  services: string[];
}

export interface CpuConfig {
  highPowerPlan: boolean;
  powerPlan: 'high' | 'ultimate';
  cpuMaxAcPercent: 99 | 100;
  prioritizeGame: boolean;
  priorityLevel: 'High' | 'AboveNormal';
  pauseCpuServices: boolean;
  services: string[];
}

export interface GameModeConfig {
  enableVram: boolean;
  enableRam: boolean;
  enableCpu: boolean;
  vram: VramConfig;
  ram: RamConfig;
  cpu: CpuConfig;
  launcherExe: string;
  gameExe: string;
  launcherFolder: string;
  gameFolder: string;
  scanFolderForGpu: boolean;
  promptFoldersInBat: boolean;
  reopenClosedApps: boolean;
  gracefulCloseSeconds: number;
  customCloseProcesses: string[];
  customSuspendProcesses: string[];
  customGpuPrefs: Record<string, GpuTarget>;
  refreshIntervalSec: number;
  startMinimized: boolean;
  autoRestoreOnExit: boolean;
  autoRestoreGraceSec: number;
  safeCloseOnly: boolean;
  autoLaunchApp: boolean;
}

export function isProtectedBluetoothName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    n.startsWith('bth') ||
    n.startsWith('bluetooth') ||
    n.includes('bluetooth') ||
    n === 'btagservice' ||
    n === 'rfcomm' ||
    n === 'btmshellex' ||
    n === 'bttray'
  );
}

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  indexacao: 'Indexação e disco',
  xbox: 'Xbox e Sobreposição',
  atualizacoes: 'Atualizações e Telemetria',
  sistema: 'Recursos Não Essenciais',
  rede: 'Dispositivos e Impressão',
};

export const WINDOWS_SERVICES: WindowsServiceOption[] = [
  {
    name: 'WSearch',
    displayName: 'Windows Search (Indexação)',
    category: 'indexacao',
    safety: 'seguro',
    impact: 'Reduz uso de disco, CPU e RAM',
    ramEstimateMb: [80, 350],
    note: 'A busca de arquivos no menu Iniciar fica pausada até encerrar o script.',
    defaultEnabled: true,
  },
  {
    name: 'SysMain',
    displayName: 'SysMain (Superfetch)',
    category: 'indexacao',
    safety: 'seguro',
    impact: 'Evita pré-carregamento em RAM e disco',
    ramEstimateMb: [60, 220],
    note: 'Pausar durante o jogo evita picos de leitura em segundo plano.',
    defaultEnabled: true,
  },
  {
    name: 'DiagTrack',
    displayName: 'Telemetria e Experiências Conectadas',
    category: 'atualizacoes',
    safety: 'seguro',
    impact: 'Reduz CPU e disco em segundo plano',
    ramEstimateMb: [35, 110],
    note: 'Apenas coleta de diagnóstico da Microsoft.',
    defaultEnabled: true,
  },
  {
    name: 'DoSvc',
    displayName: 'Otimização de Entrega (Windows Update)',
    category: 'atualizacoes',
    safety: 'seguro',
    impact: 'Evita tráfego de rede e disco',
    ramEstimateMb: [25, 120],
    note: 'Impede compartilhamento de atualizações enquanto joga.',
    defaultEnabled: true,
  },
  {
    name: 'wuauserv',
    displayName: 'Windows Update',
    category: 'atualizacoes',
    safety: 'seguro',
    impact: 'Evita downloads e instalação em jogo',
    ramEstimateMb: [30, 150],
    note: 'Religado automaticamente ao fechar o Modo Jogo.',
    defaultEnabled: true,
  },
  {
    name: 'BITS',
    displayName: 'Serviço de Transferência Inteligente',
    category: 'atualizacoes',
    safety: 'seguro',
    impact: 'Pausa downloads em segundo plano',
    ramEstimateMb: [20, 80],
    note: 'Restaurado assim que o script termina.',
    defaultEnabled: true,
  },
  {
    name: 'Spooler',
    displayName: 'Spooler de Impressão',
    category: 'rede',
    safety: 'seguro',
    impact: 'Libera processo de fila de impressora',
    ramEstimateMb: [15, 45],
    note: 'Segura se você não for imprimir durante o teste.',
    defaultEnabled: true,
  },
  {
    name: 'MapsBroker',
    displayName: 'Gerenciador de Mapas Baixados',
    category: 'sistema',
    safety: 'seguro',
    impact: 'Elimina checagens periódicas',
    ramEstimateMb: [10, 35],
    note: 'Usado apenas pelo app Mapas do Windows.',
    defaultEnabled: true,
  },
  {
    name: 'Fax',
    displayName: 'Serviço de Fax',
    category: 'rede',
    safety: 'seguro',
    impact: 'Remove processo ocioso',
    ramEstimateMb: [5, 20],
    note: 'Raramente usado em computadores modernos.',
    defaultEnabled: true,
  },
  {
    name: 'WbioSrvc',
    displayName: 'Biometria do Windows (Hello)',
    category: 'sistema',
    safety: 'opcional',
    impact: 'Pausa leitor digital/facial em sessão',
    ramEstimateMb: [15, 50],
    note: 'Desmarque se quiser desbloquear com digital durante o teste.',
    defaultEnabled: false,
  },
  {
    name: 'WpnService',
    displayName: 'Notificações Push do Windows',
    category: 'sistema',
    safety: 'opcional',
    impact: 'Evita pop-ups e uso de memória',
    ramEstimateMb: [20, 65],
    note: 'Mantém alertas fora da tela até restaurar.',
    defaultEnabled: true,
  },
  {
    name: 'PhoneSvc',
    displayName: 'Serviço Telefônico',
    category: 'rede',
    safety: 'seguro',
    impact: 'Pausa integração de telefone',
    ramEstimateMb: [10, 35],
    note: 'Não afeta Wi-Fi ou áudio.',
    defaultEnabled: true,
  },
  {
    name: 'lfsvc',
    displayName: 'Serviço de Geolocalização',
    category: 'sistema',
    safety: 'seguro',
    impact: 'Evita consultas de localização',
    ramEstimateMb: [10, 30],
    note: 'Retorna automaticamente ao encerrar.',
    defaultEnabled: true,
  },
  {
    name: 'TabletInputService',
    displayName: 'Teclado Virtual e Tinta',
    category: 'sistema',
    safety: 'opcional',
    impact: 'Pausa serviço de caneta/touch',
    ramEstimateMb: [20, 60],
    note: 'Desmarque se usar tela sensível ao toque.',
    defaultEnabled: false,
  },
  {
    name: 'XblAuthManager',
    displayName: 'Gerenciador de Autenticação Xbox Live',
    category: 'xbox',
    safety: 'opcional',
    impact: 'Libera processos Xbox em segundo plano',
    ramEstimateMb: [15, 50],
    note: 'Desmarque se usar login Xbox ou Xbox Game Pass.',
    defaultEnabled: true,
  },
  {
    name: 'XblGameSave',
    displayName: 'Salvamento de Jogos Xbox Live',
    category: 'xbox',
    safety: 'opcional',
    impact: 'Pausa sincronização de saves na nuvem Xbox',
    ramEstimateMb: [10, 40],
    note: 'Não afeta controles conectados via cabo ou sem fio.',
    defaultEnabled: true,
  },
  {
    name: 'XboxNetApiSvc',
    displayName: 'Serviço de Rede Xbox Live',
    category: 'xbox',
    safety: 'opcional',
    impact: 'Pausa rede social/multiplayer Xbox',
    ramEstimateMb: [10, 35],
    note: 'Apenas para serviços online da Microsoft/Xbox.',
    defaultEnabled: true,
  },
  {
    name: 'wisvc',
    displayName: 'Windows Insider Service',
    category: 'atualizacoes',
    safety: 'seguro',
    impact: 'Pausa checagens de builds Insider',
    ramEstimateMb: [5, 25],
    note: 'Sem impacto em jogos.',
    defaultEnabled: true,
  },
  {
    name: 'RetailDemo',
    displayName: 'Serviço de Demonstração de Varejo',
    category: 'sistema',
    safety: 'seguro',
    impact: 'Garante que não rode em background',
    ramEstimateMb: [5, 20],
    note: 'Normalmente já fica parado.',
    defaultEnabled: true,
  },
  {
    name: 'CDPSvc',
    displayName: 'Plataforma de Dispositivos Conectados',
    category: 'rede',
    safety: 'opcional',
    impact: 'Pausa descoberta entre dispositivos MS',
    ramEstimateMb: [25, 70],
    note: 'Pode pausar Vincular ao Celular temporariamente.',
    defaultEnabled: false,
  },
  {
    name: 'Themes',
    displayName: 'Temas (visual clássico temporário)',
    category: 'sistema',
    safety: 'opcional',
    impact: 'Pequeno ganho no DWM em alguns PCs',
    ramEstimateMb: [15, 45],
    note: 'Opcional; geralmente manter ligado já é leve no Windows 10/11.',
    defaultEnabled: false,
  },
];

export const PROTECTED_SERVICES_INFO = [
  { name: 'WinDefend / SecurityHealthService', reason: 'Proteção em tempo real do Windows — mantida ativa por segurança ao testar arquivos externos.' },
  { name: 'NVDisplay.ContainerLocalSystem', reason: 'Driver de vídeo da placa NVIDIA.' },
  { name: 'AudioSrv / AudioEndpointBuilder', reason: 'Áudio do jogo, fone de ouvido e microfone.' },
  { name: 'RpcSs / DcomLaunch / PlugPlay', reason: 'Núcleo do Windows e detecção de mouse, teclado e controle.' },
  { name: 'Dhcp / Dnscache / NlaSvc / WlanSvc', reason: 'Conexão com internet e Wi-Fi estáveis.' },
  { name: 'dwm.exe / csrss.exe / lsass.exe', reason: 'Processos críticos que jamais devem ser encerrados ou suspensos.' },
  { name: 'cbdhsvc (Área de Transferência)', reason: 'Mantém Ctrl+C / Ctrl+V funcionando.' },
  { name: 'bthserv (Bluetooth)', reason: 'Mantido sempre ligado — o script nunca oferece ou executa desligamento do Bluetooth.' },
];

export const BACKGROUND_APPS: BackgroundAppOption[] = [
  {
    id: 'chrome',
    label: 'Google Chrome',
    processes: ['chrome'],
    category: 'navegador',
    vramImpactMb: [200, 900],
    ramImpactMb: [600, 2800],
    defaultAction: 'close',
    note: 'Um dos maiores consumidores de VRAM quando tem aceleração de hardware.',
    canRouteToIntel: true,
  },
  {
    id: 'edge',
    label: 'Microsoft Edge / WebView2',
    processes: ['msedge', 'msedgewebview2'],
    category: 'navegador',
    vramImpactMb: [120, 550],
    ramImpactMb: [350, 1500],
    defaultAction: 'close',
    note: 'Inclui widgets do Windows e janelas WebView em segundo plano.',
    canRouteToIntel: true,
  },
  {
    id: 'brave_opera',
    label: 'Brave / Opera / Firefox',
    processes: ['brave', 'opera', 'firefox'],
    category: 'navegador',
    vramImpactMb: [150, 700],
    ramImpactMb: [400, 2000],
    defaultAction: 'close',
    note: 'Fechar libera memória de vídeo real; apenas suspender mantém a VRAM ocupada.',
    canRouteToIntel: true,
  },
  {
    id: 'discord',
    label: 'Discord',
    processes: ['Discord'],
    category: 'comunicacao',
    vramImpactMb: [100, 350],
    ramImpactMb: [300, 900],
    defaultAction: 'close',
    note: 'Se precisar conversar enquanto testa, escolha "Manter" e desative aceleração de hardware nas configs.',
    canRouteToIntel: true,
  },
  {
    id: 'spotify',
    label: 'Spotify',
    processes: ['Spotify'],
    category: 'utilitario',
    vramImpactMb: [80, 250],
    ramImpactMb: [250, 650],
    defaultAction: 'close',
    note: 'Usa motor Chromium que aloca VRAM mesmo minimizado.',
    canRouteToIntel: true,
  },
  {
    id: 'teams_slack',
    label: 'Teams / Slack / WhatsApp',
    processes: ['ms-teams', 'Teams', 'slack', 'WhatsApp'],
    category: 'comunicacao',
    vramImpactMb: [90, 320],
    ramImpactMb: [300, 1100],
    defaultAction: 'close',
    note: 'Apps Electron que consomem RAM e VRAM continuamente.',
    canRouteToIntel: true,
  },
  {
    id: 'launchers_extra',
    label: 'Launchers extras (Steam, Epic, EA, Battle.net)',
    processes: ['steamwebhelper', 'steam', 'EpicGamesLauncher', 'EADesktop', 'Battle.net', 'GalaxyClient', 'upc'],
    category: 'launcher',
    vramImpactMb: [150, 550],
    ramImpactMb: [450, 1400],
    defaultAction: 'close',
    note: 'Desmarque ou mude para "Manter" apenas se o jogo depender de algum deles.',
    canRouteToIntel: true,
  },
  {
    id: 'widgets',
    label: 'Widgets e Busca do Windows',
    processes: ['Widgets', 'WidgetService', 'SearchHost', 'TextInputHost'],
    category: 'overlay',
    vramImpactMb: [60, 180],
    ramImpactMb: [150, 450],
    defaultAction: 'close',
    note: 'Processos visuais da barra do Windows 11. O Windows recria quando necessário.',
    canRouteToIntel: true,
  },
  {
    id: 'gamebar_overlay',
    label: 'Xbox Game Bar e Overlays',
    processes: ['GameBar', 'GameBarPresenceWriter', 'GameBarFTServer'],
    category: 'overlay',
    vramImpactMb: [40, 140],
    ramImpactMb: [100, 260],
    defaultAction: 'close',
    note: 'Evita captura oculta e stutter durante testes gráficos.',
    canRouteToIntel: true,
  },
  {
    id: 'nvidia_overlay',
    label: 'NVIDIA App / Overlay / Share (Protegido)',
    processes: ['NVIDIA Share', 'NVIDIA Overlay'],
    category: 'overlay',
    vramImpactMb: [0, 0],
    ramImpactMb: [0, 0],
    defaultAction: 'keep',
    note: 'Mantido ligado por padrão para nunca interferir no driver ou causar travamentos na placa gráfica.',
    canRouteToIntel: false,
  },
  {
    id: 'onedrive',
    label: 'OneDrive / Google Drive / Dropbox',
    processes: ['OneDrive', 'GoogleDriveFS', 'Dropbox'],
    category: 'utilitario',
    vramImpactMb: [0, 30],
    ramImpactMb: [120, 400],
    defaultAction: 'suspend',
    note: 'Suspender interrompe sincronização de disco/CPU sem perder configuração.',
    canRouteToIntel: true,
  },
  {
    id: 'vscode',
    label: 'Editores (VS Code / Obsidian / Notion)',
    processes: ['Code', 'Obsidian', 'Notion'],
    category: 'utilitario',
    vramImpactMb: [100, 350],
    ramImpactMb: [400, 1600],
    defaultAction: 'suspend',
    note: 'Use "Suspender" para não perder abas abertas ou "Fechar" para liberar mais VRAM.',
    canRouteToIntel: true,
  },
];

export const CRITICAL_SYSTEM_PROCESSES = new Set([
  'system',
  'idle',
  'registry',
  'memory compression',
  'smss',
  'csrss',
  'wininit',
  'services',
  'lsass',
  'lsaiso',
  'winlogon',
  'fontdrvhost',
  'dwm',
  'sihost',
  'svchost',
  'audiodg',
  'spoolsv',
  'ctfmon',
  'conhost',
  'cmd',
  'powershell',
  'pwsh',
  'windowsterminal',
  'msmpeng',
  'mpcmdrun',
  'securityhealthservice',
  'securityhealthsystray',
  'nissrv',
  'nvdisplay.container',
  'nvcontainer',
  'nvidia share',
  'nvidia overlay',
  'nvidia web helper',
  'nvsphelper64',
  'nvbackend',
  'nvtelemetrycontainer',
  'nvnodejslauncher',
  'igfxem',
  'igfxcuiservice',
  'intelcphdcpsvc',
  'wudfhost',
  'dllhost',
  'runtimebroker',
  'taskhostw',
  'explorer',
  'spoolsv',
  'shellexperiencehost',
  'startmenuexperiencehost',
  'dashost',
  'bthserv',
  'btagservice',
  'bthavctpsvc',
  'bthudtask',
  'bluetoothuserservice',
]);

export const VRAM_CLOSE_APP_IDS = [
  'chrome',
  'edge',
  'brave_opera',
  'discord',
  'spotify',
  'launchers_extra',
  'widgets',
  'gamebar_overlay',
];

export const RAM_SUSPEND_APP_IDS = ['onedrive', 'vscode', 'teams_slack'];

export const RAM_SERVICE_NAMES = [
  'WSearch',
  'SysMain',
  'MapsBroker',
  'PhoneSvc',
  'WpnService',
  'lfsvc',
  'Spooler',
  'Fax',
  'RetailDemo',
  'XblGameSave',
];

export const CPU_SERVICE_NAMES = [
  'DiagTrack',
  'DoSvc',
  'wuauserv',
  'BITS',
  'wisvc',
  'XblAuthManager',
  'XboxNetApiSvc',
];

export function getDefaultConfig(prev?: Partial<GameModeConfig>): GameModeConfig {
  return {
    enableVram: true,
    enableRam: true,
    enableCpu: true,
    vram: {
      forceRtx3060: true,
      launcherGpu: 'rtx3060',
      gameGpu: 'rtx3060',
      routeAppsToIntel: true,
      bgAppsGpu: 'intel',
      closeVramApps: true,
      disableVisualEffects: true,
      pauseExplorer: true,
      disablePcieAspm: true,
      disableMpo: false,
    },
    ram: {
      trimWorkingSet: true,
      purgeStandbyList: true,
      autoPurgeStandby: false,
      suspendHeavyApps: true,
      pauseMemoryServices: true,
      services: [...RAM_SERVICE_NAMES],
    },
    cpu: {
      highPowerPlan: true,
      powerPlan: 'ultimate',
      cpuMaxAcPercent: 100,
      prioritizeGame: true,
      priorityLevel: 'High',
      pauseCpuServices: true,
      services: [...CPU_SERVICE_NAMES],
    },
    launcherExe: prev?.launcherExe ?? '',
    gameExe: prev?.gameExe ?? '',
    launcherFolder: prev?.launcherFolder ?? '',
    gameFolder: prev?.gameFolder ?? '',
    scanFolderForGpu: prev?.scanFolderForGpu ?? true,
    promptFoldersInBat: prev?.promptFoldersInBat ?? true,
    reopenClosedApps: prev?.reopenClosedApps ?? false,
    gracefulCloseSeconds: 5,
    customCloseProcesses: prev?.customCloseProcesses ?? [],
    customSuspendProcesses: prev?.customSuspendProcesses ?? [],
    customGpuPrefs: prev?.customGpuPrefs ?? {},
    refreshIntervalSec: prev?.refreshIntervalSec ?? 4,
    startMinimized: prev?.startMinimized ?? true,
    autoRestoreOnExit: prev?.autoRestoreOnExit ?? true,
    autoRestoreGraceSec: prev?.autoRestoreGraceSec ?? 6,
    safeCloseOnly: prev?.safeCloseOnly ?? true,
    autoLaunchApp: prev?.autoLaunchApp ?? true,
  };
}

export function getActiveServicesList(config: GameModeConfig): string[] {
  const out = new Set<string>();
  if (config.enableRam && config.ram.pauseMemoryServices) {
    for (const s of config.ram.services) {
      if (!isProtectedBluetoothName(s)) out.add(s);
    }
  }
  if (config.enableCpu && config.cpu.pauseCpuServices) {
    for (const s of config.cpu.services) {
      if (!isProtectedBluetoothName(s)) out.add(s);
    }
  }
  return Array.from(out);
}

export function getPillarEstimates(config: GameModeConfig) {
  let vramMin = 0;
  let vramMax = 0;
  let ramMin = 0;
  let ramMax = 0;

  if (config.enableVram) {
    if (config.vram.closeVramApps) {
      for (const app of BACKGROUND_APPS) {
        if (VRAM_CLOSE_APP_IDS.includes(app.id)) {
          vramMin += app.vramImpactMb[0];
          vramMax += app.vramImpactMb[1];
          ramMin += app.ramImpactMb[0];
          ramMax += app.ramImpactMb[1];
        }
      }
    }
    if (config.vram.disableVisualEffects) {
      vramMin += 20;
      vramMax += 70;
    }
    if (config.vram.pauseExplorer) {
      vramMin += 90;
      vramMax += 260;
      ramMin += 120;
      ramMax += 320;
    }
  }

  if (config.enableRam) {
    if (config.ram.suspendHeavyApps) {
      for (const app of BACKGROUND_APPS) {
        if (RAM_SUSPEND_APP_IDS.includes(app.id)) {
          ramMin += Math.round(app.ramImpactMb[0] * 0.25);
          ramMax += Math.round(app.ramImpactMb[1] * 0.4);
        }
      }
    }
    if (config.ram.pauseMemoryServices) {
      for (const svc of WINDOWS_SERVICES) {
        if (config.ram.services.includes(svc.name)) {
          ramMin += svc.ramEstimateMb[0];
          ramMax += svc.ramEstimateMb[1];
        }
      }
    }
  }

  if (config.enableCpu && config.cpu.pauseCpuServices) {
    for (const svc of WINDOWS_SERVICES) {
      if (config.cpu.services.includes(svc.name)) {
        ramMin += svc.ramEstimateMb[0];
        ramMax += svc.ramEstimateMb[1];
      }
    }
  }

  return { vramMin, vramMax, ramMin, ramMax };
}

export function getActivePillarLabels(config: GameModeConfig): string[] {
  const labels: string[] = [];
  if (config.enableVram) labels.push('VRAM');
  if (config.enableRam) labels.push('RAM');
  if (config.enableCpu) labels.push('CPU');
  return labels;
}

export function getVramActiveCount(v: VramConfig): number {
  return [
    v.forceRtx3060,
    v.routeAppsToIntel,
    v.closeVramApps,
    v.disableVisualEffects,
    v.pauseExplorer,
    v.disablePcieAspm,
    v.disableMpo,
  ].filter(Boolean).length;
}

export function getRamActiveCount(r: RamConfig): number {
  return [
    r.trimWorkingSet,
    r.purgeStandbyList,
    r.suspendHeavyApps,
    r.pauseMemoryServices && r.services.length > 0,
  ].filter(Boolean).length;
}

export function getCpuActiveCount(c: CpuConfig): number {
  return [
    c.highPowerPlan,
    c.prioritizeGame,
    c.pauseCpuServices && c.services.length > 0,
  ].filter(Boolean).length;
}

export const REFINEMENT_QUESTIONS = [
  {
    title: 'Nome real do executável do launcher e do jogo',
    why: 'Muitos launchers abrem um segundo .exe com o jogo real. Marcar os dois garante prioridade Alta e aplicação correta da GPU escolhida.',
  },
  {
    title: 'Caminho da pasta onde o jogo está instalado',
    why: 'Com a pasta exata (ex: D:\\Jogos\\MeuJogo), o script pode registrar os executáveis dela em Alto Desempenho no Windows Graphics.',
  },
  {
    title: 'Você usa monitor externo (HDMI / USB-C)?',
    why: 'Em vários computadores com duas GPUs, o HDMI vai direto na placa dedicada — isso desativa o ganho da GPU integrada, mas às vezes evita gargalo de troca.',
  },
  {
    title: 'Usa controle sem fio ou quer manter Discord?',
    why: 'O Bluetooth nunca é desligado. Mantenha áudio e Discord se quiser testar em call; caso contrário, fechar o Discord devolve até 350 MB de VRAM.',
  },
];

export function gpuTargetToPref(target: GpuTarget): 0 | 1 | 2 {
  if (target === 'rtx3060') return 2;
  if (target === 'intel') return 1;
  return 0;
}

export function gpuTargetLabel(
  target: GpuTarget,
  gpus?: Array<{ name: string; kind: 'dedicated' | 'integrated' | 'other' }>
): string {
  if (target === 'rtx3060') {
    const dedicated = gpus?.find((g) => g.kind === 'dedicated');
    return dedicated ? dedicated.name : 'GPU Dedicada';
  }
  if (target === 'intel') {
    const integrated = gpus?.find((g) => g.kind === 'integrated');
    return integrated ? integrated.name : 'GPU Integrada';
  }
  return 'Windows (Auto)';
}

export function buildGpuDropdownOptions(
  gpus?: Array<{ name: string; kind: 'dedicated' | 'integrated' | 'other' }>
): Array<{ value: GpuTarget; label: string; detected: boolean }> {
  const dedicated = gpus?.find((g) => g.kind === 'dedicated');
  const integrated = gpus?.find((g) => g.kind === 'integrated');
  const hasScan = Boolean(gpus && gpus.length > 0);
  return [
    {
      value: 'rtx3060',
      label: dedicated
        ? `${dedicated.name} (Dedicada)`
        : 'Placa dedicada (Alto desempenho)',
      detected: !hasScan || Boolean(dedicated),
    },
    {
      value: 'intel',
      label: integrated
        ? `${integrated.name} (Integrada)`
        : hasScan
          ? 'GPU integrada (não detectada agora)'
          : 'GPU integrada (Economia)',
      detected: !hasScan || Boolean(integrated),
    },
    {
      value: 'auto',
      label: 'Padrão do Windows',
      detected: true,
    },
  ];
}

const NON_ROUTABLE_PROCESSES = new Set([
  'system',
  'idle',
  'registry',
  'memory compression',
  'smss',
  'csrss',
  'wininit',
  'services',
  'lsass',
  'lsaiso',
  'winlogon',
  'fontdrvhost',
  'dwm',
  'sihost',
  'svchost',
  'audiodg',
  'spoolsv',
  'conhost',
  'cmd',
  'powershell',
  'pwsh',
  'msmpeng',
  'mpcmdrun',
  'securityhealthservice',
  'securityhealthsystray',
  'nissrv',
  'wudfhost',
  'dllhost',
  'runtimebroker',
  'taskhostw',
  'dashost',
]);

export function isGpuRoutableProcess(rawName: string): boolean {
  const key = rawName.trim().replace(/\.exe$/i, '').toLowerCase();
  if (!key) return false;
  if (NON_ROUTABLE_PROCESSES.has(key)) return false;
  if (isProtectedBluetoothName(key)) return false;
  // Never touch any NVIDIA driver/overlay/helper process
  if (key.startsWith('nv') || key.includes('nvidia') || key.includes('geforce')) {
    return false;
  }
  return true;
}
