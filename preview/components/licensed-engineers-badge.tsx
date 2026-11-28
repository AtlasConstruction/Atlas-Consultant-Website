export function LicensedEngineersBadge() {
  return (
    <div className="mt-6 overflow-hidden rounded-lg border border-gold-500/35 bg-brand-primary text-white shadow-premium">
      <div className="grid items-center gap-4 p-4 sm:grid-cols-[auto_1fr] sm:p-5">
        <div className="text-center sm:text-left">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-gold-300">We Have</p>
          <p className="leading-none text-6xl font-black tracking-normal text-white sm:text-7xl md:text-8xl">
            3
          </p>
        </div>
        <div className="border-t border-white/12 pt-4 text-center sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-left">
          <p className="text-2xl font-black leading-tight text-white sm:text-3xl">Licensed Structural Engineers</p>
          <p className="mt-3 max-w-xl text-sm font-semibold leading-7 text-white/72">
            In-house licensed structural engineering strength for audits, stability guidance, repair design and society project decisions.
          </p>
        </div>
      </div>
    </div>
  );
}
