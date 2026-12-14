import { useLayoutEffect, useState, type ComponentPropsWithoutRef } from 'react';
import { Drawer, DrawerContent } from '@/components/ui/drawer';
import { cn } from '@/lib/utils';

export function ActionDrawer(props: ComponentPropsWithoutRef<typeof Drawer>) {
  return <Drawer {...props} repositionInputs={false} />;
}

export function ActionDrawerContent({
  className,
  maxViewportHeight = 0.92,
  ...props
}: ComponentPropsWithoutRef<typeof DrawerContent> & { maxViewportHeight?: number }) {
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!sheet) return;
    const viewport = window.visualViewport;
    let frame = 0;

    const update = () => {
      const layoutHeight = document.documentElement.clientHeight || window.innerHeight;
      const visibleHeight = viewport?.height || layoutHeight;
      const visibleBottom = (viewport?.offsetTop ?? 0) + visibleHeight;
      const maxHeight = visibleHeight * maxViewportHeight;
      const short = maxHeight < 230;

      sheet.style.bottom = `${Math.max(0, layoutHeight - visibleBottom)}px`;
      sheet.style.maxHeight = `${maxHeight}px`;
      sheet.toggleAttribute('data-short-viewport', short);

      const field = document.activeElement;
      if (!(field instanceof HTMLElement) || !sheet.contains(field)
        || !field.matches('textarea, input:not([type="file"]):not([type="hidden"])')) return;

      const scroller = short ? sheet : field.closest<HTMLElement>('[data-action-drawer-scroll]');
      if (!scroller || !scroller.clientHeight) return;
      const fieldRect = field.getBoundingClientRect();
      const scrollRect = scroller.getBoundingClientRect();
      const top = scrollRect.top + 8;
      const bottom = scrollRect.bottom - 8;
      if (fieldRect.top < top || fieldRect.height > bottom - top) {
        scroller.scrollTop += fieldRect.top - top;
      } else if (fieldRect.bottom > bottom) {
        scroller.scrollTop += fieldRect.bottom - bottom;
      }
    };

    const scheduleUpdate = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    viewport?.addEventListener('resize', scheduleUpdate);
    viewport?.addEventListener('scroll', scheduleUpdate);
    window.addEventListener('resize', scheduleUpdate);
    sheet.addEventListener('focusin', scheduleUpdate);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', scheduleUpdate);
      viewport?.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      sheet.removeEventListener('focusin', scheduleUpdate);
    };
  }, [sheet, maxViewportHeight]);

  return (
    <DrawerContent
      {...props}
      ref={setSheet}
      className={cn('action-drawer mx-auto max-w-[480px] overflow-hidden bg-white', className)}
    />
  );
}
