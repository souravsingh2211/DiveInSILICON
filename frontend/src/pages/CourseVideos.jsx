import './CourseVideos.css'

function getEmbedUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return ''

    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const isYoutube = host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com'
    if (!isYoutube) return ''

    const list = url.searchParams.get('list')
    let id = ''
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || ''
    else if (url.pathname === '/watch') id = url.searchParams.get('v') || ''
    else if (url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2] || ''
    else if (url.pathname.startsWith('/shorts/')) id = url.pathname.split('/')[2] || ''
    else if (url.pathname.startsWith('/live/')) id = url.pathname.split('/')[2] || ''

    if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}${list ? `?list=${encodeURIComponent(list)}` : ''}`
    if (list && /^[\w-]+$/.test(list)) return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`
    return ''
  } catch {
    return ''
  }
}

export default function CourseVideos({ videos = [] }) {
  const usable = videos.map(video => ({ ...video, src: getEmbedUrl(video.url) })).filter(video => video.src)
  if (!usable.length) return null

  return (
    <section className="cv-section" aria-labelledby="cv-title">
      <div className="cv-heading">
        <div><span className="cv-kicker">WATCH AND LEARN</span><h2 id="cv-title">Video lessons</h2></div>
        <span className="cv-count">{usable.length} {usable.length === 1 ? 'video' : 'videos'}</span>
      </div>
      <div className="cv-grid">
        {usable.map((video, index) => (
          <article className="cv-card" data-tilt key={`${video.url}-${index}`}>
            <div className="cv-frame"><iframe src={video.src} title={video.title || `Course video ${index + 1}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
            <div className="cv-caption"><span className="cv-play" aria-hidden="true">▶</span><h3>{video.title || `Video ${index + 1}`}</h3></div>
          </article>
        ))}
      </div>
    </section>
  )
}
