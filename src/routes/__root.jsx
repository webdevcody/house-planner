import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router'
import styles from '../app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width,initial-scale=1' },
      { title: 'House Planner' },
    ],
    links: [
      { rel: 'icon', href: `${import.meta.env.BASE_URL}icons/house.svg` },
      { rel: 'stylesheet', href: styles },
    ],
  }),
  shellComponent: Document,
})

function Document({ children }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
