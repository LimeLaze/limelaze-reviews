import { useMemo } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Footer } from './components/Footer'
import { HeaderNav } from './components/HeaderNav'
import { PageBackground } from './components/PageBackground'
import { useSiteData } from './hooks/useSiteData'
import { collectAllBackgroundUrls, getPageBackground } from './utils/pageBackground'

export default function App() {
  const { data, error } = useSiteData()
  const location = useLocation()
  const background = getPageBackground(location.pathname, data?.site.backgrounds)
  const preloadUrls = useMemo(
    () => collectAllBackgroundUrls(data?.site.backgrounds),
    [data?.site.backgrounds],
  )

  return (
    <div className={background ? 'app-shell has-page-bg' : 'app-shell'}>
      <PageBackground background={background} preloadUrls={preloadUrls} />

      <header className="site-header">
        <Link className="site-title" to="/">
          Lime's Den of Reviews
        </Link>
        {data && <HeaderNav years={data.site.years} />}
      </header>
      <main id="main" className="site-main">
        {error && <p className="load-error">{error}</p>}
        {!data && !error && <p className="loading">Loading reviews…</p>}
        {data && <Outlet context={data} />}
      </main>
      {data && <Footer socialLinks={data.site.socialLinks} />}
    </div>
  )
}
