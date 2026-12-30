import '@fontsource/varela-round/latin-400.css'
import '@fontsource-variable/nunito-sans/wght.css'
import './ui/estilos.css'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { registrarServiceWorker } from './app/atualizacao'

registrarServiceWorker()
createRoot(document.getElementById('raiz')!).render(<App />)
