This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.

## Gestion des CV

Sur le serveur, générer un mot de passe avec `openssl rand -hex 32` et le conserver
dans le gestionnaire de mots de passe et le fichier .env du déploiement
(`CV_ADMIN_PASSWORD=...`). Utiliser HTTPS. Fusionner les clés suivantes dans la
configuration Compose existante en gardant le nom réel du service et ses autres réglages.

```yaml
services:
  portfolio:
    environment:
      CV_ADMIN_PASSWORD: ${CV_ADMIN_PASSWORD:?Mot de passe CV manquant}
    volumes:
      - portfolio_cv:/data/cv
volumes:
  portfolio_cv:
```

Après publication de l’image, exécuter `docker compose pull portfolio` puis
`docker compose up -d portfolio`. Le volume doit être accessible en écriture
par l’UID 1001. Ne pas supprimer ce volume lors des mises à jour.

Dans /admin/cv, choisir Full Stack ou WordPress, vérifier le PDF et cliquer
sur Publier. Les PDF sont publics sur /cv et /cv/wordpress. Le premier utilise
public/CV/Damien.pdf en l’absence d’upload. Le second renvoie 404 avant publication.
Seule la dernière version de chaque upload est conservée. Sauvegarder le volume.
