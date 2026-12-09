import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './publico.css'
import './ui.css'
import App from './App.tsx'
import { aplicarTema, temaSalvo } from './hooks/useTema'

/* Aplica o tema salvo antes do primeiro desenho, para não piscar o claro em quem escolheu o escuro. */
aplicarTema(temaSalvo())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
