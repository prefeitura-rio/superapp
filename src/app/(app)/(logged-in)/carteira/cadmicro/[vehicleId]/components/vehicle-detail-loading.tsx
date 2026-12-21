import { BreadcrumbSkeleton } from '@/app/components/breadcrumb-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

export function VehicleDetailLoading() {
  return (
    <div className="text-foreground">
      {/* MainHeader skeleton */}
      <div className="w-full bg-background py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4">
          <Skeleton className="h-8 w-20" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 w-11 rounded-full" />
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </div>
      </div>
      <BreadcrumbSkeleton />
      <div className="mx-auto w-full max-w-4xl pb-10">
        <div className="flex flex-col gap-6 px-4 pt-2">
          <div className="flex flex-col gap-4 min-[896px]:flex-row min-[896px]:items-stretch">
            <Skeleton className="h-50 w-full rounded-2xl min-[896px]:h-[260px] min-[896px]:w-[480px] min-[896px]:shrink-0" />
            <div className="flex gap-1 min-[896px]:min-h-[260px] min-[896px]:flex-1 min-[896px]:flex-col min-[896px]:gap-2">
              {[1, 2, 3].map(i => (
                <Skeleton
                  key={i}
                  className="h-26 flex-1 rounded-2xl min-[896px]:h-auto"
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-14 w-full rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
