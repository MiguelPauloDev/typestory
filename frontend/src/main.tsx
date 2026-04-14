import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ThemeProvider } from "@/contexts/ThemeContext"
import { LangProvider } from "@/contexts/LangContext"
import "./index.css"
import App from "./App"
import Sobre from "./pages/Sobre"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <BrowserRouter>
          <TooltipProvider delayDuration={300}>
            <Routes>
              <Route path="/" element={<App />} />
              <Route path="/sobre" element={<Sobre />} />
            </Routes>
          </TooltipProvider>
        </BrowserRouter>
      </LangProvider>
    </ThemeProvider>
  </StrictMode>
)
