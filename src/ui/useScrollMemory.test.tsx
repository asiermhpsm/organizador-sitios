import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useScrollMemory } from './useScrollMemory'

function List({ name, content }: { name: string; content?: string }) {
  const list = useScrollMemory<HTMLDivElement>(name, content)
  return <div ref={list} data-testid="list" />
}

const list = () => screen.getByTestId('list')
const scrollTo = (top: number) => {
  list().scrollTop = top
  fireEvent.scroll(list())
}

test('returns to where it was, each list on its own', () => {
  const first = render(<List name="a" />)
  expect(list().scrollTop).toBe(0)
  scrollTo(300)
  first.unmount()

  const other = render(<List name="b" />)
  expect(list().scrollTop).toBe(0)
  other.unmount()

  // Twice, because the second time nobody has moved it.
  for (let i = 0; i < 2; i++) {
    const again = render(<List name="a" />)
    expect(list().scrollTop).toBe(300)
    again.unmount()
  }
})

test('starts at the top if it has something else', () => {
  const first = render(<List name="c" content="all" />)
  scrollTo(300)
  first.unmount()

  render(<List name="c" content="only bars" />)

  expect(list().scrollTop).toBe(0)
})

test('remembers what it had at the end, if it changed while it was open', () => {
  const first = render(<List name="d" content="all" />)
  scrollTo(300)
  first.rerender(<List name="d" content="only bars" />)
  expect(list().scrollTop).toBe(300)
  first.unmount()

  const again = render(<List name="d" content="only bars" />)
  expect(list().scrollTop).toBe(300)
  again.unmount()
})

test('does not trust the height that it has when it is being closed', () => {
  const first = render(<List name="e" />)
  scrollTo(300)
  // The tab bar has already disappeared and the end of the list has moved, without telling it.
  list().scrollTop = 240
  first.unmount()

  render(<List name="e" />)

  expect(list().scrollTop).toBe(300)
})

test('works without a list', () => {
  function Nothing() {
    useScrollMemory('f')
    return undefined
  }
  expect(() => { render(<Nothing />).unmount() }).not.toThrow()
})
