export const brandIcon = '<img src="' + chrome.runtime.getURL('AuraCloud.svg') + '" alt="" width="20" height="20" style="display:block;pointer-events:none">';

export function showCaptureNotice(pill: HTMLElement, message: string): void {
  pill.classList.remove('loading', 'success');
  pill.classList.add('error');
  var label = pill.querySelector('.auracloud-label');
  if (label) label.textContent = message;
  setTimeout(function () {
    pill.classList.remove('error');
    if (label) label.textContent = 'Save to AuraCloud';
  }, 3500);
}
