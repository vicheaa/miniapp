import { useEffect, useState } from 'react';
import BottomSheet from '../../components/ui/BottomSheet';
import { useTranslation } from '../../hooks/useTranslation';
import Icon from '../product/component/Icon';

export default function AttachmentItem({ file, disabled, onRemove }: {
  file: File;
  disabled: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [openUrl, setOpenUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file.type.startsWith('image/') && !/\.(avif|gif|heic|heif|jpe?g|png|webp)$/i.test(file.name)) return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const url = preview?.file === file && preview.url !== failedUrl ? preview.url : null;

  return (
    <li className={url ? 'checkout-attachment-photo' : 'checkout-attachment-file'}>
      {url ? (
        <button type="button" className="checkout-attachment-thumbnail" disabled={disabled} aria-haspopup="dialog" aria-label={`${t('cart.previewAttachment')} ${file.name}`} onClick={() => setOpenUrl(url)}>
          <img src={url} alt="" onError={() => setFailedUrl(url)} />
        </button>
      ) : <span>{file.name}</span>}
      <button type="button" className="checkout-attachment-remove" disabled={disabled} aria-label={`${t('cart.removeAttachment')} ${file.name}`} onClick={onRemove}>
        <Icon name="close" />
      </button>
      {url && openUrl === url && !disabled && (
        <BottomSheet title={t('cart.previewAttachment')} onClose={() => setOpenUrl(null)} className="checkout-attachment-preview" swipeToClose>
          <div className="checkout-attachment-preview-header">
            <h2>{file.name}</h2>
            <button type="button" className="checkout-attachment-preview-close" aria-label={t('cart.closeAttachmentPreview')} onClick={() => setOpenUrl(null)}>
              <Icon name="close" />
            </button>
          </div>
          <img src={url} alt={file.name} onError={() => setFailedUrl(url)} />
        </BottomSheet>
      )}
    </li>
  );
}
