import CoursePageClient from '@/app/components/courses/courses-client'
import { GetApiPublicCoursesSort } from '@/http-courses/models'
import type { CategoryFilter } from '@/lib/course-category-helpers'
import { transformCategoriesToFilters } from '@/lib/course-category-helpers'
import {
  COURSE_LISTING_STATUS_CSV,
  parseCoursesListPagination,
  parseCoursesListResponse,
} from '@/lib/course-utils'
import { COURSES_PAGE_SIZE } from '@/lib/courses-list-query'
import { getDalCategorias, getDalCourses } from '@/lib/dal'

export default async function CoursesPage() {
  try {
    // Categories and courses are independent: with the Go API not answering,
    // waiting for them one after the other would double the wait before the
    // page falls back to the empty list.
    // Fetch categories with caching (public data, same for all users)
    const categoriesFiltersPromise: Promise<CategoryFilter[]> =
      getDalCategorias({
        page: 1,
        pageSize: 50,
        onlyWithCourses: true,
        daysTolerance: 30,
      })
        .then(categoriesResponse =>
          categoriesResponse.status === 200 && categoriesResponse.data?.data
            ? transformCategoriesToFilters(categoriesResponse.data.data)
            : []
        )
        .catch(categoriesError => {
          console.error('Error fetching categories:', categoriesError)
          return []
        })

    // Same params as /api/courses/search so SSR and client share one Data Cache entry
    const [categoriesFilters, response] = await Promise.all([
      categoriesFiltersPromise,
      getDalCourses({
        page: 1,
        limit: COURSES_PAGE_SIZE,
        status: COURSE_LISTING_STATUS_CSV,
        sort: GetApiPublicCoursesSort.availability,
      }),
    ])
    const courses = parseCoursesListResponse(
      response.status === 200 ? response.data : null
    )
    const pagination = parseCoursesListPagination(
      response.status === 200 ? response.data : null
    )

    // User enrollments are fetched client-side via TanStack Query
    // to avoid CDN caching authenticated data
    return (
      <CoursePageClient
        initialCoursesPage={{ courses, pagination }}
        categoryFilters={categoriesFilters}
      />
    )
  } catch (error) {
    console.error('Error fetching courses:', error)
    return (
      <CoursePageClient
        initialCoursesPage={{ courses: [] }}
        categoryFilters={[]}
      />
    )
  }
}
