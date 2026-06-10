import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import Navbar from '@/components/Navbar';
import './globals.css';

export const metadata: Metadata = {
  title: '纸片人男友 | 沉浸式虚拟恋爱聊天',
  description:
    '选择你的虚拟男友，体验有情感深度的聊天。支持文字、语音和自拍互动。',
  authors: [{ name: 'Coze Code' }],
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh-CN">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        <Navbar />
        {children}
      </body>
    </html>
  );
}
