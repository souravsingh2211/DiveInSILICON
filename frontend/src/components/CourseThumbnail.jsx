import { useId } from 'react'
import { useTheme } from '../ThemeContext'

// Same colours as the homepage chip: silicon core, traces and glass layers.
const HOME_CHIP_PALETTE = [
  '#0c1426', '#27325a', '#30488e', '#2f5bff', '#6388f5',
  '#7fa2ff', '#aac8ff', '#bed4ff', '#cddeff', '#eef3ff', '#ffffff',
]
const channelTable = channel => HOME_CHIP_PALETTE
  .map(hex => (parseInt(hex.slice(1 + channel * 2, 3 + channel * 2), 16) / 255).toFixed(5))
  .join(' ')
const RED = channelTable(0)
const GREEN = channelTable(1)
const BLUE = channelTable(2)

export default function CourseThumbnail({ topic, className = '' }) {
  const filterId = `chip-palette-${useId().replace(/:/g, '')}`
  const { dark } = useTheme()
  const thumbnail = dark ? 'glass-night' : 'glass'

  return (
    <div className={`cr-thumb ${className}`} style={{ '--thumbnail-palette': dark ? 'none' : `url(#${filterId})` }}>
      <svg className="cr-thumb-palette" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="2.2" intercept="-1.2" />
              <feFuncG type="linear" slope="2.2" intercept="-1.2" />
              <feFuncB type="linear" slope="2.2" intercept="-1.2" />
            </feComponentTransfer>
            <feComponentTransfer>
              <feFuncR type="table" tableValues={RED} />
              <feFuncG type="table" tableValues={GREEN} />
              <feFuncB type="table" tableValues={BLUE} />
              <feFuncA type="identity" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <img src={`/course-thumbnails/${thumbnail}/${topic}.webp?v=6`} alt="" loading="lazy" decoding="async" />
    </div>
  )
}
