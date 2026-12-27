import { Terminal } from 'lucide-react';

interface ExtensionSimulatorInspectorProps { response: unknown }
export function ExtensionSimulatorInspector({ response }: ExtensionSimulatorInspectorProps) {
  return (
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#fafafa] flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#f27d26]" />
                Инспектор ответа API
              </h4>
              <p className="text-xs text-[#a1a1aa]">
                Отображает ответ сервера и статус создания аудиофайла в облачном хранилище
              </p>

              {response ? (
                <pre className="bg-[#09090b] p-3 rounded-lg border border-[#27272a] text-[11px] font-mono text-[#a1a1aa] overflow-x-auto max-h-60">
                  {JSON.stringify(response, null, 2)}
                </pre>
              ) : (
                <div className="bg-[#09090b] p-8 rounded-lg border border-[#27272a] text-center text-xs text-[#52525b]">
                  Запустите тест слева, чтобы увидеть лог ответа сервера
                </div>
              )}
            </div>

            <div className="bg-[#18181b] p-5 rounded-xl border border-[#27272a] space-y-2">
              <h4 className="text-xs font-bold text-[#fafafa]">Архитектура расширения</h4>
              <ul className="text-xs text-[#a1a1aa] space-y-1.5 list-disc list-inside">
                <li><strong className="text-white">Сценарий A (VK, Яндекс):</strong> Перехват URL аудиопотока и ID3-тегов через DOM и MediaSession API.</li>
                <li><strong className="text-white">Сценарий B (Spotify Web):</strong> Использование <code className="text-[#f27d26]">chrome.tabCapture</code> для захвата потока в реальном времени.</li>
                <li><strong className="text-white">Безопасность:</strong> Авторизация по Bearer-токену на каждый запрос.</li>
              </ul>
            </div>
          </div>
  );
}
