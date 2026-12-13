import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import { ThemeProvider } from './ThemeContext'
import { ProgressProvider } from './ProgressContext'
import { lazy, Suspense, useEffect } from 'react'
import Home from './pages/Home'
import SiteChatbot from './components/SiteChatbot'
import SearchPalette from './components/SearchPalette'
import TiltSurfaces from './components/TiltSurfaces'
import PageTitle from './PageTitle'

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
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) return <Navigate to="/dashboard" replace />
  return <Login key={mode} defaultMode={mode} onBack={() => nav('/')} onSuccess={() => nav('/dashboard', { replace: true })} />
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
          <Route path="*" element={<Missing what="page" back="/" label="Go to home" active={null} />} />
        </Routes>
        </Suspense>
        <SiteChatbot />
        <SearchPalette />
      </ProgressProvider>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
