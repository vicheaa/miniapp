import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { useMiniAppStore } from '../store/miniAppStore';
import { Avatar } from './Avatar';

export function Header({ name, profile }: { name: string; profile: boolean }) {
  const { t, language } = useTranslation();
  const setLanguage = useMiniAppStore(state => state.setLanguage);

  return (
    <header>
        {profile ? <Link to="/" aria-label={t('home.home')}><ArrowLeft /></Link> :
          <Link to="/profile" className="flex min-w-0 items-center gap-3">
            <Avatar name={name} />
            <div>
              <h1 className="text-base font-semibold">
                <span className="text-sm font-normal text-[#827762]">{t('home.hello')}{name && ','}</span> {name}
              </h1>
              <span className="flex items-center text-[11px] text-[#937700]">{t('home.view')} <ChevronRight size={12}/></span>
            </div>
          </Link>}
        {profile && <h1 className="text-xl font-bold">{t('home.profile')}</h1>}
        <button className="flag" aria-label={t('home.language')} onClick={() => setLanguage(language === 'en' ? 'km' : 'en')}>
          {language === 'en' ? '🇬🇧' : '🇰🇭'}
        </button>
    </header>
  );
}
