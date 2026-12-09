import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, lerToken } from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  // Restaura a sessão ao recarregar a página.
  useEffect(() => {
    const token = lerToken();
    if (!token) {
      setCarregando(false);
      return;
    }
    authApi
      .eu(token)
      .then(({ usuario: u }) => setUsuario(u))
      .catch(() => {
        localStorage.removeItem("imperio_token");
        setUsuario(null);
      })
      .finally(() => setCarregando(false));
  }, []);

  const entrar = useCallback(async (email, senha) => {
    const dados = await authApi.login({ email, senha });
    localStorage.setItem("imperio_token", dados.token);
    setUsuario(dados.usuario);
    return dados.usuario;
  }, []);

  const cadastrar = useCallback(async (dadosCadastro) => {
    const dados = await authApi.cadastro(dadosCadastro);
    localStorage.setItem("imperio_token", dados.token);
    setUsuario(dados.usuario);
    return dados.usuario;
  }, []);

  const sair = useCallback(() => {
    localStorage.removeItem("imperio_token");
    setUsuario(null);
  }, []);

  const valor = useMemo(
    () => ({ usuario, carregando, entrar, cadastrar, sair }),
    [usuario, carregando, entrar, cadastrar, sair]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>.");
  return ctx;
}
