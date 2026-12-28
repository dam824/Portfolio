import './admin.css'

export const metadata = { title: 'Portfolio · Administration', robots: { index: false, follow: false } }

export default function Layout({ children }) {
  return <div className="bo">{children}</div>
}
