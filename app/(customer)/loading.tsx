import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";

export default function CustomerLoading() {
  return (
    <div className="flex flex-col min-h-screen animate-pulse">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-2xl lg:max-w-4xl mx-auto px-4 sm:px-6 w-full py-4 flex flex-col gap-4">
        {/* Header Skeleton */}
        <div className="h-28 rounded-2xl sm:rounded-3xl bg-[#EFE4D4] border border-[#E0D2C0] p-4 flex items-center justify-between">
          <div className="flex flex-col gap-2 flex-1">
            <div className="h-7 w-40 bg-[#DDCBB5] rounded-lg" />
            <div className="h-4 w-60 bg-[#DDCBB5] rounded" />
          </div>
          <div className="w-20 h-20 rounded-xl bg-[#DDCBB5]" />
        </div>

        {/* List Skeletons */}
        <div className="flex flex-col gap-3 mt-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF4EA] border border-[#8B1E1E]/20"
            >
              <div className="w-20 h-20 rounded-xl bg-[#EFE4D4] shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <div className="h-5 w-36 bg-[#EFE4D4] rounded" />
                <div className="h-3 w-48 bg-[#EFE4D4] rounded" />
                <div className="h-6 w-24 bg-[#EFE4D4] rounded-full mt-1" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto pt-4">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}
