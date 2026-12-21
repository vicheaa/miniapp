export function HomeSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="rounded-[22px] border border-stone-200 bg-stone-100 px-[6%] py-9">
        <div className="h-3 w-24 rounded-full bg-stone-200" />
        <div className="my-5 h-7 w-2/5 rounded-lg bg-stone-200" />
        <div className="space-y-2">
          <div className="h-3 w-1/3 rounded-full bg-stone-200" />
          <div className="h-3 rounded-full bg-stone-200" />
          <div className="h-3 w-2/3 rounded-full bg-stone-200" />
        </div>
        <div className="my-6 h-12 rounded-full bg-stone-200" />
        <div className="mx-auto h-4 w-24 rounded-full bg-stone-200" />
      </div>
      <div className="mt-6 mb-3 flex items-center justify-between">
        <div className="h-4 w-28 rounded-full bg-stone-200" />
        <div className="h-9 w-20 rounded-full bg-stone-200" />
      </div>
      <div className="h-58 rounded-[18px] bg-stone-200" />
    </div>
  );
}
