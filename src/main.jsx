import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/marcellus/400.css'
import '@fontsource/young-serif/400.css'
import '@fontsource/familjen-grotesk/400.css'
import '@fontsource/familjen-grotesk/600.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/dm-mono/400.css'
import './styles/global.css'
import './styles/invitation.css'
import './styles/days.css'
import Root from './Root'
import { exhibition } from './data/exhibition'

document.title = exhibition.title

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
