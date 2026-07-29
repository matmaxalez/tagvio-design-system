'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useDialog } from './DialogProvider';

declare global {
  interface Window {
    Canva?: any;
  }
}

interface CanvaButtonProps {
  onDesignFinished: (url: string, filename?: string) => void;
  disabled?: boolean;
}

export default function CanvaButton({ onDesignFinished, disabled }: CanvaButtonProps) {
  const t = useTranslations('Media');
  const { prompt } = useDialog();
  const [isSdkLoaded, setIsSdkLoaded] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_CANVA_API_KEY || null;
    setApiKey(key);

    if (key) {
      if (window.Canva) {
        setIsSdkLoaded(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://sdk.canva.com/designbutton/v2/api.js';
      script.async = true;
      script.onload = () => {
        setIsSdkLoaded(true);
      };
      document.body.appendChild(script);
    }
  }, []);

  const handleDesign = async () => {
    if (apiKey && window.Canva?.DesignButton) {
      window.Canva.DesignButton.initialize({
        apiKey,
        design: {
          type: 'SocialMedia',
        },
        onDesignPublish: (exportResult: any) => {
          if (exportResult?.exportUrl) {
            onDesignFinished(exportResult.exportUrl, 'canva_design.png');
          }
        },
      });
    } else {
      // Mock flow for development / missing API key
      const mockUrl = 'https://picsum.photos/1024/1024';
      const promptFilename = await prompt(t('canvaMockPrompt'), { defaultValue: 'canva_design.png' });
      if (promptFilename !== null) {
        onDesignFinished(mockUrl, promptFilename || 'canva_design.png');
      }
    }
  };

  return (
    <button
      onClick={handleDesign}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/30 px-4 py-2 text-sm font-semibold text-purple-700 dark:text-purple-300 shadow-sm hover:bg-purple-100 dark:hover:bg-purple-900/50 disabled:opacity-60 transition-colors cursor-pointer"
      type="button"
    >
      <svg className="h-4 w-4 text-purple-600 dark:text-purple-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
      </svg>
      {apiKey ? t('designInCanva') : t('designInCanvaMock')}
    </button>
  );
}
