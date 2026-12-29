import { GameModeConfig } from '../data/optimizationData';

interface AppsVramPanelProps {
  config: GameModeConfig;
  onChangeConfig: (patch: Partial<GameModeConfig>) => void;
}

export function AppsVramPanel({
  config,
  onChangeConfig,
}: AppsVramPanelProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4 transition-colors hover:border-[#2C3749]">
          <input
            type="checkbox"
            checked={config.autoLaunchApp}
            onChange={(e) =>
              onChangeConfig({ autoLaunchApp: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDF2F7]">
              Abrir automaticamente o aplicativo configurado após a limpeza
            </div>
            <p className="text-xs leading-relaxed text-[#8A99AE]">
              Inicia exatamente o executável do launcher que você configurar ou
              marcar no aplicativo (ou escolher no prompt da .bat).
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4 transition-colors hover:border-[#2C3749]">
          <input
            type="checkbox"
            checked={config.startMinimized}
            onChange={(e) =>
              onChangeConfig({ startMinimized: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDF2F7]">
              Minimizar janela automaticamente
            </div>
            <p className="text-xs leading-relaxed text-[#8A99AE]">
              Na primeira vez ele abre visível para pedir os caminhos no prompt;
              depois minimiza sozinho para não atrapalhar.
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4 transition-colors hover:border-[#2C3749]">
          <input
            type="checkbox"
            checked={config.autoRestoreOnExit}
            onChange={(e) =>
              onChangeConfig({ autoRestoreOnExit: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDF2F7]">
              Restaurar tudo ao fechar o launcher/jogo
            </div>
            <p className="text-xs leading-relaxed text-[#8A99AE]">
              Volta o Windows ao estado anterior {config.autoRestoreGraceSec}s
              após encerrar o aplicativo (ou imediatamente com Enter/Ctrl+C/X).
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4 transition-colors hover:border-[#2C3749]">
          <input
            type="checkbox"
            checked={config.safeCloseOnly}
            onChange={(e) =>
              onChangeConfig({ safeCloseOnly: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDF2F7]">
              Só fechar apps sem risco (protege trabalho aberto)
            </div>
            <p className="text-xs leading-relaxed text-[#8A99AE]">
              Pede para fechar educadamente e só encerra processos invisíveis de
              fundo se a janela principal já fechou.
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4 transition-colors hover:border-[#2C3749] md:col-span-2">
          <input
            type="checkbox"
            checked={config.reopenClosedApps}
            onChange={(e) =>
              onChangeConfig({ reopenClosedApps: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
          />
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDF2F7]">
              Reabrir aplicativos fechados ao encerrar o Modo Jogo
            </div>
            <p className="text-xs leading-relaxed text-[#8A99AE]">
              Religa automaticamente os apps que foram fechados pelo bloco VRAM
              quando o Windows voltar ao normal.
            </p>
          </div>
        </label>
      </div>
    </div>
  );
}
