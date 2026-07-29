import { redirect } from 'next/navigation';

// app.tagv.io serwuje wyłącznie aplikację. Wejście na "/" kieruje do dashboardu;
// guard w dashboard/layout.tsx odsyła niezalogowanych na /login. Landing żyje na
// tagv.io (apps/landing).
export default function RootPage() {
  redirect('/dashboard');
}
