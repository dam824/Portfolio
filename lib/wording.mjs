// Le formulaire et l’API emploient les mêmes clés, limites et textes initiaux.
export const projects = [
  ['Quick-Parking', 'Quick-Parking', 'Projet Quick-parking'],
  ['Nova-groupe', 'Nova-groupe', 'Projet Nova-groupe'],
  ['SMR', 'SMR', 'Projet SMR'],
  ['So Delicious', 'So Delicious', 'Projet So Delicious'],
  ['Pangolins', 'Pangolins', 'Projet Pangolin'],
  ['K-concept coiffure', 'Site Vitrine', 'Projet Site Vitrine'],
  ['Europbots', 'Site Vitrine', 'Projet Site Vitrine'],
  ['Azul', 'Site Vitrine', 'Projet Site Vitrine'],
  ['Harmonia', 'Site Vitrine', 'Projet Site Vitrine'],
  ['Prometal', 'Site Vitrine', 'Projet Site Vitrine'],
  ['Nanterre Dom', 'Sass', 'Projet Sass'],
]

export const sections = [
  {
    id: 'hero', label: 'Accueil',
    fields: [
      { key: 'greeting', label: 'Titre principal', max: 100, initial: "Salut moi c'est Damien" },
      { key: 'roles', label: 'Métiers animés', max: 240, rows: 4, list: true,
        initial: 'UX Designer\nDéveloppeur\nDesigner\nGamer' },
      { key: 'intro', label: 'Présentation', max: 3000, rows: 9,
        initial: `J’accompagne les entrepreneurs et entreprises du Val-d’Oise dans la création de sites vitrines, e-commerce et plateformes SaaS sur mesure.

SEO & visibilité : soyez en tête des recherches !
Un site web, c’est bien. Un site qui attire des clients, c’est mieux. J’optimise chaque ligne de code pour que votre entreprise se démarque sur Google et gagne en visibilité dans votre région.

Audit & conformité web : protégez votre investissement
Je vérifie que votre site respecte les standards SEO, la vitesse de chargement et les obligations RGPD. Pas de mauvaise surprise, votre projet est entre de bonnes mains.

Next.js, Symfony, WordPress… Peu importe la techno, le but est simple : un site performant, un référencement qui cartonne.

Besoin d’un site qui génère du business ou d’un audit SEO précis ? Contactez-moi et boostons votre visibilité dès maintenant !` },
      { key: 'contactButton', label: 'Bouton de contact', max: 60, initial: 'Ajouter Contact' },
      { key: 'cvButton', label: 'Bouton du CV', max: 60, initial: 'Voir mon CV (PDF)' },
    ],
  },
  {
    id: 'about', label: 'À propos',
    fields: [
      { key: 'aboutTitle', label: 'Titre de la section', max: 100, initial: 'A propos de moi' },
      { key: 'about', label: 'Biographie', max: 3000, rows: 9,
        initial: `Apprendre, tester, optimiser : un parcours 100% terrain Autodidacte et passionné, j’ai forgé mes compétences en explorant sans relâche les meilleures technologies web et en testant ce qui fonctionne vraiment pour booster la visibilité en ligne.
Aujourd’hui, je conçois des sites ultra-performants et j’optimise leur SEO pour les entreprises du Val-d’Oise et de Vendée, leur permettant d’attirer plus de clients et de dominer leur marché local. Mon approche : allier technique et stratégie SEO
Un site, c’est bien. Un site rapide, optimisé et visible sur Google, c’est mieux.
Chaque projet que je développe est conçu pour convertir et générer du business, en combinant un code robuste et une stratégie SEO efficace. Plus qu’un métier, c’est un défi quotidien : repousser les limites du web et du référencement pour des résultats concrets.` },
      { key: 'skills', label: 'Compétences', max: 1000, rows: 5, list: true,
        initial: 'HTML / CSS\nPHP\nJavascript\nReact\nNextJS\nSymfony\nWordpress' },
      { key: 'courses', label: 'Formation', max: 1500, rows: 4, list: true,
        initial: 'Alt-rh consulting : diplôme développeur web\nLycée vincent van gogh : Bac Science technique de la gestion option ressources humaines' },
      { key: 'experience', label: 'Expériences', max: 2000, rows: 5, list: true,
        initial: 'Développeur front-end Redcat Studio Paris\nDéveloppeur front-end agence EpressPack Paris\nDéveloppeur front-end agence Mcom Marseille\nDesigner web K-concept coiffure' },
    ],
  },
  {
    id: 'projects', label: 'Projets',
    fields: [
      { key: 'projectsTitle', label: 'Titre de la section', max: 100, initial: 'Mes projets' },
      ...projects.flatMap(([, title, description], i) => [
        { project: i + 1, key: `project${i + 1}Title`, label: 'Nom du projet', max: 100, initial: title },
        { project: i + 1, key: `project${i + 1}Description`, label: 'Description', max: 500, rows: 4, initial: description },
      ]),
    ],
  },
  {
    id: 'contact', label: 'Contact',
    fields: [
      { key: 'contactTitle', label: 'Titre de la section', max: 100, initial: 'Me contacter' },
      { key: 'contactText', label: 'Invitation à prendre contact', max: 1500, rows: 6,
        initial: "Vous avez une idée de projet à concrétiser ? Besoin de conseil pour organiser et développer vos concepts ? N'hésitez pas à me contacter. Je serai ravi de mettre à profit mon expertise et ma créativité pour transformer vos idées en réalités. Ensemble, explorons les possibilités et donnons vie à vos projets" },
      { key: 'sendButton', label: 'Bouton d’envoi', max: 60, initial: 'Laisser un message' },
    ],
  },
]

export const fields = sections.flatMap(section => section.fields)
export const defaults = Object.fromEntries(fields.map(({ key, initial }) => [key, initial]))

export function lines(text) {
  return text.split('\n').map(line => line.trim()).filter(Boolean)
}

export function validField({ rows, max }, text) {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= max
    && (rows || !text.includes('\n')) && !/[\p{Cc}\p{Cs}]/u.test(text.replaceAll('\n', ''))
}
