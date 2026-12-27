import { DotLottieReact, setWasmUrl } from '@lottiefiles/dotlottie-react';
import wasmUrl from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';

setWasmUrl(wasmUrl);

interface AuraAnimationProps {
  className: string;
  src?: string;
}

export function AuraAnimation({ className, src = '/icons/AuraCloud-logo.json' }: AuraAnimationProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none shrink-0 ${className}`}>
      <DotLottieReact src={src} autoplay loop />
    </div>
  );
}
