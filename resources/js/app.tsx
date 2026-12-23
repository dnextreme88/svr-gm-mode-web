import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import GmLayout from '@/layouts/gm-layout';

const appName = import.meta.env.VITE_APP_NAME || 'SVR 2006 GM Mode';

const MARKETING_PAGES = ['landing', 'how-it-plays', 'features', 'pricing'];

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    // Every page is a GM Mode screen, except the public marketing pages.
    layout: (name) => (MARKETING_PAGES.includes(name) ? null : GmLayout),
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        // The arena red, so the bar shows on the dark pages (UI audit).
        color: '#d6001c',
        showSpinner: false,
    },
});

// This will set light / dark mode on load...
initializeTheme();
