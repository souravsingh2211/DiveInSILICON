import { useNavigate } from 'react-router-dom'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'

// Shown when a course or item id in the URL does not exist, and for unknown URLs
export default function Missing({ what, back, label = 'Go back', active = back }) {
  const nav = useNavigate()
  return (
    <div className="cr">
      <TopNav active={active} />
      <main className="dt dt-miss">
        <h1>We could not find that {what}.</h1>
        <p>The link may be old or mistyped.</p>
        <button type="button" className="cr-go" onClick={() => nav(back)}>{label}</button>
      </main>
    </div>
  )
}
