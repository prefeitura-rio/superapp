import { BreadcrumbSkeleton } from '@/app/components/breadcrumb-skeleton'
import { FloatNavigationWrapper } from '@/app/components/float-navigation-wrapper'
import { WalletContentLoadingSkeleton } from '@/app/components/wallet-page-loading-skeleton'

export default function WalletLoading() {
  return (
    <div className="pb-30 mx-auto h-full w-full max-w-4xl">
      <BreadcrumbSkeleton />
      <section className="relative h-full px-4 pt-4">
        <WalletContentLoadingSkeleton />
      </section>
      <FloatNavigationWrapper />
    </div>
  )
}
