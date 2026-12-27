import { Info } from 'lucide-react';

interface ExtensionGuidePanelProps { activeTab: 'simulator' | 'guide' | 'code' }
export function ExtensionGuidePanel({ activeTab }: ExtensionGuidePanelProps) {
  return (
    <>
      {/* Tab 1: Installation Guide */}
      {activeTab === 'guide' && (
        <div className="bg-[#18181b] p-6 rounded-xl border border-[#27272a] space-y-6">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#fafafa]">
              Инструкция по установке в Google Chrome, Яндекс Браузер, Edge и Brave
            </h3>
            <p className="text-xs text-[#a1a1aa]">
              Расширение работает на современном стандарте Google Manifest V3 и не требует публикации в Web Store.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 01</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Получите файлы расширения</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Нажмите <strong className="text-white">«Скачать архив (.ZIP)»</strong> и распакуйте его в любую папку на компьютере (например, в <code className="text-white font-mono">auracloud-extension</code>).
              </p>
              <div className="pt-1">
                <span className="text-[11px] text-[#52525b] block">
                  Либо нажмите <strong className="text-[#a1a1aa]">«Сохранить готовую папку»</strong> для сохранения без архиватора.
                </span>
              </div>
            </div>

            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 02</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Включите режим разработчика</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                Откройте в новой вкладке адрес:
              </p>
              <code className="text-xs text-[#f27d26] font-mono bg-[#18181b] px-2 py-1 rounded block border border-[#27272a]">
                chrome://extensions
              </code>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                В правом верхнем углу включите тумблер <strong>«Режим разработчика»</strong> (Developer mode).
              </p>
            </div>

            <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-2.5">
              <span className="text-xs font-bold text-[#f27d26] font-mono">ШАГ 03</span>
              <h4 className="text-sm font-semibold text-[#fafafa]">Загрузите папку</h4>
              <p className="text-xs text-[#a1a1aa] leading-relaxed">
                В верхнем меню нажмите кнопку <strong>«Загрузить распакованное расширение»</strong> (Load unpacked) и выберите распакованную папку.
              </p>
              <p className="text-[11px] text-emerald-400 font-medium">
                Готово! Иконка AuraCloud появится на панели расширений.
              </p>
            </div>
          </div>

          <div className="bg-[#09090b] p-4.5 rounded-xl border border-[#27272a] space-y-3">
            <h4 className="text-xs font-bold text-[#fafafa] uppercase tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-[#f27d26]" />
              Как пользоваться расширением:
            </h4>
            <ol className="text-xs text-[#a1a1aa] space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>Кликните на значок расширения в браузере и убедитесь, что указаны ваш <strong className="text-white">Server URL</strong> и <strong className="text-white">API Key</strong> (они уже предзаполнены). Нажмите <strong className="text-white">Save Settings</strong>.</li>
              <li>
                <strong className="text-amber-300">🔑 Авторизация Яндекс (1 клик):</strong> В меню расширения нажмите красную кнопку <strong className="text-rose-400">«🔑 Авторизовать Яндекс (1 клик)»</strong>.
                <span className="block text-[11px] text-zinc-400 pl-4 mt-0.5">
                  Без авторизации Яндекс.Музыка отдает лишь 30-секундный превью-файл. Авторизация в 1 клик позволяет расширению запрашивать <b>полную версию трека (3-5 мин)</b> в студийном качестве 320 kbps!
                </span>
              </li>
              <li>Откройте <strong className="text-white">Яндекс Музыку</strong>, <strong className="text-white">ВКонтакте (VK Музыка)</strong> или <strong className="text-white">Spotify Web</strong>.</li>
              <li>Запустите воспроизведение любого трека — в правом нижнем углу страницы появится кнопка <strong className="text-[#f27d26]">☁️ Save to AuraCloud</strong>.</li>
              <li>Нажмите её — расширение обратится к защищённому API стриминга с OAuth-токеном, вычислит MD5-подпись хранилища и скачает <strong className="text-emerald-400">настоящий полный MP3-файл (320 kbps)</strong> без сжатия, потерь и без 30-секундных ограничений!</li>
            </ol>
          </div>
        </div>
      )}

    </>
  );
}
