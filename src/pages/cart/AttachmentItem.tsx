import { useEffect, useState } from 'react';
import AttachmentItem, { isAttachmentImage } from '../../components/ui/AttachmentItem';

export default function DraftAttachmentItem({ file, disabled, onRemove }: {
  file: File;
  disabled: boolean;
  onRemove: () => void;
}) {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);

  useEffect(() => {
    if (!file.type.startsWith('image/') && !isAttachmentImage(file.name)) return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <AttachmentItem name={file.name} imageUrl={preview?.file === file ? preview.url : undefined} disabled={disabled} onRemove={onRemove} />;
}
