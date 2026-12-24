import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import { ThemeProvider } from './ThemeContext'
import { ProgressProvider } from './ProgressContext'
import { lazy, Suspense, useEffect } from 'react'
import Home from './pages/Home'
import SiteChatbot from './components/SiteChatbot'
import PlaygroundDock from './components/playground/PlaygroundDock'
import SearchPalette from './components/SearchPalette'
import TiltSurfaces from './components/TiltSurfaces'
import PageTitle from './PageTitle'
import ScrollManager from './ScrollManager'
import AnnouncementBar from './components/AnnouncementBar'

// Pages other than Home load on demand, so the first visit downloads only what it shows.
const pages = {
  Login: () => import('./pages/Login'),
  Dashboard: () => import('./pages/Dashboard'),
  Courses: () => import('./pages/Courses'),
  Roadmap: () => import('./pages/Roadmap'),
  Catalog: () => import('./pages/Catalog'),
  Playground: () => import('./pages/Playground'),
  CourseDetail: () => import('./pages/CourseDetail'),
  ItemDetail: () => import('./pages/ItemDetail'),
  Missing: () => import('./pages/Missing'),
  Info: () => import('./pages/Info'),
  Pro: () => import('./pages/Pro'),
  Flashcards: () => import('./pages/Flashcards'),
}
const Login = lazy(pages.Login)
const Dashboard = lazy(pages.Dashboard)
const Courses = lazy(pages.Courses)
const Roadmap = lazy(pages.Roadmap)
const Catalog = lazy(pages.Catalog)
const Playground = lazy(pages.Playground)
const CourseDetail = lazy(pages.CourseDetail)
const ItemDetail = lazy(pages.ItemDetail)
const Missing = lazy(pages.Missing)
const Pro = lazy(pages.Pro)
const Flashcards = lazy(pages.Flashcards)
const info = name => lazy(() => pages.Info().then(m => ({ default: m[name] })))
const Help = info('Help'), Contact = info('Contact'), Privacy = info('Privacy'), Terms = info('Terms')

// Once the first page is idle, fetch the other pages in the background so later clicks are instant.
function PrefetchPages() {
  useEffect(() => {
    const idle = window.requestIdleCallback || (cb => setTimeout(cb, 1500))
    const cancel = window.cancelIdleCallback || clearTimeout
    const id = idle(() => Object.values(pages).forEach(load => load().catch(() => {})))
    return () => cancel(id)
  }, [])
  return null
}

function HomePage() {
  const nav = useNavigate()
  return <Home onLogin={() => nav('/login')} onStart={() => nav('/signup')} onCourses={() => nav('/courses')} onNavigate={p => nav(p)} />
}

// /login and /signup share one page; the route decides which tab opens first
function AuthPage({ mode }) {
  const nav = useNavigate()
  const { state } = useLocation()
  const { user, loading } = useAuth()
  const from = state?.from || '/dashboard'   // the page that asked the visitor to log in
  if (loading) return null
  if (user) return <Navigate to={from} replace />
  return <Login key={mode} defaultMode={mode} onBack={() => nav('/')} onSuccess={() => nav(from, { replace: true })} />
}

function Private({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
      <AuthProvider>
      <ProgressProvider>
        <PageTitle />
        <ScrollManager />
        <AnnouncementBar />
        <TiltSurfaces />
        <PrefetchPages />
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="in" />} />
          <Route path="/signup" element={<AuthPage mode="up" />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/roadmap" element={<Roadmap />} />
          <Route path="/playground" element={<Playground />} />
          <Route path="/interview" element={<Catalog kind="interview" />} />
          <Route path="/projects" element={<Catalog kind="projects" />} />
          <Route path="/internships" element={<Catalog kind="internships" />} />
          <Route path="/interview/:id" element={<ItemDetail kind="interview" />} />
          <Route path="/projects/:id" element={<ItemDetail kind="projects" />} />
          <Route path="/internships/:id" element={<ItemDetail kind="internships" />} />
          <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
          <Route path="/pro" element={<Pro />} />
          <Route path="/flashcards" element={<Flashcards />} />
          <Route path="/help" element={<Help />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="*" element={<Missing what="page" back="/" label="Go to home" active={null} />} />
        </Routes>
        </Suspense>
        <SiteChatbot />
        <SearchPalette />
        <PlaygroundDock />
      </ProgressProvider>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
