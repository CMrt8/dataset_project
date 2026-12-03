import { createRoot } from 'react-dom/client'
import './index.css'
import Root from './Root.tsx'

createRoot(document.getElementById('root')!).render(
  // Pas de StrictMode : drei <Html transform> (écran central du cockpit) recrée sa racine DOM
  // à chaque double-montage de développement et casse l'affichage.
  <Root />,
)
