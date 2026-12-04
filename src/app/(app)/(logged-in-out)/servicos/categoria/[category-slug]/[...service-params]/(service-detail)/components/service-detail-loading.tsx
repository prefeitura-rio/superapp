import { BreadcrumbSkeleton } from '@/app/components/breadcrumb-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

export function ServiceDetailLoading() {
  return (
    <div className="text-foreground">
      <div className="max-w-4xl mx-auto">
        <div className="w-full bg-background py-4 px-4 flex items-center justify-between">
          <Skeleton className="h-8 w-20" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 w-11 rounded-full" />
            <Skeleton className="h-11 w-11 rounded-full" />
          </div>
        </div>
        <BreadcrumbSkeleton />
        <main className="pb-20 px-4 pt-2">
          {/* Grey card: white header + quickinfo items */}
          <div className="flex flex-col gap-2 bg-card rounded-2xl p-4 mb-8">
            {/* White header card */}
            <div className="flex flex-col gap-4 bg-background border border-border rounded-2xl p-6">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <Skeleton className="h-8 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-13 w-full rounded-full" />
            </div>

            {/* QuickInfo items */}
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className="flex items-center gap-4 bg-background border border-border rounded-2xl p-4"
              >
                <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                <div className="flex flex-col gap-1 flex-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-40" />
                </div>
              </div>
            ))}
          </div>

          {/* Principais informações */}
          <div className="space-y-4 mb-8">
            <Skeleton className="h-5 w-48" />
            <div className="flex flex-col gap-2">
              {[1, 2].map(i => (
                <div key={i} className="bg-card rounded-2xl p-6">
                  <Skeleton className="h-5 w-40 mb-5" />
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-4/6" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Canais de atendimento */}
          <div className="space-y-4 mb-8">
            <Skeleton className="h-5 w-48" />
            <div className="flex flex-col gap-2">
              {[1, 2].map(i => (
                <Skeleton key={i} className="h-14 w-full rounded-2xl" />
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
