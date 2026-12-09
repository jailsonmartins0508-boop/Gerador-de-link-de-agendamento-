import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import RotaProtegida from "./components/RotaProtegida";
import Login from "./pages/Login";
import Cadastro from "./pages/Cadastro";
import Inicio from "./pages/Inicio";
import Agendar from "./pages/Agendar";
import MeusAgendamentos from "./pages/MeusAgendamentos";

// Se já estiver logado, /login e /cadastro mandam para a página inicial.
function SomenteDeslogado({ children }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <p className="carregando">Carregando...</p>;
  if (usuario) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <RotaProtegida>
                <Inicio />
              </RotaProtegida>
            }
          />
          <Route
            path="/login"
            element={
              <SomenteDeslogado>
                <Login />
              </SomenteDeslogado>
            }
          />
          <Route
            path="/agendar"
            element={
              <RotaProtegida>
                <Agendar />
              </RotaProtegida>
            }
          />
          <Route
            path="/meus-agendamentos"
            element={
              <RotaProtegida>
                <MeusAgendamentos />
              </RotaProtegida>
            }
          />
          <Route
            path="/cadastro"
            element={
              <SomenteDeslogado>
                <Cadastro />
              </SomenteDeslogado>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
