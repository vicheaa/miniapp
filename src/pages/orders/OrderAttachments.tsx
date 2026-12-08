import AttachmentItem, { isAttachmentImage } from '../../components/ui/AttachmentItem';
import { useTranslation } from '../../hooks/useTranslation';

function attachmentUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function attachmentName(url: URL, fallback: string): string {
  const name = url.pathname.split('/').pop() || fallback;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export default function OrderAttachments({ attachments }: { attachments?: string[] }) {
  const { t } = useTranslation();
  const urls = Array.isArray(attachments) ? attachments.map(attachmentUrl).filter((url) => url !== null) : [];
  if (!urls.length) return null;

  const title = t('cart.attachments');
  return (
    <section className="order-detail-panel order-detail-attachments" aria-labelledby="order-detail-attachments-title">
      <h2 id="order-detail-attachments-title">{title}</h2>
      <ul className="checkout-attachments">
        {urls.map((url, index) => {
          const name = attachmentName(url, title);
          return <AttachmentItem key={`${url.href}-${index}`} name={name} fileUrl={url.href} imageUrl={isAttachmentImage(name) ? url.href : undefined} fullScreen />;
        })}
      </ul>
    </section>
  );
}
