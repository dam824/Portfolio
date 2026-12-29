'use client'

import Image from 'next/image'
import { useState } from 'react'
import { ArrowUpRightIcon, MinusIcon, PlusIcon } from '@heroicons/react/24/outline'
import styles from './portfolio.module.css'

const projects = [
  ['Quick Parking', 'Stationnement', 'quick-parking', 'https://quick-parking.fr/'],
  ['K Concept Coiffure', 'Site vitrine', 'kconcept', 'https://kconceptcoiffure.fr/'],
  ['Azul', 'Site vitrine', 'azul', 'https://redcatstudio.fr/Azul'],
  ['Harmonia', 'Transport', 'harmonia', 'https://harmonia-transports.fr/'],
  ['Europbots', 'Robotique', 'europbots', 'https://europbots.com/'],
  ['Nova Groupe', 'Chauffage', 'novagroupe', 'https://novagroupe.eu/'],
  ['SMR', 'Serrurerie', 'smr', 'https://smr-marseille.fr/'],
  ['Prométal', 'Métallerie', 'prometal', 'https://prometal-13.fr/'],
  ['Pangolin', 'API · GitHub', 'pangolin', 'https://github.com/dam824/friend-network'],
  ['So Delicious', 'E-commerce · GitLab', 'so-delicious', 'https://gitlab.com/dam824/sodelicious'],
  ['Nanterre Dom', 'SaaS · GitHub', 'nanterre-dom', 'https://github.com/dam824/nanterre-dom-tool'],
]

export default function Projects() {
  const [all, setAll] = useState(false)
  return (
    <section className={styles.works} id="projets" aria-labelledby="projets-titre">
      <div className={styles.sectionHeading}>
        <h2 id="projets-titre">{all ? 'Tous les projets' : 'Projets choisis'}<span>.</span></h2>
        <button type="button" className={styles.textLink} onClick={() => setAll(!all)} aria-expanded={all} aria-controls="galerie">
          {all ? <>La sélection <MinusIcon /></> : <>Les {projects.length} projets <PlusIcon /></>}
        </button>
      </div>
      <ul className={styles.gallery} id="galerie">
        {projects.slice(0, all ? projects.length : 4).map(([title, category, image, url]) => (
          <li key={image}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <div className={styles.cover}>
                <Image src={`/images/projects/${image}.png`} alt="" width={1920} height={1080} sizes="(max-width: 720px) 90vw, (max-width: 1400px) 44vw, 640px" />
              </div>
              <div className={styles.caption}>
                <h3>{title}</h3>
                <span>{category}</span>
                <ArrowUpRightIcon />
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
