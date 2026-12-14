import { TasteDnaPageClient } from './TasteDnaPageClient';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Thiết lập khẩu vị',
  description: 'Thiết lập hồ sơ khẩu vị Taste DNA để GastroWise gợi ý quán và lộ trình hợp với bạn.',
};

export default function TasteDnaPage() {
  return <TasteDnaPageClient />;
}
