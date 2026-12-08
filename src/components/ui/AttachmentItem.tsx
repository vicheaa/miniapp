import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import Icon from '../../pages/product/component/Icon';
import BottomSheet from './BottomSheet';

export function isAttachmentImage(name: string): boolean {
  return /\.(avif|gif|heic|heif|jpe?g|png|webp)$/i.test(name);
}

export default function AttachmentItem({ name, imageUrl, fileUrl, disabled = false, onRemove, fullScreen = false }: {
  name: string;
  imageUrl?: string;
  fileUrl?: string;
  disabled?: boolean;
  onRemove?: () => void;
  fullScreen?: boolean;
}) {
  const { t } = useTranslation();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const url = imageUrl !== failedUrl ? imageUrl : undefined;
  const previewLabel = t('cart.previewAttachment');

  return (
    <li className={url ? 'checkout-attachment-photo' : 'checkout-attachment-file'}>
      {url ? (
        <button type="button" className="checkout-attachment-thumbnail" disabled={disabled} aria-haspopup="dialog" aria-label={`${previewLabel} ${name}`} onClick={() => setOpenUrl(url)}>
          <img src={url} alt="" onError={() => setFailedUrl(url)} />
        </button>
      ) : fileUrl ? <a href={fileUrl} target="_blank" rel="noopener noreferrer">{name}</a> : <span>{name}</span>}
      {onRemove && (
        <button type="button" className="checkout-attachment-remove" disabled={disabled} aria-label={`${t('cart.removeAttachment')} ${name}`} onClick={onRemove}>
          <Icon name="close" />
        </button>
      )}
      {url && openUrl === url && !disabled && (
        <BottomSheet title={previewLabel} onClose={() => setOpenUrl(null)}
          className={`checkout-attachment-preview${fullScreen ? ' attachment-preview-fullscreen' : ''}`} swipeToClose={!fullScreen}>
          <div className="checkout-attachment-preview-header">
            <h2>{name}</h2>
            <button type="button" className="checkout-attachment-preview-close" aria-label={t('cart.closeAttachmentPreview')} onClick={() => setOpenUrl(null)}>
              <Icon name="close" />
            </button>
          </div>
          <img src={url} alt={name} onError={() => setFailedUrl(url)} />
        </BottomSheet>
      )}
    </li>
  );
}
