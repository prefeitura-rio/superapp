import { Breadcrumb } from '@/app/components/breadcrumb'
import { CategorySubcategoriesAccordion } from '@/app/components/category-subcategories-accordion'
import HeaderWrapperClient from '@/app/components/header-wrapper-client'
import { MostAccessedServiceLink } from '@/app/components/most-accessed-service-link'
import { ThemeAwareVideo } from '@/components/ui/custom/theme-aware-video'
import { getCardColorForCategory } from '@/constants/category-color-palettes'
import { VIDEO_SOURCES } from '@/constants/videos-sources'
import type { ModelsServiceDocument } from '@/http-busca-search/models/modelsServiceDocument'
import type { AppSubcategory } from '@/lib/carta-servicos/types'
import {
  fetchServicesByCategory,
  fetchSubcategoriesByCategory,
  getCategoryNameBySlug,
} from '@/lib/services-utils'

export const revalidate = 600

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ 'category-slug': string }>
}) {
  const { 'category-slug': categorySlug } = await params

  // Decode the category slug to handle URL encoding (e.g., "meio%20ambiente" -> "meio ambiente")
  const decodedSlug = decodeURIComponent(categorySlug)

  // As três leituras são independentes e cada uma já trata a própria falha. Em
  // paralelo, a página com o backend sem responder espera o pior tempo limite de uma
  // delas, não a soma (que passaria dos 30 s em que o balanceador corta).
  const [categoryNameResult, servicesResult, subcategoriesResult] =
    await Promise.allSettled([
      getCategoryNameBySlug(decodedSlug),
      fetchServicesByCategory(decodedSlug),
      fetchSubcategoriesByCategory(decodedSlug),
    ])

  // Safely fetch category name with error handling
  let categoryName = decodedSlug.charAt(0).toUpperCase() + decodedSlug.slice(1)
  if (categoryNameResult.status === 'fulfilled') {
    if (categoryNameResult.value) {
      categoryName = categoryNameResult.value
    }
  } else {
    console.error('Error fetching category name:', categoryNameResult.reason)
    // Continue with fallback category name
  }

  // Safely fetch services data from API with error handling
  let servicesData = null
  if (servicesResult.status === 'fulfilled') {
    servicesData = servicesResult.value
  } else {
    console.error('Error fetching services by category:', servicesResult.reason)
    // Continue with null - will show empty state
  }

  // Safely fetch subcategories — distinguish failure from genuine empty list
  // so ISR does not permanently cache a page without accordion after a blip.
  let subcategories: AppSubcategory[] = []
  let shouldRefetchSubcategories = false
  if (subcategoriesResult.status === 'fulfilled') {
    const subcategoriesFetched = subcategoriesResult.value
    if (subcategoriesFetched.ok) {
      subcategories =
        (subcategoriesFetched.data.subcategories as AppSubcategory[]) || []
    } else {
      console.error(
        JSON.stringify({
          scope: 'category-page.subcategories',
          categorySlug: decodedSlug,
          error: subcategoriesFetched.error,
        })
      )
      shouldRefetchSubcategories = true
    }
  } else {
    console.error('Error fetching subcategories:', subcategoriesResult.reason)
    shouldRefetchSubcategories = true
  }

  // Extract services from the response
  const servicesDocuments = servicesData?.filtered_category?.services || []

  // Map services to the format expected by MostAccessedServiceLink
  // Limit to 4 services for color palette application
  const services = servicesDocuments
    .filter((service): service is ModelsServiceDocument =>
      Boolean(service.slug && service.title)
    )
    .slice(0, 4)
    .map(service => ({
      id: service.id!,
      href: `/servicos/categoria/${encodeURIComponent(decodedSlug)}/${service.slug}`,
      icon: '',
      title: service.title!,
      description: service.description!,
    }))

  return (
    <div className="text-foreground">
      <HeaderWrapperClient />
      <Breadcrumb
        items={[
          { label: 'Página inicial', href: '/' },
          { label: 'Serviços', href: '/servicos' },
          { label: categoryName },
        ]}
      />
      <main className="max-w-4xl mx-auto px-4 pb-4">
        <h1 className="text-4xl font-bold text-foreground pt-2 pb-4">
          {categoryName}
        </h1>

        {services.length > 0 ? (
          <>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-md font-medium text-foreground">
                Mais acessados
              </h2>
            </div>
            {/* Cards: expand to fill width, same size, with horizontal scroll when needed */}
            <div className="relative w-full overflow-x-auto pb-2 no-scrollbar">
              <div className="flex gap-2 min-w-full">
                {services.map((service, index) => {
                  // Get color for this card position (0-3) based on category
                  const cardColor = getCardColorForCategory(categoryName, index)

                  return (
                    <MostAccessedServiceLink
                      key={service.id}
                      service={service}
                      position={index + 1}
                      className="flex-1 min-w-35 basis-0"
                    >
                      <div
                        className="rounded-2xl p-4 transition-all cursor-pointer flex flex-col items-start justify-end min-h-32.5 w-full h-full hover:brightness-110 hover:shadow-lg"
                        style={{
                          backgroundColor: cardColor,
                        }}
                      >
                        <div className="w-full">
                          <h3 className="text-sm line-clamp-5 font-normal leading-4.5 wrap-break-word text-white">
                            {service.title}
                          </h3>
                        </div>
                      </div>
                    </MostAccessedServiceLink>
                  )
                })}
                {/* Spacer to ensure padding at the end */}
                <div className="shrink-0 sm:hidden w-2" />
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center text-center justify-center py-8">
            <ThemeAwareVideo
              source={VIDEO_SOURCES.emptyAddress}
              containerClassName="mb-6 flex items-center justify-center h-[min(328px,40vh)] max-h-[328px]"
            />
            <p className="text-lg text-muted-foreground">
              Ops... nenhum serviço encontrado nesta categoria
            </p>
          </div>
        )}

        {/* Subcategories Accordion — also mount on SSR failure so client can recover */}
        {(subcategories.length > 0 || shouldRefetchSubcategories) && (
          <CategorySubcategoriesAccordion
            categorySlug={decodedSlug}
            categoryName={categoryName}
            subcategories={subcategories}
            shouldRefetch={shouldRefetchSubcategories}
          />
        )}
      </main>
    </div>
  )
}
