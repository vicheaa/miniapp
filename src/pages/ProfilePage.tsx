import { ChevronRight, LogOut, MapPin, Package, Phone, ShoppingBag, Store, User } from 'lucide-react';
import { useMiniAppStore } from '../store/miniAppStore';
import { Avatar } from '../components/Avatar';
import { useTranslation } from '../hooks/useTranslation';
import type { Profile, Shop } from '../services/api/profile';

export default function ProfilePage({ user, shop }: { user?: Profile; shop?: Shop }) {
  const { t } = useTranslation();
  const bridge = useMiniAppStore(state => state.superApp);
  const details = [
    [User, 'home.name', user?.fullName],
    [Store, 'home.shop', shop?.shopName || t('home.noShop')],
    [Phone, 'home.phone', user?.phoneNumber],
  ] as const;
  return <div className="grid gap-3.5">
    <section className="summary flex items-center gap-3">
      <Avatar name={user?.fullName ?? ''}/>
      <div>
        <small>{t('home.welcome')}</small>
        <h2 className="my-1 text-lg font-bold">{t('home.hello')}{user?.fullName && `, ${user.fullName}`}</h2>
        <p className="selectable text-xs text-stone-500">{user?.phoneNumber}</p>
      </div>
    </section>
    <div className="grid grid-cols-2 gap-3">
      <button disabled className="shortcut"><Package/>{t('home.myOrders')}</button>
      <button disabled className="shortcut"><ShoppingBag/>{t('home.cart')}</button>
    </div>
    {user && <section className="info selectable">
      <h2>{t('home.personal')}</h2>
      {details.map(([Icon, label, value]) => <div className="detail" key={label}>
        <Icon/><div><small>{t(label)}</small><p>{value || '—'}</p></div>
      </div>)}
    </section>}
    {user && <Delivery location={shop?.location} multiple={user.shops.length > 1}/>}
    <button disabled={!bridge?.logout} onClick={() => bridge?.logout?.()} className="signout"><LogOut/>{t('home.logout')}</button>
  </div>;
}

function Delivery({ location, multiple }: { location: Shop['location']; multiple: boolean }) {
  const { t } = useTranslation();
  const { latitude: lat, longitude: lon, address, commune, district, province } = location ?? {};
  const line = [...new Set([address, commune, district, province].filter(Boolean))].join(', ');
  const valid = typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  return <section className="info selectable">
    <h2>{t('home.delivery')}</h2>
    {valid && <iframe title={t('home.delivery')} loading="lazy" referrerPolicy="no-referrer"
      className="mt-3 h-28 w-full rounded-xl"
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${lon-.004},${lat-.002},${lon+.004},${lat+.002}&layer=mapnik&marker=${lat},${lon}`}/>}
    <div className="detail">
      <MapPin/><div>
        <small>{t(multiple ? 'home.location' : 'home.default')}</small>
        <p>{line || (!valid && t('home.noLocation'))}</p>
        {valid && <>
          <small>{lat.toFixed(5)}, {lon.toFixed(5)}</small>
          <a className="mt-2 flex items-center text-xs text-[#886900]" target="_blank" rel="noreferrer"
            href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`}>
            {t('home.map')}<ChevronRight size={14}/>
          </a>
        </>}
      </div>
    </div>
  </section>;
}
