import type { ChangeEvent } from 'react';
import BottomSheet from '../../components/ui/BottomSheet';
import { useTranslation } from '../../hooks/useTranslation';
import Icon from '../product/component/Icon';

export default function AttachmentPickerSheet({ onSelect, onClose }: {
  onSelect: (files: File[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const title = t('cart.addAttachments');

  function selectFiles({ currentTarget }: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(currentTarget.files ?? []);
    currentTarget.value = '';
    if (!files.length) return;
    onSelect(files);
    onClose();
  }

  return (
    <BottomSheet title={title} onClose={onClose} className="checkout-attachment-sheet" swipeToClose>
      <div className="checkout-attachment-sources">
        <label>
          <input className="sr-only" type="file" accept="image/*" capture="environment" onChange={selectFiles} />
          <span><Icon name="camera" />{t('cart.takePhoto')}</span>
        </label>
        <label>
          <input className="sr-only" type="file" accept="image/*" multiple onChange={selectFiles} />
          <span><Icon name="image" />{t('cart.chooseFromGallery')}</span>
        </label>
        <label>
          <input className="sr-only" type="file" multiple onChange={selectFiles} />
          <span><Icon name="copy" />{t('cart.browseFiles')}</span>
        </label>
      </div>
    </BottomSheet>
  );
}
