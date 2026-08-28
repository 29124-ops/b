import './globals.css';

export const metadata = {
  title: 'BB Organic - POS & Dashboard',
  description: 'ระบบขายหน้าร้าน POS และแดชบอร์ดสรุปยอดขาย กำไร ต้นทุนสินค้า',
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
