import { lazy, Suspense, type ComponentType } from 'react';
import { Loader2 } from 'lucide-react';

const TOOL_COMPONENTS: Record<string, React.LazyExoticComponent<ComponentType>> = {
  // Image (8)
  'image-compressor': lazy(() =>
    import('./image/ImageCompressorTool').then((m) => ({ default: m.ImageCompressorTool }))
  ),
  'image-cropper': lazy(() =>
    import('./image/ImageCropperTool').then((m) => ({ default: m.ImageCropperTool }))
  ),
  'image-upscaler': lazy(() =>
    import('./image/ImageUpscalerTool').then((m) => ({ default: m.ImageUpscalerTool }))
  ),
  'add-watermark': lazy(() =>
    import('./image/AddWatermarkTool').then((m) => ({ default: m.AddWatermarkTool }))
  ),
  'heic-to-jpg': lazy(() =>
    import('./image/HeicToJpgTool').then((m) => ({ default: m.HeicToJpgTool }))
  ),
  'local-ocr': lazy(() =>
    import('./image/LocalOcrTool').then((m) => ({ default: m.LocalOcrTool }))
  ),
  'image-palette': lazy(() =>
    import('./image/ImagePaletteTool').then((m) => ({ default: m.ImagePaletteTool }))
  ),
  'bg-remover': lazy(() =>
    import('./image/BackgroundRemoverTool').then((m) => ({ default: m.BackgroundRemoverTool }))
  ),

  // PDF (8)
  'pdf-compressor': lazy(() =>
    import('./pdf/PdfCompressorTool').then((m) => ({ default: m.PdfCompressorTool }))
  ),
  'pdf-merger': lazy(() =>
    import('./pdf/PdfMergerTool').then((m) => ({ default: m.PdfMergerTool }))
  ),
  'pdf-split': lazy(() =>
    import('./pdf/PdfSplitTool').then((m) => ({ default: m.PdfSplitTool }))
  ),
  'pdf-to-jpg': lazy(() =>
    import('./pdf/PdfToJpgTool').then((m) => ({ default: m.PdfToJpgTool }))
  ),
  'images-to-pdf': lazy(() =>
    import('./pdf/ImagesToPdfTool').then((m) => ({ default: m.ImagesToPdfTool }))
  ),
  'sign-pdf': lazy(() =>
    import('./pdf/SignPdfTool').then((m) => ({ default: m.SignPdfTool }))
  ),
  'pdf-password': lazy(() =>
    import('./pdf/PdfPasswordTool').then((m) => ({ default: m.PdfPasswordTool }))
  ),
  'pdf-inspector': lazy(() =>
    import('./pdf/PdfInspectorTool').then((m) => ({ default: m.PdfInspectorTool }))
  ),

  // Media (5 active; vocal-remover is Coming Soon modal)
  'video-to-mp3': lazy(() =>
    import('./media/VideoToMp3Tool').then((m) => ({ default: m.VideoToMp3Tool }))
  ),
  'video-to-gif': lazy(() =>
    import('./media/VideoToGifTool').then((m) => ({ default: m.VideoToGifTool }))
  ),
  'video-trimmer': lazy(() =>
    import('./media/VideoTrimmerTool').then((m) => ({ default: m.VideoTrimmerTool }))
  ),
  'audio-cutter': lazy(() =>
    import('./media/AudioCutterTool').then((m) => ({ default: m.AudioCutterTool }))
  ),
  'screen-recorder': lazy(() =>
    import('./media/ScreenRecorderTool').then((m) => ({ default: m.ScreenRecorderTool }))
  ),

  // Utilities (3)
  'password-generator': lazy(() =>
    import('./utilities/PasswordGeneratorTool').then((m) => ({ default: m.PasswordGeneratorTool }))
  ),
  'qr-studio': lazy(() =>
    import('./utilities/QrStudioTool').then((m) => ({ default: m.QrStudioTool }))
  ),
  'hash-calculator': lazy(() =>
    import('./utilities/HashCalculatorTool').then((m) => ({ default: m.HashCalculatorTool }))
  ),

  // Developer (3)
  'json-studio': lazy(() =>
    import('./developer/JsonStudioTool').then((m) => ({ default: m.JsonStudioTool }))
  ),
  'jwt-decoder': lazy(() =>
    import('./developer/JwtDecoderTool').then((m) => ({ default: m.JwtDecoderTool }))
  ),
  'regex-tester': lazy(() =>
    import('./developer/RegexTesterTool').then((m) => ({ default: m.RegexTesterTool }))
  ),
};

interface ToolRendererProps {
  toolId: string;
}

export function ToolRenderer({ toolId }: ToolRendererProps) {
  const Component = TOOL_COMPONENTS[toolId];

  if (!Component) {
    return (
      <div className="py-12 text-center text-sm text-fg-secondary">
        Tool workspace not found.
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-fg-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-500" />
          <p className="text-sm">Loading tool…</p>
        </div>
      }
    >
      <Component />
    </Suspense>
  );
}
