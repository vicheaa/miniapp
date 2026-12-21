import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronRight, ShoppingBag } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { useMiniAppStore } from '../store/miniAppStore';
import { fetchProfile } from '../services/api/profile';
import ProfilePage from './ProfilePage';
import '../styles/shop.css';

import { HomeSkeleton } from '@/components/HomeSkeleton';
import { Header } from '@/components/Header';
import { BottomNav } from '@/components/BottomNav';

export default function HomePage({ profile = false }: { profile?: boolean }) {
  const { t } = useTranslation();
  const [selected, select] = useState('');
  const connected = useMiniAppStore(state => !!state.superApp);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['user-info'], queryFn: fetchProfile, enabled: connected,
  });

  const showSkeleton = !profile && isPending;
  const shops = data?.shops ?? [];
  const shop = shops.find(item => item.shopId === selected) ?? shops[0];
  const name = shop?.shopName || data?.fullName || '';
  return <div className="storefront">
    <Header name={name} profile={profile}/>
    <main aria-busy={showSkeleton} key={profile ? "profile" : "home"}>
      {isError && !data && <div className="text-center mb-4" role="alert">
        <p className="mb-4">{t('home.error')}</p>
        <button className="action-button" onClick={() => void refetch()}>{t('global.retry')}</button>
      </div>}
      {shops.length > 1 && <select className="mb-4 w-full rounded-xl border border-stone-200 bg-white p-3"
        aria-label={t('home.shop')} value={shop.shopId} onChange={event => select(event.target.value)}>
        {shops.map(item => <option key={item.shopId} value={item.shopId}>{item.shopName}</option>)}
      </select>}
      {profile && <ProfilePage user={data} shop={shop}/>}
      {showSkeleton && <HomeSkeleton />}
      {!profile && data && <Dashboard name={name}/>}
    </main>
    <BottomNav profile={profile}/>
  </div>;
}

function Dashboard({ name }: { name: string }) {
  const { t } = useTranslation();
  return <>
    <section className="welcome">
      <strong className="text-[11px] tracking-wider">{t('home.welcome')}</strong>
      <h2 className="my-3 min-h-9 text-3xl font-bold tracking-tight">{name}</h2>
      <p className="text-[13px] leading-relaxed text-[#716f5e]"><b>{t('home.stock')}</b><br/>{t('home.description')}</p>
      <button disabled className="order"><ShoppingBag/>{t('home.new')}<ChevronRight className="ml-auto"/></button>
      <button disabled className="mx-auto mt-5">{t('home.myOrders')}<ChevronRight size={16}/></button>
    </section>
    <div className="my-3 mt-6 flex items-center justify-between">
      <h2 className="text-base font-semibold">{t('home.promotions')}</h2>
      <button disabled className="pill">{t('home.all')}<ChevronRight size={14}/></button>
    </div>
    <section className="promo">
      <span className="rounded border px-2 py-1 text-[10px] tracking-widest">VITAL</span>
      <h2 className="mt-4 w-1/2 text-[26px] leading-tight font-bold tracking-tight">{t('home.essentials')}</h2>
      <button disabled className="pill mt-9">{t('home.shopVital')}<ArrowRight size={14}/></button>
      <span className="absolute right-4 bottom-3 rounded bg-white/60 px-2 text-[10px]">{t('home.picks')}</span>
    </section>
  </>;
}
