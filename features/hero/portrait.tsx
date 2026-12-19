'use client'

import Image from 'next/image'
import { tiltGlareStyle, useTilt } from '@/shared/hooks/use-tilt'

const PARALLAX_PX = 14

export function Portrait({ alt }: { alt: string }) {
  const { ref, style } = useTilt<HTMLDivElement>({ max: 9 })

  return (
    <div className="pointer-coarse:animate-portrait-sway motion-reduce:animate-none">
      <div
        ref={ref}
        style={style}
        className="group relative aspect-[3/4] w-[260px] rounded-[2.5rem] md:w-[340px]"
      >
        <div
          aria-hidden="true"
          className="absolute -inset-px rounded-[2.5rem] opacity-60 transition-opacity duration-500 group-hover:opacity-100"
          style={{
            background:
              'radial-gradient(circle at calc(var(--glare-x, 50) * 1%) calc(var(--glare-y, 30) * 1%), var(--primary), transparent 55%)',
          }}
        />
        <div className="absolute inset-0 overflow-hidden rounded-[2.5rem] border border-border bg-card shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)]">
          <div
            className="absolute -inset-4"
            style={{
              transform: `translate3d(calc(var(--tilt-x, 0) * ${-PARALLAX_PX}px), calc(var(--tilt-y, 0) * ${-PARALLAX_PX}px), 0)`,
            }}
          >
            <Image
              src="/me.webp"
              alt={alt}
              fill
              sizes="(max-width: 768px) 380px, 490px"
              className="object-cover object-[center_18%]"
              priority
              quality={100}
            />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={tiltGlareStyle} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background/50 to-transparent"
          />
        </div>
      </div>
    </div>
  )
}
