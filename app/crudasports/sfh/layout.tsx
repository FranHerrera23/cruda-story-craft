import localFont from 'next/font/local';

const fraunces = localFont({
  src: '../../../public/fonts/google/fraunces.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
});

const jetbrainsMono = localFont({
  src: '../../../public/fonts/google/jetbrains-mono.woff2',
  variable: '--font-jetbrains',
  weight: '100 800',
  display: 'swap',
});

export default function SFHLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />
      <div className={`${fraunces.variable} ${jetbrainsMono.variable}`}>
        {children}
      </div>
    </>
  );
}
