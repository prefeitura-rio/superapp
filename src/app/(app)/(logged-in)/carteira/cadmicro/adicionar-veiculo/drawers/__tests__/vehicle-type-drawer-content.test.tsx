import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { VehicleTypeDrawerContent } from '../vehicle-type-drawer-content'

describe('VehicleTypeDrawerContent', () => {
  it('mostra as três opções com descrição e divisores', () => {
    render(<VehicleTypeDrawerContent onSelect={vi.fn()} />)

    expect(screen.getByText('Autopropelido')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Equipamento de mobilidade individual motorizado, como patinete elétrico, monociclo e hoverboard.'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('Bicicleta elétrica')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Bicicleta de duas rodas com motor elétrico auxiliar, acionado somente ao pedalar.'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('Ciclomotor')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Veículo motorizado de duas ou três rodas, com velocidade máxima de fabricação de 50 km/h.'
      )
    ).toBeInTheDocument()
    expect(screen.getAllByRole('separator')).toHaveLength(2)
  })

  it('seleciona o tipo e fecha o sheet', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onClose = vi.fn()

    render(<VehicleTypeDrawerContent onSelect={onSelect} onClose={onClose} />)

    await user.click(screen.getByText('Ciclomotor'))

    expect(onSelect).toHaveBeenCalledWith('ciclomotor')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
