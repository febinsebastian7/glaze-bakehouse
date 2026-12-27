export default function StoreClosedNotice() {
  return (
    <div
      role="status"
      className="mt-5 flex items-start gap-3 rounded-2xl border border-[#e7c7ba] bg-[#fff1ec] px-4 py-3 text-[#8b4935]"
    >
      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#b85c3d]" aria-hidden="true" />
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[.13em]">Currently Not Accepting Orders</p>
        <p className="mt-1 text-sm leading-5 text-[#8b4935]/80">You can still browse every cake and dessert while the bakery is paused.</p>
      </div>
    </div>
  );
}
