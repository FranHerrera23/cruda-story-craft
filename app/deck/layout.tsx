import localFont from 'next/font/local';

const inter = localFont({
  src: '../../public/fonts/google/inter.woff2',
  variable: '--font-inter',
  weight: '100 900',
  display: 'swap',
});

const fraunces = localFont({
  src: '../../public/fonts/google/fraunces.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
});

const jetbrainsMono = localFont({
  src: '../../public/fonts/google/jetbrains-mono.woff2',
  variable: '--font-jetbrains',
  weight: '100 800',
  display: 'swap',
});

export default function DeckLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${inter.variable} ${fraunces.variable} ${jetbrainsMono.variable}`}>
      {children}
    </div>
  );
}
