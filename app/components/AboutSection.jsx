'use client'

import { useState } from 'react'
import Image from 'next/image'
import TabButton from './TabButton'
import { lines } from '@/lib/wording.mjs'

const tabs = [
  ['skills', 'compétences'],
  ['courses', 'formation'],
  ['experience', 'expériences'],
]

export default function AboutSection({ texts }) {
  const [tab, setTab] = useState('skills')
  return (
    <section className="text-white" id="about">
      <div className="md:grid md:grid-cols-2 gap-8 items-center py-8 px-4 sm:py-16 xl:px-16">
        <Image src="/images/cyber-punk.jpg" alt="Dessin de Damien Dagory représentant un cyberpunk" width={300} height={300} />
        <div className="mt-4 md:mt-0 text-left flex flex-col h-full">
          <h2 className="text-4xl font-bold text-white mb-4">{texts.aboutTitle}</h2>
          <p className="text-base md:text-lg whitespace-pre-line">{texts.about}</p>
          <div className="flex flex-row flex-wrap md:flex-nowrap justify-start mt-8">
            {tabs.map(([id, label]) => (
              <TabButton key={id} selectTab={() => setTab(id)} active={tab === id}>
                {label}
              </TabButton>
            ))}
          </div>
          <ul className="mt-8 list-disc pl-2">
            {lines(texts[tab]).map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        </div>
      </div>
    </section>
  )
}
