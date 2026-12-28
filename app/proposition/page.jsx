import Image from 'next/image'
import { notFound } from 'next/navigation'
import {
  ArrowDownIcon,
  ArrowDownTrayIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  MapPinIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import Contact from './Contact'
import Projects from './Projects'
import styles from './portfolio.module.css'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Damien Dagory — Développeur full stack',
  robots: { index: false, follow: false },
}

function Portrait() {
  return (
    <div className={styles.portrait}>
      <svg className={styles.orbit} viewBox="-250 -250 500 500" aria-hidden="true">
        {Array.from({ length: 44 }, (_, i) => (
          <ellipse key={i} rx="212" ry="137" transform={`rotate(${i * 360 / 44}) translate(33 0)`} />
        ))}
      </svg>
      <Image
        src="/images/damien-dagory.png"
        alt="Damien Dagory"
        width={600}
        height={600}
        sizes="(max-width: 720px) 140px, (max-width: 1400px) 22vw, 320px"
        preload
      />
    </div>
  )
}

const profile = [
  {
    label: 'Expériences',
    lines: [
      ['Redcat Studio', 'Développement front-end, Paris'],
      ['EpressPack', 'Développement front-end, Paris'],
      ['Mcom', 'Développement front-end, Marseille'],
      ['K Concept Coiffure', 'Design web'],
    ],
  },
  {
    label: 'Technologies',
    lines: [
      ['Front-end', 'React, Next.js, JavaScript, HTML et CSS'],
      ['Back-end', 'PHP et Symfony'],
      ['CMS', 'WordPress'],
    ],
  },
  {
    label: 'Formation',
    lines: [
      ['ALT-RH Consulting', 'Diplôme de développeur web'],
      ['Lycée Vincent van Gogh', 'Bac STG, option ressources humaines'],
    ],
  },
]

export default function Proposal() {
  if (process.env.NODE_ENV === 'production' && process.env.PREVIEW_REDESIGN !== '1') notFound()

  return (
    <div className={styles.site} id="haut">
      <div className={styles.container}>
        <header className={styles.header}>
          <a className={styles.brand} href="#haut">
            <svg viewBox="0 0 52 32" width="52" height="32" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M0 0h12a16 16 0 1 1 0 32H0zm9 8v16h3a8 8 0 1 0 0-16zM24 0h12a16 16 0 1 1 0 32H24a20 20 0 0 0 6.4-8H36a8 8 0 0 0 0-16h-5.6A20 20 0 0 0 24 0z" />
            </svg>
            Damien Dagory
          </a>
          <nav aria-label="Portfolio">
            <a href="#projets">Projets</a>
            <a href="#profil">Profil</a>
            <a href="#contact" className={styles.outline}>Contact <ArrowUpRightIcon /></a>
          </nav>
        </header>

        <main>
          <section aria-labelledby="titre" className={styles.hero}>
            <div className={styles.intro}>
              <p className={styles.location}><MapPinIcon /> Val-d’Oise &amp; Vendée</p>
              <h1 id="titre">Développeur<br /><em>full stack<span>.</span></em></h1>
              <p className={styles.description}>
                Je conçois des sites WordPress, des boutiques en ligne et des applications métier avec Next.js et Symfony.
              </p>
              <div className={styles.actions}>
                <a className={styles.button} href="#projets">Mes projets <ArrowDownIcon /></a>
                <a className={styles.textLink} href="/cv" target="_blank" rel="noopener noreferrer">Voir mon CV <ArrowUpRightIcon /></a>
              </div>
            </div>
            <Portrait />
          </section>

          <Projects />

          <section className={styles.profile} id="profil" aria-labelledby="profil-titre">
            <div>
              <h2 id="profil-titre">Mon profil<span>.</span></h2>
              <p className={styles.description}>
                J’ai appris à coder en autodidacte avant de travailler en agence à Paris et à Marseille.
                Aujourd’hui, j’accompagne les entreprises du Val-d’Oise et de Vendée, de la conception
                des interfaces au référencement local.
              </p>
              <a className={styles.textLink} href="/cv" target="_blank" rel="noopener noreferrer">Mon CV complet <ArrowUpRightIcon /></a>
            </div>
            <div className={styles.accordion}>
              {profile.map(({ label, lines }, index) => (
                <details key={label} open={index === 0}>
                  <summary>{label} <PlusIcon /></summary>
                  <dl>
                    {lines.map(([title, detail]) => (
                      <div key={title}>
                        <dt>{title}</dt>
                        <dd>{detail}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ))}
            </div>
          </section>
        </main>
      </div>
      <footer id="contact" className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.contact}>
            <div>
              <h2>Parlons de<br /><em>votre projet<span>.</span></em></h2>
              <a className={styles.email} href="mailto:contact@damiendagory.fr">contact@damiendagory.fr</a>
              <a className={styles.textLink} href="/contact.vcf" download>Ajouter à mes contacts <ArrowDownTrayIcon /></a>
            </div>
            <Contact />
          </div>
          <div className={styles.credits}>
            <span>© {new Date().getFullYear()} Damien Dagory</span>
            <a href="https://github.com/dam824" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRightIcon /></a>
            <a href="https://www.linkedin.com/in/dagorydamien/" target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRightIcon /></a>
            <a href="#haut" aria-label="Haut de page"><ArrowUpIcon /></a>
          </div>
        </div>
      </footer>
    </div>
  )
}
