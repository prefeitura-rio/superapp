import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Course } from '@/types'
import { CourseDetails } from '../course-details'

/**
 * DEV-1174 — no detalhe do curso, a unidade (e a turma online) escolhida só se
 * distinguia pelo fundo: os cards eram `<button>` sem `aria-pressed` e o
 * conjunto não tinha papel de grupo, então o leitor de tela não anunciava qual
 * opção estava escolhida (WCAG 4.1.2).
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/hooks/courses/use-user-enrollment', () => ({
  useUserEnrollment: () => ({ data: undefined, isLoading: false }),
}))
vi.mock('@/actions/courses/delete-enrollment', () => ({
  deleteEnrollment: vi.fn(),
}))
// O cabeçalho (login, rota atual) não faz parte do que o teste confere.
vi.mock('@/app/components/oportunidades/oportunidades-sub-header', () => ({
  OportunidadesSubHeader: () => null,
}))

beforeEach(() => {
  // jsdom não implementa ResizeObserver (usado na fila rolável dos cards).
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

type CourseSchedule = NonNullable<
  NonNullable<Course['locations']>[number]['schedules']
>[number]

function schedule(id: string, overrides: Partial<CourseSchedule> = {}) {
  return {
    id,
    vacancies: 30,
    remaining_vacancies: 10,
    enrollment_start_date: '2020-01-01T00:00:00-03:00',
    enrollment_end_date: '2099-12-30T00:00:00-03:00',
    class_start_date: '2099-12-31T00:00:00-03:00',
    class_end_date: '2100-06-30T00:00:00-03:00',
    class_time: '09:00:00-18:00:00',
    class_days: `Dias da turma ${id}`,
    created_at: '2020-01-01T00:00:00Z',
    updated_at: '2020-01-01T00:00:00Z',
    ...overrides,
  } satisfies CourseSchedule
}

const TURMA_ENCERRADA = {
  enrollment_end_date: '2020-02-01T00:00:00-03:00',
  class_start_date: '2020-03-01T00:00:00-03:00',
  class_end_date: '2020-06-30T00:00:00-03:00',
}

function baseCourse(overrides: Partial<Course>): Course {
  return {
    id: 2865,
    title: 'Curso de teste',
    description: 'Descrição do curso',
    enrollment_start_date: '2020-01-01T00:00:00-03:00',
    enrollment_end_date: '2099-12-30T00:00:00-03:00',
    organization: 'Órgão de teste',
    modalidade: 'Presencial',
    theme: 'Tecnologia',
    workload: '40',
    target_audience: 'Todos',
    institutional_logo: '',
    cover_image: '',
    status: 'opened',
    has_certificate: false,
    ...overrides,
  }
}

function location(id: string, neighborhood: string, address: string) {
  return {
    id,
    curso_id: 2865,
    neighborhood,
    address,
    schedules: [schedule(`turma-${id}`)],
    created_at: '2020-01-01T00:00:00Z',
    updated_at: '2020-01-01T00:00:00Z',
  }
}

function renderCourse(course: Course) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <CourseDetails course={course} department={null} />
    </QueryClientProvider>
  )
}

const cursoPresencial = baseCourse({
  locations: [
    location('centro', 'Centro', 'Rua A, 1'),
    location('tijuca', 'Tijuca', 'Rua B, 2'),
  ],
})

describe('CourseDetails — escolha da unidade (DEV-1174)', () => {
  it('agrupa os cards sob o título da seção e marca só a unidade escolhida como pressionada', () => {
    renderCourse(cursoPresencial)

    const grupo = screen.getByRole('group', {
      name: 'Selecione a unidade para mais detalhes',
    })
    const centro = within(grupo).getByRole('button', { name: /Centro/ })
    const tijuca = within(grupo).getByRole('button', { name: /Tijuca/ })

    expect(within(grupo).getAllByRole('button')).toHaveLength(2)
    expect(centro).toHaveAttribute('aria-pressed', 'true')
    expect(tijuca).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Dias da turma turma-centro')).toBeInTheDocument()
  })

  it('ao clicar em outra unidade, o estado pressionado e os detalhes da turma passam a ser os dela', async () => {
    const user = userEvent.setup()
    renderCourse(cursoPresencial)

    const grupo = screen.getByRole('group', {
      name: 'Selecione a unidade para mais detalhes',
    })
    await user.click(within(grupo).getByRole('button', { name: /Tijuca/ }))

    expect(
      within(grupo).getByRole('button', { name: /Centro/ })
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(grupo).getByRole('button', { name: /Tijuca/ })
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Dias da turma turma-tijuca')).toBeInTheDocument()
    expect(
      screen.queryByText('Dias da turma turma-centro')
    ).not.toBeInTheDocument()
  })

  it('pelo teclado: Tab até o segundo card e Enter o escolhem', async () => {
    const user = userEvent.setup()
    renderCourse(cursoPresencial)

    const grupo = screen.getByRole('group', {
      name: 'Selecione a unidade para mais detalhes',
    })
    const tijuca = within(grupo).getByRole('button', { name: /Tijuca/ })
    for (let tentativas = 0; tentativas < 30; tentativas++) {
      if (tijuca === document.activeElement) break
      await user.tab()
    }
    expect(tijuca).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(tijuca).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(grupo).getByRole('button', { name: /Centro/ })
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('curso com uma só unidade: o grupo se chama "Unidade" e o único card está pressionado', () => {
    renderCourse(
      baseCourse({
        locations: [location('centro', 'Centro', 'Rua A, 1')],
      })
    )

    const grupo = screen.getByRole('group', { name: 'Unidade' })
    const cards = within(grupo).getAllByRole('button')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveAttribute('aria-pressed', 'true')
  })

  it('a unidade sem turma aberta continua escolhível e anuncia a escolha', async () => {
    const user = userEvent.setup()
    renderCourse(
      baseCourse({
        locations: [
          location('centro', 'Centro', 'Rua A, 1'),
          {
            ...location('tijuca', 'Tijuca', 'Rua B, 2'),
            schedules: [schedule('turma-tijuca', TURMA_ENCERRADA)],
          },
        ],
      })
    )

    const grupo = screen.getByRole('group', {
      name: 'Selecione a unidade para mais detalhes',
    })
    const tijuca = within(grupo).getByRole('button', { name: /Tijuca/ })
    expect(tijuca).toBeEnabled()
    expect(tijuca).toHaveAttribute('aria-pressed', 'false')

    await user.click(tijuca)

    expect(tijuca).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('CourseDetails — escolha da turma online (DEV-1174)', () => {
  const cursoOnline = baseCourse({
    modalidade: 'Online',
    remote_class: {
      id: 'remota',
      curso_id: 2865,
      vacancies: 60,
      class_start_date: '2099-12-31T00:00:00-03:00',
      class_end_date: '2100-06-30T00:00:00-03:00',
      class_time: '09:00:00-18:00:00',
      class_days: 'Dias da turma remota',
      created_at: '2020-01-01T00:00:00Z',
      updated_at: '2020-01-01T00:00:00Z',
      schedules: [
        schedule('online-1'),
        schedule('online-2'),
        schedule('online-3', TURMA_ENCERRADA),
      ],
    },
  })

  it('agrupa os cards sob "Selecione a turma" e marca só a turma escolhida como pressionada', () => {
    renderCourse(cursoOnline)

    const grupo = screen.getByRole('group', { name: 'Selecione a turma' })
    const turma1 = within(grupo).getByRole('button', { name: /^Turma 1/ })
    const turma2 = within(grupo).getByRole('button', { name: /^Turma 2/ })

    expect(turma1).toHaveAttribute('aria-pressed', 'true')
    expect(turma2).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Dias da turma online-1')).toBeInTheDocument()
  })

  it('ao escolher outra turma, o estado pressionado e os detalhes passam a ser os dela', async () => {
    const user = userEvent.setup()
    renderCourse(cursoOnline)

    const grupo = screen.getByRole('group', { name: 'Selecione a turma' })
    await user.click(within(grupo).getByRole('button', { name: /^Turma 2/ }))

    expect(
      within(grupo).getByRole('button', { name: /^Turma 1/ })
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(grupo).getByRole('button', { name: /^Turma 2/ })
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Dias da turma online-2')).toBeInTheDocument()
  })

  it('a turma encerrada fica desativada e nunca aparece como escolhida', async () => {
    const user = userEvent.setup()
    renderCourse(cursoOnline)

    const grupo = screen.getByRole('group', { name: 'Selecione a turma' })
    const encerrada = within(grupo).getByRole('button', { name: /^Turma 3/ })

    expect(encerrada).toBeDisabled()
    expect(encerrada).toHaveAttribute('aria-pressed', 'false')

    await user.click(encerrada)

    expect(encerrada).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(grupo).getByRole('button', { name: /^Turma 1/ })
    ).toHaveAttribute('aria-pressed', 'true')
  })
})
