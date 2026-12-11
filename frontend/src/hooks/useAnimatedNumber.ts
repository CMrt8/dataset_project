import { useEffect, useRef, useState } from 'react'
import { animate } from 'framer-motion'

/** Interpole doucement un nombre vers sa nouvelle valeur (compteur animé). */
export function useAnimatedNumber(target: number, duration = 0.8): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    const controls = animate(current.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        current.current = v
        setValue(v)
      },
    })
    return () => controls.stop()
  }, [target, duration])

  return value
}
