import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { ThemeProvider } from '@/components/theme/ThemeProvider';

export const metadata: Metadata = {
  title: 'Operation Managing System - JRR',
  description: 'Operation Managing System - JRR',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <Script
          id="jrr-address-bar-mask"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){var h=window.history;function mask(fn){return function(state,title,url){if(typeof url==='string'&&new URL(url,location.href).origin===location.origin)url='/';return fn.call(this,state,title,url)}}try{h.pushState=mask(h.pushState);h.replaceState=mask(h.replaceState)}catch(e){console.error('[Address Bar Mask Error] Failed to install URL masking.',e)}})();try{var saved=localStorage.getItem('daily-attendance-theme');var dark=saved==='dark'||(!saved&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light'}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[#F5F8FC] text-slate-800 selection:bg-blue-600 selection:text-white">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
