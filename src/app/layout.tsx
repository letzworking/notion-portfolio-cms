import type { Metadata } from 'next'
import { Geist_Mono, Noto_Sans_KR } from 'next/font/google'
import './globals.css'
import { Footer } from '@/components/layout/footer'
import { Header } from '@/components/layout/header'
import { SkipLink } from '@/components/layout/skip-link'
import { ThemeProvider } from '@/components/providers/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { SITE_CONFIG } from '@/lib/site-config'
import { getBaseUrl } from '@/lib/site-url'

// 한글 폰트 최적화: Noto Sans KR (Google Fonts)
const notoSansKR = Noto_Sans_KR({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-noto-sans-kr',
  preload: true,
  fallback: ['system-ui', 'sans-serif'],
  weight: ['400', '500', '700'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const SITE_DESCRIPTION = SITE_CONFIG.siteDescription

export const metadata: Metadata = {
  title: {
    default: SITE_CONFIG.siteName,
    template: `%s | ${SITE_CONFIG.siteName}`,
  },
  description: SITE_DESCRIPTION,
  // 기준 URL은 site-url.ts로 일원화 (env.ts는 노션 키에 의존하므로 import하지 않는다)
  metadataBase: new URL(getBaseUrl()),
  // 소유자 이름은 자리표시 값이므로 메타에는 siteName만 쓴다
  openGraph: {
    title: SITE_CONFIG.siteName,
    description: SITE_DESCRIPTION,
    siteName: SITE_CONFIG.siteName,
    locale: 'ko_KR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_CONFIG.siteName,
    description: SITE_DESCRIPTION,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko" suppressHydrationWarning className={notoSansKR.variable}>
      <body className={`${geistMono.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SkipLink />
          <div className="flex min-h-screen flex-col">
            <Header />
            {/* 건너뛰기 링크의 이동 대상 (tabIndex=-1은 포커스 이동용이라 포커스 링을 숨긴다) */}
            <main
              id="main-content"
              tabIndex={-1}
              className="flex-1 outline-none"
            >
              {children}
            </main>
            <Footer />
          </div>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
