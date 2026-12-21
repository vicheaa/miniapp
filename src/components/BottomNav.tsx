import { Link } from 'react-router-dom';
import { House, Package, ShoppingBag } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

export function BottomNav({ profile }: { profile: boolean }) {
  const { t } = useTranslation();

  return (
    <nav data-embedded={'SuperAppBridge' in window ? 'true' : undefined}>
      <Link aria-current={profile ? undefined : 'page'} to="/"><House/>{t('home.home')}</Link>
      <button disabled title={t('home.soon')}><ShoppingBag/>{t('home.orders')}</button>
      <button disabled title={t('home.soon')}><Package/>{t('home.myOrders')}</button>
    </nav>
  );
}
